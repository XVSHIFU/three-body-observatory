const StoryAPI=typeof module!=='undefined'?require('./narrative-engine.js'):{NarrativeEngine,STORY_NAMES,storyHash};
const CIV_RULES=Object.freeze({version:1,yearsPerUnit:1000,birthDuration:.075,luminosity:[1.5,.5,.1]});
class StoryState {
 constructor(sim,source,center=true){
  this.rules={...CIV_RULES,luminosity:[...CIV_RULES.luminosity]};
  this.p=[...(source.observer?.p||[.05,-.05,0])];this.v=[...(source.observer?.v||[0,0,0])];
  if(center){let M=source.m.reduce((a,b)=>a+b,0);for(let k=0;k<3;k++){this.p[k]-=source.m.reduce((s,m,i)=>s+m*source.p[i*3+k],0)/M;this.v[k]-=source.m.reduce((s,m,i)=>s+m*source.v[i*3+k],0)/M;}}
  if(source.civilization?.planet){const planet=source.civilization.planet;for(const key of ['p','v']){if(!Array.isArray(planet[key])||planet[key].length!==3||planet[key].some(x=>!Number.isFinite(x)||Math.abs(x)>1e6))throw Error('文明行星存档包含无效坐标或速度。');this[key]=[...planet[key]];}}
  this.eventSerial=0;this.outbox=[];this.narrativeSeed=Number.isInteger(source.seed)?source.seed:StoryAPI.storyHash(JSON.stringify([source.m,source.p,source.v,source.observer]));this.narrative=new StoryAPI.NarrativeEngine(this.narrativeSeed,1,sim.t);
  this.number=1;this.alive=false;this.born=0;this.suitable=0;this.terminal=false;this.lastDeath=null;this.logs=[];this.records=[];this.lastEra='';this.t=sim.t;this.lastT=sim.t;
  this.story={growth:0,stage:0,body:'',lastEvent:sim.t};
  this.emit(sim.t,'开始观测三体世界。等待适宜环境中的文明苏醒。','observation');this.observe(sim);
 }
 emit(t,text,kind,meta={}){const entry={t,year:t*this.rules.yearsPerUnit,text,kind,civilizationNo:this.number,id:++this.eventSerial,...meta};this.logs.unshift(entry);this.logs.length=Math.min(this.logs.length,120);this.outbox.push(entry);}
 drainEvents(){const events=this.outbox;this.outbox=[];return events;}
 observe(){}
 snapshot(){return {observationVersion:2,narrativeSeed:this.narrativeSeed,eventSerial:this.eventSerial,narrative:this.narrative.snapshot(),rules:this.rules,planet:{p:[...this.p],v:[...this.v]},t:this.t,number:this.number,alive:this.alive,born:this.born,terminal:this.terminal,climate:this.climate,lastDeath:this.lastDeath,logs:this.logs,records:this.records,lifespan:this.alive?(this.t-this.born)*this.rules.yearsPerUnit:0,suitable:this.suitable,lastT:this.lastT,lastEra:this.lastEra,story:{...this.story},stageName:StoryAPI.STORY_NAMES[this.story.stage]||'复苏初期'};}
 static restore(data,sim){
  const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e12,text=x=>typeof x==='string'&&x.length<=500;
  const record=r=>r&&Number.isSafeInteger(r.number)&&r.number>0&&[r.start,r.end,r.lifespan].every(finite)&&r.end>=r.start&&r.lifespan>=0&&text(r.cause);
  if(!data?.story||!data?.narrative||!Number.isSafeInteger(data?.eventSerial)||!Number.isInteger(data?.narrativeSeed)||JSON.stringify(data.rules)!==JSON.stringify({...CIV_RULES,luminosity:[...CIV_RULES.luminosity]})||!Number.isSafeInteger(data.number)||data.number<1||![data.t,data.born,data.suitable,data.lastT].every(finite)||data.t<0||data.t>sim.t||data.born>data.t||data.suitable<0||data.suitable>CIV_RULES.birthDuration||data.lastT!==data.t||(!data.terminal&&data.t!==sim.t)||typeof data.alive!=='boolean'||typeof data.terminal!=='boolean'||!text(data.lastEra)||!Array.isArray(data.logs)||data.logs.length>120||data.logs.some(e=>!finite(e.t)||!finite(e.year)||!text(e.text)||!['observation','era','birth','death','terminal','civilization','astronomy'].includes(e.kind))||!Array.isArray(data.records)||data.records.length>100||data.records.some(r=>!record(r))||(data.lastDeath!==null&&!record(data.lastDeath))||!data.climate||!finite(data.climate.temperature)||!finite(data.climate.flux)||!text(data.climate.era)||!text(data.climate.bodyState)||!text(data.climate.cause)||typeof data.climate.terminal!=='boolean')throw Error('文明检查点不完整或规则版本不兼容。');
  if(!data.planet||['p','v'].some(k=>!Array.isArray(data.planet[k])||data.planet[k].length!==3||data.planet[k].some(x=>!finite(x)||Math.abs(x)>1e6)))throw Error('行星检查点无效。');
  const c=Object.create(StoryState.prototype);
  for(const key of ['rules','t','number','alive','born','terminal','climate','lastDeath','logs','records','suitable','lastT','lastEra'])c[key]=structuredClone(data[key]);
  if(data.story!==undefined){const s=data.story;if(!s||!finite(s.growth)||s.growth<0||!Number.isInteger(s.stage)||s.stage<0||s.stage>8||!['','浸泡','脱水'].includes(s.body)||!finite(s.lastEvent)||s.lastEvent<0||s.lastEvent>data.t)throw Error('文明叙事进度无效。');c.story={growth:s.growth,stage:s.stage,body:s.body,lastEvent:s.lastEvent};}
  else c.story={growth:0,stage:0,body:data.climate.bodyState,lastEvent:data.t};
  c.p=[...data.planet.p];c.v=[...data.planet.v];
  c.eventSerial=Number.isSafeInteger(data.eventSerial)&&data.eventSerial>=0?data.eventSerial:0;c.outbox=[];
  c.narrativeSeed=Number.isInteger(data.narrativeSeed)?data.narrativeSeed:StoryAPI.storyHash(JSON.stringify([sim.m,sim.p,data.born,data.number]));
  c.narrative=data.narrative?StoryAPI.NarrativeEngine.restore(data.narrative,data.t):new StoryAPI.NarrativeEngine(c.narrativeSeed,c.number,data.t,c.story.stage);
  if(data.narrative&&c.alive&&!c.terminal&&c.narrative.nextTick!==Math.floor((data.t+1e-10)/.05)+1)throw Error('文明随机时钟与检查点时间不一致。');
  return c;
 }
}
if(typeof module!=='undefined')module.exports={StoryState,CIV_RULES};
