// Fictional, translation-invariant outer potential. No resets or random kicks.
const ConfinedBase=typeof module!=='undefined'?require('./persistent-physics.js').PersistentSimulation:PersistentSimulation;
class ConfinedSimulation extends ConfinedBase {
 constructor(scene,h=.0002,center=true){
  super(scene,h,center);
  if(scene.model!=='science-fiction/v3'||scene.historyPolicy!=='persistent-world/v4')throw Error('外围约束需要持续世界的物理与文明规则。');
  this.confinement=ConfinedSimulation.validateConstraint(scene.confinement);
  this.e0=this.energy();
 }
 static validateConstraint(c){
  if(c?.version!==1||!Number.isFinite(c.radius)||c.radius<.5||c.radius>100||!Number.isFinite(c.strength)||c.strength<0||c.strength>10)throw Error('外围约束参数无效。');
  return {version:1,radius:c.radius,strength:c.strength};
 }
 field(y){
  const n=this.bodyCount,m=[...this.m,this.planetMass].slice(0,n),M=m.reduce((a,b)=>a+b,0),center=[0,1,2].map(k=>m.reduce((s,v,i)=>s+v*y[3*i+k],0)/M);
  const gradients=[],mean=[0,0,0];let potential=0;
  for(let i=0;i<n;i++){
   const d=center.map((x,k)=>y[3*i+k]-x),r=Math.hypot(...d),excess=Math.max(0,r-this.confinement.radius),f=this.confinement.strength*excess**2/Math.max(r,1e-15),g=d.map(x=>f*x);
   gradients.push(g);potential+=m[i]*this.confinement.strength*excess**3/3;
   for(let k=0;k<3;k++)mean[k]+=m[i]*g[k]/M;
  }
  return {potential,gradients,mean};
 }
 derivative(y){const out=super.derivative(y);if(this.confinement){const f=this.field(y);for(let i=0;i<this.bodyCount;i++)for(let k=0;k<3;k++)out[12+3*i+k]+=f.mean[k]-f.gradients[i][k];}return out;}
 energy(y=this.y){return super.energy(y)+(this.confinement?this.field(y).potential:0);}
 snapshot(){return {...super.snapshot(),...(this.confinement?{confinement:{...this.confinement},energyConvention:'gravity-plus-confinement/v1'}:{})};}
 static restore(d){
  const constraint=ConfinedSimulation.validateConstraint(d.confinement);
  if(d.energyConvention!=='gravity-plus-confinement/v1')throw Error('约束能量版本无效。');
  // Validate the old checkpoint contract with its gravitational energy; then
  // independently validate the saved total energy including the outer potential.
  const probe=Object.create(ConfinedSimulation.prototype);probe.m=Float64Array.from(d.m||[]);probe.planetMass=3.003e-6;probe.y=d.y;probe.retiredPlanet=d.retiredPlanet;probe.confinement=constraint;
  const legacy={...d,e0:ConfinedBase.prototype.energy.call(probe)};
  const s=ConfinedBase.restore(legacy);Object.setPrototypeOf(s,ConfinedSimulation.prototype);s.confinement=constraint;s.e0=d.e0;
  if(!Number.isFinite(s.e0)||Math.abs((s.energy()-s.e0)/Math.max(Math.abs(s.e0),1e-15))>1.01e-5)throw Error('外围约束总能量误差超出容限。');return s;
 }
}
if(typeof module!=='undefined')module.exports={ConfinedSimulation};
