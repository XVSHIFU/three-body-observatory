const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {generateWorld}=require('./worlds'),{PersistentSimulation:S}=require('./persistent-physics'),{PersistentCivilization:C}=require('./persistent-civilization');
const {ScientificSimulation:OldS}=require('./science-physics');
const make=(seed=3)=>{const w=generateWorld(seed,'v4'),s=new S(w),c=new C(s,w);return {w,s,c};};
const run=(s,c,n)=>{for(let i=0;i<n;i++){const ok=s.step();c?.observe(s);c?.drainEvents();if(!ok&&s.reason)break;}};
const good={temperature:15,era:'恒纪元',bodyState:'浸泡',cause:'',terminal:false,planetDistances:[1,5,10],starDistances:[5,5,10],flux:1361};
const cold={...good,temperature:-220,bodyState:'脱水',era:'乱纪元',cause:'持续严寒'};
const variants=new Set(),families=new Set();
for(let seed=0;seed<256;seed++){
 const w=generateWorld(seed,'v4');assert.deepEqual(w,generateWorld(seed,'v4'));const s=new S(w);assert(!s.reason);assert(s.minDist()>Math.max(...s.radii)*2);assert(w.orbitDesign.outerA/w.orbitDesign.innerA>w.orbitDesign.tripleCritical);variants.add(JSON.stringify([w.m,w.p,w.v]));families.add(w.family);
}
assert.equal(variants.size,256);assert.equal(families.size,2);
// The same four-body initial data has exactly the same forces in both policies.
{const {w,s,c}=make();const old=new OldS(w);run(s,c,10000);run(old,null,10000);assert.deepEqual(s.y,old.y);}
// Phase names cannot kill society; viable sleeping residents keep their number.
{const {c}=make();let t=.1;c.updateLife(good,t,.1);assert(c.alive);for(let i=0;i<200;i++){const v={...good,era:'乱纪元',bodyState:'脱水',temperature:-70};c.narrative.stats.resources=80;c.updateLife(v,t+=.1,.1);}assert(c.alive);assert.equal(c.number,1);assert(!c.records.length);}
{const {c}=make();let t=.1;c.updateLife(good,t,.1);for(let i=0;i<200;i++)c.updateLife({...good,era:'乱纪元'},t+=.1,.1);assert(c.alive);assert.equal(c.number,1);}
// Sustained actual damage ends a civilization; warming rebuilds from survivors.
{const {c}=make();let t=.1;c.updateLife(good,t,.1);for(let i=0;i<5000&&c.alive;i++)c.updateLife(cold,t+=.001,.001);assert(!c.alive);assert(!c.eco.extinct);assert.equal(c.number,2);for(let i=0;i<5000&&!c.alive;i++)c.updateLife(good,t+=.001,.001);assert(c.alive);assert.equal(c.number,2);assert(c.logs.some(e=>e.eventId==='survivor_rebuild'));}
// Complete loss of the civil population is not instantaneous intelligent respawn.
{const {c}=make();let t=.1;c.updateLife(good,t,.1);for(let i=0;i<30000&&!c.eco.extinct;i++)c.updateLife(cold,t+=.001,.001);assert(c.eco.extinct);assert(c.history.recovery);const required=c.history.recovery.required;c.updateLife(good,t+=.1,.1);assert(!c.alive);assert(c.eco.extinct);const before=c.history.recovery.progress;c.updateLife(cold,t+=.01,.01);assert(c.history.recovery.progress<before);for(let i=0;i<Math.ceil(required/1000)+1&&c.eco.extinct;i++)c.updateLife(good,t+=1,1);assert(!c.eco.extinct);assert(!c.alive);assert.equal(c.narrative.stats.knowledge<20,true);c.updateLife(good,t+=.075,.075);assert(c.alive);assert.equal(c.number,2);assert(c.logs.some(e=>e.eventId==='evolution_settlement'));}
// JSON state, recovery RNG and batching are deterministic; malformed stages fail.
for(const seed of [1,3,13]){
 const {s,c}=make(seed);run(s,c,3333);const d=JSON.parse(JSON.stringify(c.snapshot())),s2=S.restore(JSON.parse(JSON.stringify(s.checkpoint()))),c2=C.restore(d,s2);run(s,c,4000);run(s2,c2,777);run(s2,c2,3223);assert.deepEqual(s.checkpoint(),s2.checkpoint());assert.deepEqual(c.snapshot(),c2.snapshot());
 const bad=structuredClone(c.snapshot());bad.history.biosphere=101;assert.throws(()=>C.restore(bad,s));
 // Enter a recovery state at a valid physical checkpoint and resume it exactly.
 c.endSociety(s.t,'验证场景：群体消亡');c.eco.extinct=true;c.eco.collapsed=false;c.history.recovery={progress:100,required:30000,stage:0,started:s.t};const r=C.restore(JSON.parse(JSON.stringify(c.snapshot())),s);run(s,c,1000);const rs=S.restore(s2.checkpoint());run(rs,r,1000);assert.deepEqual(c.snapshot(),r.snapshot());
}
// Physical planet loss does not end the stars. No fabricated replacement planet.
{
 const binary={model:'science-fiction/v3',historyPolicy:'persistent-world/v4',m:[1,1,.08],p:[-.5,0,0,.5,0,0,10000,0,0],v:[0,-.7,0,0,.7,0,0,0,0],observer:{p:[-.49,0,0],v:[-20,0,0]}};
 const s=new S(binary,.0002,false),c=new C(s,binary,false);run(s,c,100);assert(s.retiredPlanet);assert(c.terminal);assert(!s.reason);const last=[...s.planet.p],star=[...s.p];run(s,c,1000);assert.deepEqual(s.planet.p,last);assert.notDeepEqual(s.p,star);
 const s2=S.restore(JSON.parse(JSON.stringify(s.checkpoint()))),c2=C.restore(JSON.parse(JSON.stringify(c.snapshot())),s2);run(s,c,300);run(s2,c2,300);assert.deepEqual(s.checkpoint(),s2.checkpoint());assert.deepEqual(c.snapshot(),c2.snapshot());
}
// Stellar contact is a pause, not a false report that all three stars died.
{
 const w=generateWorld(5,'v4');w.p=[-.006,0,0,.006,0,0,10000,0,0];w.v=[3,0,0,-3,0,0,0,0,0];w.observer={p:[0,100,0],v:[0,0,0]};const s=new S(w,.0002,false),c=new C(s,w,false);run(s,c,100);assert.equal(s.event.type,'stellar-contact');assert(!c.terminal);assert.equal(c.eco.phase,'模型边界');
}
// Accuracy at a predeclared seed (not a claim of identical chaotic long futures).
{
 const w=generateWorld(13,'v4'),a=new S(w,.0002),b=new S(w,.0001);run(a,null,10000);run(b,null,20000);const error=Math.max(...a.y.map((x,i)=>Math.abs(x-b.y[i])));assert(error<1e-5);console.log('half-step max coordinate difference:',error);
}
// Run the delivered worker, including checkpoint routing, not only Node classes.
const html=fs.readFileSync('index.html','utf8'),source=['physics-source','worker-source'].map(id=>html.match(new RegExp(`<script id="${id}" type="text/plain">([\\s\\S]*?)</script>`))[1]).join('\n');
function worker(){let output;const ctx=vm.createContext({structuredClone,postMessage:x=>output=structuredClone(x)});vm.runInContext(source,ctx);return async d=>{await ctx.onmessage({data:d});assert.notEqual(output.type,'error',output.message);return output;};}
(async()=>{const a=worker(),b=worker(),w=generateWorld(13,'v4');await a({type:'init',scene:w});const mid=await a({type:'advance',steps:333});await b({type:'init',scene:{initial:w,checkpoint:mid.checkpoint}});assert.deepEqual(await a({type:'advance',steps:999}),await b({type:'advance',steps:999}));console.log('PASS: 256 seeds, intact Newtonian orbits, dormancy, collapse/rebirth, conditional ecology, JSON replay, planet retirement, stellar boundary and bundled Worker.');})().catch(e=>{console.error(e);process.exitCode=1;});
