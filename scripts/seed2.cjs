// Produce a reproducible built-in case. Never derive its events from a user's world.
const {generateWorld}=require('../worlds'),{Simulation}=require('../simulation'),{Civilization}=require('../civilization'),{observeFrame}=require('../observations');
const scene=generateWorld(2),sim=new Simulation(scene),c=new Civilization(sim,scene),frames=[],events=c.drainEvents(),keys=Object.keys(observeFrame(sim,c));
const demo={keys,frames,events};
function record(){
 const f=observeFrame(sim,c);
 frames.push(keys.map(k=>f[k]));
}
record();
for(let step=1;step<=49000;step++){
 const p=sim.p;if(!sim.step())throw Error(sim.reason);c.advance(p,sim);
 const messages=c.drainEvents();events.push(...messages);
 if(step%((sim.t>=7.1&&sim.t<7.83)||sim.t>=9.6518?10:100)===0||messages.length||step===38194)record();
 if(step===26000)demo.checkpoint=structuredClone({format:'observatory-checkpoint/v1',physics:sim.checkpoint(),civilization:c.snapshot(),twin:null,tick:step});
}
const fs=require('node:fs');
const round=(k,v)=>typeof v==='number'?+v.toFixed(8):v;
demo.frames=JSON.parse(JSON.stringify(frames,round));
fs.writeFileSync(require('node:path').join(__dirname,'../assets/seed2.json'),JSON.stringify(demo));
