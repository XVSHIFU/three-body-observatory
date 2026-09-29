const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {generateWorld}=require('./worlds.js');
const {Simulation}=require('./physics.js');
const {Civilization}=require('./civilization.js');
const initial=generateWorld(3299726345,'v1'),s=new Simulation(initial),c=new Civilization(s,initial),events=[];let oldCheckpoint,maxPlanetRadius=0;
for(let i=0;i<1500000;i++){
 const old=s.p;assert(s.step(),s.reason);c.advance(old,s);events.push(...c.drainEvents());maxPlanetRadius=Math.max(maxPlanetRadius,Math.hypot(...c.p));
 if(i===1481039){
  oldCheckpoint={format:'three-body-checkpoint/v2',physics:s.checkpoint(),civilization:structuredClone(c.snapshot()),twin:null,tick:s.steps};
  const d=oldCheckpoint.civilization;for(const key of ['narrative','narrativeSeed','eventSerial','observationVersion'])delete d[key];
  d.stageName='传承时代';d.story.stage=4;d.terminal=true;d.alive=false;d.climate.cause='天体逃逸';d.climate.terminal=true;
  d.lastDeath={number:1,start:d.born,end:d.t,lifespan:(d.t-d.born)*1000,cause:'天体逃逸'};d.records=[d.lastDeath];d.number=2;
  d.logs=[{t:d.t,year:d.t*1000,text:'第1号文明毁灭于天体逃逸',kind:'death'},{t:d.t,year:d.t*1000,text:'天体逃逸；本轮文明叙事终止',kind:'terminal'}];
 }
}
assert.equal(s.t,300);assert(c.alive&&!c.terminal);assert(maxPlanetRadius>80);assert.equal(c.records.length,0);
assert.equal(events.filter(e=>e.eventId==='range_crossing').length,1);assert.equal(events.filter(e=>e.eventId==='departed_0').length,1);assert(events.some(e=>e.year>296208&&e.kind==='civilization'));
const world={format:'three-body-world/v2',worldId:'narrative-validation-3299726345',initial,checkpoint:{format:'three-body-checkpoint/v2',physics:s.checkpoint(),civilization:c.snapshot(),twin:null,tick:s.steps},chronicle:events,view:{yaw:.15,pitch:.3,roll:0,distance:.34,freePos:[0,0,5.3],cameraMode:'planet',frame:'inertial',bodyScale:0,displayVersion:2,cameraVersion:3,cameraZoom:1,cameraPan:[0,0,0],orbitAutoFrame:true,orbitDistance:5.3}};
fs.writeFileSync('narrative-preview-world.json',JSON.stringify(world));
oldCheckpoint.physics=s.checkpoint();oldCheckpoint.tick=s.steps;
const legacyWorld={...world,worldId:'narrative-legacy-validation',checkpoint:oldCheckpoint,chronicle:[]};fs.writeFileSync('narrative-legacy-world.json',JSON.stringify(legacyWorld));
const src=['physics.js','narrative-events.js','narrative-engine.js','civilization.js','worker.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
(async()=>{
 const messages=[];const context=vm.createContext({structuredClone,setTimeout,postMessage:x=>messages.push(structuredClone(x))});vm.runInContext(src,context);
 await context.onmessage({data:{type:'init',scene:legacyWorld}});const ready=messages.at(-1);assert.equal(ready.type,'ready',JSON.stringify(ready));assert(ready.state.civilization.alive&&!ready.state.civilization.terminal);assert.equal(ready.state.t,oldCheckpoint.civilization.t);assert.equal(ready.state.civilization.logs.filter(e=>e.superseded).length,2);
 await context.onmessage({data:{type:'advance',steps:3000}});assert(messages.at(-1).state.civilization.alive);
 console.log(JSON.stringify({pass:true,seed:initial.seed,year:s.t*1000,alive:c.alive,events:events.length,recent:c.logs.length,stage:c.snapshot().stageName,planetRadius:Math.hypot(...c.p),temperature:c.climate.temperature,recoveredAt:ready.state.t*1000,physicalEnergyError:s.snapshot().de}));
})().catch(error=>{console.error(error);process.exitCode=1;});


