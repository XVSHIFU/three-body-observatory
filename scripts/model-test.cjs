// Keep the display clock, sample selection and replay independent of physics.
const assert=require('node:assert/strict');
const {generateWorld}=require('../worlds'),{Simulation}=require('../simulation'),{Civilization}=require('../civilization');
const {Almanac,observeFrame,readFrame,restoration,precedingFrame,fluxShares}=require('../observations');
const {stationState,stationShadow,skyAt}=require('../landscape'),{playbackCredit}=require('../runtime');
const sample=require('../assets/seed2.json');
const frames=sample.frames.map(row=>Object.fromEntries(sample.keys.map((k,i)=>[k,row[i]])));
const base={...sample.checkpoint.physics,civilization:sample.checkpoint.civilization};
function create(seed,schools=false,delta=0){
 const scene=generateWorld(seed);scene.schools=schools;scene.p[0]+=delta;
 const sim=new Simulation(scene);return {sim,c:new Civilization(sim,scene)};
}
function resume(cp){
 const sim=Simulation.restore(cp.physics);return {sim,c:Civilization.restore(cp.civilization,sim)};
}
function advance({sim,c},to,rate=170,record=()=>{}){
 let credit=0;
 for(let k=sim.steps;k<to;){
  credit=playbackCredit(credit,.06,rate,sim.h);let steps=Math.min(to-k,Math.floor(credit));credit-=steps;
  for(let i=0;i<steps;i++){
   const p=sim.p;assert.ok(sim.step(),sim.reason);c.advance(p,sim);k++;record(k,c,sim);
  }
 }
 assert.ok(Math.abs(sim.t-to*sim.h)<1e-10);
}
const copy=o=>JSON.parse(JSON.stringify(o));
const cp=({sim,c})=>copy({physics:sim.checkpoint(),civilization:c.snapshot()});
const world=create(2);
advance(world,26000,50);
assert.deepEqual(cp(world),{physics:sample.checkpoint.physics,civilization:sample.checkpoint.civilization});
assert.equal(world.c.eventSerial,11);
assert.ok(base.civilization.logs.every(e=>e.t<=5.2&&e.id<=11));
const fromDemo=resume(copy(sample.checkpoint));
const old=cp(world);delete old.civilization.schools;delete old.civilization.almanac;
old.civilization.logs.forEach(e=>delete e.civilizationNo);
const legacy=resume(old);
const slice=frames.filter(f=>f.t>=7.12&&f.t<=7.83);
const peak=slice.reduce((a,b)=>b.temperature>a.temperature?b:a);
const frameAt=t=>frames[precedingFrame(frames,t)];
assert.equal(peak.t,7.6388);assert.equal(peak.temperature.toFixed(1),'476.5');
assert.equal(frameAt(7.7644).sky,'');assert.equal(frameAt(7.7644).temperature.toFixed(1),'269.6');
assert.ok(frameAt(7.7644).alive);assert.equal(frameAt(7.7886).alive,false);
assert.equal(frameAt(7.7886).extinct,false);
const log=sample.events.slice().reverse();
const frozen=JSON.stringify(sample);
for(const f of frames){
 const s=readFrame(f,base,log);
 assert.ok(s.civilization.logs.every(e=>e.t<=s.t+1e-9));
 assert.ok(skyAt(s,28).every(v=>Number.isFinite(v.alt)&&Number.isFinite(v.radius)));
 assert.ok(Math.abs(fluxShares(f.planetDistances,s.luminosity).reduce((a,b)=>a+b)-1)<1e-9);
}
assert.equal(frozen,JSON.stringify(sample));
const compareHistory=w=>w.c.logs.map(({year,text,kind,eventId})=>[year,text,kind,eventId]);
for(const k of [48000,49000]){
 advance(world,k,10);advance(fromDemo,k,1500);advance(legacy,k,500);
 assert.deepEqual(cp(world),cp(fromDemo));
 assert.deepEqual(cp(legacy).physics,cp(world).physics);
 assert.deepEqual(compareHistory(legacy),compareHistory(world));
 if(k===48000){
  assert.equal(restoration(world.c),'连续适宜 23.2 / 75 年');
  assert.equal(world.c.climate.era,'乱纪元');
  assert.equal(world.c.number,2);assert.equal(world.c.alive,false);
 }
}
assert.ok(world.c.alive&&world.c.number===2);
assert.equal(world.c.almanac.heritage[0].next,2);
assert.equal(world.c.almanac.heritage[0].rebuild,true);
assert.deepEqual(copy(world.c.logs),log);
const eighth=create(8),changes=[];
let last;
advance(eighth,164500,170,(i,c)=>{
 if(c.eco.phase===last)return;
 last=c.eco.phase;
 changes.push([Number((i/5).toFixed(1)),last,c.number]);
 if(last==='休眠守望')assert.match(restoration(c),/干仓储备/);
});
assert.deepEqual(changes.slice(-3),[[4613.2,'休眠守望',1],[32384.6,'地表建设',1],[32897.2,'休眠守望',1]]);
const a=create(2,true),b=create(2,true),d=create(2,true,.00001);
advance(a,27000,170);advance(b,27000,1500);advance(d,27000,1500);
assert.deepEqual(cp(a),cp(b));assert.notDeepEqual(a.sim.p,d.sim.p);
const school=resume(cp(a));advance(school,29000);advance(a,29000);
assert.deepEqual(cp(school),cp(a));
const calendar=new Almanac();
const test={number:1,alive:true,eco:{},climate:{bodyState:'浸泡'},story:{stage:2},narrative:{projects:['archive']},engineering:{facilities:{}}};
function see(year,era){test.t=year/1000;test.climate.era=era;calendar.tick(test)}
see(0,'恒纪元');see(100,'乱纪元');see(280,'恒纪元');
assert.equal(calendar.pending.expected,380);
const forecast=copy(calendar.pending);see(381,'恒纪元');
assert.equal(calendar.pending.expected,forecast.expected);
assert.deepEqual(calendar.pending.revision,{at:381,expected:null,count:0,samples:[]});
see(390,'乱纪元');
assert.equal(calendar.results[0].error,10);assert.equal(calendar.results[0].expected,forecast.expected);
assert.deepEqual(copy(Almanac.restore(copy(calendar))),copy(calendar));
test.alive=false;see(400,'乱纪元');test.number++;test.alive=true;see(900,'恒纪元');
assert.deepEqual(calendar.heritage[0].kept,[]);assert.equal(calendar.pending,null);
assert.deepEqual(calendar.heritage[0].lost,['archive','ephemeris']);
assert.equal(calendar.results[0].interrupted,400);
assert.deepEqual(copy(Almanac.restore(copy(calendar))),copy(calendar));
// Two past intervals give a new estimate when a third outlasts the average.
const revising=new Almanac();
for(const [year,era] of [[0,1],[100,0],[200,1],[400,0],[500,1],[655,1],[680,0]]){
 test.t=year/1000;test.climate.era=era?'恒纪元':'乱纪元';revising.tick(test);
}
const report=revising.results[0];
assert.equal(report.expected,650);
assert.equal(report.revision.expected,700);assert.equal(report.revisionError,-20);
assert.equal(report.observed,680);assert.equal(report.error,30);
test.climate.bodyState='脱水';test.t=.7;revising.tick(test);
assert.equal(revising.results[0].interrupted,700);
assert.deepEqual(revising.results[1],report);
assert.deepEqual(copy(Almanac.restore(copy(revising))),copy(revising));
const {researchStats,settlementLight,eventFocus}=require('../observations');
const peaks=researchStats(slice,base.luminosity);
assert.equal(peaks.dominant,1);assert.equal(peaks.light.t,7.626);
assert.equal(peaks.gap.toFixed(1),'12.8');
assert.equal((peaks.sources[1]*100).toFixed(1),'99.5');
const terrain=require('../topography');
const basin=terrain.get(2),sampleBasin=b=>[b.height(0,0),b.height(530,-262),b.height(2360,1070),b.horizon(.6)];
assert.notDeepEqual(sampleBasin(basin),sampleBasin(terrain.get(8)));
assert.deepEqual(sampleBasin(basin),sampleBasin(terrain.get(2)));
assert.ok(Math.abs(basin.horizon(-Math.PI)-basin.horizon(Math.PI))<1e-7);
// Coordinate changes are reversible and never draw from the model RNG.
const locations=terrain.places.map(({lat,lon})=>terrain.get(2,lat,lon*Math.PI/180));
assert.deepEqual(locations.map(f=>f.type),[0,1,2,3]);
assert.equal(new Set(locations.map(f=>JSON.stringify(sampleBasin(f)))).size,4);
assert.deepEqual(sampleBasin(terrain.get(2,28,-Math.PI)),sampleBasin(terrain.get(2,28,Math.PI)));
assert.notDeepEqual(sampleBasin(terrain.get(2,28,.01)),sampleBasin(basin));
assert.deepEqual(sampleBasin(terrain.get(2,28,0)),sampleBasin(basin));
for(const site of locations){
 for(const r of [230,318])assert.ok(Math.abs(site.height(r-.0001,0)-site.height(r+.0001,0))<.001);
}
// The outer river must leave the observation shelf intact at every seed.
for(const seed of [2,8,15,569]){
 const valley=terrain.get(seed,28);
 assert.equal(valley.drainage(0,0,0),0);
 assert.equal(valley.drainage(105,0,105),0);
 for(let r=30;r<=202;r+=4)for(let i=0;i<96;i++){
  const a=i*Math.PI/48;
  assert.ok(valley.height(r*Math.sin(a),r*Math.cos(a))< -17.1);
 }
 const cut=Array.from({length:130},(_,i)=>valley.height(160+i,0));
 assert.ok(Math.min(...cut)<-23.23);
}
const triple={...readFrame(peak,base,log),seed:2};
const schoolView=structuredClone(triple);
schoolView.civilization.schools=true;
for(let i=0;i<3;i++){
 schoolView.civilization.narrativeSeed=i;
 assert.equal(stationState(schoolView,28).settlements[0].tradition,i);
}

assert.equal(stationState(triple,28).direct.length,3);
assert.ok(stationState(triple,28,Math.PI).direct.length<3);
for(const sun of stationState(triple,28).direct){
 assert.equal(sun.mask,basin.horizon(sun.az));
 const az=.73,[x,y]=stationShadow(sun,40,az);
 assert.ok(x*Math.sin(sun.az-az)-y/.28*Math.cos(sun.az-az)<0);
 assert.ok(Math.abs(Math.hypot(x,y/.28)-40/Math.tan(sun.alt))<1e-7);
}
const hazardAt=t=>stationState({...readFrame(frameAt(t),base,log),seed:2},28).conditions.damage;
const damage=[7.56,7.6,7.64,7.69,7.73,7.78].map(hazardAt);
assert.ok(damage.every((v,i)=>!i||v>damage[i-1]));
assert.ok(damage[0]===0&&damage.at(-1)>.93);
assert.equal(hazardAt(7.69),damage[3]);
assert.equal(hazardAt(9.6518),0);
const siteAt=(t,lat=28,lon=0)=>stationState({...readFrame(frameAt(t),base,log),seed:2},lat,lon).settlements;
// A layout is a reproducible sample, not a fixed cycle or a draw from
// the civilization's event generator. Visiting ruins out of order is safe.
const families=new Map(['ring','vault','bridge'].map(id=>[id,new Set()]));
for(let seed=0;seed<192;seed++){
 const seq=Array.from({length:16},(_,k)=>terrain.plan(seed,k+1));
 assert.ok(seq.every((type,k)=>families.has(type)&&type!==seq[k-1]));
 const first=terrain.blueprint(seed,1);
 const last=terrain.blueprint(seed,76);
 assert.deepEqual(terrain.blueprint(seed,1),first);
 assert.deepEqual(terrain.blueprint(seed,76),last);
 families.get(seq[0]).add(JSON.stringify({...first,key:0}));
}
for(const choices of families.values())assert.ok(choices.size>16);
assert.notEqual(terrain.plan(2,1),terrain.plan(2,4));
const workAtYear=t=>stationState(readFrame(frameAt(t),base,log),28).work;
assert.equal(workAtYear(9.6518),0);
assert.equal(workAtYear(9.7),48.2);
assert.equal(workAtYear(9.8),120);
assert.equal(workAtYear(9.7),48.2);
assert.equal(readFrame(frameAt(7.32),base,log).civilization.story.growth,frameAt(7.76).growth);
const former=siteAt(7.6388)[0],ruin=siteAt(7.7886)[0],rebuilt=siteAt(9.6518);
assert.equal(ruin.bearing,former.bearing);assert.ok(ruin.ruin);
assert.deepEqual(rebuilt[1],ruin);assert.notEqual(rebuilt[0].bearing,ruin.bearing);
assert.equal(former.plan,'ring');assert.equal(rebuilt[0].plan,'bridge');
for(const {lat,lon} of terrain.places)assert.deepEqual(siteAt(9.6518,lat,lon*Math.PI/180),rebuilt);
const saved=cp(resume(cp(world)));
assert.deepEqual(stationState({...saved.physics,seed:2,civilization:saved.civilization},28).settlements,rebuilt);
// A replay can jump straight to a buried town, then rewind to its last day.
const groundAt=(t,site=0)=>stationState({...readFrame(frameAt(t),base,log),seed:2},locations[site].lat,terrain.places[site].lon*Math.PI/180);
assert.equal(groundAt(7.73).remains.length,0);
assert.equal(groundAt(9.64).remains[0].cover,1);
assert.ok(groundAt(7.7886).remains[0].cover<1e-9);
assert.equal(groundAt(9.64).remains[0].owner,1);
assert.equal(groundAt(7.12,1).conditions.retreat,0);
assert.ok(groundAt(7.35,1).conditions.vapour>.87);
assert.equal(groundAt(7.48,1).conditions.retreat,1);
assert.equal(groundAt(7.48,1).conditions.vapour,0);
assert.equal(groundAt(7.48,0).conditions.retreat,0);
assert.ok(groundAt(7.12,3).conditions.glacier>.99);
assert.equal(groundAt(7.48,3).conditions.glacier,0);
assert.equal(groundAt(7.6388).conditions.scorch,1);
assert.equal(groundAt(7.12).conditions.scorch,0);
const deposit=stationState({...saved.physics,seed:2,civilization:saved.civilization},28).remains[0];
assert.equal(deposit.owner,1);assert.equal(deposit.cover,1);
// Generate the same world independently, comparing all sparse samples.
const ages=require('../assets/seed15.json'),example=create(15);
const records=ages.frames.map(row=>Object.fromEntries(ages.keys.map((key,i)=>[key,row[i]])));
const milestones=records.filter((r,i)=>!i||r.stage!==records[i-1].stage);
assert.deepEqual(milestones.map(f=>f.stage),[0,1,2,3,4,5,6,7,8]);
assert.deepEqual(milestones.map(f=>f.t),[.22,1.95,5,7.3,14.8,19.35,26.95,34.6,38.45]);
let nextAge=0;
advance(example,192250,170,(i,c,sim)=>{
 const f=records[nextAge];
 if(!f||i!==Math.round(f.t/sim.h))return;
 assert.ok(c.alive&&c.number===1);
 assert.equal(f.stage,c.story.stage);assert.ok(Math.abs(f.temperature-c.climate.temperature)<1e-8);
 assert.ok(f.planet.every((n,j)=>Math.abs(n-c.p[j])<1e-8));
 ++nextAge;
});
assert.equal(nextAge,records.length);
const winter=require('../assets/seed8.json');
const deep=winter.frames.find(r=>r[0]===27.4);
const deepView=readFrame(Object.fromEntries(winter.keys.map((key,i)=>[key,deep[i]])),winter.base,winter.events);
assert.equal(stationState(deepView,28).conditions.storm,1);
for(const [t,awake] of [[4.6132,false],[32.3846,true],[32.8972,false]]){
 const row=winter.frames.find(r=>r[0]===t);
 const frame=readFrame(Object.fromEntries(winter.keys.map((key,i)=>[key,row[i]])),winter.base,winter.events);
 assert.equal(frame.civilization.number,1);
 assert.equal(settlementLight(frame.civilization)>0,awake);
 const {conditions,settlements}=stationState(frame,28);
 assert.equal(settlements[0].plan,'vault');
 assert.equal(conditions.damage,0);
 assert.ok(conditions.frost>.65);
 if(!awake)assert.equal(conditions.shutters,1);
}
assert.ok(a.c.logs.some(e=>e.decision&&e.decision.school&&Object.keys(e.decision.changes).length));
assert.ok(world.c.logs.every(e=>!e.decision));
for(const event of [{kind:'terminal'},{kind:'death'},{eventId:'sky_change'}])assert.ok(eventFocus(event));
console.log('Checkpoint continuity, shadows, sites, forecasts, optional choices and all three histories passed.');
