const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {Simulation,PRESETS}=require('./physics.js');
const {Civilization}=require('./civilization.js');
const source=['physics.js','narrative-events.js','narrative-engine.js','civilization.js','worker.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
let packet;
const context=vm.createContext({structuredClone,postMessage:value=>packet=structuredClone(value)});
vm.runInContext(source,context);
const scene={...structuredClone(PRESETS.eight),observer:{p:[0,.85,.25],v:[-.7,0,0]}};
context.onmessage({data:{type:'init',scene}});
const sim=new Simulation(scene),civilization=new Civilization(sim,scene);
let sampled=0,stopped=0,terminalPosition=false;
for(let batch=0;batch<4;batch++){
 context.onmessage({data:{type:'advance',steps:1000}});
 assert.equal(packet.type,'state');
 const samples=new Map(packet.samples.map(sample=>[sample.t,sample]));
 for(let i=0;i<1000;i++){
  const stars=sim.p,wasTerminal=civilization.terminal;
  sim.step();civilization.advance(stars,sim);
  const sample=samples.get(sim.t);
  if(!sample)continue;
  assert.deepEqual(sample.p,[...sim.p]);
  if(wasTerminal){assert.equal(sample.planet,null);stopped++;}
  else{assert.deepEqual(sample.planet,[...civilization.p]);sampled++;}
  if(!wasTerminal&&civilization.terminal)terminalPosition=true;
 }
}
assert(sampled>0);assert(stopped>0);assert(terminalPosition);
console.log('PASS: star and planet trails match integrated positions; final impact sample preserved; terminal planet stops sampling.');
