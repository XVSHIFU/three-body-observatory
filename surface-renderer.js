import * as T from './vendor/three.module.js';
import {basin,station,sites,transit,positionTransit,couriers,deliver,walkers,cart,fragments,scatter} from './architecture.js';
import {landVertex,landFragment,vaultVertex,vaultFragment,windVertex,windFragment,plumeVertex,plumeFragment,depthVertex,mirrorFragment} from './surface-shaders.js';

import {makeDirectory,entrance,walk,routeCart} from './quarter.js';

const V=T.Vector3,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const sunColors=[[.89,.955,1.],[1.,.772,.474],[1.,.413,.196]];
const vecs=()=>[new V(),new V(),new V()];
// Keep the projected centre of each sun on the same vertical curve as
// the terrain, including the lower part of a tilted panorama.
function lensLift(delta,pitch,aperture,horizon){
 if(delta>.58)return .30+(delta-.58)/2.73;
 if(delta>=-.34)return .313*Math.atan(2.45*delta);
 const under=-delta-.34,span=Math.max(.01,1.569+pitch-.34);
 const lower=.2174+span*(.453+.29*span);
 return -.2174-under*(.453+.29*under)-under*under*Math.max(0,(horizon+.056)/aperture-lower)/(span*span);
}
function noiseMap(field){
 const data=new Uint8Array(512*512*4);
 function periodic(x,z,size){
  let u=x|0,v=z|0;
  const mask=size-1,base=(v&mask)*512,next=((v+1)&mask)*512;
  x-=u;z-=v;x=x*x*(3-2*x);z=z*z*(3-2*z);
  const a=u&mask,b=(u+1)&mask,H=field.hash;
  return (H(base+a)*(1-x)+H(base+b)*x)*(1-z)+(H(next+a)*(1-x)+H(next+b)*x)*z;
 }
 for(let i=0;i<512*512;i++){
  let u=(i%512)/16,v=Math.floor(i/512)/16;
  let sum=0,ridge=0;
  for(let k=0;k<4;k++){
   const factor=1<<k,amp=.53/factor;
   const t=periodic(u*factor,v*factor,32*factor);
   sum+=amp*t;ridge+=amp*(1.-Math.abs(2*t-1.))**2;
  }
  data[4*i]=field.hash(i*193+422)*255;
  data[4*i+1]=Math.min(255,sum*255);
  data[4*i+2]=Math.min(255,ridge*255);
  // A tileable Voronoi boundary distance in the unused fourth channel.
  // Close dry soil breaks into plates, frost covers them as it settles.
  let first=8,second=8;
  const x=Math.floor(u*.5),z=Math.floor(v*.5);
  for(let a=x-1;a<=x+1;a++)for(let b=z-1;b<=z+1;b++){
   const id=(a&15)+(b&15)*16;
   const dx=u*.5-a-.15-.7*field.hash(id+317),dz=v*.5-b-.15-.7*field.hash(id+714);
   const d=dx*dx+dz*dz;
   if(d<first){second=first;first=d;}else if(d<second)second=d;
  }
  data[4*i+3]=Math.min(255,(Math.sqrt(second)-Math.sqrt(first))*980);
 }
 const map=new T.DataTexture(data,512,512,T.RGBAFormat);
 map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;map.wrapS=map.wrapT=T.RepeatWrapping;
 return map;
}
// One texture in two frames of reference. Red stores the baked rock
// contacts at the station, GBA the active foundations and two lamp colours.
// Sample at ground level without a second lighting pass or per-lamp draws.
function bakeContacts(texture,station,town){
 const {data,width:n}=texture.image;
 data.fill(0);
 for(const mesh of [station,town]){
  if(!mesh)continue;
  for(const [u,v,radius,channel,value] of mesh.geometry.userData.contacts){
   const scale=n/(channel?176:48);
   const cx=u*scale+n*.5,cz=v*scale+n*.5,r=Math.max(radius*scale,1.);
   const endX=Math.min(n,Math.ceil(cx+r)),endZ=Math.min(n,Math.ceil(cz+r));
   for(let z=Math.max(0,Math.floor(cz-r));z<endZ;z++){
    for(let x=Math.max(0,Math.floor(cx-r));x<endX;x++){
     const f=1-((x+.5-cx)**2+(z+.5-cz)**2)/(r*r);
     if(f<=0)continue;
     const i=4*(z*n+x)+channel,shade=f*f*value;
     data[i]=channel<2?Math.max(data[i],shade):Math.min(255,data[i]+shade);
    }
   }
  }
 }
 texture.needsUpdate=true;
}
function atlas(n){
 const size=n*2;
 const target=new T.WebGLRenderTarget(size,size,{depthBuffer:true,stencilBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 target.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
 target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
 return target;
}
// Different passes share GPU vertex data, each with its own index buffer.
function subset(geometry,index){
 const g=new T.BufferGeometry();
 for(const [key,attribute] of Object.entries(geometry.attributes))g.setAttribute(key,attribute);
 g.setIndex(index);
 return g;
}
const remove=(scene,mesh)=>{
 if(!mesh)return;
 scene.remove(mesh);if(mesh.isInstancedMesh)mesh.dispose();mesh.geometry.dispose();
};
export class SurfaceRenderer{
 constructor(host,field){
  this.host=host;
  this.renderer=host.renderer;
  this.scene=new T.Scene();
  this.cam=new T.PerspectiveCamera(65,1,.18,10000);
  this.shadowCamera=new T.OrthographicCamera(-1,1,1,-1,.1,1000);

  this.grains=noiseMap(field);
  const contacts=new T.DataTexture(new Uint8Array(256*256*4),256,256);
  contacts.minFilter=contacts.magFilter=T.LinearFilter;
  const bank={directory:makeDirectory(),entry:new T.Vector4(),street:0,tradition:0,platformLight:0,
   cart:new V(),feet:Array.from({length:14},()=>new T.Vector2()),population:0,contacts,eye:new V(),lens:new T.Vector4(),screen:new T.Vector2(),day:0,ice:0,heat:0,lit:0,time:0,phase:0,
   weather:new T.Vector4(),glacier:0,scorch:0,deposits:Array.from({length:4},()=>new T.Vector4(0,0,0,0)),
   terrain:0,damage:0,shutters:0,work:120,waterLine:-100,reflection:null,stars:1,glow:1,grains:this.grains,shadows:null,primary:0,texel:1,village:new T.Vector2(),
   skySun:vecs(),lightDir:vecs(),starTint:sunColors.map(c=>new V(...c)),contribution:[0,0,0],emission:[0,0,0],
   sunMatrix:Array.from({length:4},()=>new T.Matrix4()),aperture:1,overhead:0,principalX:.5};
  this.u=Object.fromEntries(Object.entries(bank).map(([k,v])=>[k,{value:v}]));
  this.material=new T.ShaderMaterial({uniforms:this.u,vertexShader:landVertex,fragmentShader:landFragment,side:T.DoubleSide});
  this.shadowMaterial=new T.ShaderMaterial({uniforms:this.u,vertexShader:depthVertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',colorWrite:false,side:T.DoubleSide});
  this.mirror=new T.ShaderMaterial({uniforms:this.u,defines:{MIRROR:1},vertexShader:landVertex,fragmentShader:mirrorFragment,side:T.DoubleSide});
  for(const m of [this.material,this.shadowMaterial,this.mirror]){
   m.defaultAttributeValues.joint=[0];m.defaultAttributeValues.stride=[0,0,0];
   m.defaultAttributeValues.foundation=[0,0,0,0];m.defaultAttributeValues.assembly=[0,0,0];
  }
  this.sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:this.u,vertexShader:vaultVertex,fragmentShader:vaultFragment,depthWrite:false}));
  this.sky.frustumCulled=false;this.sky.renderOrder=9;this.scene.add(this.sky);
  const dust=new T.BufferGeometry(),seeds=new Float32Array(1800*3);
  for(let i=0;i<seeds.length;i++)seeds[i]=field.hash(i+19362);
  dust.setAttribute('position',new T.BufferAttribute(seeds,3));
  this.wind=new T.Points(dust,new T.ShaderMaterial({uniforms:this.u,vertexShader:windVertex,fragmentShader:windFragment,transparent:true,depthWrite:false}));
  this.cart=this.mesh(cart(),1);
  this.people=walkers(this.material);this.scene.add(this.people);
  this.wind.frustumCulled=false;this.scene.add(this.wind);
  const vapor=new T.BufferGeometry();
  vapor.setAttribute('position',new T.BufferAttribute(seeds.slice(0,3*640),3));
  this.plumes=new T.Points(vapor,new T.ShaderMaterial({uniforms:this.u,vertexShader:plumeVertex,fragmentShader:plumeFragment,transparent:true,depthWrite:false}));
  this.plumes.frustumCulled=false;this.plumes.renderOrder=2;this.scene.add(this.plumes);
  this.shadowStamp=null;this.resolution=1;this.cost=0;
  host.canvas.addEventListener('webglcontextrestored',()=>{this.coastStamp=this.shadowStamp=null;});
 }
 mesh(g,order=0){
  if(!g)return null;
  const m=new T.Mesh(g,this.material);
  m.renderOrder=order;m.frustumCulled=false;this.scene.add(m);return m;
 }
 prepare(field,local,quality){
  const key=field.key+'/'+quality;
  if(key!==this.key){
   remove(this.scene,this.basin);remove(this.scene,this.station);
   this.depthBasin?.dispose();
   const terrain=basin(field,quality);
   this.basin=this.mesh(terrain,2);
   this.depthBasin=subset(terrain,terrain.userData.shadowIndex);
   this.station=this.mesh(station(field,quality));
   this.key=key;this.townKey=null;
  }
  const townKey=(local.conditions.damage>0?'hazard/':'')+(local.work<120?'assembly/':'')+local.settlements.map(x=>[x.owner,x.stage,x.ruin,x.plan,x.tradition].join(':')).join(',')+'|'+
   local.facilities.map(x=>x.id+(x.condition>0)).join(',');
  if(townKey!==this.townKey){
   remove(this.scene,this.town);
   this.town=this.mesh(sites(field,local),1);
   this.town?.geometry.computeBoundingSphere();
   this.depthTown?.dispose();
   this.depthTown=this.town?subset(this.town.geometry,this.town.geometry.userData.casters):null;
   bakeContacts(this.u.contacts.value,this.station,this.town);
   remove(this.scene,this.service);
   const active=local.settlements.find(s=>!s.ruin);
   remove(this.scene,this.fleet);
   this.fleet=active?couriers(field,active,this.material):null;
   if(this.fleet)this.scene.add(this.fleet);
   this.service=active?.stage>=2?this.mesh(transit(field,active),1):null;
   // Emit dust at the same foundations and times used for structural motion.
   const impacts=this.town?.geometry.userData.impacts;
   remove(this.scene,this.debris);
   this.debris=impacts?fragments(field,impacts,this.material):null;
   if(this.debris)this.scene.add(this.debris);
   const v=this.plumes.geometry;
   if(!v.getAttribute('source'))v.setAttribute('source',new T.BufferAttribute(new Float32Array(v.getAttribute('position').count*3),3));
   const source=v.getAttribute('source');
   if(impacts){
    for(let i=0;i<source.array.length;i++)source.array[i]=impacts[i%impacts.length];
    source.needsUpdate=true;
   }
   v.setDrawRange(0,impacts?Math.min(source.count,impacts.length*2):80);
   this.townKey=townKey;this.shadowStamp=null;
  }
  const size={eco:384,balanced:768,high:1024}[quality];
  if(this.tile!==size){
   this.target?.dispose();this.tile=size;this.target=atlas(size);
   this.u.shadows.value=this.target.depthTexture;this.u.texel.value=1/(size*2);
  }
 }
 // This panorama is wider than a perspective frustum. Test the entire
 // settlement against the rear half-plane, allowing for moving roofs and
 // the extra few degrees at both sides of a wide display.
 townInView(){
  if(!this.town)return false;
  const {center,radius}=this.town.geometry.boundingSphere;
  const {eye,lens}=this.u,az=lens.value.x;
  const x=center.x-eye.value.x,z=center.z-eye.value.z;
  const allowance=Math.max(0,-Math.cos(lens.value.y*.5))*(Math.hypot(x,z)+radius);
  return x*Math.sin(az)-z*Math.cos(az)+radius+12+allowance>=0;
 }
 shadowPass(local,inView){
  const u=this.u,c=this.shadowCamera,n=this.tile,r=this.renderer;
  const lights=local.direct.map(s=>s.id+'/'+s.az.toFixed(4)+'/'+s.alt.toFixed(4)).join(',');
  // Objects behind the camera can still cast shadows into the image
  // when backlit. Only skip them if every shadow points away from view.
  const cast=inView||local.direct.some(s=>Math.cos(s.az-u.lens.value.x)<.08);
  const az=u.lens.value.x;
  const detail=!!u.street.value;
  const dial=detail||u.eye.value.z*Math.cos(az)-u.eye.value.x*Math.sin(az)>-16;
  const stamp=lights&&[lights,u.primary.value,dial,cast,cast&&u.damage.value,cast&&u.shutters.value,cast&&u.work.value,this.reliefStamp,detail&&u.time.value,detail&&u.entry.value.x].join('|');
  if(this.shadowStamp===stamp)return;
  this.shadowStamp=stamp;
  if(!stamp){this.renderer.initRenderTarget(this.target);return;}
  const t=this.target;
  const mask=this.basin.geometry,buildings=this.town?.geometry,rocks=this.station.geometry;
  const auto=r.autoClear;
  try{
   r.autoClear=false;
   this.scene.overrideMaterial=this.shadowMaterial;
   this.sky.visible=this.wind.visible=false;
   if(this.service)this.service.visible=false;
   if(this.fleet)this.fleet.visible=false;
   this.cart.visible=this.people.visible=false;
   if(this.town){this.town.visible=cast;this.town.geometry=this.depthTown;}
   const first=rocks.userData.endOfScree;
   rocks.setDrawRange(first,Infinity);
   this.depthBasin.setDrawRange(0,mask.userData.shadowCount);
   this.basin.geometry=this.depthBasin;
   t.viewport.set(0,0,n*2,n*2);r.setRenderTarget(t);r.clear();
   // Independent light-space depth tiles for each visible solar source and
   // a fourth detailed inset around the gnomon for the brightest one.
   const tiles=local.direct.map(s=>s.id);
   if(dial)tiles.push(3);
   for(const i of tiles){
    const main=i===3,L=u.lightDir.value[main?u.primary.value:i];
    const radius=main?(detail?22:17):226;
    if(main&&detail){
     this.people.visible=u.population.value>0;this.cart.visible=u.cart.value.x>0;
     this.basin.geometry=mask;mask.setDrawRange(0,Infinity);
     if(this.town)this.town.geometry=buildings;
    }else if(main){
     rocks.setDrawRange(0,Infinity);
     this.basin.geometry=mask;mask.setDrawRange(0,mask.userData.nearCount);
     if(this.town)this.town.visible=false;
    }
    c.left=c.bottom=-radius;c.top=c.right=radius;
    c.position.copy(L).multiplyScalar(380);
    c.up.set(0,1,0);if(Math.abs(L.y)>.999)c.up.set(0,0,1);
    if(main&&detail){
     const e=u.entry.value,centre=new V(e.x-e.z*9,-16,e.y+e.w*9);
     c.position.add(centre);c.lookAt(centre);
    }else c.lookAt(0,0,0);
    c.updateProjectionMatrix();c.updateMatrixWorld();
    u.sunMatrix.value[i].multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    t.viewport.set((i%2)*n,Math.floor(i/2)*n,n,n);
    r.setRenderTarget(t);r.render(this.scene,c);
   }
  }finally{
   this.scene.overrideMaterial=null;this.basin.geometry=mask;mask.setDrawRange(0,Infinity);
   rocks.setDrawRange(0,Infinity);
   this.depthBasin.setDrawRange(0,Infinity);
   if(this.town){this.town.geometry=buildings;this.town.visible=true;}
   this.sky.visible=true;r.autoClear=auto;r.setRenderTarget(null);
  }
 }
 // Draw the actual city and coastline below the water plane. Reflection
 // resolution is independent of the main view and the simulation clock.
 reflectCoast(quality){
  const r=this.renderer,u=this.u;
  const size=quality==='high'?896:quality==='balanced'?592:320;
  const height=Math.max(64,Math.round(size*u.screen.value.y/u.screen.value.x));
  if(!this.coast)this.coast=new T.WebGLRenderTarget(size,height);
  this.coast.setSize(size,height);
  const stamp=[this.key,this.townKey,this.basin.geometry.id,...u.eye.value.toArray(),...u.lens.value.toArray(),u.principalX.value,u.aperture.value,u.waterLine.value,u.damage.value,u.lit.value,u.shutters.value,u.work.value,this.reliefStamp,
    Math.round(u.time.value*90),u.screen.value.x,u.screen.value.y].join('|');
  if(stamp===this.coastStamp)return;
  this.coastStamp=stamp;
  try{
   this.sky.visible=this.wind.visible=false;
   this.scene.overrideMaterial=this.mirror;
   r.setRenderTarget(this.coast);r.render(this.scene,this.cam);
  }finally{
   this.scene.overrideMaterial=null;this.sky.visible=true;r.setRenderTarget(null);
  }
  u.reflection.value=this.coast.texture;
 }
 // The host shares a multisampled canvas with the orbital view. On slow
 // devices, draw the moving panorama into a single-sample buffer first.
 // This keeps the expensive landscape shader off the multisampled target
 // without changing the orbit renderer or the full-quality paused image.
 drawMoving(){
  const r=this.renderer,{width,height}=this.host.canvas;
  if(!this.preview){
   this.preview=new T.WebGLRenderTarget(width,height);
   this.blit=new T.Mesh(this.sky.geometry,new T.ShaderMaterial({
    uniforms:{frame:{value:this.preview.texture}},vertexShader:vaultVertex,
    fragmentShader:'uniform sampler2D frame; varying vec2 coord; void main(){gl_FragColor=texture2D(frame,coord);}',
    depthTest:false,depthWrite:false
   }));
   this.blit.frustumCulled=false;
  }
  this.preview.setSize(width,height);
  try{
   r.setRenderTarget(this.preview);
   r.render(this.scene,this.cam);
  }finally{r.setRenderTarget(null);}
  r.render(this.blit,this.cam);
 }
 render({ctx,field,state,local,aerial,visit,walkDistance=0,viewport,w,h,dpr,quality,az,tilt,zoom,framed,labels,stars,glow,clean,moving,clock}){
  this.prepare(field,local,quality);
  const r=this.renderer,u=this.u,host=this.host;
  const px=(moving?this.resolution:1)*Math.min(dpr,Math.sqrt(({eco:750000,balanced:2000000,high:4000000}[quality])/(w*h)));
  if(host.width!==w||host.height!==h||host.dpr!==px){
   r.setPixelRatio(px);r.setSize(w,h,false);host.width=w;host.height=h;host.dpr=px;
  }
  const compact=w<=860&&h>w;
  const reduced=compact&&framed&&!clean;
  // The short portrait layout keeps the entire dial above the chapter card.
  const short=reduced?clamp((816-h)/176):0;
  let aperture=(compact?Math.max(.323,.46-(zoom-1)*.22)*(1-.294*short):.875)*zoom;
  let horizon=reduced?.55+.051*short:.474;
  let fov=(compact?Math.max(2.3,2.87-(zoom-1)*1.16):Math.min(3.25,Math.max(3.05,2.03+w/h*.695)))/zoom;
  const active=local.settlements.find(s=>!s.ruin);
  const street=aerial&&visit==='street';
  const plaza=aerial||active,port=plaza&&entrance(plaza);
  u.street.value=street?1:0;
  u.tradition.value=plaza?.tradition??0;
  u.platformLight.value=plaza&&!plaza.ruin?clamp((local.work-72)/29):0;
  if(port)u.entry.value.set(port.x,port.z,port.s,port.c);else u.entry.value.set(0,0,0,1);
  u.overhead.value=aerial?1:0;
  u.principalX.value=viewport?.x??.5;
  if(aerial){
   fov=(compact?1.78:Math.max(2.34,w/h*1.51))/zoom;
   // Fit the default view to the unoccupied area. The user can still
   // zoom through that boundary, or hide the controls for a centred shot.
   if(viewport)fov=Math.max(fov,w*(compact?1.32:1.63)/(viewport.limit*zoom));
   aperture=w/(fov*h);
   horizon=viewport?1-viewport.y:aerial.stage>=4?.503:.545;
  }
  if(street){
   // Include the full station marker at the start of the path on phones.
   fov=(compact?1.79:Math.max(1.9,1.28*w/h))/zoom;
   aperture=w/(fov*h);
   horizon=compact&&reduced?.624:compact?.539:.487;
  }
  const pitch=tilt*.97;
  u.lens.value.set(az,fov,pitch,horizon);u.aperture.value=aperture;
  u.screen.value.set(host.canvas.width,host.canvas.height);
  // A short orbit on the ridge turns into a dolly towards the valley on zoom.
  const transport=clamp((zoom-1)/.96),pull=11.9-transport*42;
  const shift=2.59*(1-transport);
  u.eye.value.set(-pull*Math.sin(az)+shift*Math.cos(az),3.6+10*transport,pull*Math.cos(az)+shift*Math.sin(az));
  if(street){
   // The ground never passes through the observer, even after burial.
   const cover=local.remains.find(x=>x.owner===plaza.owner)?.cover||0;
   const drift=local.conditions.storm*5.3+cover*3.4;
   // Leave the centre before reaching the turnaround at the end of the lane.
   const t=clamp(walkDistance/3.2),x=3.18*t*t*(3-2*t),z=19.72-walkDistance;
   u.eye.value.set(port.x+x*port.c-z*port.s,-15.16+drift,port.z+x*port.s+z*port.c);
  }else if(aerial){
   // Orbit the actual settlement centre. Pitch changes the height of the
   // eye as well as its line of sight, keeping the subject centred.
   const d=119+aerial.owner%3*7;
   const range=visit?(aerial.stage<1?87:aerial.stage===1?110:129):
    aerial.stage===0?90:aerial.stage===1?126:aerial.stage>=4?(viewport?169:188):151;
   const reach=range*Math.cos(pitch);
   u.eye.value.set(d*Math.sin(aerial.bearing)-reach*Math.sin(az),
    -12-range*Math.sin(pitch),-d*Math.cos(aerial.bearing)+reach*Math.cos(az));
   if(visit)u.eye.value.y=Math.max(u.eye.value.y,field.height(u.eye.value.x,u.eye.value.z)+11);
  }
  u.time.value=clock??state.t;u.phase.value=field.hash(field.seed+407)*124;
  const {heat,frost,shutters,damage,retreat,glacier,storm,dust,vapour,scorch}=local.conditions;
  u.weather.value.set(dust,storm,vapour,retreat);
  u.glacier.value=glacier;u.scorch.value=scorch;
  u.deposits.value.forEach((v,i)=>{
   const site=local.remains[i];
   if(site)v.set(site.x,site.z,site.cover,site.radius);else v.set(0,0,0,0);
  });
  this.reliefStamp=[storm,glacier,...local.remains.map(x=>x.cover)].join('/');
  u.terrain.value=field.type;u.heat.value=heat;u.ice.value=frost;
  u.damage.value=damage;u.shutters.value=shutters;u.work.value=local.work;
  u.waterLine.value=field.type===1&&retreat<1?-18.24-5.75*retreat:-9999;
  u.stars.value=+stars;u.glow.value=glow;
  u.lit.value=active?.brightness||0;
  const d=active?119+active.owner%3*7:0;
  u.village.value.set(d*Math.sin(active?.bearing||0),-d*Math.cos(active?.bearing||0));
  const power=local.sum;
  const day=clamp(Math.pow(power*1.5,.28));
  u.day.value=day;
  // Horizontal flux sets the overall exposure. Use unprojected power
  // here since the material shader already applies the surface cosine.
  const directPower=local.direct.reduce((n,s)=>n+s.power,0);
  let max=-1;
  for(const s of local.all){
   const i=s.id,alt=s.alt,angle=s.az;
   const flux=s.above?s.power*Math.sin(alt):0;
   if(flux>max){max=flux;u.primary.value=i;}
   u.lightDir.value[i].set(Math.sin(angle)*Math.cos(alt),Math.sin(alt),-Math.cos(angle)*Math.cos(alt));
   u.contribution.value[i]=(s.above?s.power:0)/Math.max(directPower,.00001)*day*(1.12+.34*u.heat.value);
   u.emission.value[i]=s.above?clamp(Math.pow(s.power,.32)*.92,.12,1.3):0;
   const delta=alt-pitch;
   let x=.5+wrap(angle-az)/fov,y=horizon+aperture*lensLift(delta,pitch,aperture,horizon);
   if(aerial){
    const along=Math.cos(angle-az)*Math.cos(alt);
    const depth=along*Math.cos(pitch)+Math.sin(alt)*Math.sin(pitch);
    x=depth>0?u.principalX.value+Math.sin(angle-az)*Math.cos(alt)/(depth*fov):-10;
    y=horizon+aperture*(Math.sin(alt)*Math.cos(pitch)-along*Math.sin(pitch))/Math.max(.001,depth);
   }
   const disc=s.faint?1.35/h:Math.max(2.5/h,Math.min(.184,.0055+s.radius*3.57)*Math.min(compact?.7:1,w/h*(compact?1.3:.72))*zoom);
   u.skySun.value[i].set(x,y,s.above?disc:0);
  }
  const tick=performance.now();
  const previous=r.debug.onShaderError,terrain=this.basin.geometry;
  let failed=false;
  r.debug.onShaderError=(gl,program,vs,fs)=>{
   failed=true;console.error(gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));
  };
  try{
   this.plumes.visible=false;
   if(this.debris)this.debris.visible=false;
   const inView=this.townInView();
   const outside=inView&&!!active?.brightness&&local.work>=111&&!damage&&(!aerial||active.owner===aerial.owner);
   if(outside)walk(this.people,active,u.time.value,u.feet.value);
   const load=outside&&active.stage>=1;
   if(load)routeCart(this.cart,port,u.time.value,u.cart.value);else u.cart.value.set(0,0,0);
   u.population.value=outside?this.people.count:0;
   this.shadowPass(local,inView);
   this.people.visible=outside;this.cart.visible=load;
   if(this.town)this.town.visible=inView;
   if(this.fleet){
    const opens=active.plan==='bridge'?67:active.plan==='vault'?19:10;
    this.fleet.visible=inView&&!!u.lit.value&&local.work>=opens;
    if(this.fleet.visible)deliver(this.fleet,active,u.time.value);
   }
   if(this.service){
    this.service.visible=inView&&!!u.lit.value&&local.work>=117;
    positionTransit(this.service,active,u.time.value);
   }
   // Lower the grid density only while the existing adaptive resolution
   // is already below 1x. The same sample and height field drive both.
   if(moving&&!street&&this.resolution<=.75)this.basin.geometry=this.depthBasin;
   if(this.debris&&inView&&quality!=='eco'){
    scatter(this.debris,damage);this.debris.visible=this.debris.count>0;
   }
   if(field.type===1&&retreat<1)this.reflectCoast(quality);
   this.plumes.visible=inView&&quality!=='eco'&&(damage>0?!!this.town?.geometry.userData.impacts:!!this.service?.visible);
   this.wind.visible=quality!=='eco'&&(u.ice.value>.32||dust>.13||vapour>.02);
   if(moving&&this.resolution<1)this.drawMoving();else r.render(this.scene,this.cam);
   if(failed)throw new Error('Surface shader compilation failed');
   ctx.drawImage(host.canvas,0,0,w,h);
  }finally{this.basin.geometry=terrain;r.debug.onShaderError=previous;}
  // Lower only the moving image on slow devices. A stopped view always
  // returns to full resolution, keeping the time samples and shadows intact.
  if(moving){
   this.cost=.78*this.cost+.22*Math.min(200,performance.now()-tick);
   if(this.cost>45&&this.resolution>.5){this.resolution-=.125;this.cost=25;}
   if(this.cost<14&&this.resolution<1){this.resolution+=.125;this.cost=25;}
  }
  if(labels&&!clean){
   ctx.save();
   ctx.shadowBlur=5;ctx.shadowColor='#111722';ctx.fillStyle='#fdf7e4';ctx.font='15px Georgia';
   for(const s of local.direct){
    const p=u.skySun.value[s.id],pad=Math.max(8,p.z*h+8);
    const text='αβγ'[s.id]+(s.faint?'  飞星':'');
    const left=p.x*w+pad+ctx.measureText(text).width>w*(compact?.93:.79);
    ctx.textAlign=left?'right':'left';
    ctx.fillText(text,p.x*w+(left?-pad:pad),h*(1-p.y)-3);
   }
   ctx.restore();
  }
 }
}
