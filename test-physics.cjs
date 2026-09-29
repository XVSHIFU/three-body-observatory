const assert=require('node:assert/strict');
const {Simulation,PRESETS,validateScene}=require('./physics.js');
const results={};
for(const key of Object.keys(PRESETS)){
 const s=new Simulation(PRESETS[key],.0002);let max=0;
 for(let i=0;i<50000;i++){assert(s.step(),s.reason);max=Math.max(max,Math.abs((s.energy()-s.e0)/s.e0));}
 results[key]={time:s.t,maxRelativeEnergyError:max};
 assert(max<(key==='spatial'?.0003:1e-6));
 let momentum=[0,0,0];for(let i=0;i<3;i++)for(let k=0;k<3;k++)momentum[k]+=s.m[i]*s.v[i*3+k];assert(Math.hypot(...momentum)<1e-10);
}
function energyError(h){const s=new Simulation(PRESETS.eight,h);let e=0;for(let i=0;i<Math.round(6.326/h);i++){s.step();e=Math.max(e,Math.abs((s.energy()-s.e0)/s.e0));}return e;}
const ratio=energyError(.001)/energyError(.0005);assert(ratio>3.8&&ratio<4.2);results.convergenceRatio=ratio;
const a=new Simulation(PRESETS.eight),initial=[...a.p];for(let i=0;i<10000;i++)a.step();a.v=a.v.map(x=>-x);for(let i=0;i<10000;i++)a.step();const reverseError=Math.max(...a.p.map((x,i)=>Math.abs(x-initial[i])));assert(reverseError<1e-9);results.reverseError=reverseError;
const b=new Simulation(PRESETS.spatial),c=new Simulation(PRESETS.spatial);for(let i=0;i<10000;i++)b.step();for(const batch of [1000,2700,3600,2700])for(let i=0;i<batch;i++)c.step();assert.deepEqual(b.snapshot(),c.snapshot());
assert.throws(()=>validateScene({m:[1,-1,1],p:PRESETS.eight.p,v:PRESETS.eight.v}));assert.throws(()=>validateScene({...PRESETS.eight,p:[0,0,0,0,0,0,1,0,0]}));assert.throws(()=>validateScene({...PRESETS.eight,h:0}));
assert.throws(()=>validateScene({...PRESETS.spatial,civilization:{planet:{p:[0,NaN,0],v:[0,0,0]}}}));
const guard=new Simulation({m:[1,1,1],p:[-.014,0,0,.014,0,0,10,0,0],v:[20,0,0,-20,0,0,0,0,0]},.0002,false);const safe=[...guard.p];assert.equal(guard.step(),false);assert.deepEqual([...guard.p],safe);
console.log(JSON.stringify({passed:true,...results},null,2));
