function validateScene(s) {
  if(s?.model!=='observatory-physics/v1'||s?.historyPolicy!=='observatory-history/v1'||!s?.confinement)throw Error('仅支持当前正式版本的世界初值与存档。');
  if(!s||typeof s!=='object')throw Error('场景必须为 JSON 对象。');
  if(s.observer&&['p','v'].some(k=>!Array.isArray(s.observer[k])||s.observer[k].length!==3||s.observer[k].some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)))throw Error('观察行星初值无效。');
  for (const [key,n] of [['m',3],['p',9],['v',9]]) if (!Array.isArray(s[key]) || s[key].length!==n || s[key].some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)) throw Error('质量需为 3 个数，位置和速度各需 9 个有限数值（绝对值不超过 10⁶）。');
  if(s.m.some(x=>x<=0||x>100)) throw Error('质量必须大于 0 且不超过 100。');
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++) if(Math.hypot(...[0,1,2].map(k=>s.p[i*3+k]-s.p[j*3+k]))<(s.model==='observatory-physics/v1'?1e-7:.025))throw Error('天体间距过近，无法建立有效初值。');
  if(s.h!==undefined&&(!Number.isFinite(s.h)||s.h<.00001||s.h>.001))throw Error('步长必须在 0.00001 至 0.001 之间。');
  if(s.t!==undefined&&(!Number.isFinite(s.t)||s.t<0))throw Error('模拟时间必须为非负有限数。');
  if(s.civilization!==undefined){
    const planet=s.civilization?.planet;
    if(!planet||['p','v'].some(key=>!Array.isArray(planet[key])||planet[key].length!==3||planet[key].some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)))throw Error('文明行星存档包含无效坐标或速度。');
  }
  return s;
}
if(typeof module!=='undefined')module.exports={validateScene};
