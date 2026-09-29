// Era names are a fictional classification of measured radiation, not a chaos proof.
// Temperature bounds and sky distance scales follow the supplied project's properties.
const ERA_RULES=Object.freeze({version:1,low:-55,high:70,window:.5,sample:.01,hold:.02,calmHold:.1,fluxEnter:.6,fluxExit:.35,tempEnter:40,tempExit:25,skyLow:-70,referenceAU:1e12/7/1.496e11});
function radiationTemperature(flux){
 const base=(Math.max(0,flux)*.7/(4*5.67e-8))**.25-273.15;
 const albedo=.3+.3*Math.min(1,Math.max(0,-base/20));
 return (Math.max(0,flux)*(1-albedo)/(4*5.67e-8))**.25-273.15;
}
function observedSky(distances,radii,luminosity,temperature){
 const angularLimit=2*Math.asin(.00465047/(.3*ERA_RULES.referenceAU));
 const overhead=distances.filter((d,i)=>2*Math.asin(Math.min(1,radii[i]/d))>angularLimit).length;
 const faintLimit=1361/(2*ERA_RULES.referenceAU)**2;
 const flying=temperature<ERA_RULES.skyLow?distances.filter((d,i)=>1361*luminosity[i]/d**2<faintLimit).length:0;
 return overhead?['','巨日凌空','双日凌空','三日凌空'][overhead]:flying?['','飞星','双飞星','三飞星'][flying]:'';
}
class EraObserver{
 constructor(t=0){this.version=1;this.started=t;this.lastT=t;this.nextTick=Math.floor((t+1e-10)/ERA_RULES.sample)+1;this.samples=[];this.era='观测中';this.candidate='';this.candidateSince=t;this.sky='';this.skyCandidate='';this.skySince=t;this.metrics={fluxSwing:0,tempRange:0};}
 measure(){const n=this.samples.length;if(!n)return;let sum=0,low=Infinity,high=0,cold=Infinity,hot=-Infinity;for(const s of this.samples){sum+=s.flux;low=Math.min(low,s.flux);high=Math.max(high,s.flux);cold=Math.min(cold,s.temperature);hot=Math.max(hot,s.temperature);}this.metrics={fluxSwing:(high-low)/Math.max(sum/n,1e-12),tempRange:hot-cold};}
 observe(t,flux,sky=''){
  this.lastT=t;const temperature=radiationTemperature(flux),tick=Math.floor((t+1e-10)/ERA_RULES.sample);
  if(!this.samples.length||tick>=this.nextTick){this.samples.push({t,flux,temperature});while(this.samples.length>1&&this.samples[0].t<t-ERA_RULES.window-1e-10)this.samples.shift();this.nextTick=tick+1;this.measure();}
  const coverage=Math.min(1,Math.max(0,(t-this.started)/ERA_RULES.window)),{fluxSwing,tempRange}=this.metrics;
  const out=temperature<ERA_RULES.low||temperature>ERA_RULES.high,variable=fluxSwing>ERA_RULES.fluxEnter||tempRange>ERA_RULES.tempEnter;
  const calm=fluxSwing<ERA_RULES.fluxExit&&tempRange<ERA_RULES.tempExit;
  const inside=temperature>=ERA_RULES.low+5&&temperature<=ERA_RULES.high-5;
  let target=this.era,reason='变化介于进出阈值之间，保留上一纪元判定';
  if(out||variable){target='乱纪元';reason=out?'辐射平衡温度越过适宜边界':'近期辐射或平衡温度波动显著';}
  else if(coverage>=1&&(this.era!=='乱纪元'||calm&&inside)){target='恒纪元';reason='近期辐射趋稳，平衡温度处于适宜范围';}
  else if(coverage<1){reason='正在积累辐射观测，暂不推断长期稳定';}
  if(target!==this.candidate){this.candidate=target;this.candidateSince=t;}
  if(target!==this.era&&t-this.candidateSince+1e-10>=(target==='恒纪元'?ERA_RULES.calmHold:ERA_RULES.hold))this.era=target;
  if(sky!==this.skyCandidate){this.skyCandidate=sky;this.skySince=t;}
  if(t-this.skySince+1e-10>=ERA_RULES.hold)this.sky=sky;
  return {era:this.era,sky:this.sky,radiationTemperature:temperature,eraEvidence:{...this.metrics,coverage,windowYears:ERA_RULES.window*1000,reason:this.era!==target?'正在确认环境变化，暂保留上一判定':reason}};
 }
 snapshot(){const {metrics,...saved}=this;return structuredClone(saved);}
 static restore(s,t){
  const finite=x=>Number.isFinite(x)&&x>=0,era=x=>['观测中','恒纪元','乱纪元'].includes(x),sky=x=>['','巨日凌空','双日凌空','三日凌空','飞星','双飞星','三飞星'].includes(x);
  if(!s||s.version!==1||!finite(s.started)||s.started>t||s.lastT!==t||!Number.isSafeInteger(s.nextTick)||s.nextTick!==Math.floor((t+1e-10)/ERA_RULES.sample)+1||!era(s.era)||!(s.candidate===''||era(s.candidate))||!finite(s.candidateSince)||s.candidateSince>t||!sky(s.sky)||!sky(s.skyCandidate)||!finite(s.skySince)||s.skySince>t||!Array.isArray(s.samples)||s.samples.length>202||s.samples.some((v,i)=>!v||!finite(v.t)||v.t<s.started||v.t>t||i&&v.t<=s.samples[i-1].t||!finite(v.flux)||!Number.isFinite(v.temperature)||Math.abs(v.temperature-radiationTemperature(v.flux))>1e-8))throw Error('纪元观测存档无效。');
  const e=new EraObserver(t);Object.assign(e,structuredClone(s));e.measure();return e;
 }
}
if(typeof module!=='undefined')module.exports={EraObserver,ERA_RULES,radiationTemperature,observedSky};
