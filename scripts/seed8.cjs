// A second, intentionally sparse example. Preserve the exact moment of each change.
const {generateWorld}=require('../worlds'),{Simulation}=require('../simulation');
const {Civilization}=require('../civilization'),{observeFrame}=require('../observations');
const source=generateWorld(8),sim=new Simulation(source),c=new Civilization(sim,source);
const keys=Object.keys(observeFrame(sim,c)),frames=[],events=c.drainEvents();
const base={...sim.snapshot(),seed:8,civilization:{rules:c.rules}};
for(let step=1;step<=165500;step++){
 const prev=sim.p;if(!sim.step())throw Error(sim.reason);
 c.advance(prev,sim);const added=c.drainEvents();events.push(...added);
 if(step<21750)continue;
 const interval=sim.t<4.8||sim.t>=32.2?50:500;
 if(step%interval===0||added.length){
   const f=observeFrame(sim,c);frames.push(keys.map(key=>f[key]));
 }
}
const output=JSON.stringify({keys,frames,events,base},(k,v)=>typeof v==='number'?+v.toFixed(9):v);
require('node:fs').writeFileSync(require('node:path').join(__dirname,'../assets/seed8.json'),output);
