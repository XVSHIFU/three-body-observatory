// Same Newtonian integrator. Once the planet is physically lost, retain the
// three stars and explicitly omit debris (3e-6 solar masses); never respawn it.
const PersistentPhysicsBase=typeof module!=='undefined'?require('./science-physics.js').ScientificSimulation:ScientificSimulation;
class PersistentSimulation extends PersistentPhysicsBase {
 constructor(scene,h=.0002,center=true){super(scene,h,center);this.historyPolicy='persistent-world/v4';this.retiredPlanet=null;}
 get bodyCount(){return this.retiredPlanet?3:4;}
 derivative(y){
  if(!this.retiredPlanet)return super.derivative(y);
  const out=[...y.slice(12),...Array(12).fill(0)];out[9]=out[10]=out[11]=0;
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const d=[0,1,2].map(k=>y[3*j+k]-y[3*i+k]),f=1/Math.hypot(...d)**3;for(let k=0;k<3;k++){out[12+3*i+k]+=this.m[j]*d[k]*f;out[12+3*j+k]-=this.m[i]*d[k]*f;}}return out;
 }
 encounterStep(y){if(!this.retiredPlanet)return super.encounterStep(y);let bound=this.h;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const r=this.separation(y,i,j),v=Math.hypot(...[0,1,2].map(k=>y[12+3*j+k]-y[12+3*i+k]));bound=Math.min(bound,.035*Math.sqrt(r**3/(this.m[i]+this.m[j])),.035*r/Math.max(v,1e-12));}return bound;}
 contact(a,b){if(!this.retiredPlanet)return super.contact(a,b);for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const r=[0,1,2].map(k=>a[3*j+k]-a[3*i+k]),d=r.map((x,k)=>b[3*j+k]-b[3*i+k]-x),dd=d.reduce((s,x)=>s+x*x,0),u=dd?Math.max(0,Math.min(1,-r.reduce((s,x,k)=>s+x*d[k],0)/dd)):0;if(Math.hypot(...r.map((x,k)=>x+u*d[k]))<=this.radius(i)+this.radius(j))return {type:'stellar-contact',pair:[i,j]};}return null;}
 energy(y=this.y){if(!this.retiredPlanet)return super.energy(y);let e=0;for(let i=0;i<3;i++){for(let k=0;k<3;k++)e+=.5*this.m[i]*y[12+3*i+k]**2;for(let j=i+1;j<3;j++)e-=this.m[i]*this.m[j]/this.separation(y,i,j);}return e;}
 angularMomentum(){if(!this.retiredPlanet)return super.angularMomentum();const l=[0,0,0];for(let i=0;i<3;i++)for(let k=0;k<3;k++){const a=(k+1)%3,b=(k+2)%3;l[k]+=this.m[i]*(this.y[3*i+a]*this.y[12+3*i+b]-this.y[3*i+b]*this.y[12+3*i+a]);}return l;}
 retirePlanet(cause){
  if(this.retiredPlanet)return;
  this.retiredPlanet={at:this.t,cause,omittedMass:this.planetMass,energyBefore:this.energy(),angularBefore:this.angularMomentum()};
  this.y[21]=this.y[22]=this.y[23]=0;this.sync();this.e0=this.energy();this.l0=this.angularMomentum();
  if(this.event?.type==='planet-contact'||this.reason.startsWith('潮汐破坏估计')){this.reason='';this.event=null;}
 }
 // Contact is first observed by the civilization layer, then it retires the
 // planet. Do not silently discard the physical event in the stepping routine.
 snapshot(){return {...super.snapshot(),historyPolicy:'persistent-world/v4',retiredPlanet:structuredClone(this.retiredPlanet||null)};}
 static restore(d){
  if(d?.historyPolicy!=='persistent-world/v4')throw Error('持续世界物理版本无效。');
  const r=d.retiredPlanet;
  if(r!==null&&(!r||!Number.isFinite(r.at)||r.at<0||r.at>d.t||!['行星与恒星接触','潮汐破坏（简化估计）'].includes(r.cause)||r.omittedMass!==3.003e-6||!Number.isFinite(r.energyBefore)||!Array.isArray(r.angularBefore)||r.angularBefore.length!==3||!r.angularBefore.every(Number.isFinite)||d.y?.slice(21).some(x=>x!==0)))throw Error('行星封存状态无效。');
  // The base class validates every original checkpoint field. Its four-body
  // energy baseline is temporarily reconstructed only for a retired planet.
  const legacy=structuredClone(d);
  if(r){
   if(!Array.isArray(d.y)||d.y.length!==24||d.y.some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)||JSON.stringify([...d.p,...d.planet.p,...d.v,...d.planet.v])!==JSON.stringify(d.y))throw Error('封存行星坐标无效。');
   // The frozen marker may later lie inside a moving star. Validate the active
   // three-body checkpoint with a distant dummy observer, then restore the
   // inert historical marker. It must not fail live-body overlap validation.
   const corners=Array.from({length:8},(_,i)=>[0,1,2].map(k=>(i&(1<<k)?1:-1)*900000));
   const marker=corners.find(p=>[0,1,2].every(i=>Math.hypot(...p.map((x,k)=>x-d.p[3*i+k]))>1));
   legacy.planet={p:marker,v:[0,0,0]};legacy.observer=structuredClone(legacy.planet);legacy.y.splice(9,3,...marker);
   const probe=new PersistentPhysicsBase({...legacy,observer:legacy.planet},d.h,false);legacy.e0=probe.energy();
  }
  const s=PersistentPhysicsBase.restore(legacy);Object.setPrototypeOf(s,PersistentSimulation.prototype);s.historyPolicy=d.historyPolicy;s.retiredPlanet=structuredClone(r);s.e0=d.e0;s.l0=[...d.l0];if(r){s.y=[...d.y];s.sync();}
  if(!Number.isFinite(d.e0)||Math.abs((s.energy()-s.e0)/Math.max(Math.abs(s.e0),1e-15))>1.01e-5)throw Error('持续世界守恒误差超出容限。');return s;
 }
}
if(typeof module!=='undefined')module.exports={PersistentSimulation};
