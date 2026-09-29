const fs=require('node:fs');
fs.mkdirSync('verification',{recursive:true});
const {generateWorld}=require('./worlds'),{PersistentSimulation:P}=require('./persistent-physics'),{ConfinedSimulation:S}=require('./confined-physics'),{PersistentCivilization:C}=require('./persistent-civilization');
const horizon=Number(process.env.AUDIT_YEARS||30000),count=Number(process.env.AUDIT_SEEDS||8),h=Number(process.env.AUDIT_STEP||.001),rows=[];
for(let seed=Number(process.env.AUDIT_START||1);seed<Number(process.env.AUDIT_START||1)+count;seed++)for(const mode of (process.env.AUDIT_MODES||'v4,none,weak,moderate').split(',')){
 const w=generateWorld(seed,mode==='v4'?'v4':'v5');if(w.confinement)w.confinement.strength={none:0,weak:.03,moderate:.3}[mode];
 const s=mode==='v4'?new P(w,h):new S(w,h),c=new C(s,w);let lo=Infinity,hi=-Infinity,chaos=0,samples=0,births=0,deaths=0,encounters=0,inside=false,maxRadius=0;
 for(let i=0;i<Math.round(horizon/1000/h);i++){
  const ok=s.step();c.observe(s);for(const e of c.drainEvents()){if(e.kind==='birth')births++;if(e.eventId==='society_end')deaths++;}
  if(i%50===0){lo=Math.min(lo,c.climate.temperature);hi=Math.max(hi,c.climate.temperature);chaos+=c.climate.era==='乱纪元';samples++;const close=s.minDist()<1;if(close&&!inside)encounters++;inside=close;maxRadius=Math.max(maxRadius,...[0,1,2].map(j=>Math.hypot(...s.p.slice(3*j,3*j+3))));}
  if(!ok&&s.reason)break;
 }
 const Type=mode==='v4'?P:S,resumed=Type.restore(JSON.parse(JSON.stringify(s.checkpoint())));C.restore(JSON.parse(JSON.stringify(c.snapshot())),resumed);
 const row={seed,mode,year:s.t*1000,reason:s.reason,planetLost:!!s.retiredPlanet,births,deaths,number:c.number,alive:c.alive,extinct:c.eco.extinct,phase:c.eco.phase,recovery:c.history.recovery,temperature:[lo,hi],chaosFraction:chaos/samples,encounters,maxRadius,energyError:s.snapshot().de};rows.push(row);console.log(JSON.stringify(row));
}
fs.writeFileSync(`verification/confined-${process.env.AUDIT_NAME||'comparison'}.json`,JSON.stringify({h,horizon,count,rows},null,2));
