const assert=require('node:assert/strict');
const {LateEngineering:E}=require('./late-engineering');
const {ScientificCivilization:C}=require('./science-civilization');
const {ScientificSimulation:S}=require('./science-physics');
const {generateWorld}=require('./worlds');
function society(){return {alive:true,number:1,eco:{extinct:false},climate:{bodyState:'浸泡'},story:{stage:8},narrative:{stats:{knowledge:100,resources:100,cohesion:100}},logs:[],emit(t,text,kind,extra){this.logs.push({t,text,kind,...extra});}};}
// Sustained maturity produces actual facilities, costs and operations, with exact resume.
const c=society(),e=new E(3693411304,0);
function run(c,e,start,end){for(let i=start;i<=end;i++){c.narrative.stats.resources=Math.min(100,c.narrative.stats.resources+.9);e.advance(c,i*.05);}}
run(c,e,1,730);assert(e.job||Object.keys(e.facilities).length);
const copy=society();Object.assign(copy,structuredClone({...c,emit:undefined}));copy.emit=society().emit;
const resumed=E.restore(JSON.parse(JSON.stringify(e.snapshot())),730*.05);
run(c,e,731,20000);run(copy,resumed,731,9000);run(copy,resumed,9001,20000);
assert.deepEqual(resumed.snapshot(),e.snapshot());assert.deepEqual(copy.logs,c.logs);assert.deepEqual(copy.narrative,c.narrative);
assert(Object.keys(e.facilities).length>=3);assert(e.discoveries>30);assert(c.logs.some(x=>x.eventId.endsWith('_complete')));
assert(e.benefits().protection<1);assert(e.benefits().production>0);
// Shortage pauses without discarding work. Restocking resumes; collapse abandons it.
const p=society(),job=new E(42,0);job.job={id:'refuge',progress:100,required:2200,milestone:0,blocked:''};p.narrative.stats.resources=0;
job.advance(p,.05);assert.equal(job.job.progress,100);assert.equal(job.job.blocked,'储备不足');
p.narrative.stats.resources=20.1;job.advance(p,.075);assert.equal(job.job.progress,100,'tiny replenishment must not cause repeated stop/resume logs');
p.narrative.stats.resources=100;job.advance(p,.1);assert(job.job.progress>100);assert.equal(job.job.blocked,'');
job.collapse(p,.1);assert.equal(job.job,null);assert(p.logs.some(x=>x.eventId==='engineering_refuge_abandoned'));
// Facilities wear down without supplies and can be repaired with a continuing cost.
const m=society(),maintenance=new E(1,0);m.alive=false;m.narrative.stats.resources=0;
maintenance.facilities.refuge={condition:40,impaired:false,built:0};maintenance.advance(m,1);
assert(maintenance.capacity('refuge')<.35);assert(m.logs.some(x=>x.eventId==='engineering_refuge_degraded'));
m.narrative.stats.resources=100;maintenance.advance(m,10);assert(maintenance.capacity('refuge')>.35);assert(m.narrative.stats.resources<100);assert(m.logs.some(x=>x.eventId==='engineering_refuge_repaired'));
// Real society health gets protection; dormant production never exceeds stat bounds.
const w=generateWorld(12,'v3'),s=new S(w),a=new C(s,w),b=new C(s,w);
const good={...a.climate,temperature:15,bodyState:'浸泡',era:'恒纪元',terminal:false,cause:''};
for(const c of [a,b])c.updateLife(good,.075,.075);
b.engineering.facilities.refuge={condition:100,impaired:false,built:75};
const cold={...good,temperature:-200,bodyState:'脱水',era:'三飞星',cause:'持续严寒'};
for(let i=1;i<=100;i++){a.updateLife(cold,.075+i*.0002,.0002);b.updateLife(cold,.075+i*.0002,.0002);}
assert(b.eco.health>a.eco.health);
b.engineering.facilities.power={condition:100,impaired:false,built:95};b.narrative.stats.resources=100;
b.updateLife({...good,temperature:-60,bodyState:'脱水'},.096,.001);assert(b.narrative.stats.resources<=100);
// Old v3 checkpoints activate engineering at their current date, without changing physics.
const oldSim=new S(w),oldCiv=new C(oldSim,w);for(let i=0;i<1000;i++){oldSim.step();oldCiv.advance(null,oldSim);}const old=oldCiv.snapshot();delete old.engineering;
const physics=JSON.stringify(oldSim.checkpoint()),upgraded=C.restore(old,oldSim);assert.equal(JSON.stringify(oldSim.checkpoint()),physics);assert.equal(upgraded.engineering.nextTick,Math.floor((old.t+1e-10)/.05)+1);assert.equal(upgraded.engineering.job,null);assert(upgraded.logs.some(x=>x.eventId==='engineering_upgrade'));
const invalid=e.snapshot();invalid.nextTick++;assert.throws(()=>E.restore(invalid,1000));
console.log('PASS: late construction, costs, upkeep, degradation/repair, paused work, collapse, protection, bounded reserves, exact RNG resume and old v3 migration.');
