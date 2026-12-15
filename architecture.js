import * as T from './vendor/three.module.js';
import {quarter,residents,loadingCart} from './quarter.js';
export const cart=()=>loadingCart(new Builder(null,0));
export const walkers=material=>residents(new Builder(null,0),material);

// Architecture is merged into static batches. The last component in material
// describes what a surface is made of. Light, frost and dust are evaluated later.
const stone=1,steel=2,brass=3,dark=4,lamp=5,lens=6,windows=7,ceramic=8,rock=9,plate=10,glazing=14;
const tau=Math.PI*2,V=T.Vector3;
const bridgeScale=stage=>stage===0?.63:stage===1?.81:1;
const vaultScale=stage=>stage===0?.53:stage===1?.79:1;
function finish(p,n,tag,idx){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 if(n)geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 geo.setAttribute('surface',new T.Float32BufferAttribute(tag,2));
 geo.setIndex(idx);
 if(!n)geo.computeVertexNormals();
 return geo;
}
export function basin(field,quality){
 const p=[],idx=[],tags=[];
 const cols={high:672,balanced:416,eco:256}[quality];
 const rows={high:232,balanced:160,eco:108}[quality];
 // More samples at the feet of the observer. Closing the circle with the
 // first column (instead of duplicating it) keeps lighting seamless.
 let closeCount,nearCount;
 for(let i=0;i<=rows;i++){
  const s=i/rows,r=4.5*(Math.pow(951,s)-1);
  if(r<57)closeCount=idx.length;
  if(r<26)nearCount=idx.length;
  for(let j=0;j<cols;j++){
   const a=j*tau/cols,x=r*Math.sin(a),z=-r*Math.cos(a);
   p.push(x,field.height(x,z),z);tags.push(0,1);
   if(i){
    const a=(i-1)*cols+j,b=(i-1)*cols+(j+1)%cols;
    idx.push(a,b,a+cols,b,b+cols,a+cols);
   }
  }
 }
 const g=finish(p,null,tags,idx);
 // Shadows only need the near field. Reuse the same vertex positions but
 // traverse the surface on a sparser grid for the distant casters.
 const depth=[],stride=2;
 let shadowCount=0;
 for(let i=stride;i<=rows;i+=stride){
  for(let j=0;j<cols;j+=stride){
   const a=(i-stride)*cols+j,b=(i-stride)*cols+(j+stride)%cols;
   depth.push(a,b,a+stride*cols,b,b+stride*cols,a+stride*cols);
  }
  if(i*cols*6<=closeCount)shadowCount=depth.length;
 }
 g.userData.shadowCount=shadowCount;
 g.userData.shadowIndex=new T.BufferAttribute(new (p.length/3>65535?Uint32Array:Uint16Array)(depth),1);
 g.userData.nearCount=nearCount;
 return g;
}

// Primitives are cached during construction and released after batching.
class Builder{
 constructor(field,key){
  this.p=[];this.n=[];this.tag=[];this.idx=[];this.origin=new V();this.axis=new T.Quaternion();
  this.cache=new Map();this.field=field;this.key=key;this.blocks=[];this.role=0;this.dust=[];this.contacts=[];
 }
 rand(){return this.field.hash(++this.key);}
 anchor(x,y,z,heading=0){
  this.origin.set(x,y,z);this.axis.setFromAxisAngle(new V(0,1,0),-heading);
 }
 // A block shares one foundation, event time and direction of fall. Keep
 // these spans compact until the actual disaster sequence needs them.
 block(x,z,delay,wide=false){
  if(!this.role)return;
  const v=new V(x,0,z).applyQuaternion(this.axis).add(this.origin);
  this.blocks.push([this.p.length/3,v.x,v.z,delay,this.role*(wide?2:1)]);
 }
 impact(x,z,delay,wide=false){
  this.block(x,z,delay,wide);
  if(this.role===1){
   const [,px,pz]=this.blocks.at(-1);
   this.dust.push(px,delay,pz);
  }
 }
 // Assembly and structural damage may overlap. A negative travel is a
 // temporary crane which goes away as the district comes online.
 assemble(start,end,lift){
  if(this.working)this.phases.push([this.p.length/3,start,end,lift]);
 }
 endBlock(){
  if(this.role)this.blocks.push([this.p.length/3,0,0,0,0]);
  this.role=0;
 }
 emit(g,pos,scale,rotation,material,tone=1){
  const offset=this.p.length/3,first=this.idx.length;
  const q=rotation.premultiply(this.axis),translation=pos.applyQuaternion(this.axis).add(this.origin);
  // Bake local occlusion and lamp pools only when assembling a new
  // settlement. The light level itself is driven by the current sample.
  if(this.record&&this.role>=0){
   const x=translation.x-this.origin.x,z=translation.z-this.origin.z;
   const size=Math.max(scale.x,scale.z);
   if((material===stone||material===steel||material===windows)&&translation.y-scale.y*.5< -17&&size<28)
    this.contacts.push([x,z,Math.min(15,1.42*size+1.1),1,142]);
   if((material===lamp||material===lens||material===windows||material===glazing)&&size<32)
    this.contacts.push([x,z,Math.min(14,4+size*.91),material===lens||material===glazing?3:2,
     material===glazing?132:material===windows?23:39]);
  }
  const {position,normal}=g.attributes;
  const v=new V();
  for(let j=0;j<position.count;j++){
   v.fromBufferAttribute(position,j).multiply(scale).applyQuaternion(q).add(translation);
   this.p.push(v.x,v.y,v.z);
   v.fromBufferAttribute(normal,j).divide(scale).applyQuaternion(q).normalize();
   this.n.push(v.x,v.y,v.z);
   this.tag.push(material,tone);
  }
  if(g.index)for(const i of g.index.array)this.idx.push(offset+i);
  else for(let j=0;j<position.count;j++)this.idx.push(offset+j);
  // Omit trim and sub-texel details from the wide shadow map. The
  // standing and fallen sections retain their original vertex attributes.
  if(this.casters&&material!==lamp&&material!==lens
     &&Math.min(scale.x,scale.z)>.56&&scale.y>.51){
   for(let i=first;i<this.idx.length;i++)this.casters.push(this.idx[i]);
  }
 }
 shape(key,create){
  if(!this.cache.has(key))this.cache.set(key,create());
  return this.cache.get(key);
 }
 place(g,x,y,z,sx,sy,sz,m,rot=[0,0,0],tone=1){
  this.emit(g,new V(x,y,z),new V(sx,sy,sz),new T.Quaternion().setFromEuler(new T.Euler(...rot)),m,tone);
 }
 box(x,y,z,w,h,d,m,a=0,tone=1){
  this.place(this.shape('box',()=>new T.BoxGeometry()),x,y,z,w,h,d,m,typeof a==='number'?[0,a,0]:a,tone);
 }
 cylinder(x,y,z,r,h,m,top=1,sides=12,rot=[0,0,0],tone=1){
  const geo=this.shape('c'+top+'/'+sides,()=>new T.CylinderGeometry(top,1,1,sides));
  this.place(geo,x,y,z,r,h,r,m,rot,tone);
 }
 dome(x,y,z,r,h,m){
  this.place(this.shape('dome',()=>new T.SphereGeometry(1,16,8,0,tau,0,Math.PI*.5)),x,y,z,r,h,r,m);
 }
 ring(x,y,z,r,thick,m,rot=[Math.PI/2,0,0],arc=tau){
  const k=+(thick/r).toFixed(4);
  const geo=this.shape('r'+k+'/'+arc,()=>new T.TorusGeometry(1,k,6,arc===tau?64:28,arc));
  this.place(geo,x,y,z,r,r,r,m,rot);
 }
 beam(a,b,w,m,depth=w){
  const from=new V(...a),to=new V(...b),dir=to.clone().sub(from),len=dir.length();
  this.emit(this.shape('box',()=>new T.BoxGeometry()),from.lerp(to,.5),new V(w,len,depth),new T.Quaternion().setFromUnitVectors(new V(0,1,0),dir.normalize()),m);
 }
 rubble(x,y,z,r,tone=1){
  const g=this.shape('basalt',()=>new T.DodecahedronGeometry(1,0));
  this.place(g,x,y,z,r,r*(.24+this.rand()*.72),r*(.49+this.rand()*.66),rock,[this.rand()*.36,this.rand()*tau,this.rand()*.4],tone);
 }
 build(){
  for(const g of this.cache.values())g.dispose();
  const geo=finish(this.p,this.n,this.tag,this.idx);
  geo.userData.contacts=this.contacts;
  if(this.phases?.length){
   const phase=new Float32Array(this.p.length);
   this.phases.forEach(([first,start,end,lift],i)=>{
    if(!lift)return;
    const stop=this.phases[i+1][0];
    for(let j=first*3;j<stop*3;j+=3){
     phase[j]=start;phase[j+1]=end;phase[j+2]=lift;
    }
   });
   geo.setAttribute('assembly',new T.BufferAttribute(phase,3));
  }
  if(this.blocks.length){
   const attr=new Float32Array(this.p.length/3*4);
   this.blocks.forEach(([start,x,z,delay,role],k)=>{
    if(!role)return;
    const end=this.blocks[k+1][0];
    for(let i=start;i<end;i++){
     attr[i*4]=x;attr[i*4+1]=z;attr[i*4+2]=delay;attr[i*4+3]=role;
    }
   });
   geo.setAttribute('foundation',new T.BufferAttribute(attr,4));
  }
  return geo;
 }
}

// Three irregular strata share corners at each fracture. Keep face
// normals discontinuous across strata so the bevels catch grazing light.
function ledge(field,index){
 const points=[],layers=[[],[],[]],sides=6+index%3;
 for(let i=0;i<sides;i++){
  const k=index*101+i*5,angle=(i+.36*field.hash(k+2))*tau/sides;
  const radius=.72+.52*field.hash(k+1),x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
  const cut=.42+.43*field.hash(k+3);
  layers[0].push([x,-.77,z]);
  layers[1].push([x*.98,.31+.26*field.hash(k+4)+x*.17,z*.94]);
  layers[2].push([x*cut-.14,.71+.21*x+.085*field.hash(k+5),z*cut]);
 }
 for(let i=0;i<sides;i++){
  const j=(i+1)%sides;
  for(let level=0;level<2;level++){
   const a=layers[level],b=layers[level+1];
   points.push(...a[i],...b[i],...b[j],...a[i],...b[j],...a[j]);
  }
  points.push(...layers[2][j],...layers[2][i],-.12,.765,0);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
 return g;
}
export function station(field,quality){
 const b=new Builder(field,field.seed*1789+414);
 // Bedrock breaks into slanted ledges and smaller scree. Only the
 // largest pieces cast far shadows. Contact darkening anchors each chip.
 const count=quality==='eco'?105:175;
 for(let i=0;i<count;i++){
  b.key=field.seed*1789+414+i*1501;
  const ang=b.rand()*tau,r=6.4+b.rand()**1.52*26,x=r*Math.sin(ang),z=-r*Math.cos(ang);
  const strike=.42+.67*field.noise(x*.09,z*.09)+.38*b.rand();
  const big=.11+b.rand()**3.25*(r>15?1.64:.7);
  const n=1+Math.floor(b.rand()*4.5);
  for(let k=0;k<n;k++){
   const size=big*(k?(.1+.46*b.rand()):1);
   const dx=k?big*(b.rand()-.5)*4.67:0,dz=k?big*(b.rand()-.5)*2.32:0;
   const u=x+dx*Math.cos(strike)-dz*Math.sin(strike),v=z+dx*Math.sin(strike)+dz*Math.cos(strike);
   if(Math.hypot(u,v)<5.52)continue;
   const y=field.height(u,v);
   const tone=.74+b.rand()*.54;
   if(size>.24){
    const index=Math.floor(b.rand()*11);
    const block=b.shape('ledge'+index,()=>ledge(field,index));
    b.place(block,u,y-size*.17,v,size,size*(.47+.47*b.rand()),size*(.53+.37*b.rand()),rock,[.07,-strike,.19],tone);
   }else{
    b.place(b.shape('chip',()=>new T.IcosahedronGeometry(1,0)),u,y,v,size,size*.39,size*.65,rock,[.16,-strike,.14],tone);
   }
   b.contacts.push([u,v,.11+size*1.69,0,221]);
  }
 }
 const endOfScree=b.idx.length;
 b.key=field.seed*1789+8124;
 for(let i=0;i<(field.type===2?74:40);i++){
  const a=b.rand()*tau,d=191+b.rand()*138,x=Math.sin(a)*d,z=-Math.cos(a)*d,y=field.height(x,z);
  const extent=3+9*b.rand();
  b.rubble(x,y-.34*extent,z,extent,.79);
  if(field.type===3){
   // Overlapping blue ice blades, rooted below the crust.
   for(let k=0;k<5;k++){
    const size=(.4+b.rand()*.94)*extent;
    b.cylinder(x+4*k,y+size*.33,z+.8*k,size*.79,size*2.57,12,.095,5,[.3,a,.35],.83+b.rand()*.3);
   }
  }else if(field.type===2&&i%3===0){
   const h=extent*(2.65+3.33*b.rand());
   for(let k=0;k<4;k++){
    const size=extent*(1.86-k*.31);
    b.cylinder(x,y+h*(k*.24+.025),z,size,h*.34,rock,.84,8,[0,a,0],.84+.15*(k%2));
   }
   b.cylinder(x,y+h*.92,z,extent*1.17,h*.092,rock,.94,8,[0,a,0],1.23);
  }else if(i%4===1){
   for(let k=0;k<4;k++){
    const size=extent*(.43+b.rand()*.9)*(field.type===1?.42:1);
    b.cylinder(x+3*k,y+size*.35,z+k,extent*.62,size*2,rock,.55,6,[.12,a,-.16],.82);
   }
  }
 }
 // Veins of loose scree follow the rock faces and flank the cut banks.
 if(field.type===0||field.type===2){
  b.key=field.seed*2231+1331;
  const groups=quality==='eco'?27:52;
  for(let i=0;i<groups;i++){
   const a=(i+b.rand())*tau/groups,d=218+128*b.rand(),x=d*Math.sin(a),z=-d*Math.cos(a);
   const size=1.44+4.01*b.rand(),count=3+Math.floor(b.rand()*4);
   for(let k=0;k<count;k++){
    const u=x+size*(b.rand()-.5)*5,v=z+size*(b.rand()-.5)*3;
    const level=field.height(u,v),r=size*(.36+b.rand()*.64);
    if(level< -22.3)continue;
    const g=b.shape('shard',()=>new T.DodecahedronGeometry(1,0));
    b.place(g,u,level-r*.37,v,r*1.32,r*.69,r*.81,rock,[.22,a,.22],.76+b.rand()*.36);
   }
  }
 }
 // A flush stone azimuth scale. Bronze inlays and broken sets of steps give
 // the instrument a scale in the scene even when the HUD is hidden.
 b.cylinder(0,-.205,0,5.35,.65,rock,.93,72);
 b.cylinder(0,.14,0,4.94,.22,dark,.99,80);
 b.cylinder(0,.299,0,4.68,.126,plate,1,96);
 for(const r of [1.24,1.34,2.44,3.59,3.70,4.33,4.6]){
  b.ring(0,.364,0,r,r===4.6?.044:.018,brass);
 }
 for(let i=0;i<96;i++){
  const a=i*tau/96,dx=Math.sin(a),dz=Math.cos(a),major=i%8===0;
  const len=major?.68:i%2?.18:.3;
  b.box(dx*(4.34-len/2),.37,dz*(4.34-len/2),major?.062:.031,.024,len,brass,a);
  if(major)b.box(dx*2.49,.371,dz*2.49,.032,.028,2.22,brass,a);
  if(i%4===0)b.box(dx*5.01,.123,dz*5.01,1.25,.29,.51,stone,a);
  if(i%24===0){
   b.cylinder(dx*5.06,.38,dz*5.06,.2,.62,steel,.83,6);
   b.cylinder(dx*5.06,.71,dz*5.06,.17,.046,brass,1,6);
  }
 }
 b.cylinder(0,.48,0,.97,.22,stone,.91,8);
 b.cylinder(0,.615,0,.83,.075,brass,1,8);
 b.cylinder(0,.73,0,.82,.17,steel,.85,8);
 b.cylinder(0,2.37,0,.337,3.18,dark,.47,6);
 for(let i=0;i<3;i++){
  const a=i*tau/3,dx=Math.sin(a),dz=Math.cos(a);
  b.beam([dx*.59,.81,dz*.59],[dx*.15,3.46,dz*.15],.142,steel);
  b.beam([dx*.61,.81,dz*.61],[dx*.18,3.46,dz*.18],.056,brass);
 }
 b.cylinder(0,3.94,0,.2,.098,brass,1,6);
 b.cylinder(0,4.234,0,.156,.51,steel,.2,6);
 b.cylinder(0,4.53,0,.045,.21,brass,.25,6);
 const g=b.build();
 g.userData.endOfScree=endOfScree;
 return g;
}

function citadel(b,stage,ruin,crown){
 const h=(stage===0?10:stage===1?20:stage===2?31:35+stage*1.8)*crown;
 const r=stage===0?6:14;
 // Terraced shelter with heavy buttresses and twin meridian arcs.
 for(let j=0;j<(ruin?2:5);j++){
  const w=r*(1-j*.115);
  b.cylinder(0,j*1.18-.15,0,w,1.77,stone,.94,8,[0,Math.PI/8,0]);
  b.cylinder(0,j*1.18+.79,0,w*.934,.18,ruin?dark:brass,1,8,[0,Math.PI/8,0]);
 }
 if(ruin){
  b.cylinder(0,5,0,4.2,8,rock,.66,7,[0,0,.22]);
  b.box(4,7,1,1.8,15,2.9,steel,[.18,.22,-.32]);
  b.ring(-3,6,2,r*.82,.62,brass,[.4,.4,1.31],2.44);
  b.ring(2,7,-3,r,.69,stone,[-.45,.72,-1.31],1.47);
  for(let j=0;j<36;j++)b.rubble((b.rand()-.5)*33,2*b.rand(),(b.rand()-.5)*21,.5+b.rand()*2.82);
  return;
 }
 b.cylinder(0,5.12,0,r*.55,.65,dark,1,16);
 b.dome(0,5.38,0,r*.46,r*.27,ceramic);
 b.cylinder(0,h*.5+3,0,stage===0?.96:2.6,h-3,dark,.31,8);
 if(stage>=1)for(let j=0;j<4;j++){
  const y=h*(.33+j*.117);
  b.cylinder(0,y,0,2.93-.37*j,.55,brass,1,12);
  b.cylinder(0,y+.4,0,2.67-.37*j,.22,lens,1,12);
 }
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,dx=Math.sin(a),dz=Math.cos(a);
  const p=[dx*r*.61,4.3,dz*r*.61],q=[dx*1.1,h*.77,dz*1.1];
  b.beam(p,q,r*.104,steel,r*.081);
  b.beam([dx*r*.672,4.3,dz*r*.672],[dx*1.55,h*.78,dz*1.55],.14,lamp);
 }
 b.cylinder(0,h+.9,0,1.07,.3,lamp,1,8);
 b.cylinder(0,h+2.9,0,.58,4,brass,.12,6);
 if(stage<1)return;
 const axisY=h*.596,arcR=h*.423;
 for(const [angle,spin,width] of [[.28,.46,.55],[-.5,-.78,.27]]){
  b.ring(0,axisY,0,arcR,width,brass,[angle,spin,.06]);
  b.ring(0,axisY,0,arcR-width,.13,lamp,[angle,spin,.06]);
 }
 for(let i=0;i<6;i++){
  const a=i*tau/6;
  b.cylinder(Math.sin(a)*r*.84,5,Math.cos(a)*r*.84,.61,7.5,steel,.61,7);
  b.cylinder(Math.sin(a)*r*.84,8,Math.cos(a)*r*.84,.55,.28,lens,1,7);
 }
}

// Enclosing berms, district gates and a buried transport spine remain in place
// after abandonment. All offsets are local to the settlement's own bearing.
function precinct(b,r,ruin,stage,{gates,axis}){
 const count=48;
 for(let j=0;j<count;j++){
  const a=axis+tau*j/count,dx=Math.sin(a),dz=Math.cos(a);
  const side=r*.134;
  b.block(dx*r,dz*r,.41+.34*b.field.hash(640+j));
  if(j%(count/gates)===0){
   for(const k of [-1,1]){
    const h=ruin?1.9:stage>0?6.9:3.9;
    b.box(r*dx+k*dz*2.66,h*.5-1,r*dz-k*dx*2.66,1.34,h+2,3.8,steel,a);
    if(!ruin)b.box(r*dx+k*dz*2.66,h,r*dz-k*dx*2.66,1.47,.19,4,lamp,a);
   }
   if(!ruin){
    const h=stage>0?5.3:3.1;
    b.box(dx*r,h,dz*r,6.15,1.24,3.5,ceramic,a);
    b.box(dx*r,h-.64,dz*r,5,.16,3.87,lamp,a);
    // The gate slides into the sill, with its top edge just under the lintel.
    if(stage>0)b.box(dx*r,2.8,dz*r,4.1,3.6,.62,13,a);
   }
  }else{
   const h=ruin?1.3*b.rand():stage===0?1.5:2.9;
   b.box(dx*r,h*.5-1.54,dz*r,side,h+3,2.6,stone,a,.85);
   b.box(dx*r,h+.19,dz*r,side,.44,2.93,steel,a);
   if(!ruin){
    b.box(dx*(r+1.42),h-.12,dz*(r+1.42),side*.94,.156,.14,lamp,a);
    b.box(dx*(r+1.42),h*.5-.41,dz*(r+1.42),.59,h+1,1.65,steel,a);
   }
  }
 }
}
// A pair of lattice derricks with braced towers, counterweights, booms and
// suspended prefab sections. They leave when the permanent district opens.
function worksite(b,site){
 const bridge=site.plan==='bridge',radius=site.stage===0?1:1.47;
 for(const k of [-1,1]){
  const x=k*(bridge?22:25)*radius,z=bridge?-.25:2,h=(k>0?18:21)*radius;
  const end=bridge?12:15;
  b.assemble(103,119,-(h+6));
  const apronX=x+k*4.8,apronZ=z+1;
  b.box(apronX,-1.47,apronZ,14,6.22,11.5,stone);
  b.box(apronX,1.75,apronZ,13.7,.28,11.16,steel);
  for(const side of [-1,1]){
   const xx=apronX+side*6.2;
   b.box(apronX,1.91,apronZ+side*5.21,13,.13,.21,lens);
   b.cylinder(xx,4.2,apronZ+side*4.8,.213,5.02,brass,1,6);
   b.box(xx,6.7,apronZ+side*4.8,1.53,.53,.72,lens);
  }
  // Prefabricated quarters, stacked material bins and a dispatch cabin.
  b.box(x+8.8*k,3.41,z+1,4.16,3.11,8.7,windows);
  b.box(x+8.8*k,5.05,z+1,4.29,.46,8.94,ceramic);
  b.box(x+8.8*k,4.59,z+1,4.24,.21,8.88,lamp);
  b.box(x+8.8*k,5.54,z+1,2.61,.55,5.13,glazing);
  b.box(x,-.56,z,4.1,4.4,4.1,stone);
  for(const side of [-1,1]){
   b.box(x+side*.77,h*.5,z,.34,h,1.2,brass);
   b.box(x+side*.77,h*.5,z+.65,.14,h,.13,lamp);
  }
  for(let j=0;j<8;j++){
   const q=j%2?1:-1;
   b.beam([x+q*.77,j*h/8,z],[x-q*.77,(j+1)*h/8,z],.25,brass,.79);
  }
  b.box(x,h,z,3.5,1.7,2.67,steel);
  b.box(x-k*.65,h+.1,z,1.87,.78,2.82,lens);
  b.box(x-k*5,h+1.3,z,end+7,.81,.94,brass);
  b.box(x-k*5,h+1.76,z,end+7,.15,1.09,lamp);
  b.box(x+k*3.5,h+.41,z,3.42,1.93,2.24,steel);
  b.beam([x,h+1,z],[x,h+5,z],.42,steel);
  for(const dx of [-end,4])b.beam([x,h+4.93,z],[x+k*dx,h+1.69,z],.16,steel);
  b.cylinder(x,h+5.2,z,.32,.56,lens,1,6);
  const lift=h*(k>0?.57:.74);
  for(const d of [-1,1])b.box(x-k*end+d,(h+lift)*.5,z,.094,h-lift,.12,steel);
  b.box(x-k*end,lift,z,3.42,1.21,2.39,ceramic);
  b.box(x-k*end,lift-.62,z,3.64,.24,2.52,lamp);
  for(let i=0;i<3;i++){
   const u=x+3.8*k,v=z+3.12*(i-1);
   b.box(u,2.79,v,3.27,1.92,2.82,steel);
   b.box(u,3.82,v,3.1,.26,2.91,i===1?glazing:brass);
  }
 }
 b.assemble(0,0,0);
}


// The outer wards occupy the same reserved plots across eras. Keep their
// construction and demolition independent of the generator for the old town.
function eraWards(b,site){
 const {plan,stage,ruin,layout}=site;
 const saved=b.key;
 const towers=[];
 for(const side of [-1,1]){
  const scale=stage===0?.54:stage===1?.78:1;
  let x=side*(plan==='bridge'?33:35)*scale,z=(plan==='bridge'?-51:-61)*scale;
  let end=[x,.69,z+(plan==='vault'?37:28)*scale];
  if(plan==='ring'){
   const pitch=tau/layout.gates;
   const a=layout.axis+pitch*(Math.floor((side*2.53-layout.axis)/pitch)+.5);
   const r=stage===0?25:22+Math.min(6,stage+3)*7.3;
   x=(r+15*scale)*Math.sin(a);z=(r+15*scale)*Math.cos(a);
   end=[r*Math.sin(a),.69,r*Math.cos(a)];
  }
  towers.push([x,z]);
  b.assemble(33,88,12);
  b.block(x,z,.32,true);
  b.beam([x,.69,z],end,3.95*scale,stone,1.38);
  for(const t of [.45,.83])b.cylinder(x+(end[0]-x)*t,-3,z+(end[2]-z)*t,1.26*scale,6.67,steel,1,8);
  if(!ruin)b.beam([x,1.43,z],[end[0],1.43,end[2]],.25,stage<2?brass:lamp,.13);
  b.cylinder(x,-2.4,z,11.6*scale,6.3,stone,.91,10);
  b.cylinder(x,1.04,z,10.7*scale,.34,brass,1,10);
  b.assemble(57,114,stage<2?13:65);
  b.impact(x,z,side<0?.22:.54);
  if(ruin){
   fallen(b,x,z,7*scale,side*231);
   b.cylinder(x,1.3,z,5.3*scale,3.6,stone,.81,8,[.12,0,.24]);
   if(stage>=3)b.ring(x,2,z,8,.55,steel,[1,.24,.59],4.1);
   continue;
  }
  if(stage===0){
   // A pair of reed gables tied over low masonry.
   for(const k of [-1,1]){
    const u=x+k*2.26;
    b.box(u,2.28,z,3.8,2.1,7,stone);
    for(const j of [-1,1])b.box(u+j*1.08,4.07,z,2.79,.41,7.8,brass,[0,0,-j*.61],.81);
    b.box(u,2.43,z+3.55,1.34,1.74,.24,dark);
    b.box(u,3.42,z+3.6,1.68,.18,.23,lamp);
   }
  }else if(stage===1){
   for(let j=0;j<3;j++){
    const width=11.6-j*2.14;
    b.box(x,3+j*3.6,z,width,3.85,width,stone);
    b.box(x,4.54+j*3.6,z,width+.27,.61,width+.27,brass);
    b.box(x,3.68+j*3.6,z,width+.12,.2,width+.12,lamp);
   }
   for(const k of [-1,1])b.box(x+k*2.09,12.93,z,5.31,.68,9.3,ceramic,[0,0,-k*.54]);
   b.box(x,3.17,z+5.9,3,3.84,.56,dark);
   for(const k of [-1,1])b.box(x+k*1.89,3.17,z+6.49,.91,4.13,2.1,brass);
  }else if(stage===2){
   b.cylinder(x,8.6,z,6.36,14.8,stone,.66,8);
   for(let i=0;i<8;i++){
    const a=tau*i/8;
    b.beam([x+Math.sin(a)*6.53,1.17,z+Math.cos(a)*6.53],[x+Math.sin(a)*4.59,15.32,z+Math.cos(a)*4.59],.63,brass);
   }
   b.cylinder(x,15.12,z,5.02,.24,lamp,1,8);
   b.cylinder(x,16,z,4.8,2.32,brass,1.36,8);
   b.cylinder(x,18.47,z,5.88,3.28,windows,1,8);
   b.cylinder(x,20,z,7.22,.76,ceramic,1,8);
   b.cylinder(x,20.49,z,7.08,.21,lamp,1,8);
   b.cylinder(x,22.62,z,7.03,4.77,steel,.12,8);
   b.cylinder(x,25.74,z,.56,2.37,lamp,.62,8);
  }else if(stage===3){
   // Segmented parabolic collector with a feed suspended on three legs.
   b.cylinder(x,7.41,z,6.63,12.8,ceramic,.38,8);
   b.cylinder(x,14.3,z,3.76,2.3,brass,1,12);
   const R=side<0?12:10;
   for(let j=0;j<3;j++){
    const r=R*(j+1)/3,lo=15+4*j*j/9,hi=15+4*(j+1)*(j+1)/9;
    const shell=b.shape('dish'+j,()=>{
     const g=new T.CylinderGeometry(1,j/(j+1),1,24,1,true);
     // The inner face of the collector is the illuminated side.
     const n=g.attributes.normal.array;
     for(let k=0;k<n.length;k++)n[k]*=-1;
     return g;
    });
    b.place(shell,x,(hi+lo)/2,z,r,hi-lo,r,ceramic);
    b.ring(x,hi,z,r,.23,j===2?lens:brass);
   }
   for(let i=0;i<12;i++){
    const a=tau*i/12,dx=Math.sin(a)*R,dz=Math.cos(a)*R;
    b.beam([x,12,z],[x+dx,19,z+dz],.37,steel);
    if(i%4===0)b.beam([x+dx,19,z+dz],[x,25,z],.32,brass);
   }
   b.cylinder(x,25.31,z,1.18,2.8,lens,.77,8);
  }else if(stage===4){
   for(let j=0;j<(side<0?5:4);j++){
    const r=9.1-j*.86,y=1.13+6.11*j;
    b.cylinder(x,y+2.78,z,r,5.88,windows,.93,8);
    b.cylinder(x,y+5.61,z,r+1.34,1.17,ceramic,.9,8);
    b.cylinder(x,y+4.83,z,r+.2,.34,lamp,1,8);
    for(let i=0;i<8;i++){
     const a=i*tau/8;
     b.box(x+Math.sin(a)*r,y+2.67,z+Math.cos(a)*r,.91,5.78,.93,brass,a);
    }
   }
  }else if(stage===5){
   // Curved cooling shell, open at the top, flanked by heat exchangers.
   const profile=[[1,9.4],[7,8.5],[15,6.23],[22,5.5],[27,5.97],[31,7.21]];
   const shell=b.shape('cooler',()=>new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),24));
   b.place(shell,x,0,z,1,1,1,ceramic);
   for(const [y,r] of profile)b.ring(x,y,z,r,y===31?.65:.26,y===31?brass:steel);
   b.cylinder(x,25,z,5.71,.76,dark,1,20);
   for(const k of [-1,1]){
    const v=z+k*4,u=x+side*8.17,h=29+7*k;
    b.cylinder(u,h*.5,v,1.67,h,steel,.66,12);
    for(let j=0;j<3;j++)b.cylinder(u,h-j*2.01,v,1.37,.78,j===0?lamp:brass,1,12);
    b.beam([x,6,v],[u,6,v],1.62,brass);
    b.beam([u,6,v],[u,6,v+16],1.22,brass);
    b.beam([u,6,v+16],[u,0,v+16],1.22,steel);
   }
  }else if(stage===6){
   b.cylinder(x,11,z,8.26,20,glazing,.95,12);
   for(let j=0;j<5;j++)b.cylinder(x,4+j*4.2,z,8.55,.66,ceramic,1,12);
   b.dome(x,21,z,7.69,6.91,glazing);
   for(let i=0;i<8;i++){
    const a=tau*i/8,dx=Math.sin(a),dz=Math.cos(a);
    b.beam([x+dx*9,1,z+dz*9],[x+dx*7.1,26,z+dz*7.1],.56,brass);
    if(i%2===0)b.cylinder(x+dx*7.1,29,z+dz*7.1,.39,12,ceramic,.33,6);
   }
   b.cylinder(x,32,z,.79,10,lens,.26,8);
  }else{
   const h=stage===8?42:32,R=stage===8?14:10;
   b.cylinder(x,h*.5,z,5.96,h,windows,.43,12);
   for(let i=0;i<6;i++){
    const a=tau*i/6,dx=Math.sin(a),dz=Math.cos(a);
    b.beam([x+dx*9.5,1,z+dz*9.5],[x+dx*2,h+7,z+dz*2],1.31,ceramic);
    b.beam([x+dx*7.6,16,z+dz*7.6],[x+dx*R,h,z+dz*R],.43,brass);
    b.beam([x,h,z],[x+dx*R,h,z+dz*R],.66,steel);
    b.cylinder(x+dx*R,h+.41,z+dz*R,.77,1.16,lens,1,8);
   }
   b.cylinder(x,h-6,z,7.25,4.67,glazing,.81,12);
   b.cylinder(x,h-8.4,z,7.66,.61,brass,1,16);
   b.ring(x,h,z,R,1.14,ceramic);
   b.ring(x,h+.9,z,R,.48,lens);
   if(stage===8)b.ring(x,h+.39,z,R*.74,.56,brass);
   b.cylinder(x,h+7,z,1.41,15,brass,.23,8);
   b.cylinder(x,h+14.61,z,.43,.85,lamp,1,6);
  }
 }
 if(stage===8&&!ruin){
  const [[x,z],[u,v]]=towers;
  b.impact((x+u)/2,(z+v)/2,.17,true);
  b.beam([x,32,z],[u,32,v],4.1,steel,2.66);
  b.beam([x,33.6,z],[u,33.6,v],4.33,lens,.37);
  for(let i=0;i<2;i++){
   const [a,c]=towers[i];
   for(let j=1;j<=4;j++)b.beam([a,48,c],[a+(1-2*i)*(u-x)*j/9,33,c+(1-2*i)*(v-z)*j/9],.25,brass);
  }
 }
 b.key=saved;
}

function town(b,site){
 const {stage,ruin,owner,bearing,layout}=site;
 const d=119+owner%3*7,x=d*Math.sin(bearing),z=-d*Math.cos(bearing),level=-18.15;
 b.key=owner*15371+b.field.worldSeed*173;
 b.anchor(x,level,z,bearing);
 if(b.working)worksite(b,site);
 eraWards(b,site);
 if(site.plan!=='ring'){
  if(site.plan==='vault')vaultCity(b,site);else bridgeCity(b,site);
  if(stage>=2){
   b.assemble(92,117,8);
   shuttleLine(b,site);
   if(!ruin)airIntakes(b);
  }
  return;
 }
 b.block(0,0,.73);
 b.assemble(7,64,20+stage*9);
 citadel(b,stage,ruin,layout.crown);
 const districts=stage===0?2:Math.min(6,stage+3);
 const span=stage===0?25:22+districts*7.3;
 b.assemble(11,38,9);
 precinct(b,span,ruin,stage,layout);
 // Collapsing walls must not reseed the intact floor plans.
 b.key=owner*15371+b.field.worldSeed*173+4242;
 for(let j=0;j<districts;j++){
  const r=(stage===0?10:19)+j*7.5;
  const n=layout.gates*(stage===0?1:Math.max(1,Math.floor(.83*r/layout.gates)));
  for(let i=0;i<n;i++){
   const a=layout.axis+tau*(i+.5)/n;
   const fromGate=Math.abs((i+.5)/(n/layout.gates)-Math.round((i+.5)/(n/layout.gates)));
   if(Math.sin(fromGate*tau/layout.gates)*r<4.04)continue;
   const dx=r*Math.sin(a),dz=r*Math.cos(a);
   const h=(2.6+(stage+1)*4.32*b.rand()**2.53)*(1.28-.88*j/districts),size=1.79+b.rand()*1.18;
   const type=b.rand(),tone=.66+b.rand()*.62;
   const start=16+28*j/districts+46*b.field.hash(layout.key+51*i+953*j);
   b.assemble(start,start+26,h+10);
   b.impact(dx,dz,.025+.674*b.field.hash(i+301*j+owner*1169));
   if(ruin){
    const broken=1.3+h*.44;
    b.box(dx,broken*.5-1.2,dz,2.2,broken+2.41,size,rock,[type*.69,a,-.16],tone);
    b.box(dx-1.3,.1,dz,1.17,h*.54,1.53,dark,[type*1.78,a,.2]);
    b.box(dx+1.7,1.1,dz-.8,1.2,3.23,size*1.5,stone,[.14,a,.08],.48);
   }else if(type<.22||stage===0){
    b.cylinder(dx,-.61,dz,size*1.22,5,windows,1,10,[0,a,0],tone);
    b.dome(dx,1.87,dz,size*1.21,size*.82,ceramic);
    b.cylinder(dx,1.86,dz,size*1.26,.128,lamp,1,10);
    b.cylinder(dx,2+size*.68,dz,size*.56,.24,steel,1,8);
   }else if(type<.38&&stage>=2){
    // A shaded atrium, with a ceramic louvre on either side of the glass.
    const high=6+h*.74;
    b.box(dx,high*.5-1.5,dz,4.41,high+3,3.77,windows,a,tone);
    for(const k of [-1,1]){
     const ox=2.45*k*Math.cos(a),oz=-2.45*k*Math.sin(a);
     b.box(dx+ox,high*.48,dz+oz,.54,high+1.6,4.52,ceramic,a);
     b.box(dx+ox+.4*Math.sin(a),high*.73,dz+oz+.4*Math.cos(a),.68,.23,4.4,lens,a);
    }
    b.box(dx,high+.34,dz,5.1,.62,4.4,brass,a);
    b.dome(dx,high+.56,dz,1.83,1.23,steel);
   }else if(type<.55||j===districts-1){
    const top=Math.min(h,9.1);
    b.box(dx,top*.5-1.55,dz,5.84,top+3.1,4.93,windows,a,tone);
    b.box(dx,top+.18,dz,6.18,.53,5.43,ceramic,a);
    b.box(dx,top+.78,dz,4.21,.86,2.81,steel,a);
    b.box(dx,top-.68,dz,6.02,.12,5.17,brass,a);
    b.box(dx+1.66,top+.93,dz,.57,1.72,.52,steel,a);
   }else{
    // A tapered shell with stepped service decks, a recessed lantern and fins.
    const levels=h>9?3:2;
    b.cylinder(dx,0,dz,size*1.24,6,stone,.89,8);
    for(let k=0;k<levels;k++){
     const w=size*(1-.18*k),high=h/levels;
     b.cylinder(dx,(k+.5)*high+1.76,dz,w,high,windows,.92,8,[0,a,0],tone);
     b.cylinder(dx,(k+1)*high+1.8,dz,w*1.07,.43,steel,1,8,[0,a,0]);
    }
    b.cylinder(dx,h+2.3,dz,size*.48,1.25,ceramic,.62,8);
    if(type>.79){
     b.cylinder(dx,h+3.31,dz,.34,2.8,brass,.14,5);
     b.cylinder(dx,h+4.65,dz,.152,.21,lamp,1,5);
    }
    for(const k of [-1,1]){
     b.beam([dx+k*size,1,dz],[dx+k*size*.62,h+1.8,dz],.3,steel,.53);
    }
   }
  }
 }
 b.assemble(0,10,5);
 for(let j=0;j<layout.gates;j++){
  const a=layout.axis+tau*j/layout.gates,dx=Math.sin(a),dz=Math.cos(a);
  b.block(dx*span,dz*span,.56+.17*b.field.hash(345+j),true);
  const length=span+(ruin?3:13);
  b.box(dx*length*.5,-1.5,dz*length*.5,3.76,4.8,length,stone,a);
  b.box(dx*length*.5,1.,dz*length*.5,3.57,.19,length,dark,a);
  // Slopes join the elevated causeways to the lower salt flats.
  const ramp=length+5.4;
  b.box(dx*ramp,-1.5,dz*ramp,4.1,1.48,11.7,stone,[.32,a,0,'YXZ']);
  for(const k of [-1,1]){
   b.box(dx*ramp+k*dz*1.71,-.7,dz*ramp-k*dx*1.71,.19,.18,11.72,ruin?dark:brass,[.32,a,0,'YXZ']);
   const path=t=>[dx*t+dz*k*1.69,dz*t-dx*k*1.69];
   const [x,z]=path(length*.5);
   b.box(x,1.17,z,.23,.23,length,ruin?dark:lamp,a);
   for(let d=12;d<length;d+=7){
    const [x,z]=path(d);
    b.box(x,1.82,z,.31,1.5,.31,steel,a);
    if(!ruin)b.box(x,2.53,z,.42,.34,.42,lamp,a);
   }
  }
  // Transfer platforms outside the gates are part of the same footprint.
  if(stage<1)continue;
  for(const k of [-1,1]){
   const x=dx*(span+7)+k*dz*6.8,z=dz*(span+7)-k*dx*6.8;
   b.cylinder(x,-1.84,z,4.5,3.7,stone,.91,8,[0,a,0]);
   if(ruin){b.box(x,.64,z,2.8,2.08,2.41,rock,[.35,a,.4]);continue;}
   b.cylinder(x,.01,z,3.96,.38,steel,1,8,[0,a,0]);
   if(k<0){
    b.dome(x,.14,z,3.01,2.41,ceramic);
    b.cylinder(x,.36,z,3.1,.19,lamp,1,12);
    b.cylinder(x,2.33,z,1.25,.52,dark,1,8);
   }else{
    b.cylinder(x,1.86,z,1.52,3.7,steel,.68,8);
    b.cylinder(x,4.4,z,1.35,1.4,brass,.82,8);
    b.cylinder(x,5.21,z,1.07,.34,lens,1,8);
    b.cylinder(x,6.87,z,.22,3.6,steel,.42,6);
    b.cylinder(x,8.74,z,.17,.31,lamp,1,6);
   }
  }
 }
 b.block(0,0,.21);
 if(ruin){
  for(let i=0;i<135;i++){
   const a=b.rand()*tau,r=span*(.19+b.rand()*.92);
   b.rubble(Math.sin(a)*r,.03,Math.cos(a)*r,.85+2.11*b.rand(),.77);
  }
  return;
 }
 if(stage<2)return;
 // The elevated line passes across the six entrance bridges on piers.
 b.assemble(92,117,8);
 const rail=span+2.92;
 b.block(0,0,.59,true);
 for(const [y,width,m] of [[5.72,.53,steel],[6.21,.19,brass],[5.58,.15,lens]]){
  b.ring(0,y,0,rail+(m===lens?.54:0),width,m);
 }
 for(let k=0;k<layout.gates*6;k++){
  if(k%6===0)continue;
  const a=layout.axis+k*tau/(layout.gates*6),x=Math.sin(a)*rail,z=Math.cos(a)*rail;
  b.block(x,z,.53+.11*b.field.hash(k));
  b.box(x,1.23,z,.49,9.1,.98,steel,a);
  b.box(x,4.97,z,1.93,.4,1.64,brass,a);
 }

 airIntakes(b);
}

function airIntakes(b){
 // Paired air intakes, with covered access ways into the inner precinct.
 for(const side of [-1,1]){
  const x=side*30;
  b.block(x,0,.52,true);
  b.cylinder(x,6,0,3.78,18,steel,.68,8);
  b.cylinder(x,14,0,3,7,windows,.88,8);
  b.cylinder(x,17.4,0,2.92,.53,brass,1,8);
  b.cylinder(x,19,0,2.61,3,steel,.19,8);
  b.cylinder(x,21,0,.16,6,steel,.4,6);
  b.cylinder(x,24,0,.22,.25,lens,1,6);
  b.beam([x,8,0],[side*10,5,0],1.5,steel,2);
  b.beam([x,8.8,0],[side*10,5.84,0],.14,lamp,2);
 }
}

// Both settlements have a short rail shuttle. Centre and orientation are
// shared by the actual viaduct and the animated car, including after a seek.
function viaduct(site){
 return site.plan==='vault'?{z:13,span:54}:{z:6,span:site.layout.span};
}
export function positionTransit(mesh,site,time){
 const d=119+site.owner%3*7,angle=site.bearing;
 const sin=Math.sin(angle),cos=Math.cos(angle);
 let x=0,z=0;
 if(site.plan==='ring'){
  mesh.rotation.y=(time*10.1)%tau;
 }else{
  const line=viaduct(site);
  z=line.z;x=(line.span-10)*Math.sin(time*8.2);
  mesh.rotation.y=-angle;
 }
 mesh.position.set(d*sin+x*cos-z*sin,-18.15,-d*cos+x*sin+z*cos);
}
function shuttleLine(b,site){
 const {z,span}=viaduct(site);
 for(let k=-5;k<=5;k++){
  const x=k*span/5;
  b.block(x,z,.55+.12*b.field.hash(k+789),true);
  if(site.ruin){
   b.box(x,-1.6,z,1.86,6.7,1.8,rock,[0,.1,.08]);
   if(k%2)b.box(x,1.1,z,span*.19,.71,3.28,steel,[.24,0,.12]);
   continue;
  }
  b.box(x,5.67,z,span*.202,.73,3.6,steel);
  b.box(x,6.11,z,span*.202,.21,2.69,brass);
  b.box(x,5.63,z+1.82,span*.19,.16,.14,lens);
  if(k!==0)b.box(x,.4,z,1.1,10.3,1.35,ceramic);
  if(Math.abs(k)===5){
   b.box(x,1,z,6.54,9.16,6.3,windows);
   b.box(x,5.89,z,7.33,.5,7.25,ceramic);
  }
 }
}

// A shared pressure door slides up from the sill as conditions deteriorate.
function airlock(b,x,z,width=3.3){
 for(const k of [-1,1])b.box(x+k*(.5*width+.31),1.75,z,.7,5.9,1.8,steel);
 b.box(x,4.65,z,width+1.56,.52,1.88,ceramic);
 b.box(x,4.24,z+.95,width,.2,.26,lens);
 b.box(x,2.31,z,width,4.08,.77,13);
}
function fallen(b,x,z,r,key){
 const hash=b.field.hash;
 for(let i=0;i<6;i++){
  const a=i*tau/6+hash(key+9),size=r*(.31+.14*hash(key+i));
  const u=x+r*.56*Math.sin(a),v=z+r*.56*Math.cos(a);
  b.rubble(u,.12,v,size,.67);
  if(!(i%2))b.box(u,.2,v,.76,2.6+size,size,steel,[.31,a,.44]);
 }
}
// A district consists of individual pressure vessels on octagonal plinths.
// Their access tubes share a service deck and a separate transverse railway.
function vaultCity(b,site){
 const {stage,ruin}=site;
 const size=vaultScale(stage);
 const {radius,wings,front,ribs:spokes,outer,key}=site.layout;
 const modules=[[0,-15,radius],[-wings,-21,11],[wings,-21,11],[-14,front,10],[14,front,10]];
 if(stage>=1)modules.push([-wings-4,outer?39:31,8.4],[wings+4,outer?39:31,8.4]);
 if(stage>=2)modules.push([-51,0,7.3],[51,0,7.3],[-18,-43,8],[18,-43,8]);
 if(stage>=3)modules.push([-48,-39,6.4],[48,-39,6.4],[0,-52,8.4]);
 if(outer&&stage>=2)modules.push([0,front+18,7.2]);
 b.assemble(0,19,4);
 b.block(0,0,.69,true);
 b.box(0,-1.66,6*size,112*size,5.6,5*size,stone);
 b.box(0,1.31,6*size,112*size,.36,4.33*size,steel);
 if(!ruin){
  b.box(0,2.69,6*size,112*size,2.59,3.69*size,windows);
  b.box(0,4.15,6*size,112*size,.34,4.29*size,dark);
  for(const k of [-1,1])b.box(0,4.33,(6+k*2.08)*size,112*size,.19,.16,lamp);
 }
 for(let i=0;i<modules.length;i++){
  const [u,v,r0]=modules[i];
  const x=u*size,z=(v+(i?3.2*(b.field.hash(key+i*33)-.5):0))*size;
  const r=r0*size*(i?.92+.16*b.field.hash(key+i*73):1);
  const start=i===0?0:20+67*b.field.hash(key+87*i);
  b.assemble(start,start+(i?28:50),r+9);
  const main=i===0,delay=main?.68:.04+.54*b.field.hash(i+429);
  const height=(main?6.8:3.85)*size;
  b.impact(x,z,delay,true);
  const direction=z<6*size?1:-1;
  const end=z+direction*r*.92,run=Math.abs(6*size-end),mid=(end+6*size)*.5;
  b.box(x,-1.76,mid,3.87*size,6.18,run,stone);
  if(run>6*size&&!ruin){
   b.box(x,2.55,mid,3.2*size,2.6,run,windows);
   b.box(x,3.93,mid,3.6*size,.26,run,ceramic);
   b.box(x,4.1,mid,.17,.18,run,lens);
  }
  b.cylinder(x,-2.3,z,r*1.22,5.14,stone,.945,12);
  if(ruin){
   b.cylinder(x,.62,z,r*1.07,1.11,steel,.89,12);
   b.ring(x,1.79,z,r,.52,ceramic,[1.5,.25,.22],3.12);
   fallen(b,x,z,r,312+i*8);
   continue;
  }
  const lift=height+r*.84;
  b.cylinder(x,height*.5,z,r*1.05,height,windows,.97,16);
  b.cylinder(x,height-.67,z,r*1.085,.77,ceramic,1,24);
  b.cylinder(x,height-.15,z,r*1.052,.25,stage===0?lamp:lens,1,24);
  if(stage>=5&&i<5){
   b.ring(x,height+r*.45,z,r*.859,.28,stage===5?steel:lens);
   b.ring(x,height+r*.45-.59,z,r*.884,.47,stage===5?brass:ceramic);
  }
  b.dome(x,height,z,r,r*.84,stage===0?ceramic:glazing);
  const ribs=stage===0?6:main?spokes:8;
  for(let k=0;k<ribs;k++){
   const a=tau*k/ribs,dx=Math.sin(a),dz=Math.cos(a);
   b.beam([x+dx*r*1.15,.1,z+dz*r*1.15],[x+dx*r,height,z+dz*r],r*.074,steel);
   const rib=t=>[x+dx*r*Math.cos(t),height+r*.84*Math.sin(t),z+dz*r*Math.cos(t)];
   for(let j=0;j<5;j++)b.beam(rib(j*.291),rib((j+1)*.291),main?.46:.31,ceramic);
  }
  b.cylinder(x,lift-.12,z,r*.183,.72,brass,1,12);
  b.cylinder(x,lift+.3,z,r*.127,.29,lens,1,12);
  if(main&&stage>=7){
   b.ring(x,lift+3.8,z,r*.69,.58,brass);
   b.ring(x,lift+4.4,z,r*.69,.28,lens);
   for(let j=0;j<8;j++){
    const a=tau*j/8;
    b.beam([x+Math.sin(a)*r*.83,height+r*.44,z+Math.cos(a)*r*.83],[x+Math.sin(a)*r*.69,lift+4,z+Math.cos(a)*r*.69],.48,ceramic);
   }
  }
  if(main&&stage>=2){
   // Suspended polar instrument above the central habitat.
   for(const side of [-1,1]){
    b.beam([x+side*r*.6,height+r*.65,z],[x+side*r*.14,lift+r*.47,z],.94,ceramic);
    b.beam([x+side*r*.51,height+r*.66,z],[x+side*r*.105,lift+r*.47,z],.27,lens);
   }
   b.cylinder(x,lift+r*.46,z,r*.22,.75,steel,.88,12);
   b.cylinder(x,lift+r*.46+1.35,z,.85,2.68,brass,.33,8);
   b.cylinder(x,lift+r*.46+2.78,z,.41,.37,lamp,1,8);
  }
  if(z>13*size&&i<5){
   const front=z+r*1.04;
   airlock(b,x,front,3.5*size);
   for(let j=0;j<3;j++){
    b.box(x,-1.15-.12*j,front+1.56+j,5.4*size+j*.59,3.21,1.12,stone);
    for(const side of [-1,1])b.box(x+side*(2.42*size+j*.29),.49-.12*j,front+1.56+j,.31,.17,.67,lamp);
   }
  }
 }
 b.assemble(68,110,9);
 // The first utility pipes along the banks are enclosed as the city grows.
 if(stage>=4)for(const side of [-1,1]){
  const x=side*55.5;
  b.impact(x,22,side<0?.31:.58,true);
  b.box(x,-1.87,20,5.36,4.45,56,stone);
  b.box(x*.81,-1.87,46,24,4.56,5.52,stone);
  if(ruin)continue;
  for(const k of [-1,1]){
   b.box(x+k*1.76,1.09,20,.61,.83,56,stage===4?steel:brass);
   b.box(x*.81,1.14,46+k*1.76,24,.76,.83,stage===4?steel:brass);
  }
  for(let i=0;i<4;i++){
   const z=13+i*9.7;
   b.impact(x,z,.11+i*.13);
   if(stage>=6){
    const h=stage===6?5:6+(3-i)*2.38;
    b.box(x,h/2+.3,z,7.8,h,8.61,windows);
    b.box(x,h+.54,z,8.2,.67,8.95,ceramic);
    b.box(x,h+1,z,6.8,.32,6.19,glazing);
    b.box(x,h-.55,z,8,.28,8.77,lens);
   }else{
    b.cylinder(x,1.86,z,3.75,3.2,steel,1,10);
    b.cylinder(x,3.38,z,3.87,.27,lamp,1,10);
    b.dome(x,3.6,z,3.69,stage===4?1.55:3.07,stage===4?ceramic:brass);
   }
  }
 }
 // Terraced roof gardens flank the lift towers and fill the interstices.
 if(stage>=2)for(const k of [-1,1])for(let j=0;j<4;j++){
  const x=k*(9+j*5.15),z=1.15;
  b.impact(x,z,.19+.083*j);
  const h=ruin?1.5:3.4+j*.81;
  b.box(x,h*.5-2,z,4.82,h+4,5.81,ruin?stone:windows);
  b.box(x,h+.21,z,4.91,.43,6.02,ceramic);
  if(!ruin)b.box(x,h+.53,z,3.64,.26,4.86,glazing);
 }
}

// Two terraced banks joined by a suspended deck. The small first camp
// keeps the bridge and two pylons, then grows outwards along the banks.
function bridgeCity(b,site){
 const {stage,ruin}=site;
 const scale=bridgeScale(stage);
 const {layout}=site;
 const gap=layout.gap*scale,span=layout.span*scale,z=6;
 const top=(stage===0?23:stage===1?29:36+Math.min(9,stage))*scale*layout.rise;
 for(const side of [-1,1]){
  const x=gap*side;
  b.assemble(side<0?2:8,side<0?37:42,top+3);
  b.impact(x,z,side<0?.61:.73,true);
  if(ruin){
   b.box(x,1.56,z,5.3,9,6.45,stone,[.2,.08,.23]);
   fallen(b,x,z,7,531);
  }else{
   for(const k of [-1,1]){
    const foot=[x+side*2,0,z+k*4.62],peak=[x-side*2,top,z+k*1.94];
    b.beam(foot,peak,2.17,ceramic,1.79);
    b.beam([x+side*2+.44,0,z+k*5.72],[x-side*2+.44,top,z+k*3.11],.46,lens);
    b.cylinder(peak[0],top+1,peak[2],.62,2.16,brass,.28,6);
    b.cylinder(peak[0],top+2.18,peak[2],.26,.3,lamp,1,6);
   }
   b.box(x-side*2,top-.44,z,3.31,1.6,6.82,steel);
   b.box(x-side*2,top-.36,z,3.49,.48,7.18,lamp);
   b.box(x+side,top*.32,z,2.63,1.42,8.54,brass);
   b.assemble(57,67,top);
   for(let i=1;i<7;i++){
    const far=i*(span-gap)/6.5;
    for(const end of [-1,1]){
     if(end<0&&far>gap)continue;
     const p=x+end*side*far;
     b.beam([x-side*1.8,top*(.97-i*.054),z+2.33],[p,5.22,z+3.1],.18,brass);
    }
   }
  }
  const rows=stage<2?6:7;
  for(let j=0;j<rows;j++){
   const offset=z+(j-2.5)*10.6*scale;
   for(let i=0;i<(stage===0?3:4);i++){
    const u=side*(15+i*9.3)*scale,v=offset+(i%2?layout.stagger*scale:0);
    if(Math.abs(v-z)<6.7||stage>=2&&Math.abs(v)<6&&Math.abs(Math.abs(u)-30)<8)continue;
    const key=layout.key+100+i*37+j*193+side*9;
    if(i>0&&(layout.terraces?j===0&&i===1:b.field.hash(key+19)<.23))continue;
    const height=(5+(layout.terraces?4*i:4*(3-i))+9*b.field.hash(key)+stage*.8)*scale*(offset>z?.65:1);
    const width=7.76*scale,levels=stage===0?2:3+i%2;
    b.impact(u,v,.043+.59*b.field.hash(key+11));
    b.assemble(0,0,0);
    b.box(u,-1.43,v,width+.75,5.71,8.84*scale,stone);
    if(!ruin){
     b.box(u,1.46,v,width+.54,.14,8.73*scale,steel);
     b.box(u,1.54,v+4.15*scale,width*.93,.16,.23,lamp);
     b.box(u+side*width*.51,1.54,v,.16,.15,8*scale,brass);
    }
    if(ruin){fallen(b,u,v,width*.54,key);continue;}
    const start=i===0&&j===1?0:34+57*b.field.hash(key+47);
    b.assemble(start,start+26,height+11);
    for(let f=0;f<levels;f++){
     const h=height/levels,base=.45+f*h,dx=u+side*f*.32;
     b.box(dx,base+h*.5,v,width-f*.81,h,7.11*scale,windows);
     b.box(dx,base+h,v,width-f*.81+.41,.39,7.71*scale,ceramic);
     b.box(dx-side*(width-f*.81)*.52,base+h-.62,v,.2,.32,6.75*scale,lamp);
    }
    b.box(u+side*width*.39,height*.54,v,1.3,height*1.14,5.85*scale,brass);
    b.box(u,height+.86,v,width*.51,1.24,3.21,dark);
    if(i===0||b.field.hash(key+26)>.68){
     const mast=2.8+5*b.field.hash(key+75);
     b.cylinder(u,height+1.4+mast/2,v,.21,mast,steel,.4,5);
     b.cylinder(u,height+1.43+mast,v,.21,.34,lamp,1,5);
    }else{
     b.box(u,height+1.57,v,width*.46,.25,2.93,glazing,[.16,0,0]);
    }
   }
  }
  b.assemble(0,0,0);
  b.block(side*31*scale,z,.51,true);
  b.box(side*31*scale,-1.82,z,40*scale,5.4,8.75,stone);
  if(!ruin)airlock(b,side*35*scale,z+4.34);
 }
 b.block(0,z,.65,true);
 if(!ruin){
  for(let i=0;i<18;i++){
   const u=(i-8.5)*span/9;
   const year=21+(8.5-Math.abs(i-8.5))*4;
   b.assemble(year,year+9,6);
   b.box(u,4.19,z,span/9+.01,1.4,7.15,steel);
   b.box(u,4.89,z,span/9+.01,.38,7.43,lamp);
   b.box(u,5.18,z,span/9+.01,.31,7.36,stone);
   for(const side of [-1,1]){
    b.box(u,5.36,z+side*3.53,span/9,.23,.26,lens);
    b.box(u,5.36,z+side*1.96,span/13,.1,.15,brass);
   }
  }
  b.assemble(0,20,5);
  for(let i=-4;i<=4;i++)if(Math.abs(i)>1)b.box(i*span/4,-.28,z,3,8.5,4.9,stone);
  b.assemble(62,71,7);
  if(stage<2)for(let i=-11;i<=11;i++)b.box(i*span/12,5.69,z+3.34,.27,.89,.27,lens);
 }else for(const s of [-1,1])b.box(s*span*.73,1.7,z,span*.62,1.71,7,steel,[0,0,s*.16]);
}


export function sites(field,local){
 const b=new Builder(field,741);b.casters=[];
 for(const info of local.settlements){
  b.record=!info.ruin;
  if(field.type===1&&info.plan==='ring'){
   // The city sits on a low artificial island. It survives the buildings.
   const {owner,stage,bearing}=info,d=119+owner%3*7;
   const r=stage===0?25:22+Math.min(6,stage+3)*7.3;
   b.anchor(d*Math.sin(bearing),-18.15,-d*Math.cos(bearing),bearing);
   b.cylinder(0,-3,0,r+2.3,6.05,stone,.975,72);
  }
  const damage=!info.ruin&&local.conditions.damage>0;
  b.working=!info.ruin&&local.work<120;
  if(b.working)b.phases=[];
  if(damage)b.role=1;
  town(b,info);quarter(b,info);
  b.assemble(0,0,0);
  b.working=false;
  if(damage){
   b.role=-1;const wreck={...info,ruin:true};town(b,wreck);quarter(b,wreck);b.endBlock();
  }
 }
 b.record=false;
 for(const f of local.facilities){
  const d=73,az=f.bearing;
  b.anchor(d*Math.sin(az),-18,-d*Math.cos(az),az);
  const indicator=f.condition>0?11:dark;
  b.cylinder(0,-.1,0,7.2,5,stone,.92,8);
  b.cylinder(0,2.51,0,6.41,.23,indicator,1,12);
  if(f.id==='watch'||f.id==='orbit'){
   b.cylinder(0,8,0,1.7,17,steel,.78,8);
   b.ring(0,17,0,6.4,.5,brass,[1.07,0,.5]);
   for(let k=0;k<8;k++){
    const a=tau*k/8;
    b.beam([0,14,0],[Math.sin(a)*6,17+Math.cos(a)*3,Math.cos(a)*5.4],.15,steel);
   }
  }else{
   b.dome(0,2.68,0,6.25,3.23,ceramic);
   for(let i=-1;i<2;i++)b.cylinder(4*i,9,-3,.81,20+4*i,steel,.44,6);
  }
 }
 if(!b.idx.length)return null;
 const geo=b.build();
 if(b.dust.length)geo.userData.impacts=b.dust;
 geo.userData.casters=b.casters;
 return geo;
}

// Cars share a single rigid transform, independently of the static buildings.
export function transit(field,site){
 const b=new Builder(field,384),r=22+Math.min(6,site.stage+3)*7.3+2.92;
 if(site.plan!=='ring'){
  for(let i=-2;i<=2;i++){
   b.box(i*3.86,7,0,3.73,1.56,1.83,ceramic);
   b.box(i*3.86,7.19,0,3.52,.73,1.89,lens);
   b.box(i*3.86,7.84,0,3.51,.24,1.69,steel);
   if(Math.abs(i)===2)b.box(i*4.81,7,0,.24,.39,1.21,lamp);
  }
  return b.build();
 }
 for(let j=0;j<3;j++)for(let i=0;i<4;i++){
  const a=j*tau/3+i*4.02/r;
  const x=Math.sin(a)*r,z=Math.cos(a)*r;
  b.box(x,6.98,z,3.82,1.37,1.74,ceramic,a);
  b.box(x,7.17,z,3.44,.69,1.81,j===0?lens:lamp,a);
  b.box(x,7.71,z,3.52,.22,1.6,steel,a);
  if(i===3)b.box(x+1.94*Math.cos(a),6.9,z-1.94*Math.sin(a),.19,.43,1.21,lens,a);
 }
 return b.build();
}

// The local fleet shares one geometry and one draw call. Each vehicle
// follows an actual road in the plan, including the coast and polar views.
export function couriers(field,site,material){
 const b=new Builder(field,911),s=site.stage;
 b.box(0,.48,0,1.29,.53,2.88,steel);
 b.box(0,.84,.87,1.21,.74,1.1,ceramic);
 b.box(0,.97,1.42,1.13,.31,.14,lens);
 b.box(0,.91,-.51,1.26,.65,1.53,brass);
 b.box(0,1.27,-.51,1.29,.15,1.59,ceramic);
 for(const k of [-1,1]){
  for(const z of [-.91,.89])b.cylinder(.61*k,.31,z,.333,.23,dark,1,7,[0,0,Math.PI/2]);
  b.box(.44*k,.58,1.49,.32,.28,.17,lens);
  b.box(.46*k,.64,-1.45,.29,.23,.14,lamp);
 }
 const shape=site.plan,ring=shape==='ring',bridge=shape==='bridge';
 const routes=[];
 const span=s===0?25:22+Math.min(6,s+3)*7.3;
 if(ring){
  for(let j=0;j<site.layout.gates;j++){
   const az=site.layout.axis+j*tau/site.layout.gates;
   routes.push({az,lo:s?15.8:7.8,hi:span+8,y:1.1,z:0,scale:1,offset:j*2.4,lane:.74});
  }
 }else{
  const size=bridge?bridgeScale(s):vaultScale(s);
  const length=(bridge?site.layout.span:55)*size-3.14;
  const count=s>=1?4:2;
  for(let i=0;i<count;i++)routes.push({
   az:Math.PI/2,lo:-length,hi:length,y:bridge?5.35:4.32,z:bridge?6:6*size,
   scale:bridge?1.04:size,offset:i*tau/count,lane:bridge?(s>=2?2.62:1.6):.81*size
  });
 }
 const mesh=new T.InstancedMesh(b.build(),material,routes.length);
 mesh.frustumCulled=false;mesh.renderOrder=1;mesh.userData.routes=routes;
 return mesh;
}
const carriage=new T.Matrix4(),unit=new V();
export function deliver(mesh,site,time){
 const d=119+site.owner%3*7,b=site.bearing,sin=Math.sin(b),cos=Math.cos(b);
 for(const [i,r] of mesh.userData.routes.entries()){
  const phase=time*(site.plan==='ring'?9.2:6.4)+r.offset;
  const station=(r.lo+r.hi)*.5+Math.sin(phase)*(r.hi-r.lo)*.5;
  // Slow down at the terminus and turn in a half circle into the return lane.
  const turn=Math.atan2(.12*Math.sin(phase),Math.cos(phase));
  const lateral=-r.lane*Math.cos(turn);
  const x=station*Math.sin(r.az)+lateral*Math.cos(r.az);
  const z=station*Math.cos(r.az)-lateral*Math.sin(r.az)+r.z;
  carriage.makeRotationY(r.az+turn-b).scale(unit.setScalar(r.scale));
  carriage.setPosition(d*sin+cos*x-sin*z,-18.15+r.y,-d*cos+sin*x+cos*z);
  mesh.setMatrixAt(i,carriage);
 }
 mesh.instanceMatrix.needsUpdate=true;
}

// Fragments share the foundation time of the wall that released them.
// Their trajectories can be evaluated in either direction without a cache.
export function fragments(field,impacts,material){
 const b=new Builder(field,1903);
 b.box(0,0,0,.79,.23,.54,ceramic);
 b.box(.12,.13,-.16,.42,.072,.14,steel);
 const count=Math.min(impacts.length/3,160)*4;
 const mesh=new T.InstancedMesh(b.build(),material,count);
 mesh.frustumCulled=false;mesh.renderOrder=1;
 mesh.userData.traces=Array.from({length:count},(_,i)=>{
  const j=3*Math.floor(i/4),seed=field.seed+i*9371;
  const pick=k=>field.hash(seed+k),a=pick(1)*tau;
  const x=impacts[j],z=impacts[j+2],delay=impacts[j+1]+.072+.061*pick(3);
  const radius=1.21+pick(4)*4.5,dx=Math.sin(a)*radius,dz=Math.cos(a)*radius;
  return {x,z,dx,dz,delay,a,size:.26+pick(5)*.93,lift:2+6*pick(6),reach:1.11+5.59*pick(7),
   bottom:Math.max(-23,Math.min(-17.21,field.height(x+dx,z+dz)))};
 });
 return mesh;
}
const tumble=new T.Euler();
export function scatter(mesh,damage){
 let count=0;
 for(const f of mesh.userData.traces){
  const u=(damage-f.delay)/.172;
  if(u<0||u>1.24)continue;
  const t=Math.min(1,u),size=f.size*Math.min(1,(1.24-u)*4.17);
  carriage.makeRotationFromEuler(tumble.set(5.93*t+f.a,3.14*t,7.87*t-f.a));
  carriage.scale(unit.setScalar(size));
  carriage.setPosition(f.x+f.dx*t,(-17+f.lift)*(1-t)+f.bottom*t+4*f.reach*t*(1-t),f.z+f.dz*t);
  mesh.setMatrixAt(count++,carriage);
 }
 mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
}
