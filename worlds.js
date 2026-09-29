/* Randomize initial conditions once. Subsequent evolution is deterministic.
 * This is a bounded wallpaper ensemble, not a population model of real stars.
 * Only initial geometry/climate are screened; future lifetimes are never filtered.
 */
function generateWorldV1(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('世界种子必须是 0～4294967295 的整数。');
 let n=seed>>>0;
 const rng=()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
 const unit=()=>{const z=rng()*2-1,a=rng()*2*Math.PI,r=Math.sqrt(1-z*z);return[r*Math.cos(a),r*Math.sin(a),z];};
 const dist=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]));
 for(let attempt=0;attempt<128;attempt++){
  const m=[0,1,2].map(()=>.7+rng()*.6),p=[],v=[];
  for(let i=0;i<3;i++){const r=1.1+rng()*1.4;p.push(unit().map(x=>x*r));v.push(unit());}
  if([[0,1],[0,2],[1,2]].some(([a,b])=>dist(p[a],p[b])<1.3))continue;
  const M=m.reduce((a,b)=>a+b,0);
  for(let k=0;k<3;k++){const pc=m.reduce((s,mi,i)=>s+mi*p[i][k],0)/M,vc=m.reduce((s,mi,i)=>s+mi*v[i][k],0)/M;for(let i=0;i<3;i++){p[i][k]-=pc;v[i][k]-=vc;}}
  const potential=[[0,1],[0,2],[1,2]].reduce((s,[a,b])=>s+m[a]*m[b]/dist(p[a],p[b]),0);
  const kinetic=v.reduce((s,vi,i)=>s+.5*m[i]*vi.reduce((a,x)=>a+x*x,0),0);
  if(kinetic<1e-8)continue;
  const kineticRatio=.4+rng()*.4,scale=Math.sqrt(kineticRatio*potential/kinetic);
  for(let i=0;i<3;i++)v[i]=v[i].map(x=>x*scale);
  const radius=.85+rng()*.5,radial=unit(),aux=unit(),tangent=[radial[1]*aux[2]-radial[2]*aux[1],radial[2]*aux[0]-radial[0]*aux[2],radial[0]*aux[1]-radial[1]*aux[0]],tn=Math.hypot(...tangent);
  if(tn<.05)continue;
  const orbitalSpeed=Math.sqrt(m[0]/radius)*(.8+rng()*.25);
  const observer={p:p[0].map((x,k)=>x+radial[k]*radius),v:v[0].map((x,k)=>x+tangent[k]/tn*orbitalSpeed)};
  const distances=p.map(pi=>dist(pi,observer.p));if(distances.some(d=>d<.55))continue;
  // Same initial radiative formula as the narrative layer; do not simulate ahead.
  const flux=distances.reduce((s,d,i)=>s+1361*[1.5,.5,.1][i]/(d*1e12/7/1.496e11)**2,0),base=(flux*.7/(4*5.67e-8))**.25-273.15,albedo=.3+.3*Math.min(1,Math.max(0,-base/20)),temp=(flux*(1-albedo)/(4*5.67e-8))**.25-273.15;
  if(temp< -55||temp>70)continue;
  return {name:'随机三体世界',note:`种子 ${seed} · 随机初值 v1`,generator:'bounded-three-body/v1',seed,kineticRatio,m,p:p.flat(),v:v.flat(),observer};
 }
 throw Error('此种子未生成合适的初始场景，请换一个种子。');
}


// V2 samples several initial geometries. No future integration or lifetime rejection.
function generateWorld(seed,version='v2'){
 if(version==='v5'||version==='narrative-world/v5')return generateNarrativeWorld(seed);
 if(version==='v4'||version==='persistent-world/v4')return generatePersistentWorld(seed);
 if(version==='v3'||version==='science-fiction/v3')return generateScientificWorld(seed);
 if(version==='v1'||version==='bounded-three-body/v1')return generateWorldV1(seed);
 if(version!=='v2'&&version!=='structured-three-body/v2')throw Error('未知初值生成器版本。');
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('世界种子必须是 0～4294967295 的整数。');
 let n=(seed^0x9e3779b9)>>>0;
 const rng=()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
 const range=(a,b)=>a+(b-a)*rng(),add=(a,b)=>a.map((x,k)=>x+b[k]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>Math.hypot(...a),normalize=a=>mul(a,1/norm(a)),dist=(a,b)=>norm(a.map((x,k)=>x-b[k]));
 const unit=()=>{const z=range(-1,1),a=range(0,Math.PI*2),r=Math.sqrt(1-z*z);return[r*Math.cos(a),r*Math.sin(a),z];};
 const basis=normal=>{const u=normalize(cross(normal,Math.abs(normal[2])<.8?[0,0,1]:[1,0,0]));return [u,cross(normal,u)];};
 function kepler(mu,a,e,normal){
  const [u,v]=basis(normal),M=range(0,2*Math.PI);let E=M;
  for(let k=0;k<8;k++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const r=a*(1-e*Math.cos(E)),f=Math.sqrt(mu*a)/r,b=Math.sqrt(1-e*e);
  return {p:add(mul(u,a*(Math.cos(E)-e)),mul(v,a*b*Math.sin(E))),v:add(mul(u,-f*Math.sin(E)),mul(v,f*b*Math.cos(E)))};
 }
 const draw=rng(),family=draw<.35?'wide':draw<.60?'inclined':draw<.85?'rotating':'compact';
 const titles={wide:'双星与远伴星',inclined:'倾斜层级三星',rotating:'旋转相互作用',compact:'紧凑自由三星'};
 // Pick family and host once, before rejection, so a warmer host is not favoured.
 const host=Math.floor(rng()*3),tertiary=Math.floor(rng()*3),pair=[0,1,2].filter(i=>i!==tertiary);
 for(let attempt=0;attempt<256;attempt++){
  const m=[0,1,2].map(()=>range(.65,1.45)),M=m.reduce((a,b)=>a+b,0);let p=[],v=[];
  if(family==='wide'||family==='inclined'){
   const [a,b]=pair,mb=m[a]+m[b],axis=unit(),[u]=basis(axis),inc=family==='wide'?range(0,.35):range(.7,2.4),outerAxis=add(mul(axis,Math.cos(inc)),mul(u,Math.sin(inc)));
   const innerA=range(2.6,3.8),inner=kepler(mb,innerA,range(.02,.25),axis),outer=kepler(M,innerA*(family==='wide'?range(4.5,6.5):range(3.2,5)),range(.02,family==='wide'?.2:.35),outerAxis);
   const cp=mul(outer.p,-m[tertiary]/M),cv=mul(outer.v,-m[tertiary]/M);
   p[a]=add(cp,mul(inner.p,-m[b]/mb));p[b]=add(cp,mul(inner.p,m[a]/mb));p[tertiary]=mul(outer.p,mb/M);
   v[a]=add(cv,mul(inner.v,-m[b]/mb));v[b]=add(cv,mul(inner.v,m[a]/mb));v[tertiary]=mul(outer.v,mb/M);
  }else{
   const axis=unit(),[u,w]=basis(axis),phase=range(0,Math.PI*2);
   for(let i=0;i<3;i++){
    if(family==='rotating'){
     const angle=phase+i*Math.PI*2/3+range(-.3,.3),r=range(1.4,2.4);
     p[i]=add(add(mul(u,r*Math.cos(angle)),mul(w,r*Math.sin(angle))),mul(axis,range(-.35,.35)));
     v[i]=add(normalize(cross(axis,p[i])),mul(unit(),range(.08,.3)));
    }else{p[i]=mul(unit(),range(1.3,2.9));v[i]=unit();}
   }
  }
  for(let k=0;k<3;k++){const pc=m.reduce((s,mi,i)=>s+mi*p[i][k],0)/M,vc=m.reduce((s,mi,i)=>s+mi*v[i][k],0)/M;for(let i=0;i<3;i++){p[i][k]-=pc;v[i][k]-=vc;}}
  if([[0,1],[0,2],[1,2]].some(([a,b])=>dist(p[a],p[b])<1.3))continue;
  const potential=[[0,1],[0,2],[1,2]].reduce((s,[a,b])=>s+m[a]*m[b]/dist(p[a],p[b]),0);
  let kinetic=v.reduce((s,vi,i)=>s+.5*m[i]*norm(vi)**2,0);
  if(family==='rotating'||family==='compact'){
   const ratio=family==='rotating'?range(.45,.62):range(.4,.8),scale=Math.sqrt(ratio*potential/kinetic);v=v.map(vi=>mul(vi,scale));kinetic=ratio*potential;
  }
  const luminosity=[1.5,.5,.1],radius=Math.max(.36,range(.8,1.35)*Math.sqrt(luminosity[host]/1.5)),planet=kepler(m[host],radius,range(0,.22),unit()),observer={p:add(p[host],planet.p),v:add(v[host],planet.v)};
  const distances=p.map(pi=>dist(pi,observer.p));if(distances.some(d=>d<.28))continue;
  const flux=distances.reduce((s,d,i)=>s+1361*luminosity[i]/(d*1e12/7/1.496e11)**2,0),base=(flux*.7/(4*5.67e-8))**.25-273.15,albedo=.3+.3*Math.min(1,Math.max(0,-base/20)),temperature=(flux*(1-albedo)/(4*5.67e-8))**.25-273.15;
  if(temperature< -95||temperature>130)continue;
  return {name:'随机三体世界',note:`${titles[family]} · 初值 v2 · 种子 ${seed}`,generator:'structured-three-body/v2',seed,family,familyName:titles[family],host,kineticRatio:kinetic/potential,m,p:p.flat(),v:v.flat(),observer};
 }
 throw Error('此种子未生成合适的初始场景，请换一个种子。');
}
function generateScientificWorld(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('世界种子必须是 0～4294967295 的整数。');
 for(let attempt=0;attempt<128;attempt++){
  const s=generateWorld(attempt?(seed+Math.imul(attempt,2654435761))>>>0:seed,'v2'),host=s.host,lum=s.m.map(m=>m**3.5);
  const scale=Math.sqrt(lum[host]/[1.5,.5,.1][host])*(1e12/7/1.496e11);
  s.observer={p:s.observer.p.map((x,k)=>s.p[3*host+k]+(x-s.p[3*host+k])*scale),v:s.observer.v.map((x,k)=>s.v[3*host+k]+(x-s.v[3*host+k])/Math.sqrt(scale))};
  const distances=[0,1,2].map(i=>Math.hypot(...s.observer.p.map((x,k)=>x-s.p[3*i+k])));
  if(distances.some(d=>d<.15))continue;
  const flux=distances.reduce((sum,d,i)=>sum+1361*lum[i]/d**2,0);let k=280;
  for(let i=0;i<32;i++){const albedo=.3+.3*Math.min(1,Math.max(0,(273.15-k)/20));k=(flux*(1-albedo)/(4*.78*5.670374419e-8))**.25;}
  if(k<193.15||k>363.15)continue;
  return {...s,seed,model:'science-fiction/v3',generator:'science-fiction/v3',note:`${s.familyName} · 环境与文明 v3 · 种子 ${seed}`};
 }
 throw Error('此种子没有形成合适的初始观测环境，请换一个种子。');
}
// Long-lived ensemble: draw orbital elements, not future outcomes. Stability
// fits are conservative initial guides; inclinations/eccentric planets are not
// guaranteed stable by the binary test-particle fits.
function generatePersistentWorld(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('世界种子必须是 0～4294967295 的整数。');
 let n=(seed^0x734b09d1)>>>0;
 const rng=()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
 const range=(a,b)=>a+(b-a)*rng(),mul=(a,s)=>a.map(x=>x*s),add=(a,b)=>a.map((x,k)=>x+b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const z=range(-1,1),az=range(0,2*Math.PI),axis=[Math.sqrt(1-z*z)*Math.cos(az),Math.sqrt(1-z*z)*Math.sin(az),z];
 const basis=normal=>{const u=unit(cross(normal,Math.abs(normal[2])<.8?[0,0,1]:[1,0,0]));return[u,cross(normal,u)];};
 const tilt=(normal,angle)=>add(mul(normal,Math.cos(angle)),mul(basis(normal)[0],Math.sin(angle)));
 function orbit(mu,a,e,normal){
  const [u,w]=basis(normal),omega=range(0,2*Math.PI),b1=add(mul(u,Math.cos(omega)),mul(w,Math.sin(omega))),b2=add(mul(u,-Math.sin(omega)),mul(w,Math.cos(omega))),M=range(0,2*Math.PI);let E=M;
  for(let i=0;i<12;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const f=Math.sqrt(mu*a)/(a*(1-e*Math.cos(E))),q=Math.sqrt(1-e*e);
  return {p:add(mul(b1,a*(Math.cos(E)-e)),mul(b2,a*q*Math.sin(E))),v:add(mul(b1,-f*Math.sin(E)),mul(b2,f*q*Math.cos(E)))};
 }
 const m=[0,1,2].map(()=>range(.65,1.3)),tertiary=Math.floor(rng()*3),pair=[0,1,2].filter(i=>i!==tertiary),[a,b]=pair,mb=m[a]+m[b],total=mb+m[tertiary];
 const family=rng()<.5?'circumstellar':'circumbinary',host=pair[Math.floor(rng()*2)],lum=m.map(x=>x**3.5),planetE=range(.04,.65),innerE=range(.03,.25),outerE=range(.02,.3);
 const planetA=Math.sqrt(family==='circumstellar'?lum[host]:lum[a]+lum[b])*range(.62,1.45);
 const mu=family==='circumstellar'?m[pair.find(i=>i!==host)]/mb:Math.min(m[a],m[b])/mb;
 const critical=family==='circumstellar'?.464-.380*mu-.631*innerE+.586*mu*innerE+.150*innerE**2-.198*mu*innerE**2:1.60+5.10*innerE-2.22*innerE**2+4.12*mu-4.27*innerE*mu-5.09*mu**2+4.61*innerE**2*mu**2;
 const planetMargin=range(1.35,1.8);
 const innerA=family==='circumstellar'?planetA*(1+planetE)*planetMargin/critical:planetA*(1-planetE)/(critical*planetMargin);
 const tripleCritical=2.8*(1+m[tertiary]/mb)**.4*(1+outerE)**.4/(1-outerE)**1.2;
 const tripleMargin=range(1.6,2.4),outerA=Math.max(innerA*tripleCritical*tripleMargin,planetA*(1+planetE)*range(7,10)/(1-outerE));
 const inner=orbit(mb,innerA,innerE,axis),outer=orbit(total,outerA,outerE,tilt(axis,range(-.22,.22))),p=[],v=[];
 const center=mul(outer.p,-m[tertiary]/total),velocity=mul(outer.v,-m[tertiary]/total);
 p[a]=add(center,mul(inner.p,-m[b]/mb));p[b]=add(center,mul(inner.p,m[a]/mb));p[tertiary]=mul(outer.p,mb/total);
 v[a]=add(velocity,mul(inner.v,-m[b]/mb));v[b]=add(velocity,mul(inner.v,m[a]/mb));v[tertiary]=mul(outer.v,mb/total);
 const planet=orbit(family==='circumstellar'?m[host]:mb,planetA,planetE,tilt(axis,range(-.12,.12)));
 const observer={p:add(family==='circumstellar'?p[host]:center,planet.p),v:add(family==='circumstellar'?v[host]:velocity,planet.v)};
 const familyName=family==='circumstellar'?'层级三星 · 绕单星行星':'层级三星 · 环双星行星';
 return {name:'三体世界',note:`${familyName} · 持续世界 v4 · 种子 ${seed}`,model:'science-fiction/v3',historyPolicy:'persistent-world/v4',generator:'persistent-world/v4',seed,family,familyName,host:family==='circumstellar'?host:-1,m,p:p.flat(),v:v.flat(),observer,orbitDesign:{innerA,innerE,outerA,outerE,planetA,planetE,tripleCritical,tripleMargin,planetMargin}};
}
function generateNarrativeWorld(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('世界种子必须是 0～4294967295 的整数。');
 // Select an interacting initial geometry only; never inspect its future.
 for(let i=0;i<256;i++){
  const initialSeed=(seed+Math.imul(i,2654435761))>>>0,s=generateScientificWorld(initialSeed);
  if(!['compact','rotating'].includes(s.family))continue;
  return {...s,seed,initialSeed,generator:'narrative-world/v5',historyPolicy:'persistent-world/v4',confinement:{version:1,radius:3,strength:.03},note:`${s.familyName} · 文明世界 v5 · 种子 ${seed}`};
 }
 throw Error('此种子未生成有效初值。');
}
if(typeof module!=='undefined')module.exports={generateWorld,generateWorldV1,generateScientificWorld,generatePersistentWorld,generateNarrativeWorld};
