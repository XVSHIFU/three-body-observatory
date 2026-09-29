const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {generateWorld}=require('./worlds'),{ConfinedSimulation:S}=require('./confined-physics'),{PersistentSimulation:P}=require('./persistent-physics'),{PersistentCivilization:C}=require('./persistent-civilization');
for(let seed=0;seed<128;seed++){const w=generateWorld(seed,'v5');assert.deepEqual(w,generateWorld(seed,'v5'));assert(w.confinement);new S(w);}
const w=generateWorld(3,'v5');
// V5 dormancy is viable at -140 C without forcing a new civilization number.
{
 const s=new S(w),c=new C(s,w);c.alive=true;c.born=0;const health=c.eco.health,number=c.number;
 c.updateLife({...c.climate,temperature:-140,bodyState:'脱水',era:'乱纪元',terminal:false},1,1,s);
 assert.equal(c.eco.health,health);assert.equal(c.number,number);assert(c.alive);
 const old=new P(generateWorld(3,'v4')),legacy=new C(old,generateWorld(3,'v4'));assert.equal(legacy.rules.low,-100);assert.equal(c.rules.low,-180);
 const make=()=>{const c=new C(s,w);c.alive=true;c.born=0;return c;},exposed=make(),sheltered=make();exposed.narrative.stats.shelter=0;sheltered.narrative.stats.shelter=100;
 const hot={...c.climate,temperature:220,bodyState:'脱水',terminal:false};exposed.updateLife(hot,.2,.2);sheltered.updateLife(hot,.2,.2);assert(exposed.eco.health<sheltered.eco.health);
}
// Positive two-body escape energy cannot prove escape in a confining field.
{
 const {NarrativeEngine:N}=require('./narrative-engine'),sim={m:[1,1,1],p:[100,0,0,-.5,0,0,.5,0,0],v:[1,0,0,0,-.7,0,0,.7,0]},c={p:[101,0,0],v:[1,1,0],climate:{planetDistances:[1,101.5,100.5]},emit(){}};
 const a=new N(1,1,0),b=new N(1,1,0);for(let i=0;i<21;i++){a.astronomy(c,sim,i*.05);b.astronomy(c,{...sim,confinement:w.confinement},i*.05);}assert(a.away);assert(!b.away);
}
// Analytic force matches -grad(U)/mass, including the moving COM reaction.
{
 const s=new S(w),p=new P(w);s.y[0]+=5;p.y=[...s.y];const a=s.derivative(s.y),b=p.derivative(s.y),m=[...s.m,s.planetMass],force=[0,0,0];
 for(let i=0;i<4;i++)for(let k=0;k<3;k++){
  const j=3*i+k,yp=[...s.y],ym=[...s.y],eps=1e-5;yp[j]+=eps;ym[j]-=eps;
  const expected=-(s.field(yp).potential-s.field(ym).potential)/(2*eps*m[i]);assert(Math.abs(a[12+j]-b[12+j]-expected)<2e-5);force[k]+=m[i]*(a[12+j]-b[12+j]);
 }assert(Math.hypot(...force)<1e-12);
 const translated=s.y.map((x,i)=>i<12?x+[10,-3,5][i%3]:x);assert(Math.abs(s.energy(translated)-s.energy())<1e-10);
 const zero=new S({...w,confinement:{...w.confinement,strength:0}}),plain=new P(w);assert.deepEqual(zero.derivative(zero.y),plain.derivative(plain.y));assert.equal(zero.energy(),plain.energy());
}
function run(s,c,n){for(let i=0;i<n;i++){const ok=s.step();c?.observe(s);if(!ok&&s.reason)throw Error(s.reason);}}
for(const seed of [1,3,7]){
 const w=generateWorld(seed,'v5'),a=new S(w),c=new C(a,w);run(a,c,2000);const cp=JSON.parse(JSON.stringify(a.checkpoint())),b=S.restore(cp),d=C.restore(JSON.parse(JSON.stringify(c.snapshot())),b);assert.deepEqual(a.checkpoint(),b.checkpoint());
 run(a,c,1500);run(b,d,500);run(b,d,1000);assert.deepEqual(a.checkpoint(),b.checkpoint());assert.deepEqual(c.snapshot(),d.snapshot());
 const bad=structuredClone(cp);bad.confinement.strength=-1;assert.throws(()=>S.restore(bad));bad.confinement.strength=.03;bad.e0+=1;assert.throws(()=>S.restore(bad));
 a.retirePlanet('行星与恒星接触');const retired=S.restore(JSON.parse(JSON.stringify(a.checkpoint())));run(a,null,300);run(retired,null,300);assert.deepEqual(a.checkpoint(),retired.checkpoint());
}
{
 const a=new S(w,.0002),b=new S(w,.0001);run(a,null,10000);run(b,null,20000);const error=Math.max(...a.y.map((x,i)=>Math.abs(x-b.y[i])));assert(error<1e-5);console.log('half-step error',error);
}
const html=fs.readFileSync('index.html','utf8'),source=['physics-source','worker-source'].map(id=>html.match(new RegExp(`<script id="${id}" type="text/plain">([\\s\\S]*?)</script>`))[1]).join('\n');
function worker(){let output;const ctx=vm.createContext({structuredClone,postMessage:x=>output=structuredClone(x)});vm.runInContext(source,ctx);return async d=>{await ctx.onmessage({data:d});assert.notEqual(output.type,'error',output.message);return output;};}
(async()=>{const a=worker(),b=worker();await a({type:'init',scene:w});const mid=await a({type:'advance',steps:1500});assert(mid.checkpoint.physics.confinement);await b({type:'init',scene:{initial:w,checkpoint:mid.checkpoint}});assert.deepEqual(await a({type:'advance',steps:555}),await b({type:'advance',steps:555}));console.log('PASS: deterministic seeds, force gradient, momentum, translation, zero-force equivalence, total energy, retirement, JSON continuation and bundled Worker.');})().catch(e=>{console.error(e);process.exitCode=1;});
