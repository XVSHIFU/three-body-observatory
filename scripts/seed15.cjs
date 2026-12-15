const {generateWorld}=require('../worlds'),{Simulation}=require('../simulation');
const {Civilization}=require('../civilization'),{observeFrame}=require('../observations');
const source=generateWorld(15),sim=new Simulation(source),c=new Civilization(sim,source);
const keys=Object.keys(observeFrame(sim,c)),frames=[],events=c.drainEvents();
const base={...sim.snapshot(),seed:15,civilization:{rules:c.rules}};
for(let step=1;step<=192250;step++){
 const prev=sim.p;if(!sim.step())throw Error(sim.reason);
 c.advance(prev,sim);const added=c.drainEvents();events.push(...added);
 // Retain the exact first frame of each architectural era between samples.
 if(step<1100)continue;
 if(step===1100||step%1000===0||frames.at(-1)[keys.indexOf('stage')]!==c.story.stage){
   const f=observeFrame(sim,c);frames.push(keys.map(key=>f[key]));
 }
}
const output=JSON.stringify({keys,frames,events,base},(k,v)=>typeof v==='number'?+v.toFixed(9):v);
require('node:fs').writeFileSync(require('node:path').join(__dirname,'../assets/seed15.json'),output);
