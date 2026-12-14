const StoryCatalog=typeof module!=='undefined'?require('./narrative-events.js').NARRATIVE_EVENTS:NARRATIVE_EVENTS;
const STORY_NAMES=['复苏初期','聚落时代','城邦时代','观星时代','传承时代','工艺时代','研究时代','探空时代','远望时代'];
const storyHash=text=>{let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const storyFavored=typeof module!=='undefined'?require('./observations.js').preferredGroup:preferredGroup;
class NarrativeEngine{
 constructor(seed,number,t,stage=0){
  this.seed=seed>>>0;this.rng=storyHash(`${seed}/${number}/story-v1`);this.nextTick=Math.floor((t+1e-10)/.05)+1;
  this.stats={knowledge:Math.min(95,6+stage*11+this.random()*8),resources:40+this.random()*25,cohesion:40+this.random()*30,shelter:25+this.random()*25};
  this.projects=[];this.jobs=[];this.last={};this.variants={};this.recent=[];this.flags={};this.host=-1;this.awayTicks=0;this.away=false;
 }
 random(){this.rng=(this.rng+0x6D2B79F5)>>>0;let t=this.rng;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;}
 pick(items,weight=x=>x.weight||1){let value=this.random()*items.reduce((sum,e)=>sum+weight(e),0);for(const e of items){value-=weight(e);if(value<=0)return e;}return items[items.length-1];}
 effects(effects){for(const [key,value]of Object.entries(effects||{}))this.stats[key]=Math.max(0,Math.min(100,this.stats[key]+value));}
 eligible(e,c,year,follow=false){
  if(!follow&&(e.followOnly||e.once&&e.id in this.last||year-(this.last[e.id]??-1e20)<e.cooldown||this.jobs.some(j=>j.group===e.group)))return false;
  const sleeping=c.climate.bodyState==='脱水';if(e.sleepOnly?!sleeping:sleeping)return false;
  if(e.minStage!==undefined&&c.story.stage<e.minStage||e.minKnowledge!==undefined&&this.stats.knowledge<e.minKnowledge)return false;
  if(e.maxStage!==undefined&&c.story.stage>e.maxStage||e.minResources!==undefined&&this.stats.resources<e.minResources)return false;
  // Literary episodes must fit the observed sky and available technology.
  if(e.chaotic&&c.climate.era!=='乱纪元'||e.sky&&!(e.sky.includes(c.climate.sky??c.climate.era)))return false;
  if(e.facility&&(!c.engineering||c.engineering.capacity(e.facility)<.35))return false;
  if(e.project&&!this.projects.includes(e.project)||e.notProject&&this.projects.includes(e.notProject))return false;
  if(e.stable&&c.climate.era!=='恒纪元'||e.hot&&c.climate.temperature<45||e.cold&&c.climate.temperature>0||e.away&&!this.away||e.hasPredecessor&&c.number<2)return false;
  if(e.lowResource&&this.stats.resources>40||e.lowCohesion&&this.stats.cohesion>45)return false;
  if(e.follow&&this.stats.resources<18||e.id==='shelter_neglect'&&this.stats.shelter<35||e.id==='shelter_restore'&&this.stats.shelter>70)return false;
  return true;
 }
 execute(e,c,t,weighted=false){
  const year=t*1000,result=e.outcomes?this.pick(e.outcomes,o=>o.weight*(o.addProject?.45+(this.stats.knowledge+this.stats.resources+this.stats.cohesion)/250:1)):e,texts=result.texts;
  const choices=texts.map((text,index)=>({text,index})).filter(v=>texts.length===1||v.index!==this.variants[e.id]);
  const selected=this.pick(choices);this.variants[e.id]=selected.index;
  const prior=c.schools&&weighted?{...this.stats}:null;
  this.effects(result.effects);if(result.addProject&&!this.projects.includes(result.addProject))this.projects.push(result.addProject);
  this.last[e.id]=year;this.recent.push(e.group);if(this.recent.length>5)this.recent.shift();
  const priority=weighted&&c.schools&&storyFavored(c.preference,e.group);
  const changes=prior?Object.fromEntries(Object.keys(prior).map(k=>[k,this.stats[k]-prior[k]]).filter(([,v])=>v!==0)):{};
  const decision=prior?{school:c.preference,weight:priority?2.2:1,group:e.group,changes,project:result.addProject||null}:null;
  c.emit(t,`第${c.number}号文明：${selected.text}`,'civilization',{eventId:e.id,outcome:e.outcomes?e.outcomes.indexOf(result):0,...(decision?{decision}:{})});
  if(e.follow)this.jobs.push({id:e.follow,group:e.group,due:this.nextTick+4+Math.floor(this.random()*29)});
 }
 astronomy(c,sim,t){
  if(!sim)return;
  const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),len=a=>Math.hypot(...a);
  const positions=[0,1,2].map(i=>[...sim.p.slice(i*3,i*3+3)]),velocities=[0,1,2].map(i=>[...sim.v.slice(i*3,i*3+3)]);
  const host=c.climate.planetDistances.indexOf(Math.min(...c.climate.planetDistances)),others=[0,1,2].filter(i=>i!==host),M=sim.m[others[0]]+sim.m[others[1]],total=M+sim.m[host];
  const center=key=>[0,1,2].map(k=>others.reduce((s,i)=>s+sim.m[i]*key[i][k],0)/M);
  const r=sub(positions[host],center(positions)),v=sub(velocities[host],center(velocities)),pr=sub(c.p,positions[host]),pv=sub(c.v,velocities[host]);
  const pairR=sub(positions[others[0]],positions[others[1]]),pairV=sub(velocities[others[0]],velocities[others[1]]);
  const escaping=!sim.confinement&&len(r)>10*len(pairR)&&dot(r,v)>0&&dot(v,v)/2-total/len(r)>0&&dot(pairV,pairV)/2-M/len(pairR)<0&&dot(pv,pv)/2-sim.m[host]/len(pr)<0;
  if(host!==this.host){this.host=host;this.awayTicks=0;}
  this.awayTicks=escaping?this.awayTicks+1:0;this.away=this.awayTicks>=20;
  const key='departed_'+host;if(this.away&&!this.flags[key]){this.flags[key]=true;c.emit(t,`连续观测显示：恒星 ${['α','β','γ'][host]} 正与其余双星远离，三体星仍与它保持引力束缚。新的绕行关系正在延续。`,'astronomy',{eventId:key});}
  if(len(c.p)>80&&!this.flags.range){this.flags.range=true;c.emit(t,'三体星已经越过原观测区域，演算继续追踪。远离原点本身不代表文明灭亡。','astronomy',{eventId:'range_crossing'});}
 }
 advance(c,t,sim){
  if(!c.alive||c.terminal)return;
  const until=Math.floor((t+1e-10)/.05);
  while(this.nextTick<=until){
   const tick=this.nextTick++,at=tick*.05,year=tick*50;
   this.astronomy(c,sim,at);
   const asleep=c.climate.bodyState==='脱水';
   this.effects({resources:(asleep?-.08:.12)+(this.random()-.5)*.5,cohesion:(this.random()-.5)*.45,shelter:-.025});
   // Projects wait for revival; a catastrophe clears the queue in Civilization.
   const due=this.jobs.find(j=>j.due<=tick);
   if(due&&!asleep){const e=StoryCatalog.find(e=>e.id===due.id);this.jobs=this.jobs.filter(j=>j!==due);if(e&&this.eligible(e,c,year,true)){this.execute(e,c,at);continue;}}
   const stage=c.story.stage,thresholds=[80,220,650,1800,4500,9500,19000,38000],knowledge=[8,16,25,38,50,62,74,86];
   if(!asleep&&stage<8&&c.story.growth>=thresholds[stage]&&this.stats.knowledge>=knowledge[stage]&&this.stats.resources>20&&this.stats.cohesion>15&&this.random()<.026){
    c.story.stage++;this.effects({resources:-5,knowledge:2});
    const variant=this.random()<.5?'新的协作与工艺逐渐形成规模。仍有一些聚落选择沿用旧办法。':'几项长期尝试开始改变日常生活，新的时代名称逐渐获得认同。';
    c.emit(at,`第${c.number}号文明 · ${STORY_NAMES[c.story.stage]}。${variant}`,'civilization',{eventId:'stage_'+c.story.stage});continue;
   }
   if(!asleep&&stage>1&&this.stats.knowledge<knowledge[stage-1]-12&&this.stats.cohesion<25&&this.random()<.018){c.story.stage--;c.emit(at,`部分工艺与协作体系失去支撑，第${c.number}号文明的发展退回${STORY_NAMES[c.story.stage]}。旧档案仍可能为后来者留下机会。`,'civilization',{eventId:'regression'});continue;}
   const chance=asleep?.012:stage>=4?.027:.047;if(this.random()>chance)continue;
   const candidates=StoryCatalog.filter(e=>this.eligible(e,c,year));
   if(candidates.length)this.execute(this.pick(candidates,e=>e.weight*(c.schools&&storyFavored(c.preference,e.group)?2.2:1)*(this.recent.includes(e.group)?.28:1)),c,at,true);
  }
 }
 snapshot(){return {version:1,seed:this.seed,rng:this.rng,nextTick:this.nextTick,stats:{...this.stats},projects:[...this.projects],jobs:this.jobs.map(j=>({...j})),last:{...this.last},variants:{...this.variants},recent:[...this.recent],flags:{...this.flags},host:this.host,awayTicks:this.awayTicks,away:this.away};}
 static restore(s,t){
  const uint=x=>Number.isInteger(x)&&x>=0&&x<=0xffffffff,known=id=>StoryCatalog.some(e=>e.id===id),object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(!s||s.version!==1||!uint(s.seed)||!uint(s.rng)||!Number.isSafeInteger(s.nextTick)||s.nextTick<0||s.nextTick>Math.floor(t/.05)+3||!object(s.stats)||Object.keys(s.stats).sort().join()!=='cohesion,knowledge,resources,shelter'||Object.values(s.stats).some(v=>!Number.isFinite(v)||v<0||v>100)||!Array.isArray(s.projects)||s.projects.length>5||s.projects.some(p=>!['reservoir','observatory','archive','calendar','probe'].includes(p))||!Array.isArray(s.jobs)||s.jobs.length>new Set(StoryCatalog.filter(e=>e.followOnly).map(e=>e.group)).size||new Set(s.jobs.map(j=>j.group)).size!==s.jobs.length||s.jobs.some(j=>!StoryCatalog.some(e=>e.id===j.id&&e.followOnly&&e.group===j.group)||!Number.isSafeInteger(j.due)||j.due<0)||!object(s.last)||Object.keys(s.last).length>100||Object.entries(s.last).some(([id,v])=>!known(id)||!Number.isFinite(v)||v<0||v>t*1000+.001)||!object(s.variants)||Object.keys(s.variants).length>100||Object.entries(s.variants).some(([id,v])=>!known(id)||!Number.isInteger(v)||v<0||v>10)||!Array.isArray(s.recent)||s.recent.length>5||s.recent.some(x=>!StoryCatalog.some(e=>e.group===x))||!object(s.flags)||Object.keys(s.flags).some(k=>!['range','departed_0','departed_1','departed_2'].includes(k))||Object.values(s.flags).some(v=>v!==true)||!Number.isInteger(s.host)||s.host< -1||s.host>2||!Number.isSafeInteger(s.awayTicks)||s.awayTicks<0||typeof s.away!=='boolean')throw Error('文明随机状态无效。');
  const n=Object.create(NarrativeEngine.prototype);Object.assign(n,structuredClone(s));return n;
 }
}
if(typeof module!=='undefined')module.exports={NarrativeEngine,STORY_NAMES,storyHash};
