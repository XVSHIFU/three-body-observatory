const assert=require('node:assert/strict');
const {generateWorld}=require('./worlds.js');
const {Simulation,PRESETS,validateScene}=require('./physics.js');
const {Civilization}=require('./civilization.js');
const stats=[];
for(let seed=1;seed<=24;seed++){
 const scene=generateWorld(seed,'v1');validateScene(scene);assert.deepEqual(scene,generateWorld(seed,'v1'));
 const s=new Simulation(scene),c=new Civilization(s,scene);assert(!c.terminal&&!c.climate.cause);assert(c.climate.temperature>=-55&&c.climate.temperature<=70);
 assert(Math.abs((s.energy()-s.e0))<1e-10);
 let firstDeath=null;
 for(let i=0;i<25000;i++){const old=s.p;if(!s.step())break;c.advance(old,s);if(c.lastDeath&&!firstDeath)firstDeath={year:c.lastDeath.end*1000,cause:c.lastDeath.cause};if(c.terminal)break;}
 stats.push({seed,firstDeath,terminalYear:c.terminal?s.t*1000:null,physicsStop:!!s.reason});
}
assert(new Set(stats.map(s=>JSON.stringify(s.firstDeath))).size>6);
assert(new Set(stats.map(s=>s.terminalYear)).size>1);
assert(stats.some(s=>s.terminalYear===null));
for(const bad of [-1,NaN,1.1,4294967296,'1'])assert.throws(()=>generateWorld(bad));
for(const seed of [0,4294967295])validateScene(generateWorld(seed,'v1'));
// Seed and original observer survive the same JSON serialization as a world archive.
const initial=generateWorld(735,'v1');assert.deepEqual(JSON.parse(JSON.stringify(initial)),generateWorld(735,'v1'));
let baseline=new Simulation(PRESETS.spatial),civilization=new Civilization(baseline,PRESETS.spatial);
while(!civilization.terminal&&!baseline.reason){const old=baseline.p;baseline.step();civilization.advance(old,baseline);}
assert.equal(baseline.t,1.0966);assert(civilization.climate.cause.includes('β 与 γ'));assert(civilization.climate.planetDistances.every(d=>d>.21));
console.log(JSON.stringify({passed:true,horizonYears:5000,worlds:stats},null,2));

