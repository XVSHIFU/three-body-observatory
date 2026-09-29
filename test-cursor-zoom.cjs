const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const camera=require('./camera-rig.js'),app=fs.readFileSync('app.js','utf8');
const zoom=app.slice(app.indexOf('function zoomCamera('),app.indexOf('\nfunction setPanel'));
const b={right:[.8,0,-.6],up:[-.36,.8,-.48],back:[.48,.6,.64]};
const dot=(a,v)=>a.reduce((sum,x,k)=>sum+x*v[k],0);
for(const mode of ['orbit','planet','0','free'])for(const [w,h] of [[1280,720],[390,844]]){
 const c=vm.createContext({...camera,Math,Number,performance:{now:()=>100},w,h,state:{p:[1,0,0,-1,0,0,0,1,0],civilization:{planet:{p:[0,.85,.25]}}},frame:'inertial',cameraMode:mode,distance:6,target:[.2,-.1,.3],freePos:[3.08,3.5,4.14],cameraPan:[0,0,0],basis:()=>b,displayRadius:()=>.08,minimumCameraDistance:()=>.3,relative:(p,i)=>p.slice(i*3,i*3+3)});
 vm.runInContext(zoom,c);
 const x=w*.73,y=h*.37,f=Math.min(w,h)*1.22;
 const eye=()=>mode==='free'?c.freePos:c.target.map((v,k)=>v+b.back[k]*c.distance);
 const ray=b.back.map((v,k)=>-v+b.right[k]*(x-w/2)/f+b.up[k]*(h/2-y)/f);
 const initialEye=eye(),points=[4,6,10].map(depth=>initialEye.map((v,k)=>v+ray[k]*depth));
 const verify=()=>points.forEach(p=>{const q=p.map((v,k)=>v-eye()[k]),depth=-dot(q,b.back);assert(Math.abs(w/2+dot(q,b.right)*f/depth-x)<1e-8);assert(Math.abs(h/2-dot(q,b.up)*f/depth-y)<1e-8);});
 c.zoomCamera(.8,x,y);verify();c.zoomCamera(1.25,x,y);verify();
 assert.equal(c.orientationGoal,null);
 if(mode==='orbit'){assert.equal(c.orbitAutoFrame,false);assert.equal(c.orbitDistance,c.distance);assert.deepEqual([...c.orbitAnchor],[...c.target]);}
 if(mode==='planet'||mode==='0'){
  const positions=[[1,0,0],[-1,0,0],[0,1,0],[0,.85,.25]],i=mode==='planet'?3:0;
  const base=camera.observationFrame(positions[i],positions.filter((_,j)=>j!==i),.08,b,w,h);
  base.target.forEach((v,k)=>assert(Math.abs(v+c.cameraPan[k]-c.target[k])<1e-10,'follow view must not snap back after zoom'));
  assert(Math.abs(base.distance*c.cameraZoom-c.distance)<1e-10);
 }
}
console.log('PASS: actual wheel zoom preserves the cursor ray at multiple depths; desktop/mobile, overview/follow/free, reverse zoom and persistent follow offset.');

