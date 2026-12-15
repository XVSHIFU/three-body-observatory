import * as T from './vendor/three.module.js';

// World-space coordinates for the concourse, shared by the buildings,
// people, shadow camera and street-level view. Local +Z faces out of town.
export function entrance(site){
 const {plan,layout,stage,bearing,owner}=site;
 const d=119+owner%3*7;
 const size=stage>1?1:stage===1?.79:.53;
 const offset=plan==='ring'?layout.axis+Math.PI*2/layout.gates:0;
 const az=bearing-offset,s=Math.sin(az),c=Math.cos(az);
 const radius=plan==='ring'?(stage?22+Math.min(6,stage+3)*7.3:25)+11.6:
  plan==='bridge'?6+(stage===0?26.5*.63:stage===1?26.5*.81:37.1)+7:
  (layout.front+(layout.outer&&stage>=2?28:16))*size;
 const x=d*Math.sin(bearing)-radius*s,z=-d*Math.cos(bearing)+radius*c;
 return {x,z,s,c,az,radius};
}

const stone=1,steel=2,brass=3,dark=4,lamp=5,lens=6,windows=7,ceramic=8,glass=14;
const paving=15,fabric=16,sign=17,suit=18,visor=19;
const tau=Math.PI*2;

// Draw lettering as outlines so a cold offline load never waits on fonts.
const letters={
 环:'M2 9H21M2 31H21M11 9V51M1 54L22 48M23 8H62M46 8Q40 29 22 41M42 24V61M48 26L62 41',
 城:'M1 23H19M11 6V47M1 52L19 44M16 60Q24 50 24 28V18H62M23 31H36L34 50H28M43 2Q44 48 57 59L61 49M55 28Q51 48 35 60M51 4L57 10',
 穹:'M29 2L34 8M4 20V11H60V20M23 15L9 25M41 15L55 25M9 30H50V39H14L10 48H54L51 61H35',
 顶:'M1 9H22M13 9V54L11 58H4M24 7H62M44 8L39 18M28 48V18H57V48M42 25Q46 53 20 60M47 49L62 60',
 桥:'M2 18H22M13 3V61M13 20L1 42M13 23L22 34M26 9L56 4M22 21H62M42 7Q41 30 22 38M45 21Q53 33 62 36M34 35Q35 55 25 60M51 35V61'
};
function inscription(g,name){
 g.save();g.translate(41,266);g.scale(1.18,1.18);g.strokeStyle='#fff5d8';
 g.lineWidth=5;g.lineCap='square';g.lineJoin='round';
 for(const ch of name){g.stroke(new Path2D(letters[ch]));g.translate(82,0);}
 g.restore();
}
// Painted in a single texture shared by all the destination pylons.
// No external fonts, network images or random noise at refresh time.
export function makeDirectory(){
 const canvas=document.createElement('canvas');
 canvas.width=768;canvas.height=512;
 const g=canvas.getContext('2d');
 for(let i=0;i<3;i++){
  g.save();g.translate(i*256,0);
  const color=['#ffd383','#7ef6ee','#ffac82'][i];
  g.fillStyle='#0b1722';g.fillRect(0,0,256,512);
  g.fillStyle=color;g.fillRect(0,0,256,10);
  g.fillRect(20,27,43,7);g.fillRect(20,41,31,7);
  g.fillRect(67,27,8,21);g.fillRect(79,27,4,21);
  for(let k=0;k<5;k++)g.fillRect(174+k*13,31,5,17);
  g.strokeStyle=color;g.lineWidth=8;
  g.beginPath();g.arc(128,167,77,0,tau);g.stroke();
  for(let k=0;k<3;k++){
   const a=tau*k/3-Math.PI/2;
   g.beginPath();g.arc(128+39*Math.cos(a),167+39*Math.sin(a),k===0?17:13,0,tau);g.fill();
  }
  inscription(g,['环城','穹顶','桥城'][i]);
  for(let j=0;j<12;j++)g.fillRect(24+18*j,366,j%3===i?14:6,7);
  g.fillRect(22,391,212,3);
  g.lineWidth=9;g.beginPath();g.moveTo(128,485);g.lineTo(128,420);g.moveTo(94,453);g.lineTo(128,418);g.lineTo(162,453);g.stroke();
  g.restore();
 }
 const t=new T.CanvasTexture(canvas);t.anisotropy=4;return t;
}

function shelter(b,side,z,index,theme,plan){
 const x=side*7.53;
 const h=3.47+.19*(index%2);
 b.box(x,1.21,z,4.38,.27,5.08,steel);
 b.box(x+side*1.66,2.44,z,.63,2.62,4.31,windows);
 b.box(x+side*1.7,3.82,z,.74,.26,4.92,ceramic);
 for(const k of [-1,1]){
  const end=z+k*2.42;
  const post=plan==='bridge'?h+2.44:plan==='vault'?h+.88:h+.97;
  const lip=plan==='vault'?h+.48:h+.11;
  b.cylinder(x+side*1.47,(post+1.13)/2,end,.14,post-1.13,brass,1,8);
  b.beam([x+side*1.47,2.96,end],[x-side*1.34,lip+.19,end],.114,steel);
  b.box(x-side*2.02,(1.04+lip)/2,end,.12,lip-1.04,.12,steel);
  b.box(x-side*2.02,2.71,end,.15,1.06,.15,theme===1?lens:lamp);
  if(plan==='bridge'){
   // Twin stays for each cantilevered platform, like the span above it.
   const mast=[x+side*1.47,post,end];
   b.beam(mast,[x-side*2.33,h+.12,end],.084,brass);
   b.beam(mast,[x-side*.51,h+.52,end],.073,steel);
   b.cylinder(mast[0],post+.08,end,.152,.18,lamp,1,8);
  }
 }
 if(plan==='vault'){
  // A shallow barrel vault, with white ribs at both open ends.
  const arc=(t,v)=>[x+side*(1.89-t*4.28),h+.44+1.42*Math.sqrt(Math.max(0,4*t*(1-t))),v];
  for(let j=0;j<10;j++){
   const u=.5-.5*Math.cos(j*Math.PI/10),v=.5-.5*Math.cos((j+1)*Math.PI/10);
   b.beam(arc(u,z),arc(v,z),.085,glass,5.13);
   for(const k of [-1,1]){
    const end=z+k*2.54;
    b.beam(arc(u,end),arc(v,end),.173,ceramic,.16);
   }
  }
  for(const t of [0,.5,1]){
   const at=arc(t,z);
   b.box(at[0],at[1],z,.19,.18,5.31,steel);
   b.box(at[0],at[1]-.14,z,.11,.11,5.18,lens);
  }
 }else{
  // Folded fabric for the ring, stretched panels under the bridge stays.
  const bridge=plan==='bridge';
  const pt=t=>[x+side*(1.81-4.18*t),h+.96-.86*t-(bridge?.085:.27)*Math.sin(Math.PI*t),z];
  for(let j=0;j<5;j++)b.beam(pt(j/5),pt((j+1)/5),.085,bridge?ceramic:fabric,5.19);
  b.box(x-side*2.37,h-.02,z,.08,.29,5.18,bridge?steel:fabric);
  b.box(x-side*2.19,h-.15,z,.18,.1,5.02,brass);
  if(!bridge)for(const k of [-1,1]){
   const at=x-side*2.37;
   b.beam([at,h+.12,z+1.69*k],[at,h+.44,z+2.75*k],.087,brass);
   b.cylinder(at,h+.29,z+2.64*k,.116,.39,brass,.26,8);
  }
 }
 b.box(x-side*.65,h-.12,z,.68,.085,3.61,plan==='vault'?lens:lamp);
 if(index%2===0){
  // Ventilated bench, with supports and two handrails.
  for(let k=-1;k<=1;k++)b.box(x+side*(.5+k*.21),1.83,z,.185,.12,3.81,ceramic);
  for(const k of [-1,1]){
   b.box(x+side*.51,1.57,z+k*1.4,.54,.48,.1,steel);
   b.box(x+side*.52,1.98,z+k*1.46,.71,.09,.12,brass);
  }
  b.box(x+side*.87,2.17,z,.16,.74,3.84,steel);
 }else{
  for(let k=0;k<4;k++){
   const v=z-1.65+1.05*k,y=1.79;
   b.box(x-.63*side,y,v,1.18,.91,.98,k===1?ceramic:steel);
   b.box(x-.63*side,y+.48,v,1.24,.09,1,brass);
   b.box(x-1.23*side,y+.1,v,.045,.14,.37,dark);
   for(const m of [-1,1])b.box(x-.63*side,y,v+m*.29,1.22,1.09,.065,brass);
  }
  for(let k=0;k<4;k++)b.cylinder(x+.76*side,2.15,z-1.53+k, .43,1.63,ceramic,.92,10);
 }
}
function beacon(b,x,z,h,light){
 b.cylinder(x,1.48,z,.27,.8,steel,.82,8);
 b.cylinder(x,1.15+h/2,z,.097,h,brass,.7,8);
 b.cylinder(x,h+.88,z,.194,1.29,light,.91,8);
 b.cylinder(x,h+1.51,z,.23,.15,steel,.78,8);
 for(const side of [-1,1])b.box(x+side*.198,h+.83,z,.032,1.38,.06,steel);
}
function directory(b,x,z,plan){
 const index=plan==='ring'?0:plan==='vault'?1:2;
 b.box(x,1.35,z,1.68,.65,.93,stone);
 b.box(x,2.85,z,1.45,3.06,.43,dark);
 for(const k of [-1,1])b.box(x+k*.736,2.87,z,.115,3.12,.525,brass);
 b.box(x,4.48,z,1.75,.21,.74,ceramic);
 // The sign's local UV coordinates are packed into the per-vertex tag.
 const at=b.tag.length;
 b.place(b.shape('directory',()=>new T.PlaneGeometry()),x,2.95,z+.223,1.31,2.66,1,sign);
 for(let k=0;k<4;k++)b.tag[at+k*2+1]=index*3+(k%2?.98:.02);
}

export function quarter(b,site){
 const p=entrance(site),ruin=site.ruin,theme=site.tradition;
 const keep=b.record;b.record=false;
 b.anchor(p.x,-18.15,p.z,p.az);
 b.assemble(36,67,9);
 b.block(0,10,.94,true);
 b.box(0,-2.59,9.6,20.12,6.91,23,stone);
 b.box(0,.907,9.6,20.23,.39,22.98,ruin?stone:paving);
 if(site.plan!=='ring'){
  const length=site.plan==='bridge'?p.radius-9.47:site.layout.outer&&site.stage>=2?4:p.radius-8;
  const far=site.plan==='bridge'?5.32:.48;
  b.beam([0,.87,-1.74],[0,far-.24,-length],4.89,stone,.47);
  for(const k of [-1,1]){
   b.beam([2.26*k,1.17,-1.74],[2.26*k,far+.12,-length],.14,ruin?steel:brass,.14);
   if(site.plan==='bridge'&&!ruin){
    b.beam([2.26*k,2.01,-1.74],[2.26*k,far+.96,-length],.113,brass);
    b.beam([2.23*k,1.86,-1.74],[2.23*k,far+.81,-length],.064,lens);
    const n=Math.ceil(length/2.7);
    for(let j=0;j<=n;j++){
     const t=j/n;
     b.box(k*2.26,1.53+t*(far-1.05),-1.74-t*(length-1.74),.126,1.04,.13,steel);
    }
   }
  }
  if(site.plan==='bridge'){
   const n=25,step=(length-1.74)/n;
   for(let j=0;j<n;j++){
    const y=1.11+(j+.65)*(far-1.11)/n,v=-1.74-(j+.5)*step;
    b.box(0,y-.085,v,4.39,.21,step+.02,steel);
    b.box(0,y+.003,v+step*.48,4.28,.043,.061,j%5===0&&!ruin?lamp:brass);
   }
  }
 }
 for(const k of [-1,1]){
  b.block(8*k,10,.75,true);
  b.box(9.84*k,1.37,9.62,.39,.57,22.94,steel);
  for(const off of [1.83,3.1,4.31]){
   b.box(off*k,1.109,9.61,off===1.83?.089:.045,.014,22.83,off===1.83?brass:steel);
  }
  if(ruin){
   for(let j=0;j<6;j++){
    const z=.5+j*3.56,u=k*(5.3+3.22*b.field.hash(j+site.layout.key));
    b.impact(u,z,.12+.12*j);
    b.box(u,1.18,z,1.82,1.71,2.49,steel,[.28,j,.51]);
    b.box(u+k*1.04,1.49,z,.29,1.29,3.8,ceramic,[.76,k*.48,.22]);
   }
   continue;
  }
  b.assemble(72,101,6);
  for(let j=0;j<3;j++){
   const z=1.79+6.86*j;
   b.impact(k*7.61,z,.12+.151*j+(k>0?.19:0));
   shelter(b,k,z,j+(k<0?1:0),theme,site.plan);
   if(k>0||j!==1)beacon(b,4.63*k,z+2.94,3.81+.23*(j%2),k<0?lamp:lens);
  }
  b.impact(k*4.72,1,.64);
  for(let i=0;i<12;i++){
   const z=-.6+1.83*i;
   b.box(k*3.71,1.146,z,.29,.091,.81,dark);
   b.box(k*3.71,1.2,z,.158,.048,.51,k<0?lamp:lens);
  }
  // Terraced entry monuments carry the locally chosen building tradition.
  const x=k*7.74;
  b.cylinder(x,2.05,-1.62,1.13,3.12,stone,.84,8);
  if(theme===0){
   b.cylinder(x,4.48,-1.62,.33,3.81,brass,.73,8);
   for(const angle of [1.01,-.66])b.ring(x,6.6,-1.62,1.51,.11,brass,[angle,.44,.07]);
   b.dome(x,6.52,-1.62,.48,.48,lens);
  }else if(theme===1){
   b.cylinder(x,4.61,-1.62,1.42,2.72,ceramic,.82,8);
   b.dome(x,5.94,-1.62,1.18,1.03,glass);
   for(let j=0;j<3;j++)b.cylinder(x,3.87+j*.76,-1.62,1.48-.09*j,.15,brass,1,8);
  }else{
   for(let j=-1;j<=1;j++)b.beam([x+.69*j,3.32,-1.62],[x+1.1*j,8.84-Math.abs(j)*2.06,-1.62],.42,j?ceramic:brass,.66);
  }
 }
 if(!ruin){
  b.assemble(88,111,5);
  b.impact(-4.72,10,.46);
  directory(b,-4.87,11.46,site.plan);
  // Low safety rail along the far edge of the platform.
  b.block(0,20,.57,true);
  for(let j=-4;j<=4;j++)b.box(2.39*j,1.62,20.79,.12,1.16,.12,steel);
  for(const y of [1.72,2.17])b.box(0,y,20.79,19.66,.088,.1,brass);
 }
 b.record=keep;
}


// A single instanced mesh. The leg and arm labels identify the joints
// that bend in both the lit pass and its shadow map.
export function residents(b,material){
 const joints=[];
 const limb=(id,fn)=>{
  const start=b.p.length/3;fn();
  for(let i=start;i<b.p.length/3;i++)joints[i]=id;
 };
 const ball=(x,y,z,w,h,d,m)=>b.place(b.shape('cap',()=>new T.SphereGeometry(1,10,7)),x,y,z,w,h,d,m);
 limb(0,()=>{
  b.cylinder(0,1.104,0,.181,.505,suit,1.14,12);
  ball(0,1.319,0,.255,.131,.189,suit);
  b.cylinder(0,.942,0,.197,.071,dark,1,10);
  b.cylinder(0,.933,0,.229,.185,steel,.9,10);
  b.cylinder(0,1.405,0,.201,.109,ceramic,.91,12);
  ball(0,1.616,0,.157,.179,.166,ceramic);
  for(const k of [-1,1]){
   b.cylinder(k*.158,1.606,0,.074,.035,steel,1,10,[0,0,Math.PI/2]);
   b.cylinder(k*.175,1.606,0,.049,.014,brass,1,8,[0,0,Math.PI/2]);
   b.box(k*.057,1.717,-.105,.016,.12,.055,steel,[-.73,0,0]);
  }
  b.cylinder(0,1.46,0,.15,.07,steel,1,12);
  ball(0,1.62,.069,.153,.109,.131,visor);
  b.cylinder(0,1.534,0,.17,.034,brass,1,10);
  b.box(0,1.221,-.216,.29,.391,.153,steel);
  b.box(0,1.196,-.292,.23,.162,.036,dark);
  for(let j=0;j<4;j++)b.box(0,1.146+j*.03,-.315,.187,.012,.017,steel);
  for(const k of [-1,1])b.cylinder(k*.157,1.187,-.217,.039,.36,brass,1,8);
  b.box(0,1.33,-.291,.248,.041,.022,ceramic);
  b.box(0,1.29,-.3,.184,.022,.022,lens);
  b.box(.079,1.303,.188,.113,.052,.035,brass);
  for(const k of [-1,1]){
   b.box(k*.11,1.22,.145,.053,.34,.087,steel);
   b.box(k*.184,.957,0,.119,.143,.18,brass);
  }
 });
 for(const k of [-1,1]){
  limb(k,()=>{
   b.cylinder(k*.123,.681,0,.097,.433,steel,.97,8);
   ball(k*.123,.482,.015,.102,.102,.113,dark);
   b.cylinder(k*.123,.307,0,.073,.36,suit,1.24,8);
   b.cylinder(k*.123,.289,0,.088,.048,brass,1,8);
   b.cylinder(k*.123,.356,0,.094,.063,steel,1,8);
   b.cylinder(k*.123,.163,0,.09,.14,dark,1,8);
   ball(k*.123,.084,.052,.089,.086,.163,dark);
  });
  limb(k*2,()=>{
   ball(k*.231,1.331,0,.097,.099,.109,suit);
   b.cylinder(k*.26,1.267,0,.095,.045,ceramic,1,8);
   b.cylinder(k*.268,1.105,0,.086,.062,dark,1,8);
   b.cylinder(k*.27,.848,.075,.071,.041,steel,1,8,[-.33,0,0]);
   b.cylinder(k*.265,1.197,0,.079,.31,suit,1.14,8);
   ball(k*.267,1.038,0,.08,.083,.082,steel);
   b.cylinder(k*.27,.933,.042,.068,.245,ceramic,1.13,8,[-.33,0,0]);
   ball(k*.27,.781,.103,.066,.096,.078,dark);
  });
 }
 const g=b.build();
 g.setAttribute('joint',new T.Float32BufferAttribute(joints,1));
 g.setAttribute('stride',new T.InstancedBufferAttribute(new Float32Array(14*3),3));
 const mesh=new T.InstancedMesh(g,material,14);
 mesh.frustumCulled=false;mesh.renderOrder=1;
 return mesh;
}
const matrix=new T.Matrix4(),size=new T.Vector3();
// Constant-speed racetrack. Walkers on opposite sides pass in separate
// lanes. The path is continuous around each end, even on a backward seek.
export function walk(mesh,site,time,feet){
 const p=entrance(site),key=site.layout.key,attr=mesh.geometry.attributes.stride;
 const count=site.stage===0?4:site.stage<3?7:10;
 const radius=2.03,start=2.44,length=10.62,arc=radius*Math.PI,lap=2*(length+arc);
 const progress=time*7.8+key%37+lap/(2*count);
 const waiting=[[-4.69,4.03,2.74],[4.97,8.6,-1.6],[4.84,9.57,-2.71],[-4.48,10.36,.53]];
 mesh.count=count+(site.stage===0?2:4);
 for(let i=0;i<mesh.count;i++){
  let x,z,heading;
  const moving=i<count;
  if(!moving)[x,z,heading]=waiting[i-count];
  else{
   const dist=(progress+lap*i/count)%lap;
   const sign=dist<lap/2?1:-1,t=dist%(lap/2);
   const theta=Math.max(0,t-length)/radius;
   x=sign*radius*Math.cos(theta);
   z=start+(sign>0?0:length)+sign*(Math.min(t,length)+radius*Math.sin(theta));
   heading=(sign>0?0:Math.PI)-theta;
  }
  const scale=.89+.14*((key%1019+i*29)%31)/30;
  const wx=p.x+x*p.c-z*p.s,wz=p.z+x*p.s+z*p.c;
  matrix.makeRotationY(heading-p.az).scale(size.setScalar(scale));
  matrix.setPosition(wx,-17.043,wz);mesh.setMatrixAt(i,matrix);
  attr.setXYZ(i,progress*4.35/scale+i*2.57,moving?1:0,((i+key%11)%4)/3);
  feet[i].set(wx,wz);
 }
 mesh.instanceMatrix.needsUpdate=true;attr.needsUpdate=true;
}


// A compact loading cart stays between the two pedestrian lanes. Its
// turnaround clears the crossing at both rounded ends of the footpath.
export function loadingCart(b){
 b.box(0,.31,0,1.14,.28,1.92,dark);
 b.box(0,.47,0,1.23,.17,1.98,ceramic);
 b.box(0,.63,.77,1.14,.39,.34,brass);
 b.box(0,.87,.72,.97,.21,.31,steel);
 b.box(0,.89,.883,.68,.078,.055,lens);
 b.box(0,.62,-.92,1.18,.34,.15,steel);
 for(const k of [-1,1]){
  for(const t of [-.63,0,.63]){
   b.cylinder(.54*k,.216,t,.211,.21,dark,1,12,[0,0,Math.PI/2]);
   b.cylinder(.653*k,.216,t,.106,.03,brass,1,10,[0,0,Math.PI/2]);
  }
  b.cylinder(.25*k,.893,-.16,.229,.72,steel,1,12);
  for(const y of [.61,1.16])b.cylinder(.25*k,y,-.16,.246,.105,brass,1,12);
  b.cylinder(.25*k,1.27,-.16,.12,.09,ceramic,1,8);
  b.box(k*.421,.655,.959,.21,.107,.06,lens);
  b.box(k*.412,.66,-1.015,.183,.076,.06,lamp);
  b.box(k*.556,.77,-.21,.057,.46,1.146,ceramic);
  b.box(k*.59,.76,-.21,.028,.107,1.148,brass);
 }
 b.cylinder(.42,1.17,-.876,.036,.86,steel,1,6);
 b.cylinder(.42,1.625,-.876,.079,.138,lamp,1,8);
 return b.build();
}
export function routeCart(mesh,p,clock,uniform){
 const angle=clock*3.68;
 const z=7.83+3.91*Math.sin(angle),turn=Math.atan2(.29*Math.sin(angle),Math.cos(angle));
 mesh.position.set(p.x-z*p.s,-17.043,p.z+z*p.c);
 mesh.rotation.y=turn-p.az;
 uniform.set(z,Math.sin(turn),Math.cos(turn));
}
