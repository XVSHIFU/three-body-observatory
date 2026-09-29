/* Newtonian point masses, G=1. Fixed-step, double-precision Velocity Verlet. */
const PRESETS = {
  spatial: { name: '空间三体', note: '文档 §5.5 · 非周期空间种子', m:[1,1,1], p:[-1,0,0, 1,0,0, 0,1,0], v:[.2,.4,.3, -.3,-.1,.2, .1,-.3,-.5] },
  eight: { name:'八字轨道', note:'文档 §5.1 · 平面周期轨道', m:[1,1,1], p:[-.97000436,.24308753,0, .97000436,-.24308753,0, 0,0,0], v:[.466203685,.43236573,0, .466203685,.43236573,0, -.93240737,-.86473146,0] },
  triangle: { name:'拉格朗日三角', note:'文档 §5.2 · 平面相对平衡', m:[1,1,1], p:[1/Math.sqrt(3),0,0,-1/(2*Math.sqrt(3)),.5,0,-1/(2*Math.sqrt(3)),-.5,0], v:[0,1,0,-Math.sqrt(3)/2,-.5,0,Math.sqrt(3)/2,-.5,0] }
};
function validateScene(s) {
  if(!s||typeof s!=='object')throw Error('场景必须为 JSON 对象。');
  if(s.observer&&['p','v'].some(k=>!Array.isArray(s.observer[k])||s.observer[k].length!==3||s.observer[k].some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)))throw Error('观察行星初值无效。');
  for (const [key,n] of [['m',3],['p',9],['v',9]]) if (!Array.isArray(s[key]) || s[key].length!==n || s[key].some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)) throw Error('质量需为 3 个数，位置和速度各需 9 个有限数值（绝对值不超过 10⁶）。');
  if(s.m.some(x=>x<=0||x>100)) throw Error('质量必须大于 0 且不超过 100。');
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++) if(Math.hypot(...[0,1,2].map(k=>s.p[i*3+k]-s.p[j*3+k]))<(s.model==='science-fiction/v3'?1e-7:.025))throw Error('天体间距过近，无法建立有效初值。');
  if(s.h!==undefined&&(!Number.isFinite(s.h)||s.h<.00001||s.h>.001))throw Error('步长必须在 0.00001 至 0.001 之间。');
  if(s.t!==undefined&&(!Number.isFinite(s.t)||s.t<0))throw Error('模拟时间必须为非负有限数。');
  if(s.civilization!==undefined){
    const planet=s.civilization?.planet;
    if(!planet||['p','v'].some(key=>!Array.isArray(planet[key])||planet[key].length!==3||planet[key].some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)))throw Error('文明行星存档包含无效坐标或速度。');
  }
  return s;
}
class Simulation {
  constructor(scene,h=.0002,center=true){
    validateScene(scene); this.m=Float64Array.from(scene.m); this.p=Float64Array.from(scene.p);this.v=Float64Array.from(scene.v);this.h=h;this.steps=0;this.t0=scene.t||0;this.t=this.t0;this.reason='';
    if(center){let M=this.m.reduce((a,b)=>a+b,0);for(let k=0;k<3;k++){let r=0,v=0;for(let i=0;i<3;i++){r+=this.m[i]*this.p[i*3+k];v+=this.m[i]*this.v[i*3+k];}for(let i=0;i<3;i++){this.p[i*3+k]-=r/M;this.v[i*3+k]-=v/M;}}}
    this.a=this.accel(this.p);this.e0=this.energy();
  }
  accel(p){const a=new Float64Array(9);for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){let d=[0,1,2].map(k=>p[j*3+k]-p[i*3+k]),r=Math.hypot(...d),f=1/(r*r*r);for(let k=0;k<3;k++){a[i*3+k]+=this.m[j]*d[k]*f;a[j*3+k]-=this.m[i]*d[k]*f;}}return a;}
  energy(){let e=0;for(let i=0;i<3;i++){for(let k=0;k<3;k++)e+=.5*this.m[i]*this.v[i*3+k]**2;for(let j=i+1;j<3;j++)e-=this.m[i]*this.m[j]/Math.hypot(...[0,1,2].map(k=>this.p[i*3+k]-this.p[j*3+k]));}return e;}
  minDist(p=this.p){let r=Infinity;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)r=Math.min(r,Math.hypot(...[0,1,2].map(k=>p[i*3+k]-p[j*3+k])));return r;}
  step(){
    if(this.reason)return false;
    const h=this.h,p=this.p.map((x,k)=>x+h*this.v[k]+.5*h*h*this.a[k]);
    // Stop conservatively before a close passage, checking the whole position chord.
    let swept=Infinity;
    for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
      const r=[0,1,2].map(k=>this.p[j*3+k]-this.p[i*3+k]);const d=[0,1,2].map(k=>p[j*3+k]-p[i*3+k]-r[k]);
      const dd=d.reduce((s,x)=>s+x*x,0),u=dd?Math.max(0,Math.min(1,-r.reduce((s,x,k)=>s+x*d[k],0)/dd)):0;
      swept=Math.min(swept,Math.hypot(...r.map((x,k)=>x+u*d[k])));
    }
    if(swept<.025){this.reason='近遇保护：间距小于 0.025。已暂停，保留最后安全状态。';return false;}
    const a=this.accel(p),v=this.v.map((x,k)=>x+.5*h*(this.a[k]+a[k]));
    if([...p,...v].some(x=>!Number.isFinite(x))){this.reason='数值异常，已保留最后安全状态。';return false;}
    if(Math.max(...p.map(Math.abs))>1e6){this.reason='数值范围保护（10⁶）：演算暂停，未判定文明毁灭。请导出检查点。';return false;}
    this.p=p;this.v=v;this.a=a;this.steps++;this.t=this.t0+this.steps*h;return true;
  }
  snapshot(){const e=this.energy();return {m:[...this.m],p:[...this.p],v:[...this.v],t:this.t,h:this.h,e,de:(e-this.e0)/Math.max(Math.abs(this.e0),1e-15),r:this.minDist(),reason:this.reason};}
  checkpoint(){return {...this.snapshot(),t0:this.t0,steps:this.steps,a:[...this.a],e0:this.e0};}
  static restore(data){
    // Comparison runs may use half of the smallest user-facing step.
    if(!data||!Number.isFinite(data.h)||data.h<.000005||data.h>.001)throw Error('检查点步长无效。');
    validateScene({...data,h:Math.max(.00001,data.h)});
    if(!Number.isSafeInteger(data.steps)||data.steps<0||!Number.isFinite(data.t0)||data.t0<0||data.t!==data.t0+data.steps*data.h||!Number.isFinite(data.e0)||!Array.isArray(data.a)||data.a.length!==9||data.a.some(x=>!Number.isFinite(x))||typeof data.reason!=='string'||data.reason.length>200)throw Error('物理检查点无效。');
    const sim=new Simulation({...data,h:Math.max(.00001,data.h)},data.h,false),acceleration=sim.accel(sim.p);
    if(data.a.some((x,k)=>Math.abs(x-acceleration[k])>1e-12*Math.max(1,Math.abs(x))))throw Error('检查点加速度与坐标不一致。');
    sim.t0=data.t0;sim.steps=data.steps;sim.t=data.t;sim.a=Float64Array.from(data.a);sim.e0=data.e0;sim.reason=data.reason.startsWith('天体已离开观测范围（80）')?'':data.reason;return sim;
  }
}
if(typeof module!=='undefined')module.exports={Simulation,PRESETS,validateScene};
