// Literary world history. Novel-inspired state transitions, not an alien
// biology prediction. Ordinary dormancy and an era label never kill a society.
const PersistentCivBase=typeof module!=='undefined'?require('./climate.js'):{ClimateCivilization,ECO_RULES};
const PersistentStory=typeof module!=='undefined'?require('./narrative-engine.js'):{NarrativeEngine,storyHash};
const PersistentEngineering=typeof module!=='undefined'?require('./late-engineering.js'):{LateEngineering};
// 120 C is the start of cumulative fictional refuge damage, not an immediate
// death temperature or a threshold specified by the novel.
const HISTORY_RULES=Object.freeze({...PersistentCivBase.ECO_RULES,high:120,heatCapacity:5e6});
// Fictional dehydrated biology: cold storage is inexpensive, not immortal.
// These are authored survival parameters, not temperatures stated by the novel.
const NARRATIVE_HISTORY_RULES=Object.freeze({...HISTORY_RULES,low:-180,dormancyConsumption:.0002});
const persistentRules=sim=>({...NARRATIVE_HISTORY_RULES,luminosity:[...sim.luminosity]});
const CivilHistory=typeof module!=='undefined'?require('./observations.js'):{Almanac,civilizationPreference};
class Civilization extends PersistentCivBase.ClimateCivilization {
 constructor(sim,source,center=true){
  super(sim,source,center);
  this.rules=persistentRules(sim);
   this.schools=source.schools===true;this.almanac=new CivilHistory.Almanac();
  this.history={version:1,rng:PersistentStory.storyHash(`${this.narrativeSeed}/world-history-v4`),biosphere:100,recovery:null,reborn:false};
  this.logs=[];this.outbox=[];this.eventSerial=0;this.lastEra='';
  this.emit(sim.t,'同一片天空下，文明将经历各自的兴亡。脱水是等待，不是终结；新的文明只能从幸存者或漫长的生命恢复中出现。','observation',{eventId:'persistent_world'});this.observe(sim);
 }
 random(){this.history.rng=(this.history.rng+0x6D2B79F5)>>>0;let t=this.history.rng;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;}
 observe(sim){
  if(this.terminal&&this.history){
   this.t=this.lastT=sim.t;this.p=[...sim.planet.p];this.v=[...sim.planet.v];this.eraObserver.observe(sim.t,this.climate.flux);this.engineering.nextTick=Math.floor((sim.t+1e-10)/.05)+1;
   if(sim.event?.type==='stellar-contact'&&this.eco.phase!=='模型边界'){this.eco.phase='模型边界';this.emit(sim.t,'恒星进入物理接触区间，后续合并与流体过程超出模型，演算暂停。没有将接触记作三颗恒星全部毁灭。','observation',{eventId:'stellar_model_boundary'});}return;
  }
  super.observe(sim);
  if(this.almanac&&this.history){
    if(this.schools)this.preference=CivilHistory.civilizationPreference(this.narrativeSeed,this.number);
    this.almanac.tick(this);
  }
 }
 updateLife(c,t,dt,sim=null){
  if(!this.history){this.climate=c;return;}
  this.t=t;this.climate=c;const e=this.eco,h=this.history,years=dt*1000;this.engineering.advance(this,t);
  if(c.era!==this.lastEra){this.emit(t,c.era==='观测中'?'星表展开，观测者开始记录日照的变化。':c.era==='乱纪元'?'乱纪元到来。日照失去适宜而稳定的节律，下一次安宁仍无从确定。':c.bodyState==='浸泡'?'恒纪元到来。地表暂时容许复苏与建设，谁也不知道这段安宁会持续多久。':'恒纪元到来，日照渐趋平稳；地表仍需等待温度恢复。','era',{eventId:'world_era'});this.lastEra=c.era;}
  if(c.terminal&&!this.terminal){
   this.endSociety(t,c.cause,true);this.terminal=true;e.extinct=true;e.phase='行星历史封存';h.recovery=null;h.biosphere=0;
   this.emit(t,`${c.cause}。行星地表历史封存；三星演算继续，忽略无法解析的行星残余物，不生成替代行星。`,'terminal',{eventId:'planet_end'});
   sim?.retirePlanet(c.cause);if(sim){this.p=[...sim.planet.p];this.v=[...sim.planet.v];}return;
  }
  if(this.terminal)return;
  const astroTick=Math.floor((t+1e-10)/.05);if(sim&&astroTick>e.lastAstronomyTick){if(!this.alive)this.narrative.astronomy(this,sim,t);e.lastAstronomyTick=astroTick;}
  // Near-surface survivors and deep biological refugia are distinct. This
  // reserve is fictional; sterilization is not inferred from a single hot frame.
  if(c.temperature>450)h.biosphere=Math.max(0,h.biosphere-years*(c.temperature-450)/10000);
  if(e.extinct){this.recoverLife(c,t,years);return;}
  const benefits=this.engineering.benefits(),stats=this.narrative.stats;
  const severity=Math.max(0,(this.rules.low-c.temperature)/100,(c.temperature-this.rules.high)/160),sleeping=c.bodyState==='脱水';
  if(severity>0){
   const damage=years*severity*(.08+.24*(1-stats.shelter/100))*(1.25-.7*stats.resources/100)*benefits.protection;
   e.damage+=damage;e.health=Math.max(0,e.health-damage);
   stats.resources=Math.max(0,stats.resources-years*severity*(.08+.12*(1-stats.shelter/100)));stats.shelter=Math.max(0,stats.shelter-years*severity*.012);
   this.changePhase(this.alive?'地下避难':'遗迹期',t,this.alive?`第${this.number}号文明遭遇持续${c.temperature<0?'严寒':'酷热'}。干仓与地下设施正在承受损伤，复苏能力逐渐减少。`:null);this.suitable=0;
  }else if(sleeping){
   stats.resources=Math.max(0,Math.min(100,stats.resources-years*(this.rules.dormancyConsumption??.002)*benefits.dormancy+years*benefits.production/1000));
   if(stats.resources===0)e.health=Math.max(0,e.health-years*.008);
   this.changePhase(this.alive?'休眠守望':e.collapsed?'遗迹期':'等待复苏',t,this.alive?`第${this.number}号文明封闭干仓，进入脱水守望。只要复苏群体仍能维系，这段等待就属于同一轮历史。`:null);this.suitable=0;
  }else{
   e.health=Math.min(100,e.health+years*(e.collapsed?.025:.06));e.damage=Math.max(0,e.damage-years*.03);stats.resources=Math.min(100,stats.resources+years*(.012+benefits.production/1000));
   if(this.alive)this.changePhase('地表建设',t,`第${this.number}号文明重新浸泡。干仓名册被展开，幸存者继续自己的历法。`);
  }
  // Continuity is descriptive in this model: it follows survival damage, never elapsed
  // chaos/dormancy time. Health <= 20 is an explicit gameplay approximation.
  e.continuity.value=e.health;e.continuity.warned=e.health<40;
  if(this.alive&&e.health<=20)this.endSociety(t,severity?(c.temperature<0?'严寒摧毁复苏与协作体系':'酷热摧毁复苏与协作体系'):'干仓储备耗尽后的群体衰亡');
  if(e.health<=.01){
   this.endSociety(t,'文明群体失去复苏能力');e.extinct=true;e.collapsed=false;e.phase='遗迹世界';this.suitable=0;
   h.recovery={progress:0,required:20000*50**this.random(),stage:0,started:t};
   this.emit(t,'能够复苏的文明群体已消亡。深层生命是否能延续，要由后续环境检验；世界进入漫长的生命恢复期。','death',{eventId:'life_recovery_begin'});return;
  }
  if(!this.alive){
   // A calm era label is not essential: actual conditions may support rebuilding
   // within a variable sky. Require a continuous livable period, not one frame.
   if(!severity&&!sleeping&&e.health>=35)this.suitable+=dt;else this.suitable=0;
   if(this.suitable+1e-12>=this.rules.birthDuration){
    const memory=e.memory,old={...stats},projects=[...this.narrative.projects];
    this.alive=true;this.born=t;this.suitable=0;e.hasSettled=true;e.collapsed=false;
    this.narrative=new PersistentStory.NarrativeEngine(this.narrativeSeed,this.number,t);
    this.narrative.stats={knowledge:memory?Math.max(2,old.knowledge*benefits.inheritance):old.knowledge,resources:old.resources,cohesion:memory?Math.max(15,old.cohesion*.65):old.cohesion,shelter:old.shelter};
    if(memory)this.narrative.projects=projects.filter(p=>p==='archive'||p==='observatory');
    this.story={growth:0,stage:memory?Math.max(0,memory.stage-2):0,body:c.bodyState,lastEvent:t};e.phase=memory?'遗迹重建':'地表建设';
    this.emit(t,`第${this.number}号文明建立。`+(h.reborn?'漫长恢复中出现的后来者，开始为这片天空命名。遗迹不等于他们已掌握前代知识。':memory?`第${memory.number}号文明的幸存者重新形成聚落，部分档案成为重建的起点。`:'第一批共同生活的复苏者开始记录星空。'),'birth',{eventId:h.reborn?'evolution_settlement':memory?'survivor_rebuild':'settlement'});h.reborn=false;
   }return;
  }
  if(!sleeping&&!severity)this.story.growth+=years;this.story.body=c.bodyState;this.narrative.advance(this,t,sim);
 }
 recoverLife(c,t,years){
  const h=this.history,r=h.recovery,e=this.eco;
  if(h.biosphere<=0){if(r){h.recovery=null;this.emit(t,'连续高温耗尽了模型中的深层生命余量。此后仅记录无生命行星与恒星运动，不再安排文明重生。','death',{eventId:'sterile_world'});}e.phase='遗迹世界';return;}
  if(!r){e.phase='遗迹世界';return;}
  // No forced respawn date. Only accumulated livable conditions advance this
  // highly compressed fictional evolutionary clock; new disasters erase work.
  if(c.temperature>=-30&&c.temperature<=60)r.progress=Math.min(r.required,r.progress+years*h.biosphere/100);
  else if(c.temperature<-100||c.temperature>200)r.progress=Math.max(0,r.progress-years*2);
  const stage=r.progress>=r.required*.65?2:r.progress>=r.required*.2?1:0;
  if(stage>r.stage){r.stage=stage;this.emit(t,stage===1?'遗迹之外，深层生命开始重新扩展。此前城市的兴亡仍沉默在岩层里。':'新的生态群落逐渐形成。生命恢复不等于文明已经诞生，漫长的演化仍在继续。','observation',{eventId:stage===1?'ecology_return':'complex_life_return'});}
  e.phase='遗迹世界';
  if(r.progress+1e-8>=r.required){
   h.recovery=null;h.reborn=true;e.extinct=false;e.collapsed=false;e.health=55;e.damage=0;e.memory=null;e.phase='等待复苏';this.suitable=0;
   this.narrative=new PersistentStory.NarrativeEngine(this.narrativeSeed,this.number,t);this.engineering=new PersistentEngineering.LateEngineering(this.narrativeSeed,t);this.story={growth:0,stage:0,body:c.bodyState,lastEvent:t};
   this.emit(t,'生命恢复中出现了能够协作与休眠的新群体。它们尚未建立文明，也没有自动继承旧城市的技术。','observation',{eventId:'new_survivors'});
  }
 }
 snapshot(){return {...super.snapshot(),rules:this.rules,historyPolicy:'observatory-history/v1',history:structuredClone(this.history),schools:this.schools,almanac:structuredClone(this.almanac)};}
 static restore(data,sim){
  const h=data?.history,r=h?.recovery,finite=x=>Number.isFinite(x)&&x>=0;
  const rules=persistentRules(sim);
  if(data?.historyPolicy!=='observatory-history/v1'||sim.historyPolicy!=='observatory-history/v1'||JSON.stringify(data.rules)!==JSON.stringify(rules)||h?.version!==1||!Number.isInteger(h.rng)||h.rng<0||h.rng>0xffffffff||!finite(h.biosphere)||h.biosphere>100||typeof h.reborn!=='boolean'||r!==null&&(!r||!finite(r.progress)||!finite(r.required)||r.required<20000||r.required>1000000||r.progress>r.required||!Number.isInteger(r.stage)||r.stage<0||r.stage>2||!finite(r.started)||r.started>data.t||!data.eco.extinct||data.terminal))throw Error('持续世界历史存档无效。');
  if(Boolean(sim.retiredPlanet)!==data.terminal)throw Error('行星状态与世界历史不一致。');
  const legacy={...data,rules:{...PersistentCivBase.ECO_RULES,luminosity:[...sim.luminosity]}};
  const c=PersistentCivBase.ClimateCivilization.restore(legacy,sim);Object.setPrototypeOf(c,Civilization.prototype);c.rules=rules;c.history=structuredClone(h);c.schools=data.schools===true;
  c.almanac=CivilHistory.Almanac.restore(data.almanac);if(c.schools)c.preference=CivilHistory.civilizationPreference(c.narrativeSeed,c.number);return c;
 }
}
if(typeof module!=='undefined')module.exports={Civilization,HISTORY_RULES};
