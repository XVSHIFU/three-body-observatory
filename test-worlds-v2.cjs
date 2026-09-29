const assert=require('node:assert/strict');const {generateWorld,generateWorldV1}=require('./worlds.js');const {Simulation,validateScene}=require('./physics.js');const {Civilization}=require('./civilization.js');
const counts={},hosts=[0,0,0];
for(let i=0;i<1000;i++){
 const seed=Math.imul(i+1,2654435761)>>>0,scene=generateWorld(seed);assert.deepEqual(scene,generateWorld(seed,'v2'));validateScene(scene);counts[scene.family]=(counts[scene.family]||0)+1;hosts[scene.host]++;
 const s=new Simulation(scene),c=new Civilization(s,scene);assert(!c.terminal&&!c.climate.cause);assert(c.climate.temperature>=-95&&c.climate.temperature<=130);
 for(let k=0;k<3;k++){assert(Math.abs(scene.m.reduce((sum,m,i)=>sum+m*scene.p[3*i+k],0))<1e-12);assert(Math.abs(scene.m.reduce((sum,m,i)=>sum+m*scene.v[3*i+k],0))<1e-12);}
 assert(s.e0<0);assert(scene.kineticRatio>0&&scene.kineticRatio<1);
 assert.deepEqual(generateWorld(seed,'v1'),generateWorldV1(seed));
}
assert.equal(Object.keys(counts).length,4);assert(hosts.every(n=>n>250&&n<420));
const reference=generateWorld(3299726345,'v1');assert.equal(reference.m[0],1.1562368428334593);assert.equal(reference.p[0],.27915032770199516);
// Save/resume and batch scheduling remain identical under every initial family.
const representatives={};for(let seed=1;Object.keys(representatives).length<4;seed++){const sc=generateWorld(seed);representatives[sc.family]??=sc;}
for(const scene of Object.values(representatives)){
 const s=new Simulation(scene),c=new Civilization(s,scene);const step=(s,c,n)=>{for(let i=0;i<n;i++){const old=s.p;assert(s.step());c.advance(old,s);c.drainEvents();}};step(s,c,8500);
 const cp=JSON.parse(JSON.stringify({p:s.checkpoint(),c:c.snapshot()})),s2=Simulation.restore(cp.p),c2=Civilization.restore(cp.c,s2);step(s,c,1500);step(s2,c2,400);step(s2,c2,1100);assert.deepEqual(s2.checkpoint(),s.checkpoint());assert.deepEqual(c2.snapshot(),c.snapshot());
}
console.log(JSON.stringify({passed:true,seeds:1000,families:counts,hosts,legacySeedPreserved:true,allFamiliesResumeExactly:true}));
