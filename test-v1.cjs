const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {Simulation,PRESETS}=require('./physics.js');
const {Civilization}=require('./civilization.js');
const {playbackCredit}=require('./runtime.js');
// Restore during incubation, life, terminal state; JSON roundtrip must be lossless.
for(const steps of [100,1000,6000]){
 let s=new Simulation(PRESETS.spatial),c=new Civilization(s,PRESETS.spatial);
 function run(s,c,n){for(let i=0;i<n;i++){const old=s.p;s.step();c.advance(old,s);}}
 run(s,c,steps);
 const archive=JSON.parse(JSON.stringify({physics:s.checkpoint(),civilization:c.snapshot()}));
 const restored=Simulation.restore(archive.physics),civilization=Civilization.restore(archive.civilization,restored);
 run(s,c,600);run(restored,civilization,600);
 assert.deepEqual(restored.checkpoint(),s.checkpoint());assert.deepEqual(civilization.snapshot(),c.snapshot());
 const corrupt=structuredClone(archive);corrupt.physics.a[0]+=1;assert.throws(()=>Simulation.restore(corrupt.physics));
 corrupt.civilization.logs=[{text:42}];assert.throws(()=>Civilization.restore(corrupt.civilization,restored));
}
// Same elapsed wall time, independent display rates. Boundary rounding <= one physics step.
for(const fps of [15,30,60,144])for(const rate of [.25,1,5,25,170]){
 let credit=0,steps=0;
 for(let i=0;i<fps*60;i++){credit=playbackCredit(credit,1/fps,rate,.0002);const n=Math.floor(credit);steps+=n;credit-=n;}
 assert(Math.abs(steps*.0002*1000-60*rate)<=.200001,`${fps} FPS ${rate} yr/s`);
}
// Real Worker protocol, including half-step comparison continuation and damaged archives.
const src=['physics.js','narrative-events.js','narrative-engine.js','civilization.js','worker.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
function worker(){let output;const context=vm.createContext({structuredClone,postMessage:x=>output=structuredClone(x)});vm.runInContext(src,context);return d=>{context.onmessage({data:d});return output;};}
const first=worker();assert.equal(first({type:'init',scene:PRESETS.spatial,compare:'half'}).type,'ready');
const before=first({type:'advance',steps:937}),second=worker();
assert.equal(second({type:'init',scene:{checkpoint:JSON.parse(JSON.stringify(before.checkpoint))}}).type,'ready');
const a=first({type:'advance',steps:1234}),b=second({type:'advance',steps:1234});assert.equal(JSON.stringify(a),JSON.stringify(b));
const bad=structuredClone(before.checkpoint);bad.civilization.suitable=-1;assert.equal(worker()({type:'init',scene:{checkpoint:bad}}).type,'error');
const incorrect=structuredClone(before.checkpoint);incorrect.physics.a[0]+=1;assert.equal(worker()({type:'init',scene:{checkpoint:incorrect}}).type,'error');
const small=worker();small({type:'init',scene:{...PRESETS.spatial,h:.00001},compare:'half'});const smallState=small({type:'advance',steps:20});assert.equal(worker()({type:'init',scene:{checkpoint:smallState.checkpoint}}).type,'ready');
for(const key of ['eight','triangle']){const sc=structuredClone(PRESETS[key]);sc.observer=key==='eight'?{p:[0,.85,.25],v:[-.7,0,0]}:{p:[0,0,.6],v:[.4,0,0]};const p=worker()({type:'init',scene:sc});assert(!p.state.civilization.terminal,`${key} observer terminal at start`);}
console.log('PASS: exact checkpoints (incubation/alive/terminal), Worker + comparison resume, invalid archives, time at 15/30/60/144 FPS, safe preset observer starts.');
