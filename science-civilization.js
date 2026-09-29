/* A deliberately fictional society on a physically scaled, grey-atmosphere planet.
 * Resource/health rates run on story time. Climate runs on dynamical (physical) time.
 * This is a reduced energy balance model, not a general circulation model.
 */
const ScienceBase=typeof module!=='undefined'?require('./civilization.js'):{Civilization,CIV_RULES};
const ScienceStory=typeof module!=='undefined'?require('./narrative-engine.js'):{NarrativeEngine,STORY_NAMES};
const SciencePhysics=typeof module!=='undefined'?require('./science-physics.js'):{SCIENCE_UNITS};
const EngineeringAPI=typeof module!=='undefined'?require('./late-engineering.js'):{LateEngineering};
const EraAPI=typeof module!=='undefined'?require('./era-observer.js'):{EraObserver,radiationTemperature,observedSky};
const ECO_RULES=Object.freeze({version:3,yearsPerUnit:1000,birthDuration:.075,low:-100,high:200,stableLow:-55,stableHigh:70,heatCapacity:2e8,emissivity:.78,planetMass:3.003e-6,planetRadius:4.2635e-5});
const ecoClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function radiativeFlux(distances,luminosity){return distances.reduce((sum,r,i)=>sum+1361*luminosity[i]/Math.max(r,1e-7)**2,0);}
function surfaceAlbedo(k){return .3+.3*ecoClamp((273.15-k)/20,0,1);}
function thermalStep(k,flux,dt,rules=ECO_RULES){
 const seconds=dt*SciencePhysics.SCIENCE_UNITS.secondsPerUnit,absorbed=flux*(1-surfaceAlbedo(k))/4,epsSigma=rules.emissivity*5.670374419e-8;
 // Backward Euler avoids negative temperatures during rapid cooling.
 let next=k;for(let i=0;i<8;i++){const f=next-k-seconds*(absorbed-epsSigma*next**4)/rules.heatCapacity;next=Math.max(2.7,next-f/(1+seconds*4*epsSigma*next**3/rules.heatCapacity));}return next;
}
function initialTemperature(flux){let k=280;for(let i=0;i<32;i++)k=(flux*(1-surfaceAlbedo(k))/(4*ECO_RULES.emissivity*5.670374419e-8))**.25;return Math.max(2.7,k);}
class ScientificCivilization extends ScienceBase.Civilization {
 constructor(sim,source,center=true){
  super(sim,source,center); // observe() is gated until the new climate state exists.
  this.rules={...ECO_RULES,luminosity:[...sim.luminosity]};this.p=[...sim.planet.p];this.v=[...sim.planet.v];
  const distances=sim.m.map((_,i)=>Math.hypot(...this.p.map((x,k)=>x-sim.p[3*i+k])));
  this.eco={kelvin:initialTemperature(radiativeFlux(distances,this.rules.luminosity)),health:85,continuity:{version:1,value:100,warned:false},phase:'等待复苏',extinct:false,collapsed:false,hasSettled:false,damage:0,tidalDose:0,candidateEra:'',eraSince:sim.t,memory:null,lastAstronomyTick:Math.floor(sim.t/.05),lastHazard:0};
  this.engineering=new EngineeringAPI.LateEngineering(this.narrativeSeed,sim.t);this.eraObserver=new EraAPI.EraObserver(sim.t);this.logs=[];this.outbox=[];this.eventSerial=0;this.emit(sim.t,'开始观测：这颗岩质行星已有能够休眠的生存群体。文明能力与历史采用科幻设定；天体轨道由引力计算。','observation',{eventId:'model_v3'});this.observe(sim);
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
 updateLife(c,t,dt,sim=null){
  if(!this.eco)return;this.t=t;this.climate=c;this.engineering?.advance(this,t);const benefits=this.engineering?.benefits()||{protection:1,dormancy:1,production:0,inheritance:.65};const e=this.eco,years=dt*1000,stats=this.narrative.stats;
  if(c.era!==this.lastEra){this.emit(t,c.era==='观测中'?'开始积累连续辐射观测；暂不判定恒纪元。':`辐射环境进入${c.era}：${c.eraEvidence?.reason||'观测条件发生变化'}。地表温度继续按热收支变化，纪元切换本身不代表文明毁灭。`,'era');this.lastEra=c.era;}
  if(c.terminal&&!this.terminal){this.endSociety(t,c.cause,true);this.terminal=true;e.extinct=true;e.phase='行星历史封存';this.emit(t,c.cause+'；物理演化到达当前模型边界。最后安全状态与历史已保存。','terminal',{eventId:'planet_end'});return;}
  if(this.terminal)return;
  // Astronomy continues even after social collapse or biological extinction.
  const astroTick=Math.floor((t+1e-10)/.05);if(sim&&astroTick>e.lastAstronomyTick){if(!this.alive)this.narrative.astronomy(this,sim,t);e.lastAstronomyTick=astroTick;}
  if(e.extinct){e.phase='遗迹世界';return;}
  // Social continuity is distinct from biological survival. Long disruption can
  // end an organized civilization while dehydrated survivors remain available.
  // These rates are fictional story-time rules, not a sociological prediction.
  const continuity=e.continuity,chaos=c.era==='乱纪元',sleeping=c.bodyState==='脱水';
  const radiation=Number.isFinite(c.radiationTemperature)?c.radiationTemperature:c.temperature;
  const exposure=Math.max(0,(-55-radiation)/100,(radiation-70)/160);
  if(this.alive){
   const burden=chaos||sleeping?Math.min(2.5,.65+exposure+(sleeping?.35:0)):0;
   const resilience=(1-.45*stats.shelter/100)*(1-.25*stats.cohesion/100)*benefits.protection;
   continuity.value=ecoClamp(continuity.value+years*(burden?-.065*burden*resilience:.045),0,100);
   if(continuity.value<=40&&!continuity.warned){continuity.warned=true;this.emit(t,`第${this.number}号文明的社会延续能力正在衰退。长期环境压力使聚落联络与知识交接难以维持；幸存群体仍保有复苏能力。`,'civilization',{eventId:'continuity_warning'});}
   if(continuity.value>=65&&continuity.warned){continuity.warned=false;this.emit(t,`第${this.number}号文明恢复了聚落联络与知识交接，社会断代的风险暂时缓解。`,'civilization',{eventId:'continuity_recovery'});}
   if(continuity.value<=0)this.endSociety(t,sleeping?'长期休眠中的传承断裂':'长期乱纪元中的社会解体');
  }
  const severity=Math.max(0,(this.rules.low-c.temperature)/100,(c.temperature-this.rules.high)/160);
  const sheltered=stats.shelter/100,stocked=stats.resources/100;
  if(severity>0){
   const damage=years*severity*(.08+.24*(1-sheltered))*(1.25-.7*stocked)*benefits.protection;e.damage+=damage;e.health=Math.max(0,e.health-damage);
   stats.resources=Math.max(0,stats.resources-years*severity*(.08+.12*(1-sheltered)));stats.shelter=Math.max(0,stats.shelter-years*severity*.012);
   this.changePhase(this.alive?'地下避难':'遗迹期',t,this.alive?`第${this.number}号文明进入地下避难。${c.temperature<0?'严寒':'酷热'}仍在持续，储备与庇护设施决定能够坚持多久。`:null);
   this.suitable=0;
  }else if(c.bodyState==='脱水'){
   stats.resources=ecoClamp(stats.resources-years*.002*benefits.dormancy+years*benefits.production/1000,0,100);if(stats.resources===0)e.health=Math.max(0,e.health-years*.008);
   this.changePhase(this.alive?'休眠守望':e.collapsed?'遗迹期':'等待复苏',t,this.alive?`第${this.number}号文明转入休眠守望。地表建设暂停，封存设施维持最低限度的防护，复苏日期仍未确定。`:null);this.suitable=0;
  }else{
   e.health=Math.min(100,e.health+years*(e.collapsed?.025:.06));stats.resources=Math.min(100,stats.resources+years*(.012+benefits.production/1000));e.damage=Math.max(0,e.damage-years*.03);
   if(this.alive)this.changePhase('地表建设',t,`第${this.number}号文明恢复地表活动。幸存者清点损失，修缮设施，继续未完成的历史。`);
  }
  if(this.alive&&e.health<=20)this.endSociety(t,c.temperature<0?'严寒下的社会崩溃':'生存危机下的社会崩溃');
  if(e.health<=.01){this.endSociety(t,'生存群体消亡',true);e.extinct=true;e.phase='遗迹世界';this.emit(t,'最后的生存群体失去复苏能力。行星与天体运动继续，但不会因温度回升而自动诞生新的智慧文明。','death',{eventId:'biosphere_end'});return;}
  if(!this.alive){
   const rebuilding=!severity&&c.bodyState==='浸泡'&&e.health>=35&&(!e.collapsed||c.era==='恒纪元');
   if(rebuilding)this.suitable+=dt;else this.suitable=0;
   if(this.suitable+1e-12>=this.rules.birthDuration){
    const memory=e.memory,old=structuredClone(stats),projects=[...this.narrative.projects];
    this.alive=true;this.born=t;this.suitable=0;e.hasSettled=true;e.collapsed=false;e.continuity={version:1,value:100,warned:false};
    this.narrative=new ScienceStory.NarrativeEngine(this.narrativeSeed,this.number,t);
    this.narrative.stats={knowledge:memory?Math.max(2,old.knowledge*benefits.inheritance):old.knowledge,resources:old.resources,cohesion:memory?Math.max(15,old.cohesion*.65):old.cohesion,shelter:old.shelter};
    if(memory)this.narrative.projects=projects.filter(p=>p==='archive'||p==='observatory');
    this.story={growth:0,stage:memory?Math.max(0,memory.stage-2):0,body:c.bodyState,lastEvent:t};e.phase=memory?'遗迹重建':'地表建设';
    this.emit(t,memory?`第${this.number}号文明从第${memory.number}号文明的幸存群体中重建。${memory.cause}留下的断层仍在，部分知识与观测设施获得继承。`:`第${this.number}号文明开始建立地表聚落。休眠群体复苏，第一轮共同观测开始。`,'birth',{eventId:memory?'survivor_rebuild':'settlement'});
   }
   return;
  }
  if(c.bodyState==='浸泡'&&!severity)this.story.growth+=years;
  this.story.body=c.bodyState;this.narrative.advance(this,t,sim);
 }
 snapshot(){const base=super.snapshot();return {...base,observationVersion:3,model:'science-fiction/v3',eco:structuredClone(this.eco),engineering:this.engineering.snapshot(),eraObserver:this.eraObserver.snapshot(),status:this.eco.phase,stageName:ScienceStory.STORY_NAMES[this.story.stage]};}
 static restore(data,sim){
  const rules={...ECO_RULES,luminosity:[...sim.luminosity]},e=data?.eco,finite=x=>Number.isFinite(x)&&x>=0&&x<=1e12;
  if(data?.model!=='science-fiction/v3'||data.observationVersion!==3||JSON.stringify(data.rules)!==JSON.stringify(rules)||!e||!finite(e.kelvin)||e.kelvin<2.7||!finite(e.health)||e.health>100||!finite(e.damage)||!finite(e.tidalDose)||!finite(e.eraSince)||e.eraSince>data.t||!Number.isSafeInteger(e.lastAstronomyTick)||e.lastAstronomyTick<0||e.lastAstronomyTick>Math.floor((data.t+1e-10)/.05)||!['等待复苏','地下避难','遗迹期','休眠守望','地表建设','遗迹重建','行星历史封存','模型边界','遗迹世界'].includes(e.phase)||typeof e.candidateEra!=='string'||e.candidateEra.length>30||['extinct','collapsed','hasSettled'].some(k=>typeof e[k]!=='boolean')||data.suitable<0||data.suitable>ECO_RULES.birthDuration)throw Error('环境与文明检查点无效。');
  if(e.memory!==null&&(!e.memory||!Number.isSafeInteger(e.memory.number)||e.memory.number<1||e.memory.number>=data.number||!Number.isInteger(e.memory.stage)||e.memory.stage<0||e.memory.stage>8||!finite(e.memory.knowledge)||e.memory.knowledge>100||typeof e.memory.cause!=='string'||e.memory.cause.length>100||!finite(e.memory.at)||e.memory.at>data.t))throw Error('文明传承记录无效。');
  if(e.continuity!==undefined&&(!e.continuity||e.continuity.version!==1||!finite(e.continuity.value)||e.continuity.value>100||typeof e.continuity.warned!=='boolean'))throw Error('文明延续状态无效。');
  if(data.t!==sim.t||JSON.stringify(data.planet)!==JSON.stringify(sim.planet)||(e.extinct&&data.alive)||Math.abs(data.climate.temperature-(e.kelvin-273.15))>1e-8)throw Error('行星、气候与物理检查点不同步。');
  const legacy={...data,rules:{...ScienceBase.CIV_RULES,luminosity:[...ScienceBase.CIV_RULES.luminosity]},suitable:Math.min(data.suitable,ScienceBase.CIV_RULES.birthDuration)};
  const c=ScienceBase.Civilization.restore(legacy,sim);Object.setPrototypeOf(c,ScientificCivilization.prototype);c.rules=rules;c.suitable=data.suitable;c.eco=structuredClone(e);c.engineering=data.engineering?EngineeringAPI.LateEngineering.restore(data.engineering,data.t):new EngineeringAPI.LateEngineering(c.narrativeSeed,data.t);if(!data.engineering&&!c.terminal)c.emit(c.t,'后期工程已从本次接续开始启用，既有历史不作追补。','observation',{eventId:'engineering_upgrade'});
  if(!c.eco.continuity){c.eco.continuity={version:1,value:100,warned:false};if(!c.terminal&&!c.eco.extinct)c.emit(c.t,'从当前日期开始记录社会延续能力：长期环境压力可能造成文明断代，幸存者在恒纪元中可以重建。既有历史保持不变。','observation',{eventId:'continuity_upgrade'});}
  c.eraObserver=data.eraObserver?EraAPI.EraObserver.restore(data.eraObserver,data.t):new EraAPI.EraObserver(data.t);
  if(!data.eraObserver&&!c.terminal){Object.assign(c.climate,c.eraObserver.observe(c.t,c.climate.flux));c.lastEra='观测中';c.emit(c.t,'纪元观测从当前日期接续：积累辐射波动记录，天象与纪元分别显示；既有轨道、温度和历史保留。','observation',{eventId:'era_observer_upgrade'});}
  return c;
 }
}
if(typeof module!=='undefined')module.exports={ScientificCivilization,ECO_RULES,radiativeFlux,thermalStep,initialTemperature};
