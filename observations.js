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
function settlementLight(c){
 if(!c.alive||c.terminal||c.climate.bodyState==='脱水')return 0;
 return Math.min(1,.23+c.story.stage*.14)*Math.min(1,(c.narrative.stats.resources+12)/40);
}
function siteHistory(c){
 const rows=c.almanac?.heritage||[];
 const sites=rows.slice(0,4).map(x=>[x.owner,x.stage]);
 // Old checkpoints can predate the catalogue of ruins.
 if(!sites.length&&c.eco.memory&&c.eco.memory.number!==c.number)sites.push([c.eco.memory.number,c.eco.memory.stage]);
 return sites;
}
function eventFocus(e){
 return e.kind==='terminal'||e.kind==='death'||e.kind==='birth'||e.eventId==='sky_change'||
   e.eventId==='phase_地下避难'||e.eventId==='phase_休眠守望';
}
function eventHighlights(e){
 return eventFocus(e)||/^engineering_.*_(complete|failed|repaired|degraded)$/.test(e.eventId||'');
}
function researchStats(frames,luminosity){
 if(!frames.length)return null;
 let hot=0,bright=0;
 for(let i=1;i<frames.length;i++){
  if(frames[i].temperature>frames[hot].temperature)hot=i;
  if(frames[i].flux>frames[bright].flux)bright=i;
 }
 const temp=frames[hot],light=frames[bright],sources=fluxShares(temp.planetDistances,luminosity);
 return {temp,light,sources,dominant:sources.indexOf(Math.max(...sources)),gap:(temp.t-light.t)*1000};
}
function observeFrame(sim,c){
 const {temperature,flux,sky,era,bodyState,cause,radiationTemperature,planetDistances}=c.climate;
 const {health,collapsed,extinct,phase,hasSettled}=c.eco;
 return {t:sim.t,p:[...sim.p],planet:[...c.p],temperature,flux,sky,era,bodyState,cause,radiationTemperature,
   planetDistances:[...planetDistances],health,collapsed,extinct,phase,hasSettled,alive:c.alive,terminal:c.terminal,
   aliveSince:c.born,no:c.number,suitable:c.suitable,stage:c.story.stage,serial:c.eventSerial,
   shelter:c.narrative.stats.shelter,resources:c.narrative.stats.resources,
   recovery:c.history.recovery?{progress:c.history.recovery.progress,required:c.history.recovery.required}:null,
   orbit:c.engineering.facilities.orbit?.condition??null,
   sites:siteHistory(c),facilities:Object.fromEntries(Object.entries(c.engineering.facilities).map(([id,f])=>[id,{condition:f.condition,built:f.built}])),
   projects:[...c.narrative.projects],
   endTime:sim.retiredPlanet?.at, causeEnd:sim.reason||'',growth:c.story.growth};
}
function readFrame(record,base,events){
 const f=record,bc=base.civilization;
 const climate={temperature:f.temperature,flux:f.flux,sky:f.sky,era:f.era,bodyState:f.bodyState,cause:f.cause,
   radiationTemperature:f.radiationTemperature,planetDistances:f.planetDistances};
 const logs=events.filter(e=>e.t<=f.t+1e-9).slice(0,4);
 return {...base,t:f.t,p:f.p,reason:f.causeEnd,retiredPlanet:f.endTime!=null?{at:f.endTime}:null,
   civilization:{t:f.t,number:f.no,alive:f.alive,terminal:f.terminal,schools:bc.schools,narrativeSeed:bc.narrativeSeed,planet:{p:f.planet},climate,
     born:f.aliveSince,lifespan:f.alive?(f.t-f.aliveSince)*1000:0,rules:bc.rules,suitable:f.suitable,
     history:{recovery:f.recovery},eco:{health:f.health,collapsed:f.collapsed,extinct:f.extinct,phase:f.phase,hasSettled:f.hasSettled},
     ruinDates:Object.fromEntries(events.filter(e=>e.kind==='death'&&e.t<=f.t+1e-9).map(e=>[e.civilizationNo,e.year??e.t*1000])),
     sites:f.sites,narrative:{projects:f.projects||[],stats:{resources:f.resources,shelter:f.shelter}},status:f.phase,story:{stage:f.stage,growth:f.growth},
     stageName:['复苏初期','聚落时代','城邦时代','观星时代','传承时代','工艺时代','研究时代','探空时代','远望时代'][f.stage],
     engineering:{facilities:f.facilities??(f.orbit==null?{}:{orbit:{condition:f.orbit}})},logs}};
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
 constructor(){this.owner=0;this.since=null;this.era='';this.pending=null;this.durations=[];this.results=[];this.heritage=[];this.focus='';this.origins={};this.observedFromStart=false;this.reports=0;}
 interrupt(year,reason){
  if(!this.pending)return;
  this.results.unshift({...this.pending,interrupted:year,reason});
  this.results.length=Math.min(this.results.length,24);
  this.pending=null;
 }
 tick(c){
  const year=c.t*1000,era=c.climate.era;
  if(!c.alive){
   if(this.owner){
    const records=[...new Set([...c.narrative.projects,...Object.keys(c.engineering.facilities)])];
    if(this.reports)records.push('ephemeris');
    const provenance=Object.fromEntries(records.map(id=>[id,this.origins[id]??this.owner]));
    const facilities=Object.fromEntries(Object.entries(c.engineering.facilities).map(([id,f])=>[id,f.condition]));
    this.heritage.unshift({owner:this.owner,at:year,items:records,provenance,facilities,reports:this.reports,stage:c.story.stage,loss:c.lastDeath?.cause||'协作中断'});
    this.heritage.length=Math.min(this.heritage.length,16);
   }
   this.interrupt(year,'文明中断');this.owner=0;return;
  }
  if(this.owner!==c.number){
   this.owner=c.number;this.focus=c.schools?civilizationPreference(c.narrativeSeed,c.number):'';
   this.since=null;this.era='';this.pending=null;this.durations=[];this.observedFromStart=false;this.reports=0;this.origins={};
   const old=this.heritage[0];
   if(old&&!old.next){
     old.next=this.owner;old.rebuild=!!c.eco.memory;
     old.foundAt=year;
     // An inherited archive can preserve written ephemerides. It does not confer forecasts.
     old.kept=old.rebuild?old.items.filter(id=>c.narrative.projects.includes(id)||Object.hasOwn(c.engineering.facilities,id)||
       (id==='ephemeris'&&c.narrative.projects.includes('archive'))):[];
     old.lost=old.items.filter(id=>!old.kept.includes(id));
     this.origins=Object.fromEntries(old.kept.filter(id=>id!=='ephemeris').map(id=>[id,old.provenance?.[id]??old.owner]));
   }
  }
  if(c.climate.bodyState==='脱水'){
   // A missed transition cannot be used as a measured duration.
   this.interrupt(year,'脱水休眠');this.era='';this.since=null;this.observedFromStart=false;return;
  }
  if(era==='观测中')return;
  if(this.era===era){
   // Once the original estimate has expired, issue one dated addendum from longer past intervals.
   const f=this.pending;
   if(f&&year>f.expected&&!f.revision){
    const elapsed=year-f.at;
    const longer=this.durations.filter(x=>x.era===era&&x.years>elapsed).slice(0,Math.min(8,c.story.stage+1));
    const expected=longer.length?f.at+longer.reduce((v,x)=>v+x.years,0)/longer.length:null;
    f.revision={at:year,expected,count:longer.length,samples:longer.map(x=>x.years)};
   }
   return;
  }
  // If a transition was not observed, don't treat a sleeping interval as a measurement.
  if(this.era&&this.since!=null){
   const elapsed=year-this.since;
   if(this.pending){
    const p=this.pending,update=p.revision?.expected;
    this.results.unshift({...p,observed:year,error:year-p.expected,revisionError:update==null?null:year-update});
    this.results.length=Math.min(this.results.length,24);
   }
   if(this.observedFromStart)this.durations.unshift({era:this.era,years:elapsed,ended:year});
   this.durations.length=Math.min(32,this.durations.length);
  }
  this.observedFromStart=!!this.era||(this.since==null&&year===0);
  this.pending=null;this.since=year;this.era=era;
  const samples=this.durations.filter(v=>v.era===era).slice(0,Math.min(c.story.stage+1,8));
  if(samples.length&&this.observedFromStart){
   this.reports++;
   const average=samples.reduce((s,d)=>s+d.years,0)/samples.length;
   this.pending={owner:c.number,era,next:era==='恒纪元'?'乱纪元':'恒纪元',at:year,count:samples.length,samples:samples.map(d=>d.years),expected:year+average,stage:c.story.stage};
  }
 }
 static restore(raw){
   const a=new Almanac();if(!raw)return a;
   if(!Number.isSafeInteger(raw.owner)||!Array.isArray(raw.durations)||raw.durations.length>32||!Array.isArray(raw.results)||raw.results.length>24||!Array.isArray(raw.heritage)||raw.heritage.length>16||
     raw.durations.some(x=>!Number.isFinite(x?.years))||[...raw.results,...(raw.pending?[raw.pending]:[])].some(x=>!Number.isFinite(x?.at)||!Number.isFinite(x?.expected)||(x.samples!=null&&(!Array.isArray(x.samples)||x.samples.length>8||!x.samples.every(Number.isFinite))))||
     raw.results.some(x=>x.interrupted!=null?!Number.isFinite(x.interrupted):!Number.isFinite(x.observed)||!Number.isFinite(x.error))||
     raw.heritage.some(x=>!Array.isArray(x?.items)||!Number.isFinite(x.at)||(x.next&&!Array.isArray(x.kept))))throw Error('文明历法记录无效。');
   const series=[...raw.results,...(raw.pending?[raw.pending]:[])];
   if(series.some(f=>f.revision&&(!Number.isFinite(f.revision.at)||(f.revision.expected!=null&&!Number.isFinite(f.revision.expected))||
      !Array.isArray(f.revision.samples)||f.revision.samples.length>8||!f.revision.samples.every(Number.isFinite)))||
      raw.heritage.some(x=>x.items.length>64||!x.items.every(i=>typeof i==='string')||(x.lost&&!Array.isArray(x.lost)))||
      (raw.reports!=null&&(!Number.isSafeInteger(raw.reports)||raw.reports<0))||
      (raw.origins!=null&&Object.values(raw.origins).some(v=>!Number.isSafeInteger(v))))throw Error('历法修订或传承记录无效。');
   for(const k of Object.keys(a))if(Object.hasOwn(raw,k))a[k]=structuredClone(raw[k]);return a;
 }
}
if(typeof module!=='undefined')module.exports={settlementLight,siteHistory,eventFocus,eventHighlights,researchStats,restoration,fluxShares,observeFrame,readFrame,precedingFrame,Almanac,civilizationPreference,preferredGroup,compactEvents};
