/* AU, solar masses, G=1: one dynamical time unit = 365.25/(2*pi) days.
 * DOPRI 5(4), local error control, four mutually gravitating bodies.
 * Story years remain a separate, explicitly fictional clock.
 */
const SCIENCE_MODEL='science-fiction/v3';
const SCIENCE_UNITS=Object.freeze({length:'AU',mass:'solar-mass',physicalYearsPerUnit:1/(2*Math.PI),secondsPerUnit:365.25*86400/(2*Math.PI),storyYearsPerUnit:1000});
function stellarProperties(m){return {radii:m.map(x=>.00465047*x**.8),luminosity:m.map(x=>x**3.5)};}
class ScientificSimulation {
 constructor(scene,h=.0002,center=true){
  const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
  if(!scene||!finite(scene.m)||scene.m.length!==3||scene.m.some(m=>m<.08||m>8)||!finite(scene.p)||scene.p.length!==9||!finite(scene.v)||scene.v.length!==9||!finite(scene.observer?.p)||scene.observer.p.length!==3||!finite(scene.observer?.v)||scene.observer.v.length!==3||!Number.isFinite(h)||h<.000005||h>.001)throw Error('新模型初值无效：恒星质量需在 0.08～8 太阳质量之间，并提供行星位置与速度。');
  this.model=SCIENCE_MODEL;this.m=Float64Array.from(scene.m);this.planetMass=3.003e-6;this.planetRadius=4.2635e-5;
  const properties=stellarProperties(scene.m);this.radii=properties.radii;this.luminosity=properties.luminosity;
  this.y=[...scene.p,...scene.observer.p,...scene.v,...scene.observer.v];
  if(this.y.some(x=>!Number.isFinite(x)||Math.abs(x)>1e6))throw Error('新模型初值超出数值范围。');
  if(center){const masses=[...this.m,this.planetMass],M=masses.reduce((a,b)=>a+b,0);for(const offset of [0,12])for(let k=0;k<3;k++){const com=masses.reduce((s,m,i)=>s+m*this.y[offset+3*i+k],0)/M;for(let i=0;i<4;i++)this.y[offset+3*i+k]-=com;}}
  this.h=h;this.t0=scene.t||0;this.steps=0;this.t=this.t0;this.reason='';this.event=null;this.substeps=0;this.localError=0;this.minStep=h;this.sync();
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(this.separation(this.y,i,j)<=this.radius(i)+this.radius(j))throw Error('初始天体已经发生物理重叠。');
  this.e0=this.energy();this.l0=this.angularMomentum();
 }
 radius(i){return i===3?this.planetRadius:this.radii[i];}
 separation(y,i,j){return Math.hypot(...[0,1,2].map(k=>y[3*j+k]-y[3*i+k]));}
 sync(){this.p=Float64Array.from(this.y.slice(0,9));this.v=Float64Array.from(this.y.slice(12,21));this.planet={p:this.y.slice(9,12),v:this.y.slice(21,24)};}
 derivative(y){const out=[...y.slice(12),...Array(12).fill(0)],m=[...this.m,this.planetMass];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const d=[0,1,2].map(k=>y[3*j+k]-y[3*i+k]),r=Math.hypot(...d),f=1/(r*r*r);for(let k=0;k<3;k++){out[12+3*i+k]+=m[j]*d[k]*f;out[12+3*j+k]-=m[i]*d[k]*f;}}return out;}
 trial(y,h){
  const rows=[[],[1/5],[3/40,9/40],[44/45,-56/15,32/9],[19372/6561,-25360/2187,64448/6561,-212/729],[9017/3168,-355/33,46732/5247,49/176,-5103/18656],[35/384,0,500/1113,125/192,-2187/6784,11/84]];
  const ks=[];for(const row of rows)ks.push(this.derivative(y.map((x,k)=>x+h*row.reduce((s,c,j)=>s+c*ks[j][k],0))));
  const fifth=rows[6],fourth=[5179/57600,0,7571/16695,393/640,-92097/339200,187/2100,1/40];
  const next=y.map((x,k)=>x+h*fifth.reduce((s,c,j)=>s+c*ks[j][k],0));
  let error=0;for(let k=0;k<24;k++){const diff=h*fourth.reduce((s,c,j)=>s+((fifth[j]||0)-c)*ks[j][k],0);error=Math.max(error,Math.abs(diff)/(1e-11+1e-9*Math.max(Math.abs(y[k]),Math.abs(next[k]))));}
  return {next,error};
 }
 encounterStep(y){let bound=this.h;const m=[...this.m,this.planetMass];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const r=this.separation(y,i,j),v=Math.hypot(...[0,1,2].map(k=>y[12+3*j+k]-y[12+3*i+k]));bound=Math.min(bound,.035*Math.sqrt(r**3/(m[i]+m[j])),.035*r/Math.max(v,1e-12));}return bound;}
 contact(a,b){for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const r=[0,1,2].map(k=>a[3*j+k]-a[3*i+k]),d=r.map((x,k)=>b[3*j+k]-b[3*i+k]-x),dd=d.reduce((s,x)=>s+x*x,0),u=dd?Math.max(0,Math.min(1,-r.reduce((s,x,k)=>s+x*d[k],0)/dd)):0;if(Math.hypot(...r.map((x,k)=>x+u*d[k]))<=this.radius(i)+this.radius(j))return {type:j===3?'planet-contact':'stellar-contact',pair:[i,j]};}return null;}
 step(){
  if(this.reason)return false;
  let y=this.y.slice(),elapsed=0,step=this.h,attempts=0,accepted=0,minStep=this.h,maxError=0;
  while(elapsed<this.h-1e-16){
   step=Math.min(step,this.h-elapsed,this.encounterStep(y));
   if(++attempts>2048||step<1e-12){this.reason='近遇精度保护：所需步长过小，已保留最后安全状态；未判定文明毁灭。';return false;}
   const {next,error}=this.trial(y,step);
   if(!Number.isFinite(error)||next.some(x=>!Number.isFinite(x))){this.reason='数值异常：已暂停，未判定文明毁灭。';return false;}
   if(error>1){step*=Math.max(.1,.9*error**(-.2));continue;}
   const contact=this.contact(y,next);if(contact){this.event={...contact,at:this.t+elapsed+step};this.reason=contact.type==='stellar-contact'?'检测到恒星接触区间：碰撞后的流体演化超出本模型，已保留最后安全状态。':'检测到行星与恒星接触区间：已保留最后安全状态，行星历史封存。';return false;}
   y=next;elapsed+=step;accepted++;minStep=Math.min(minStep,step);maxError=Math.max(maxError,error);step*=Math.min(4,Math.max(.2,.9*Math.max(error,1e-16)**(-.2)));
  }
  if(y.some(x=>Math.abs(x)>1e6)){this.reason='数值范围保护：演算暂停，未判定文明毁灭。';return false;}
  const drift=Math.abs((this.energy(y)-this.e0)/Math.max(Math.abs(this.e0),1e-15));
  if(drift>1e-5){this.reason='累计能量误差超过 10⁻⁵：已暂停并保留现场，未判定文明毁灭。';return false;}
  this.y=y;this.steps++;this.t=this.t0+this.steps*this.h;this.substeps+=accepted;this.minStep=minStep;this.localError=maxError;this.sync();return true;
 }
 energy(y=this.y){const m=[...this.m,this.planetMass];let e=0;for(let i=0;i<4;i++){for(let k=0;k<3;k++)e+=.5*m[i]*y[12+3*i+k]**2;for(let j=i+1;j<4;j++)e-=m[i]*m[j]/this.separation(y,i,j);}return e;}
 angularMomentum(){const m=[...this.m,this.planetMass],l=[0,0,0];for(let i=0;i<4;i++)for(let k=0;k<3;k++){const a=(k+1)%3,b=(k+2)%3;l[k]+=m[i]*(this.y[3*i+a]*this.y[12+3*i+b]-this.y[3*i+b]*this.y[12+3*i+a]);}return l;}
 minDist(){return Math.min(this.separation(this.y,0,1),this.separation(this.y,0,2),this.separation(this.y,1,2));}
 snapshot(){const e=this.energy(),l=this.angularMomentum();return {model:this.model,m:[...this.m],p:[...this.p],v:[...this.v],planet:structuredClone(this.planet),radii:[...this.radii],luminosity:[...this.luminosity],t:this.t,h:this.h,e,de:(e-this.e0)/Math.max(Math.abs(this.e0),1e-15),angularError:Math.hypot(...l.map((x,k)=>x-this.l0[k]))/Math.max(Math.hypot(...this.l0),1e-15),physicalYears:this.t*SCIENCE_UNITS.physicalYearsPerUnit,r:this.minDist(),reason:this.reason,event:structuredClone(this.event),substeps:this.substeps,minStep:this.minStep,localError:this.localError};}
 checkpoint(){return {...this.snapshot(),observer:structuredClone(this.planet),y:[...this.y],t0:this.t0,steps:this.steps,e0:this.e0,l0:[...this.l0]};}
 static restore(d){
  if(!d||d.model!==SCIENCE_MODEL||!Array.isArray(d.y)||d.y.length!==24||d.y.some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)||!Number.isSafeInteger(d.steps)||d.steps<0||!Number.isFinite(d.t0)||d.t0<0||d.t!==d.t0+d.steps*d.h||!Number.isFinite(d.e0)||!Array.isArray(d.l0)||d.l0.length!==3||!d.l0.every(Number.isFinite)||typeof d.reason!=='string'||d.reason.length>200||!Number.isSafeInteger(d.substeps)||d.substeps<0||!Number.isFinite(d.minStep)||d.minStep<=0||d.minStep>d.h||!Number.isFinite(d.localError)||d.localError<0||d.localError>1)throw Error('新模型物理检查点无效。');
  if(JSON.stringify([...d.p,...d.planet.p,...d.v,...d.planet.v])!==JSON.stringify(d.y))throw Error('检查点天体状态不一致。');
  if(d.event!==null&&(!['planet-contact','stellar-contact'].includes(d.event?.type)||!Array.isArray(d.event.pair)||d.event.pair.length!==2||!d.event.pair.every(i=>Number.isInteger(i)&&i>=0&&i<4)||d.event.pair[0]>=d.event.pair[1]||!Number.isFinite(d.event.at)||d.event.at<d.t||d.event.at>d.t+d.h+1e-12||!d.reason))throw Error('接触事件检查点无效。');
  const s=new ScientificSimulation({...d,observer:d.planet},d.h,false);
  for(const key of ['t0','steps','t','e0','l0','reason','event','substeps','minStep','localError'])s[key]=structuredClone(d[key]);
  if(Math.abs((s.energy()-s.e0)/Math.max(Math.abs(s.e0),1e-15))>1.01e-5)throw Error('检查点能量误差超出模型容限。');return s;
 }
}
if(typeof module!=='undefined')module.exports={ScientificSimulation,SCIENCE_MODEL,SCIENCE_UNITS,stellarProperties};
