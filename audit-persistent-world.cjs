const fs=require('node:fs'),assert=require('node:assert/strict');
fs.mkdirSync('verification',{recursive:true});
const {generateWorld}=require('./worlds'),{PersistentSimulation:S}=require('./persistent-physics'),{PersistentCivilization:C}=require('./persistent-civilization');
const quick=process.argv.includes('--pilot'),deep=process.argv.includes('--deep'),fast=process.argv.includes('--fast'),h=quick||fast||deep?.001:.0002,horizon=deep?1000000:quick?10000:100000;
const seeds=deep?[1,3,7,13]:Array.from({length:16},(_,i)=>i+1);
const rows=[],start=performance.now();
for(const seed of seeds){
 const w=generateWorld(seed,'v4'),s=new S(w,h),c=new C(s,w);let minT=Infinity,maxT=-Infinity,maxEnergy=0,chaos=0,calm=0,births=0,deaths=0,minDist=Infinity,escaped=false;
 for(let i=0;i<Math.round(horizon/1000/h);i++){
  const ok=s.step();c.observe(s);for(const e of c.drainEvents()){if(e.kind==='birth')births++;if(e.kind==='death')deaths++;}
  if(!ok&&s.reason)break;
  if(i%50===0){minT=Math.min(minT,c.climate.temperature);maxT=Math.max(maxT,c.climate.temperature);maxEnergy=Math.max(maxEnergy,Math.abs(s.snapshot().de));minDist=Math.min(minDist,s.minDist());if(c.climate.era==='乱纪元')chaos++;if(c.climate.era==='恒纪元')calm++;}
  if(i%1000===0){for(let k=0;k<3;k++){const others=[0,1,2].filter(j=>j!==k),M=others.reduce((sum,j)=>sum+s.m[j],0),r=[0,1,2].map(a=>s.p[3*k+a]-others.reduce((sum,j)=>sum+s.m[j]*s.p[3*j+a],0)/M),v=[0,1,2].map(a=>s.v[3*k+a]-others.reduce((sum,j)=>sum+s.m[j]*s.v[3*j+a],0)/M),R=Math.hypot(...r),V2=v.reduce((sum,x)=>sum+x*x,0);if(R>w.orbitDesign.outerA*5&&V2/2-(M+s.m[k])/R>0&&r.reduce((sum,x,a)=>sum+x*v[a],0)>0)escaped=true;}}
 }
 const s2=S.restore(JSON.parse(JSON.stringify(s.checkpoint()))),c2=C.restore(JSON.parse(JSON.stringify(c.snapshot())),s2);assert.deepEqual(s.checkpoint(),s2.checkpoint());assert.deepEqual(c.snapshot(),c2.snapshot());
 const row={seed,family:w.family,year:s.t*1000,reason:s.reason,stellarEscape:escaped,planetLost:!!s.retiredPlanet,number:c.number,alive:c.alive,recovery:!!c.history.recovery,births,deaths,temperature:[minT,maxT],chaosFraction:chaos/Math.max(1,chaos+calm),maxEnergy,minStellarDistance:minDist};rows.push(row);console.log(JSON.stringify(row));
}
const report={version:'persistent-world/v4',h,horizon,elapsedSeconds:(performance.now()-start)/1000,starsRetained:rows.filter(r=>!r.reason&&!r.stellarEscape&&r.year>=horizon-1).length,total:rows.length,rows};
fs.writeFileSync(`verification/persistent-world-${deep?'deep':quick?'pilot':fast?'fast':'audit'}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({...report,rows:undefined}));
if(!quick)assert(report.starsRetained/report.total>=.9,'initial ensemble fails the predeclared retention criterion');
