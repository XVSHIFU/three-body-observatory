/* Deterministic civilization narrative driven by the observed environment.
 * A massless observer planet does not change the three-star experiment.
 * Story years are explicitly fictional: 1000 story years = 1 simulation unit.
 */
const StoryAPI=typeof module!=='undefined'?require('./narrative-engine.js'):{NarrativeEngine,STORY_NAMES,storyHash};
const CIV_RULES=Object.freeze({version:1,yearsPerUnit:1000,birthDuration:.05,low:-100,high:200,stableLow:-55,stableHigh:70,flyingTemp:-70,flyingDistance:2,overhead:.3,tear:.21,collision:.2,escape:80,luminosity:[1.5,.5,.1],distanceScale:7});
function eraNarrative(c){
 if(c.era==='恒纪元')return '恒纪元到来，地表重新容许复苏与建设；没有人知道这段安宁会持续多久。';
 if(c.era.includes('凌空'))return c.era+'：恒星逼近，强光覆盖地表，阴影成为最后的庇护。';
 if(c.era.includes('飞星'))return c.era+'：太阳退成遥远的光点，地表持续冷却，漫长的寒夜正在降临。';
 return c.temperature< -50?'乱纪元降临，严寒迫使地表活动收缩，地下庇护所等待下一次转暖。':'乱纪元降临，日照失去稳定节律，文明必须在复苏与避难之间寻找生机。';
}
function ruinNarrative(c){
 if(c.cause.includes('撕裂'))return '引力灾变撕开了文明赖以生存的世界，地下庇护所也未能幸免。';
 if(c.cause.includes('相撞'))return '恒星系统发生灾变，最后的观测记录停在了异常天光之中。';
 if(c.cause.includes('逃逸'))return '行星远离了熟悉的星空，文明的信号消失在深空。';
 return c.temperature<0?'寒冷越过生存极限，复苏再未发生；城市与未完成的星图一同封入冰层。':'酷热越过生存极限，避难所失去了庇护作用，只留下无声的城市遗迹。';
}
function civilizationClimate(distances,starDistances,rules=CIV_RULES){
 const flux=distances.reduce((s,d,i)=>s+1361*rules.luminosity[i]/(Math.max(.01,d)*1e12/rules.distanceScale/1.496e11)**2,0);
 const base=(flux*.7/(4*5.67e-8))**.25-273.15;
 const albedo=.3+.3*Math.min(1,Math.max(0,-base/20));
 const temperature=(flux*(1-albedo)/(4*5.67e-8))**.25-273.15;
 const overhead=distances.filter(d=>d<rules.overhead).length;
 const flying=temperature<rules.flyingTemp?distances.filter(d=>d>rules.flyingDistance).length:0;
 const era=overhead?['','巨日凌空','双日凌空','三日凌空'][overhead]:flying?['','飞星','双飞星','三飞星'][flying]:temperature>=rules.stableLow&&temperature<=rules.stableHigh?'恒纪元':'乱纪元';
 const near=distances.indexOf(Math.min(...distances));
 let cause='',terminal=false;
 if(distances[near]<rules.tear){cause='大撕裂（恒星 '+['α','β','γ'][near]+'）';terminal=true;}
 else if(distances[near]<rules.collision){cause='行星与恒星 '+['α','β','γ'][near]+' 相撞';terminal=true;}
 else if(starDistances.some(d=>d<rules.collision)){const pair=starDistances.findIndex(d=>d<rules.collision);cause='恒星相撞（'+['α 与 β','α 与 γ','β 与 γ'][pair]+'，触发叙事距离阈值）';terminal=true;}
 else if(temperature<rules.low)cause=flying?era+'（低温）':'低温';
 else if(temperature>rules.high)cause=overhead?era+'（高温）':'高温';
 return {temperature,flux,era,bodyState:temperature>=-50&&temperature<=70?'浸泡':'脱水',cause,terminal,planetDistances:[...distances],starDistances:[...starDistances]};
}
class Civilization {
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
 accel(p,stars,m){let a=[0,0,0];for(let i=0;i<3;i++){const d=p.map((x,k)=>stars[i*3+k]-x),r=Math.hypot(...d);for(let k=0;k<3;k++)a[k]+=m[i]*d[k]/Math.max(r,.01)**3;}return a;}
 advance(oldStars,sim){
  if(this.terminal)return;
  const h=sim.h,a=this.accel(this.p,oldStars,sim.m),next=this.p.map((x,k)=>x+h*this.v[k]+.5*h*h*a[k]);
  const an=this.accel(next,sim.p,sim.m),v=this.v.map((x,k)=>x+.5*h*(a[k]+an[k]));
  if([...next,...v].some(x=>!Number.isFinite(x))){this.terminal=true;this.emit(sim.t,'文明观察暂停：行星数值异常；未判定文明毁灭。','observation');return;}
  this.p=next;this.v=v;this.observe(sim);
 }
 emit(t,text,kind,meta={}){const entry={t,year:t*this.rules.yearsPerUnit,text,kind,id:++this.eventSerial,...meta};this.logs.unshift(entry);this.logs.length=Math.min(this.logs.length,120);this.outbox.push(entry);}
 drainEvents(){const events=this.outbox;this.outbox=[];return events;}
 observe(sim){
  const dt=Math.max(0,sim.t-this.lastT);this.lastT=sim.t;this.t=sim.t;
  const distances=[0,1,2].map(i=>Math.hypot(...this.p.map((x,k)=>x-sim.p[i*3+k])));
  const pairs=[[0,1],[0,2],[1,2]].map(([i,j])=>Math.hypot(...[0,1,2].map(k=>sim.p[i*3+k]-sim.p[j*3+k])));
  const c=civilizationClimate(distances,pairs,this.rules);this.climate=c;
  // Distance from an arbitrary origin is not a death or escape criterion.
  this.updateLife(c,sim.t,dt,sim);
 }
 updateLife(c,t,dt,sim=null){
  this.t=t;this.climate=c;
  if(c.era!==this.lastEra){this.emit(t,eraNarrative(c),'era');this.lastEra=c.era;}
  if(c.cause){
   this.suitable=0;
   if(this.alive){const record={number:this.number,start:this.born,end:t,lifespan:(t-this.born)*this.rules.yearsPerUnit,cause:c.cause};this.records.unshift(record);this.records.length=Math.min(this.records.length,100);this.lastDeath=record;
    const stage=StoryAPI.STORY_NAMES[this.story.stage]||'复苏初期';this.narrative.jobs=[];
    this.emit(t,`第${this.number}号文明毁灭于${c.cause}，存活${record.lifespan.toFixed(1)}叙事年，止步于${stage}。${ruinNarrative(c)}`,'death');this.number++;this.alive=false;
   }
   if(c.terminal&&!this.terminal){this.terminal=true;this.emit(t,c.cause+'；本轮文明叙事终止，恒星演算继续。可生成新世界或重演当前初值。','terminal');}
  }else if(!this.terminal&&!this.alive){this.suitable+=dt;if(this.suitable+1e-12>=this.rules.birthDuration){this.alive=true;this.born=t;this.suitable=0;this.story={growth:0,stage:0,body:c.bodyState,lastEvent:t};this.narrative=new StoryAPI.NarrativeEngine(this.narrativeSeed,this.number,t);this.emit(t,`第${this.number}号文明建立。`+(c.bodyState==='脱水'?'居民仍需以脱水休眠度过恶劣环境，庇护所保存着最初的知识与复苏的希望。':this.number>1?'后来者在遗迹旁点燃火光，开始记录属于自己的天空。':'第一批复苏者走出庇护所，在尚可生存的地表点燃火光。'),'birth');}}
  else if(!this.terminal&&this.alive){
   const s=this.story;
   if(c.era==='恒纪元'&&c.bodyState==='浸泡')s.growth+=dt*this.rules.yearsPerUnit;
   if(s.body!==c.bodyState&&(t-s.lastEvent)*this.rules.yearsPerUnit>=50){
    this.emit(t,`第${this.number}号文明：`+(c.bodyState==='脱水'?'地表已不适宜活动，居民脱水休眠，守护者封闭庇护所，等待复苏的时机。':'环境重新容许浸泡复苏，庇护所开启，幸存者修补聚落并续写中断的观测记录。'),'observation');s.body=c.bodyState;s.lastEvent=t;
   }
   this.narrative.advance(this,t,sim);
  }
 }
 snapshot(){return {observationVersion:2,narrativeSeed:this.narrativeSeed,eventSerial:this.eventSerial,narrative:this.narrative.snapshot(),rules:this.rules,planet:{p:[...this.p],v:[...this.v]},t:this.t,number:this.number,alive:this.alive,born:this.born,terminal:this.terminal,climate:this.climate,lastDeath:this.lastDeath,logs:this.logs,records:this.records,lifespan:this.alive?(this.t-this.born)*this.rules.yearsPerUnit:0,suitable:this.suitable,lastT:this.lastT,lastEra:this.lastEra,story:{...this.story},stageName:StoryAPI.STORY_NAMES[this.story.stage]||'复苏初期'};}
 static restore(data,sim,{recoverEscape=false}={}){
  const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e12,text=x=>typeof x==='string'&&x.length<=500;
  const record=r=>r&&Number.isSafeInteger(r.number)&&r.number>0&&[r.start,r.end,r.lifespan].every(finite)&&r.end>=r.start&&r.lifespan>=0&&text(r.cause);
  if(!data||JSON.stringify(data.rules)!==JSON.stringify({...CIV_RULES,luminosity:[...CIV_RULES.luminosity]})||!Number.isSafeInteger(data.number)||data.number<1||![data.t,data.born,data.suitable,data.lastT].every(finite)||data.t<0||data.t>sim.t||data.born>data.t||data.suitable<0||data.suitable>CIV_RULES.birthDuration||data.lastT!==data.t||(!data.terminal&&data.t!==sim.t)||typeof data.alive!=='boolean'||typeof data.terminal!=='boolean'||!text(data.lastEra)||!Array.isArray(data.logs)||data.logs.length>120||data.logs.some(e=>!finite(e.t)||!finite(e.year)||!text(e.text)||!['observation','era','birth','death','terminal','civilization','astronomy'].includes(e.kind))||!Array.isArray(data.records)||data.records.length>100||data.records.some(r=>!record(r))||(data.lastDeath!==null&&!record(data.lastDeath))||!data.climate||!finite(data.climate.temperature)||!finite(data.climate.flux)||!text(data.climate.era)||!text(data.climate.bodyState)||!text(data.climate.cause)||typeof data.climate.terminal!=='boolean')throw Error('文明检查点不完整或规则版本不兼容。');
  if(!data.planet||['p','v'].some(k=>!Array.isArray(data.planet[k])||data.planet[k].length!==3||data.planet[k].some(x=>!finite(x)||Math.abs(x)>1e6)))throw Error('行星检查点无效。');
  const c=Object.create(Civilization.prototype);
  for(const key of ['rules','t','number','alive','born','terminal','climate','lastDeath','logs','records','suitable','lastT','lastEra'])c[key]=structuredClone(data[key]);
  if(data.story!==undefined){const s=data.story;if(!s||!finite(s.growth)||s.growth<0||!Number.isInteger(s.stage)||s.stage<0||s.stage>8||!['','浸泡','脱水'].includes(s.body)||!finite(s.lastEvent)||s.lastEvent<0||s.lastEvent>data.t)throw Error('文明叙事进度无效。');c.story={growth:s.growth,stage:s.stage,body:s.body,lastEvent:s.lastEvent};}
  else c.story={growth:0,stage:0,body:data.climate.bodyState,lastEvent:data.t};
  c.p=[...data.planet.p];c.v=[...data.planet.v];
  c.eventSerial=Number.isSafeInteger(data.eventSerial)&&data.eventSerial>=0?data.eventSerial:0;c.outbox=[];
  c.narrativeSeed=Number.isInteger(data.narrativeSeed)?data.narrativeSeed:StoryAPI.storyHash(JSON.stringify([sim.m,sim.p,data.born,data.number]));
  c.narrative=data.narrative?StoryAPI.NarrativeEngine.restore(data.narrative,data.t):new StoryAPI.NarrativeEngine(c.narrativeSeed,c.number,data.t,c.story.stage);
  if(data.narrative&&c.alive&&!c.terminal&&c.narrative.nextTick!==Math.floor((data.t+1e-10)/.05)+1)throw Error('文明随机时钟与检查点时间不一致。');
  if(recoverEscape&&data.terminal&&data.climate.cause==='天体逃逸'&&data.observationVersion!==2){
   if(Math.abs(sim.t-data.t)>sim.h*.1)throw Error('恢复逃逸误判需要对齐恒星与行星时间。');
   const record=c.records.find(r=>r.cause==='天体逃逸'&&Math.abs(r.end-data.t)<1e-8);
   if(record){c.number=record.number;c.born=record.start;c.alive=true;c.records=c.records.filter(r=>r!==record);c.lastDeath=c.records[0]||null;}
   c.terminal=false;
   for(const e of c.logs)if(['death','terminal'].includes(e.kind)&&e.text.includes('天体逃逸')&&Math.abs(e.t-data.t)<1e-8)e.superseded=true;
   c.narrative=new StoryAPI.NarrativeEngine(c.narrativeSeed,c.number,data.t,c.story.stage);
   const distances=[0,1,2].map(i=>Math.hypot(...c.p.map((x,k)=>x-sim.p[i*3+k]))),pairs=[[0,1],[0,2],[1,2]].map(([i,j])=>Math.hypot(...[0,1,2].map(k=>sim.p[i*3+k]-sim.p[j*3+k])));
   c.climate=civilizationClimate(distances,pairs,c.rules);c.lastEra=c.climate.era;
   c.emit(c.t,'记录更正：旧版把越过观测边界误记为文明毁灭。该记录已撤销判定，恒星与行星从此刻重新接续；此前历史保留。','observation',{eventId:'escape_correction'});
  }
  if(!data.narrative&&!c.terminal)c.emit(c.t,'文明纪事已接续新的随机事件规则。从当前时刻开始记录，过去的空白不作追补。','observation',{eventId:'narrative_upgrade'});
  return c;
 }
}
if(typeof module!=='undefined')module.exports={Civilization,civilizationClimate,CIV_RULES};
