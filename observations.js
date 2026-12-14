// Display records are immutable samples, never restart points for the integrator.
function fluxShares(distances,luminosity) {
 const v=distances.map((d,i)=>luminosity[i]/Math.max(d*d,1e-14)),sum=v.reduce((a,b)=>a+b,0);
 return v.map(n=>n/sum);
}
function restoration(c){
 const e=c.eco,h=c.history,r=h?.recovery,temp=c.climate.temperature;
 if(c.terminal)return '行星历史已封存';
 if(e.extinct&&!r)return '深层生命耗尽，无法恢复';
 if(r){
   const trend=temp>=-30&&temp<=60?'正在积累':temp < -100||temp>200?(r.progress>0?'受灾倒退':'受灾停滞'):'温度不适，暂缓恢复';
   return '生命恢复 '+(r.progress/r.required*100).toFixed(1)+'% · '+trend;
 }
 if(c.alive){
  if(e.phase==='地下避难')return '生存余量 '+e.health.toFixed(1)+' / 100 · 持续受损';
  if(c.climate.bodyState==='脱水')return '干仓储备 '+c.narrative.stats.resources.toFixed(1)+' / 100';
  return c.stageName||'';
 }
 if(c.climate.bodyState==='脱水')return '地表温度需回到 −50 至 70 °C';
 if(e.health<35)return '生存余量 '+e.health.toFixed(1)+' / 35';
 return '连续适宜 '+(c.suitable*1000).toFixed(1)+' / '+(c.rules.birthDuration*1000).toFixed(0)+' 年';
}
// Compact snapshots are collected on the physics clock, not at render frequency.
function observeFrame(sim,c){
 const {temperature,flux,sky,era,bodyState,cause,radiationTemperature,planetDistances}=c.climate;
 const {health,collapsed,extinct,phase,hasSettled}=c.eco;
 return {t:sim.t,p:[...sim.p],planet:[...c.p],temperature,flux,sky,era,bodyState,cause,radiationTemperature,
   planetDistances:[...planetDistances],health,collapsed,extinct,phase,hasSettled,alive:c.alive,terminal:c.terminal,
   aliveSince:c.born,no:c.number,suitable:c.suitable,stage:c.story.stage,serial:c.eventSerial,
   shelter:c.narrative.stats.shelter,resources:c.narrative.stats.resources,
   recovery:c.history.recovery?{progress:c.history.recovery.progress,required:c.history.recovery.required}:null,
   orbit:c.engineering.facilities.orbit?.condition??null,
   endTime:sim.retiredPlanet?.at, causeEnd:sim.reason||''};
}
function readFrame(record,base,events){
 const f=record,bc=base.civilization;
 const climate={temperature:f.temperature,flux:f.flux,sky:f.sky,era:f.era,bodyState:f.bodyState,cause:f.cause,
   radiationTemperature:f.radiationTemperature,planetDistances:f.planetDistances};
 const logs=events.filter(e=>e.t<=f.t+1e-9).slice(0,4);
 return {...base,t:f.t,p:f.p,reason:f.causeEnd,retiredPlanet:f.endTime!=null?{at:f.endTime}:null,
   civilization:{t:f.t,number:f.no,alive:f.alive,terminal:f.terminal,planet:{p:f.planet},climate,
     born:f.aliveSince,lifespan:f.alive?(f.t-f.aliveSince)*1000:0,rules:bc.rules,suitable:f.suitable,
     history:{recovery:f.recovery},eco:{health:f.health,collapsed:f.collapsed,extinct:f.extinct,phase:f.phase,hasSettled:f.hasSettled},
     narrative:{stats:{resources:f.resources,shelter:f.shelter}},status:f.phase,story:{stage:f.stage},
     stageName:['复苏初期','聚落时代','城邦时代','观星时代','传承时代','工艺时代','研究时代','探空时代','远望时代'][f.stage],
     engineering:{facilities:f.orbit==null?{}:{orbit:{condition:f.orbit}}},logs}};
}
function precedingFrame(frames,t){
 let low=0,high=frames.length;
 while(low<high){const i=(low+high)>>1;if(frames[i].t<=t+1e-10)low=i+1;else high=i;}
 return Math.max(0,low-1);
}
function compactEvents(list){
 const selected=[],seen=new Set();
 for(const e of list){
   const key=e.kind==='astronomy'?'sky':e.eventId||e.text;
   if(seen.has(key))continue;
   selected.push(e);seen.add(key);
   if(selected.length===2)break;
 }
 return selected;
}
function civilizationPreference(seed,number){
 return ['观星','避难','远航'][((seed>>>0)%3+number-1)%3];
}
function preferredGroup(school,g){
 return ({'观星':['astronomy','knowledge','watch'],'避难':['water','shelter','refuge','power'],'远航':['exploration','engineering','orbit','voyage']}[school]||[]).includes(g);
}
// The calendar sees only completed intervals observed by the current society.
class Almanac {
 constructor(){this.owner=0;this.since=null;this.era='';this.pending=null;this.durations=[];this.results=[];this.heritage=[];this.focus='';}
 tick(c){
  const year=c.t*1000,era=c.climate.era;
  if(!c.alive){
   if(this.owner){
    const records=[...c.narrative.projects,...Object.keys(c.engineering.facilities)];
    this.heritage.unshift({owner:this.owner,at:year,items:records,stage:c.story.stage,loss:c.lastDeath?.cause||'协作中断'});
    this.heritage.length=Math.min(this.heritage.length,16);
   }
   this.owner=0;this.pending=null;return;
  }
  if(this.owner!==c.number){
   this.owner=c.number;this.focus=c.schools?civilizationPreference(c.narrativeSeed,c.number):'';
   this.since=null;this.era='';this.pending=null;this.durations=[];
   const old=this.heritage[0];
   if(old&&!old.next){
     old.next=this.owner;old.rebuild=!!c.eco.memory;
     old.kept=old.rebuild?old.items.filter(id=>c.narrative.projects.includes(id)||c.engineering.facilities[id]):[];
   }
  }
  if(c.climate.bodyState==='脱水'){
   // A missed transition cannot be used as a measured duration.
   this.era='';this.since=null;this.pending=null;return;
  }
  if(era==='观测中'||this.era===era)return;
  // If a transition was not observed, don't treat a sleeping interval as a measurement.
  if(this.era&&this.since!=null){
   const elapsed=year-this.since;
   if(this.pending){
    this.results.unshift({...this.pending,observed:year,error:year-this.pending.expected});
    this.results.length=Math.min(this.results.length,24);
   }
   this.durations.unshift({era:this.era,years:elapsed});
   this.durations.length=Math.min(32,this.durations.length);
  }
  this.pending=null;this.since=year;this.era=era;
  const samples=this.durations.filter(v=>v.era===era).slice(0,Math.min(c.story.stage+1,8));
  if(samples.length){
   const average=samples.reduce((s,d)=>s+d.years,0)/samples.length;
   this.pending={owner:c.number,era,at:year,count:samples.length,samples:samples.map(d=>d.years),expected:year+average,stage:c.story.stage};
  }
 }
 static restore(raw){
   const a=new Almanac();if(!raw)return a;
   if(!Number.isSafeInteger(raw.owner)||!Array.isArray(raw.durations)||raw.durations.length>32||!Array.isArray(raw.results)||raw.results.length>24||!Array.isArray(raw.heritage)||raw.heritage.length>16||
     raw.durations.some(x=>!Number.isFinite(x?.years))||[...raw.results,...(raw.pending?[raw.pending]:[])].some(x=>!Number.isFinite(x?.at)||!Number.isFinite(x?.expected)||(x.samples!=null&&(!Array.isArray(x.samples)||x.samples.length>8||!x.samples.every(Number.isFinite))))||
     raw.results.some(x=>!Number.isFinite(x.observed)||!Number.isFinite(x.error))||
     raw.heritage.some(x=>!Array.isArray(x?.items)||!Number.isFinite(x.at)||(x.next&&!Array.isArray(x.kept))))throw Error('文明历法记录无效。');
   for(const k of Object.keys(a))a[k]=structuredClone(raw[k]);return a;
 }
}
if(typeof module!=='undefined')module.exports={restoration,fluxShares,observeFrame,readFrame,precedingFrame,Almanac,civilizationPreference,preferredGroup,compactEvents};
