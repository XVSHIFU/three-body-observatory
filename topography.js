// Heights in local metres, relative to the instrument plinth. The celestial
// calculation, the horizon test and the meshes use north = -Z, east = +X.
const StationTerrain=(()=>{
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
 function hash(x){
  x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296;
 }
 function noise(x,z){
  const u=Math.floor(x),v=Math.floor(z),n=u+v*4093;
  x=smooth(x-u);z=smooth(z-v);
  return (hash(n)*(1-x)+hash(n+1)*x)*(1-z)+(hash(n+4093)*(1-x)+hash(n+4094)*x)*z;
 }
 function create(seed=0){
  const dx=457*hash(seed+812),dz=289*hash(seed+439);
  function height(x,z){
   const d=Math.sqrt(x*x+z*z);
   if(d<4.2)return -.26;
   let u=x+dx*73,v=z+dz*83;
   if(d<230){
    const bench=smooth((d-13)/37);
    const strata=noise(u*.075,v*.075)*.89+noise(u*.21,v*.21)*.38+noise(u*.8,v*.8)*.15;
    const basalt=1.95*(strata-.71)*smooth((d-4.7)/6);
    const slope=bench*(-19+4.8*(noise(u*.023,v*.023)-.5)+1.5*(strata-.6));
    return -.26+basalt*(1-bench)+slope;
   }
   // Ridges, cut by smaller valleys as the slope gets steeper.
   const apron=smooth((d-230)/520);
   const a=Math.atan2(x,-z);
   const sector=noise(Math.sin(a)*2.6+dx,Math.cos(a)*2.6+dz);
   const range=noise(Math.sin(a)*5.6+dz,Math.cos(a)*5.6+dx);
   const band=noise(d*.0014,dx+11);
   const spine=.58*sector+.27*range+.15*band;
   u=u*.00196;v=v*.00196;
   const warp=noise(u*.36,v*.36);
   const flank=noise(u*.51+2+warp*.35,v*.51);
   const peak=noise(u*.27+9,v*.27+8);
   u+=.59*warp;v+=.57*noise(u*.65+21,v*.65+18);
   let ridges=0,amp=.53,weight=1;
   for(let i=0;i<7;i++){
    const n=1-Math.abs(2*noise(u,v)-1);
    const r=n*n*weight;
    ridges+=r*amp;weight=.2+.8*clamp(2.3*r);
    const t=u;u=1.74*u+1.062*v+37;v=1.74*v-1.062*t+13;amp*=.512;
   }
   const height=(.008+.146*flank+.095*peak+.156*ridges)*(.51+.62*peak);
   const mantle=.46+.93*spine;
   const lowland=.45+.55*smooth((d-570)/1250);
   const radial=.66+.5*noise(d*.0024+9,dx)+.12*noise(d*.004,dz);
   return -19+apron*d*height*radial*mantle*lowland;
  }
  // Sample a complete radial section. This has no dependency on screen
  // resolution, the playback rate or the current quality preset.
  function horizon(az){
   const x=Math.sin(az),z=-Math.cos(az);let slope=0;
   for(let r=240;r<4250;r*=1.0165)slope=Math.max(slope,(height(x*r,z*r)-3.6)/r);
   return Math.atan(slope);
  }
  return {seed,height,horizon,noise,hash};
 }
 let cached;
 function get(seed){if(!cached||cached.seed!==(seed??0))cached=create(seed??0);return cached;}
 return {get};
})();
if(typeof module!=='undefined')module.exports=StationTerrain;
