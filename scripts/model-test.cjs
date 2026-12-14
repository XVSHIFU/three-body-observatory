// Keep the display clock, sample selection and replay independent of physics.
const assert=require('node:assert/strict');
const {generateWorld}=require('../worlds'),{Simulation}=require('../simulation'),{Civilization}=require('../civilization');
const {Almanac,observeFrame,readFrame,restoration,precedingFrame,fluxShares}=require('../observations');
const {skyAt}=require('../landscape'),{playbackCredit}=require('../runtime');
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
const forecast=copy(calendar.pending);see(390,'乱纪元');
assert.equal(calendar.results[0].error,10);assert.equal(calendar.results[0].expected,forecast.expected);
assert.deepEqual(copy(Almanac.restore(copy(calendar))),copy(calendar));
test.alive=false;see(400,'乱纪元');test.number++;test.alive=true;see(900,'恒纪元');
assert.deepEqual(calendar.heritage[0].kept,[]);assert.equal(calendar.pending,null);
console.log('Seed 2, seed 8, checkpoint continuity, event chronology, sky, calendar and independent runs passed.');
