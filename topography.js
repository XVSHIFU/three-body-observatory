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
 // Presets and the manual latitude/longitude controls use the same terrain.
 // Longitude is in radians. Both ends of the date line denote one site.
 const places=[
  {name:'环山盆地',lat:28,lon:0},
  {name:'赤道浅海',lat:6,lon:12},
  {name:'赤岩峡谷',lat:-34,lon:26},
  {name:'极地冰原',lat:67,lon:41}
 ];
 // Layout is a property of an era. Moving the camera to another latitude
 // changes the terrain, but preserves the city and all of its ruins.
 const forms=['ring','bridge','vault'];
 // Pick odd generations directly. For an even generation exclude its
 // neighbours, so adjacent cities contrast without a three-city cycle.
 // A remote ruin can always be recovered in constant time, in any order.
 function plan(seed,owner){
  const draw=i=>Math.floor(hash((seed??0)+48+Math.imul(i-1,0x9e3779b9))*3);
  if(owner%2)return forms[draw(owner)];
  const a=draw(owner-1),b=draw(owner+1);
  return forms[a===b?(a+1+Math.floor(hash((seed??0)+47+owner)*2))%3:3-a-b];
 }
 function blueprint(seed,owner){
  const key=hash((seed??0)^Math.imul(owner,0x85ebca6b))*4294967296;
  const pick=i=>hash(key+i),form=plan(seed,owner);
  if(form==='ring'){
   const gates=[4,6,8][Math.floor(pick(0)*3)];
   return {key,gates,axis:gates===6?0:Math.PI/gates,crown:.79+.4*pick(1)};
  }
  if(form==='bridge')return {key,gap:15+pick(0)*6,span:48+pick(1)*9,
   rise:.83+pick(2)*.34,terraces:pick(3)>.5,stagger:pick(4)*3};
  return {key,radius:15.2+pick(0)*4.8,wings:33+pick(1)*6,front:31+pick(2)*7,
   ribs:10+Math.floor(pick(3)*4)*2,outer:pick(4)>.5};
 }
 function location(seed=0,latitude=28,longitude=0){
  const lat=Math.round(latitude*100)/100;
  const lon=((Math.round(longitude*18000/Math.PI)%36000+54000)%36000-18000)/100;
  const type=Math.abs(lat)>=58?3:Math.abs(lat)<19?1:lat<0||Math.abs(lon)>74?2:0;
  const coordinate=Math.round((lat-28)*100)*36000+Math.round(lon*100);
  const local=coordinate===0?seed:(seed^Math.imul(coordinate,0x9e3779b1))>>>0;
  return {key:[seed,lat,lon].join('/'),lat,lon,type,worldSeed:seed,seed:local,name:places[type].name};
 }
 function create(site){
  const {seed,type}=site;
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
    // The high observation shelf stays above every lake. Shallow bays run
    // between the causeways. The three metre foundations reach the bed.
    const bay=type===1?bench*(1.4+1.1*noise(u*.038,v*.038)):0;
    return -.26+basalt*(1-bench)+slope-bay*smooth((d-25)/38);
   }
   // Join the near and far fields without a step around the valley rim.
   let edge=-19;
   if(d<318){
    const shelf=-19.26+4.8*(noise(u*.023,v*.023)-.5)+1.5*(noise(u*.075,v*.075)*.89+noise(u*.21,v*.21)*.38+noise(u*.8,v*.8)*.15-.6);
    edge+=(shelf+19-(type===1?1.4+1.1*noise(u*.038,v*.038):0))*(1-smooth((d-230)/88));
   }
   const apron=smooth((d-230)/520);
   // Eroded escarpments enclosing a sinuous canyon. Terraces are
   // horizontal across neighbouring spurs, broken up by narrow ravines.
   if(type===2){
    const axis=.37+hash(seed+90)*.93;
    const along=x*Math.sin(axis)-z*Math.cos(axis);
    const across=x*Math.cos(axis)+z*Math.sin(axis);
    const bend=147*Math.sin(along*.004+dx)+.2*along;
    const dist=Math.abs(across-bend);
    const wall=noise(u*.0029,v*.0029),scree=noise(u*.009,v*.009);
    const shelf=smooth((dist-183+116*wall+37*scree)/122);
    const surface=.66*noise(u*.00125,v*.00125)+.34*wall;
    const step=smooth((surface-.36)/.072)+smooth((surface-.535)/.065)+smooth((surface-.69)/.043);
    const teeth=2.3*noise(u*.052,v*.052)+14*scree+24*wall;
    const mesas=(41+step*51+teeth)*shelf;
    return edge+smooth((d-239)/237)*(mesas+noise(u*.001,v*.001)*.043*d+14*scree);
   }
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
   const ridge=d*height*radial*mantle*lowland;
   if(type===1){
    const islands=smooth((flank+.36*warp+.15*peak-.721)/.26);
    return edge-5*apron+apron*ridge*(.018+.58*islands)*smooth((d-490)/440);
   }
   if(type===3){
    const shelf=noise(u*.54+warp,v*.54);
    const fissure=Math.abs(noise(u*1.13,v*1.34)-.5);
    const icefield=20*smooth((shelf-.37)/.18)+9*smooth(fissure/.065)+5*ridges;
    return edge+apron*(icefield+ridge*(.27+.59*smooth((d-600)/1600)));
   }
   return edge+apron*ridge;
  }
  // Sample a complete radial section. This has no dependency on screen
  // resolution, the playback rate or the current quality preset.
  const horizons=new Map();
  function horizon(az){
   if(horizons.has(az))return horizons.get(az);
   const x=Math.sin(az),z=-Math.cos(az);let slope=0;
   for(let r=240;r<4250;r*=1.0165)slope=Math.max(slope,(height(x*r,z*r)-3.6)/r);
   const mask=Math.atan(slope);
   // The HUD, camera and shadow passes often ask about the same three
   // directions. Keep exact angles so the visibility threshold is unchanged.
   if(horizons.size>=12)horizons.clear();
   horizons.set(az,mask);
   return mask;
  }
  return {...site,height,horizon,noise,hash};
 }
 let cached;
 function get(seed,latitude=28,longitude=0){
  const site=location(seed??0,latitude,longitude);
  if(cached?.key!==site.key)cached=create(site);
  return cached;
 }
 return {get,places,location,plan,blueprint};
})();
if(typeof module!=='undefined')module.exports=StationTerrain;
