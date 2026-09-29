const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),camera=require('./camera-rig.js'),{generateWorld}=require('./worlds.js');
const src=fs.readFileSync('app.js','utf8'),rig=src.slice(src.indexOf('function updateCameraRig('),src.indexOf('function zoomCamera('));
for(const version of ['v2','v4'])for(let seed=1;seed<=100;seed++)for(const [w,h] of [[1280,720],[390,844]]){
 const scene=generateWorld(seed,version),b={right:[1,0,0],up:[0,1,0],back:[0,0,1]},state={p:scene.p,civilization:{planet:scene.observer,terminal:false}};
 const c=vm.createContext({...camera,scene,state,w,h,frame:'inertial',cameraMode:'orbit',showPlanet:true,orbitAutoFrame:true,rigReady:false,reduced:false,orbitAnchor:[0,0,0],orbitDistance:5.3,distance:5.3,target:[0,0,0],relative:(p,i)=>p.slice(i*3,i*3+3),$:()=>({})});vm.runInContext(rig,c);c.updateCameraRig(.016,b,0);
 const f=Math.min(w,h)*1.22;for(const point of [scene.observer.p,...[0,1,2].map(i=>scene.p.slice(3*i,3*i+3))]){const q=point.map((x,k)=>x-c.target[k]),z=c.distance-q[2],x=w/2+q[0]*f/z,y=h/2-q[1]*f/z;assert(z>0&&x>=0&&x<=w&&y>=0&&y<=h,`seed ${seed}, ${w}x${h}: body excluded`);}
}
console.log('PASS: actual overview camera includes all three stars and planet for 100 v2 and 100 v4 seeds on desktop and mobile.');
