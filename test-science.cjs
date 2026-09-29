const assert=require('node:assert/strict');
const {ScientificSimulation:S}=require('./science-physics');
const {ScientificCivilization:C,thermalStep,initialTemperature,radiativeFlux}=require('./science-civilization');
const {generateWorld}=require('./worlds');
const run=(s,c,n)=>{for(let i=0;i<n;i++){if(!s.step()){c?.observe(s);break;}c?.advance(null,s);c?.drainEvents();}};
const result={};
// Known circular two-body orbit, remote third star/planet perturb it negligibly.
const binary={model:'science-fiction/v3',m:[1,1,.08],p:[-.5,0,0,.5,0,0,10000,0,0],v:[0,-Math.SQRT1_2,0,0,Math.SQRT1_2,0,0,0,0],observer:{p:[0,5000,0],v:[0,0,0]}};
const s=new S(binary,.001,false);run(s,null,4000);assert(!s.reason,s.reason);
const angle=Math.SQRT2*s.t,exact=[-.5*Math.cos(angle),-.5*Math.sin(angle),0];
result.circularPositionError=Math.hypot(...exact.map((x,k)=>x-s.p[k]));assert(result.circularPositionError<1e-7);assert(Math.abs(s.snapshot().de)<1e-10);assert(s.snapshot().angularError<1e-10);
// High-eccentricity binary safely passes inside the historical 0.025 guard.
const eccentric={...binary,p:[-.99,0,0,.99,0,0,10000,0,0],v:[0,-.5*Math.sqrt(2*(2/1.98-1)),0,0,.5*Math.sqrt(2*(2/1.98-1)),0,0,0,0]};
const e=new S(eccentric,.001,false);let min=Infinity,small=1;
for(let i=0;i<4400;i++){assert(e.step(),e.reason);min=Math.min(min,e.minDist());small=Math.min(small,e.minStep);}
assert(min<.025&&min>.019);assert(small<e.h/2);assert(Math.abs(e.snapshot().de)<1e-6);result.nearEncounter={minimum:min,minInternalStep:small,energyError:e.snapshot().de};
// Physical contact pauses the model, rather than declaring every civilization dead.
const collision=new S({...binary,p:[-.006,0,0,.006,0,0,10000,0,0],v:[3,0,0,-3,0,0,0,0,0]},.0002,false);
const cc=new C(collision,{...binary,seed:3},false);run(collision,cc,100);assert.equal(collision.event.type,'stellar-contact');assert(!cc.terminal);assert.equal(cc.eco.phase,'模型边界');
const overlap=structuredClone(binary);overlap.p[3]=-.499;assert.throws(()=>new S(overlap));
const pc=new S({...binary,observer:{p:[-.49,0,0],v:[-20,0,0]}},.0002,false),planetHistory=new C(pc,binary,false);
run(pc,null,50);planetHistory.observe(pc);assert.equal(pc.event.type,'planet-contact');assert(planetHistory.terminal);
for(const [physics,civilization] of [[collision,cc],[pc,planetHistory]]){const restored=S.restore(JSON.parse(JSON.stringify(physics.checkpoint())));assert.deepEqual(C.restore(JSON.parse(JSON.stringify(civilization.snapshot())),restored).snapshot(),civilization.snapshot());}
const shifted=structuredClone(binary);shifted.p=shifted.p.map(x=>x+200);shifted.observer.p=shifted.observer.p.map(x=>x+200);
const translated=new S(shifted,.0002,false),translatedCiv=new C(translated,shifted,false);assert(!translatedCiv.terminal,'distance from an arbitrary origin is not destruction');
// Radiation has physical units and heat storage: a flux jump cannot teleport temperature.
assert.equal(radiativeFlux([1,1,1],[1,0,0]),1361);
const k=initialTemperature(1361),hot=thermalStep(k,13610,.0002);assert(hot>k&&hot-k<1);assert(initialTemperature(13610)-hot>100);
const coarse=thermalStep(300,2500,.001);let fine=300;for(let i=0;i<10;i++)fine=thermalStep(fine,2500,.0001);assert(Math.abs(coarse-fine)<.001);result.heatLagKelvin=hot-k;
// The social rules are deliberately tested with controlled environments, not orbital luck.
function society(seed=1){const w=generateWorld(seed,'v3'),s=new S(w),c=new C(s,w);return {w,s,c};}
const good={temperature:15,era:'恒纪元',bodyState:'浸泡',cause:'',terminal:false,planetDistances:[1,5,10],starDistances:[5,5,10],flux:1361};
const cold={...good,temperature:-220,era:'三飞星',bodyState:'脱水',cause:'持续严寒'};
const {c}=society();c.updateLife(good,.075,.075);assert(c.alive);let t=.075;
c.updateLife(cold,t+=.0002,.0002);assert(c.alive,'one cold update must not kill a civilization');
for(let i=0;i<5000&&c.alive;i++)c.updateLife(cold,t+=.0002,.0002);
assert(c.eco.collapsed&&!c.eco.extinct&&!c.alive);const memory=structuredClone(c.eco.memory),inherited=c.narrative.stats.knowledge;
for(let i=0;i<10000&&!c.alive;i++)c.updateLife(good,t+=.0002,.0002);
assert(c.alive);assert.equal(c.number,2);assert.equal(c.eco.memory.number,memory.number);assert.equal(c.narrative.stats.knowledge,inherited*.65);assert(c.logs.some(x=>x.eventId==='survivor_rebuild'));
for(let i=0;i<20000&&!c.eco.extinct;i++)c.updateLife(cold,t+=.0002,.0002);
assert(c.eco.extinct&&!c.terminal);for(let i=0;i<2000;i++)c.updateLife(good,t+=.0002,.0002);assert(!c.alive,'warming cannot create a new intelligent species');
const low=society(12).c,high=society(12).c;for(const c of [low,high])c.updateLife(good,.075,.075);low.narrative.stats.shelter=0;high.narrative.stats.shelter=100;
for(let i=1;i<=500;i++){low.updateLife(cold,.075+i*.0002,.0002);high.updateLife(cold,.075+i*.0002,.0002);}assert(high.eco.health>low.eco.health+10);
// Batch sizes and JSON checkpoint round trips cannot change physics, climate or RNG.
for(const seed of [1,3,9,12]){
 const {s,c}=society(seed);run(s,c,3500);const cp=JSON.parse(JSON.stringify({s:s.checkpoint(),c:c.snapshot()}));const s2=S.restore(cp.s),c2=C.restore(cp.c,s2);run(s,c,6500);run(s2,c2,1000);run(s2,c2,5500);assert.deepEqual(s2.checkpoint(),s.checkpoint());assert.deepEqual(c2.snapshot(),c.snapshot());
 const bad=structuredClone(cp.c);bad.eco.health=NaN;assert.throws(()=>C.restore(bad,S.restore(cp.s)));
 const shifted=structuredClone(cp.c);shifted.planet.p[0]+=.01;assert.throws(()=>C.restore(shifted,S.restore(cp.s)));
}
// Initial physical properties and versioned seeds are deterministic.
for(let seed=0;seed<200;seed++){const w=generateWorld(seed,'v3');assert.deepEqual(w,generateWorld(seed,'v3'));const s=new S(w),c=new C(s,w);assert(!c.terminal);assert(c.climate.temperature>=-80&&c.climate.temperature<=90);assert(s.radii.every(r=>r<.01));}
result.passed=true;result.replay='four seeds: exact physics, climate, history and random-state resume';result.society='brief cold survival, shelter effect, collapse, inheritance, extinction without respawn';console.log(JSON.stringify(result,null,2));
