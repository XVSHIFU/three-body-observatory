const assert=require('node:assert/strict');
const {distanceForDiameter,cameraDamp,cameraDampDistance,cameraFrame,observationFrame}=require('./camera-rig.js');
const basis={right:[1,0,0],up:[0,1,0],back:[0,0,1]};
for(const r of [.0000446,.08,.125,1]){
 const d=distanceForDiameter(r);
 const fraction=2*1.22*r/Math.sqrt(d*d-r*r);
 assert(Math.abs(fraction-.08)<1e-12);
 assert(d>r*25,'Default observation must not behave like the old 5.5R close-up');
 const o=observationFrame([0,0,0],[[1,.2,0],[-1,0,0]],r,basis,1280,720);
 assert(o.distance>=distanceForDiameter(r,.085));
 assert(o.distance<=distanceForDiameter(r,.085)*1.3+1e-10,'Distant companions must not cause endless zoom-out');
}
for(const fps of [15,30,60,144]){
 let d=6,x=0;
 for(let i=0;i<fps*3;i++){const old=d;d=cameraDampDistance(d,2,1/fps);x=cameraDamp(x,1,1/fps);assert(d<=old&&d>=2);}
 assert(Math.abs(d-Math.exp(Math.log(2)+(Math.log(6)-Math.log(2))*Math.exp(-6.6)))<1e-10);
 assert(Math.abs(x-(1-Math.exp(-6.6)))<1e-10);
}
for(const [w,h] of [[1280,720],[390,844],[1920,1080]]){
 const f=cameraFrame([[-1,0,0],[1,0,0],[0,.85,.25]],basis,w,h);
 assert(f.distance>=4.8&&f.distance<=12);
 assert(f.target[1]<.85/3,'Composition leaves extra room below for the chronicle');
}
assert.equal(cameraDamp(1,2,0),1);
console.log('PASS: bounded 8% observation framing, companion limits, frame-rate independent monotonic transitions, responsive composition.');
