// Camera time is wall-clock time; it never depends on the simulation playback rate.
function distanceForDiameter(radius,fraction=.08){return Math.hypot(radius,2*1.22*radius/fraction);}
function cameraDamp(a,b,dt,rate=2.2){return a+(b-a)*(-Math.expm1(-rate*Math.max(0,dt)));}
function cameraDampDistance(a,b,dt,rate=2.2){return Math.exp(cameraDamp(Math.log(Math.max(1e-8,a)),Math.log(Math.max(1e-8,b)),dt,rate));}
// Translate the target in the view plane as the camera dollies. The ray under
// the cursor remains fixed at every depth, including throughout eased zooms.
function cursorZoomShift(basis,width,height,x,y,distanceChange){
 const f=Math.min(width,height)*1.22,u=(x-width/2)/f,v=(height/2-y)/f;
 return basis.right.map((r,k)=>(r*u+basis.up[k]*v)*distanceChange);
}
function cameraFrame(points,basis,width,height,{minimum=4.8,maximum=12,verticalSpan=.18,verticalOffset=.075}={}){
 const dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),center=[0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length);
 const f=Math.min(width,height)*1.22;
 let distance=minimum;
 for(const p of points){const q=p.map((x,k)=>x-center[k]),z=dot(q,basis.back);distance=Math.max(distance,z+Math.abs(dot(q,basis.right))*f/(width*(width<860?.356:.276)),z+Math.abs(dot(q,basis.up))*f/(height*verticalSpan));}
 distance=Math.min(maximum,distance*1.12);
 return {distance,target:center.map((x,k)=>x-basis.up[k]*height*verticalOffset*distance/f)};
}
function observationFrame(primary,others,radius,basis,width,height){
 const base=distanceForDiameter(radius,width<860?.49:.55),f=Math.min(width,height)*1.22;
 const near=[...others].sort((a,b)=>Math.hypot(...a.map((x,k)=>x-primary[k]))-Math.hypot(...b.map((x,k)=>x-primary[k])))[0];
 // Preserve a nearby secondary body when possible; never zoom out without a bound.
 const separation=near?Math.hypot(...near.map((x,k)=>x-primary[k])):0;
 const distance=Math.max(base,Math.min(base*1.24,separation*1.2));
 const offset=[0,0,0];
 return {distance,target:primary.map((x,k)=>x+offset[k]-basis.right[k]*width*(width<860?0:.052)*distance/f-basis.up[k]*height*(width<860?-.025:.035)*distance/f)};
}
if(typeof module!=='undefined')module.exports={distanceForDiameter,cameraDamp,cameraDampDistance,cameraFrame,observationFrame,cursorZoomShift};
