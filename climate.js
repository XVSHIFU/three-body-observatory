/* A deliberately fictional society on a physically scaled, grey-atmosphere planet.
 * Resource/health rates run on story time. Climate runs on dynamical (physical) time.
 * This is a reduced energy balance model, not a general circulation model.
 */
const ScienceBase=typeof module!=='undefined'?require('./story-state.js'):{StoryState,CIV_RULES};
const ScienceStory=typeof module!=='undefined'?require('./narrative-engine.js'):{NarrativeEngine,STORY_NAMES};
const SciencePhysics=typeof module!=='undefined'?require('./integrator.js'):{SCIENCE_UNITS};
const EngineeringAPI=typeof module!=='undefined'?require('./late-engineering.js'):{LateEngineering};
const EraAPI=typeof module!=='undefined'?require('./era-observer.js'):{EraObserver,radiationTemperature,observedSky};
const ECO_RULES=Object.freeze({version:1,yearsPerUnit:1000,birthDuration:.075,low:-100,high:200,stableLow:-55,stableHigh:70,heatCapacity:2e8,emissivity:.78,planetMass:3.003e-6,planetRadius:4.2635e-5});
const ecoClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function radiativeFlux(distances,luminosity){return distances.reduce((sum,r,i)=>sum+1361*luminosity[i]/Math.max(r,1e-7)**2,0);}
function surfaceAlbedo(k){return .3+.3*ecoClamp((273.15-k)/20,0,1);}
function thermalStep(k,flux,dt,rules=ECO_RULES){
 const seconds=dt*SciencePhysics.SCIENCE_UNITS.secondsPerUnit,absorbed=flux*(1-surfaceAlbedo(k))/4,epsSigma=rules.emissivity*5.670374419e-8;
 // Backward Euler avoids negative temperatures during rapid cooling.
 let next=k;for(let i=0;i<8;i++){const f=next-k-seconds*(absorbed-epsSigma*next**4)/rules.heatCapacity;next=Math.max(2.7,next-f/(1+seconds*4*epsSigma*next**3/rules.heatCapacity));}return next;
}
function initialTemperature(flux){let k=280;for(let i=0;i<32;i++)k=(flux*(1-surfaceAlbedo(k))/(4*ECO_RULES.emissivity*5.670374419e-8))**.25;return Math.max(2.7,k);}
class ClimateCivilization extends ScienceBase.StoryState {
 constructor(sim,source,center=true){
  super(sim,source,center); // observe() is gated until the new climate state exists.
  this.rules={...ECO_RULES,luminosity:[...sim.luminosity]};this.p=[...sim.planet.p];this.v=[...sim.planet.v];
  const distances=sim.m.map((_,i)=>Math.hypot(...this.p.map((x,k)=>x-sim.p[3*i+k])));
  this.eco={kelvin:initialTemperature(radiativeFlux(distances,this.rules.luminosity)),health:85,continuity:{version:1,value:100,warned:false},phase:'等待复苏',extinct:false,collapsed:false,hasSettled:false,damage:0,tidalDose:0,candidateEra:'',eraSince:sim.t,memory:null,lastAstronomyTick:Math.floor(sim.t/.05),lastHazard:0};
  this.engineering=new EngineeringAPI.LateEngineering(this.narrativeSeed,sim.t);this.eraObserver=new EraAPI.EraObserver(sim.t);this.logs=[];this.outbox=[];this.eventSerial=0;this.emit(sim.t,'开始观测：这颗岩质行星已有能够休眠的生存群体。文明能力与历史采用科幻设定；天体轨道由引力计算。','observation',{eventId:'world_begin'});this.observe(sim);
 }
 advance(oldStars,sim){this.p=[...sim.planet.p];this.v=[...sim.planet.v];this.observe(sim);}
 observe(sim){
  if(!this.eco)return;
  const dt=Math.max(0,sim.t-this.lastT);this.t=sim.t;this.lastT=sim.t;
  this.p=[...sim.planet.p];this.v=[...sim.planet.v];
  const distances=[0,1,2].map(i=>Math.hypot(...this.p.map((x,k)=>x-sim.p[3*i+k]))),pairs=[[0,1],[0,2],[1,2]].map(([i,j])=>Math.hypot(...[0,1,2].map(k=>sim.p[3*i+k]-sim.p[3*j+k])));
  const flux=radiativeFlux(distances,this.rules.luminosity);this.eco.kelvin=thermalStep(this.eco.kelvin,flux,dt,this.rules);
  const temperature=this.eco.kelvin-273.15,angular=distances.map((d,i)=>2*Math.asin(Math.min(1,sim.radii[i]/d))*180/Math.PI);
  const sky=EraAPI.observedSky(distances,sim.radii,sim.luminosity,EraAPI.radiationTemperature(flux));
  const observed=this.eraObserver.observe(sim.t,flux,sky),previousSky=this.climate?.sky;
  const roche=sim.m.map(m=>2.44*this.rules.planetRadius*(m/this.rules.planetMass)**(1/3)),tide=Math.max(...distances.map((d,i)=>(roche[i]/d)**3));
  const dynamical=Math.sqrt(this.rules.planetRadius**3/this.rules.planetMass);
  this.eco.tidalDose=tide>1?this.eco.tidalDose+dt/dynamical*(tide-1):Math.max(0,this.eco.tidalDose-dt/dynamical);
  let cause='',terminal=false;
  if(sim.event?.type==='planet-contact'){cause='行星与恒星接触';terminal=true;}
  else if(this.eco.tidalDose>=1){cause='潮汐破坏（简化估计）';terminal=true;if(!sim.reason)sim.reason='潮汐破坏估计达到阈值：后续碎裂超出模型，已暂停并保存现场。';}
  else if(temperature<this.rules.low)cause='持续严寒';else if(temperature>this.rules.high)cause='持续酷热';
  const c={temperature,flux,...observed,bodyState:temperature>=-50&&temperature<=70?'浸泡':'脱水',cause,terminal,planetDistances:distances,starDistances:pairs,angularDiameters:angular,tidalRisk:tide,equilibriumTemperature:initialTemperature(flux)-273.15};
  if(previousSky!==undefined&&previousSky!==c.sky)this.emit(sim.t,c.sky?`天象观测：${c.sky}。恒星视大小与辐射贡献达到观测阈值；地表状态仍由实际温度决定。`:'天象观测：凌空或飞星现象已结束，继续追踪辐射变化。','astronomy',{eventId:'sky_change'});
  this.updateLife(c,sim.t,dt,sim);
  if(sim.event?.type==='stellar-contact'&&this.eco.phase!=='模型边界'){this.eco.phase='模型边界';this.emit(sim.t,'恒星已进入接触区间。碰撞后的辐射与流体演化超出当前模型，观测暂停；尚未判定行星或文明毁灭。','observation',{eventId:'stellar_model_boundary'});}
 }
 changePhase(phase,t,text){if(this.eco.phase===phase)return;this.eco.phase=phase;if(text)this.emit(t,text,'observation',{eventId:'phase_'+phase});}
 endSociety(t,cause,physical=false){
  if(!this.alive)return;
  this.engineering?.collapse(this,t);
  const record={number:this.number,start:this.born,end:t,lifespan:(t-this.born)*1000,cause};this.records.unshift(record);this.records.length=Math.min(100,this.records.length);this.lastDeath=record;
  this.eco.memory={number:this.number,stage:this.story.stage,knowledge:this.narrative.stats.knowledge,cause,at:t};this.narrative.jobs=[];
  this.emit(t,`第${this.number}号文明终结于${cause}，延续 ${record.lifespan.toFixed(1)} 叙事年。`+(physical?'这颗行星的文明历史就此封存。':'协作体系瓦解，幸存群体退入庇护所；能否重建取决于后续环境与储备。'),'death',{eventId:'society_end'});
  this.alive=false;this.number++;this.eco.collapsed=!physical;this.suitable=0;
 }
 snapshot(){const base=super.snapshot();return {...base,observationVersion:1,model:'observatory-physics/v1',eco:structuredClone(this.eco),engineering:this.engineering.snapshot(),eraObserver:this.eraObserver.snapshot(),status:this.eco.phase,stageName:ScienceStory.STORY_NAMES[this.story.stage]};}
 static restore(data,sim){
  const rules={...ECO_RULES,luminosity:[...sim.luminosity]},e=data?.eco,finite=x=>Number.isFinite(x)&&x>=0&&x<=1e12;
  if(data?.model!=='observatory-physics/v1'||data.observationVersion!==1||JSON.stringify(data.rules)!==JSON.stringify(rules)||!e||!finite(e.kelvin)||e.kelvin<2.7||!finite(e.health)||e.health>100||!finite(e.damage)||!finite(e.tidalDose)||!finite(e.eraSince)||e.eraSince>data.t||!Number.isSafeInteger(e.lastAstronomyTick)||e.lastAstronomyTick<0||e.lastAstronomyTick>Math.floor((data.t+1e-10)/.05)||!['等待复苏','地下避难','遗迹期','休眠守望','地表建设','遗迹重建','行星历史封存','模型边界','遗迹世界'].includes(e.phase)||typeof e.candidateEra!=='string'||e.candidateEra.length>30||['extinct','collapsed','hasSettled'].some(k=>typeof e[k]!=='boolean')||data.suitable<0||data.suitable>ECO_RULES.birthDuration)throw Error('环境与文明检查点无效。');
  if(e.memory!==null&&(!e.memory||!Number.isSafeInteger(e.memory.number)||e.memory.number<1||e.memory.number>=data.number||!Number.isInteger(e.memory.stage)||e.memory.stage<0||e.memory.stage>8||!finite(e.memory.knowledge)||e.memory.knowledge>100||typeof e.memory.cause!=='string'||e.memory.cause.length>100||!finite(e.memory.at)||e.memory.at>data.t))throw Error('文明传承记录无效。');
  if(e.continuity!==undefined&&(!e.continuity||e.continuity.version!==1||!finite(e.continuity.value)||e.continuity.value>100||typeof e.continuity.warned!=='boolean'))throw Error('文明延续状态无效。');
  if(data.t!==sim.t||JSON.stringify(data.planet)!==JSON.stringify(sim.planet)||(e.extinct&&data.alive)||Math.abs(data.climate.temperature-(e.kelvin-273.15))>1e-8)throw Error('行星、气候与物理检查点不同步。');
  const legacy={...data,rules:{...ScienceBase.CIV_RULES,luminosity:[...ScienceBase.CIV_RULES.luminosity]},suitable:Math.min(data.suitable,ScienceBase.CIV_RULES.birthDuration)};
  if(!data.engineering||!data.eraObserver||!e.continuity)throw Error('文明检查点缺少工程或观测状态。');
  const c=ScienceBase.StoryState.restore(legacy,sim);Object.setPrototypeOf(c,ClimateCivilization.prototype);c.rules=rules;c.suitable=data.suitable;c.eco=structuredClone(e);c.engineering=EngineeringAPI.LateEngineering.restore(data.engineering,data.t);c.eraObserver=EraAPI.EraObserver.restore(data.eraObserver,data.t);
  return c;
 }
}
if(typeof module!=='undefined')module.exports={ClimateCivilization,ECO_RULES,radiativeFlux,thermalStep,initialTemperature};
