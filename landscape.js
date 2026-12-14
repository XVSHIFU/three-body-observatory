// The surface station uses an illustrative spin about an inclined axis.
// The local basis agrees with the rotation used to draw the orbital globe.
function skyAt(s,latitude,longitude=0){
 const a=latitude*Math.PI/180,theta=s.t*.37+longitude;
 const axis=([x,y,z])=>[x,y*Math.cos(.31)-z*Math.sin(.31),y*Math.sin(.31)+z*Math.cos(.31)];
 const up=axis([Math.cos(a)*Math.sin(theta),Math.sin(a),Math.cos(a)*Math.cos(theta)]);
 const east=axis([Math.cos(theta),0,-Math.sin(theta)]);
 const north=axis([-Math.sin(a)*Math.sin(theta),Math.cos(a),-Math.sin(a)*Math.cos(theta)]);
 const project=(dir,v)=>dir.reduce((k,n,i)=>k+n*v[i],0);
 return [0,1,2].map(i=>{
  const offset=s.civilization.planet.p.map((p,k)=>s.p[i*3+k]-p),dist=Math.max(1e-8,Math.hypot(...offset));
  const dir=offset.map(p=>p/dist),alt=Math.asin(Math.min(1,Math.max(-1,project(up,dir))));
  return {id:i,alt,az:Math.atan2(project(east,dir),project(north,dir)),power:s.luminosity[i]/(dist*dist),radius:Math.asin(Math.min(1,s.radii[i]/dist))};
 });
}
function obsHash(n){
 n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);return ((n^(n>>>15))>>>0)/4294967296;
}
function spaceNoise(x,y){
 const a=Math.floor(x),b=Math.floor(y),key=a+b*3221;
 let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);
 return ((1-u)*obsHash(key)+u*obsHash(key+1))*(1-v)+((1-u)*obsHash(key+3221)+u*obsHash(key+3222))*v;
}
let cloudyBackdrop;
function skyTexture(){
 if(cloudyBackdrop)return cloudyBackdrop;
 const pic=document.createElement('canvas');pic.width=1100;pic.height=670;
 const g=pic.getContext('2d'),img=g.createImageData(pic.width,pic.height);
 for(let y=0;y<pic.height;y++)for(let x=0;x<pic.width;x++){
   const u=x/pic.width,v=y/pic.height;
   let f=0;for(let i=1;i<=64;i*=2)f+=(spaceNoise(u*8*i+31,v*9*i)-.47)/Math.pow(i,.7);
   const d=v-.81+.56*u-.135*f;
   const core=Math.exp(-d*d*25),filament=Math.exp(-d*d*170);
   const wave=Math.max(0,.58+f),strength=core*wave*.5+filament*wave*wave*.45;
   const ix=4*(y*pic.width+x),s=(obsHash(ix)-.5)*4;
   img.data[ix]=2.7+strength*(12+10*u)+s;
   img.data[ix+1]=6.1+strength*(27+6*u)+s;
   img.data[ix+2]=12+strength*(49-3*u)+s;
   img.data[ix+3]=255;
 }
 g.putImageData(img,0,0);cloudyBackdrop=pic;return pic;
}
function paintDeepSpace(g,w,h,yaw,pitch){
 const grad=g.createRadialGradient(w*.56,h*.43,0,w*.56,h*.43,w*.65);
 grad.addColorStop(0,'#0b1824');grad.addColorStop(1,'#01040a');g.fillStyle=grad;g.fillRect(0,0,w,h);
 if(showStars){
  g.save();g.globalAlpha=.85;g.drawImage(skyTexture(),w*(-.12+.075*Math.sin(yaw)),h*(-.14+.06*Math.sin(pitch)),w*1.22,h*1.24);g.restore();
 }
}
function paintCorona(g,p,r,i,power){
 if(r<2)return;
 g.save();g.globalCompositeOperation='lighter';
 const color=colors[i],size=Math.min(2400,r*6);
 const rad=g.createRadialGradient(p.x,p.y,r*.92,p.x,p.y,size);
 for(const [t,v] of [[0,.58],[.035,.27],[.12,.115],[.36,.035],[1,0]])rad.addColorStop(t,'rgba('+color+','+Math.min(.9,v*power)+')');
 g.fillStyle=rad;g.fillRect(p.x-size,p.y-size,size*2,size*2);
 if(r>11){
   g.translate(p.x,p.y);g.lineWidth=.75;g.strokeStyle='rgba('+color+',.14)';
   for(let n=0;n<94;n++){
    const a=obsHash(n+200*i)*Math.PI*2;
    const l=r*(1.05+.16*obsHash(n));
    g.beginPath();g.moveTo(r*Math.sin(a),r*Math.cos(a));g.quadraticCurveTo(l*Math.sin(a),l*Math.cos(a),r*Math.sin(a+.06),r*Math.cos(a+.06));g.stroke();
   }
 }
 g.restore();
}
function orbitBadge(g,q,r,c,s){
 const platform=c.engineering?.facilities?.orbit;
 if(!platform||r<26||c.terminal)return;
 const a=s.t*1.42,front=Math.sin(a)>0,x=q.x+Math.cos(a)*r*1.42,y=q.y+Math.sin(a)*r*.45;
 if(!front&&Math.hypot(x-q.x,y-q.y)<r)return;
 g.save();g.translate(x,y);g.rotate(-.3);g.fillStyle='#609ed3';g.fillRect(-12,-2,8,4);g.fillRect(4,-2,8,4);
 g.fillStyle=platform.condition>0?'#ffe9ae':'#888';g.fillRect(-3,-3,6,6);g.restore();
}
// The horizon mask and the panorama share exactly the same terrain profile.
function ridgeAt(angle,layer){
 const u=Math.cos(angle),v=Math.sin(angle);
 let n=0;
 for(let f=1;f<=32;f*=2)n+=(spaceNoise(u*3*f+31*layer,v*3*f)-.35)/Math.pow(f,.89);
 return Math.max(.02,n+.24)*(.21-layer*.042)-layer*.03;
}
function stationDial(g,x,y,r,sun,az){
 g.save();g.translate(x,y);g.scale(1,.28);
 const gradient=g.createRadialGradient(0,0,0,0,0,r);
 gradient.addColorStop(0,'#363944');gradient.addColorStop(1,'#141b27');
 g.fillStyle=gradient;g.strokeStyle='rgba(211,182,131,'+(.28+sun*.4)+')';
 g.lineWidth=2;g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fill();g.stroke();
 g.rotate(-az);g.lineWidth=1;
 for(const m of [.94,.79,.45]){
  g.beginPath();g.arc(0,0,r*m,0,2*Math.PI);g.stroke();
 }
 g.beginPath();
 for(let i=0;i<120;i++){
  const a=Math.PI*2*i/120,u=r*Math.cos(a),v=r*Math.sin(a);
  const k=i%10===0?.2:i%5===0?.8:.89;
  g.moveTo(k*u,k*v);g.lineTo(.94*u,.94*v);
 }
 g.stroke();g.restore();
}
function paintLand(g,s,w,h,lat,bearing,tilt,zoom){
 const c=s.civilization,T=c.climate.temperature,lights=skyAt(s,lat);
 const horizon=h*(.56+.12*tilt),unit=Math.min(h*.38,w*.5)*zoom;
 const visible=lights.filter(l=>l.alt>0);
 const direct=visible.filter(l=>l.alt*.56*.92/(Math.PI/2)>Math.max(...[0,1,2,3].map(layer=>ridgeAt(l.az,layer))));
 const sum=direct.reduce((a,l)=>a+Math.sin(l.alt)*l.power,0),sun=Math.min(1,Math.sqrt(sum)*.87);
 const frozen=Math.max(0,Math.min(1,(-T+6)/64)),hot=Math.max(0,Math.min(1,(T-44)/170));
 const color=(r,g,b)=>'rgb('+[r,g,b].map(x=>Math.max(0,Math.min(255,x))).join(',')+')';
 const sky=g.createLinearGradient(0,0,0,horizon+10);
 sky.addColorStop(0,color(3+15*sun,8+28*sun,19+54*sun));
 sky.addColorStop(.61,color(10+sun*(36+86*hot),20+sun*66,40+sun*(83-54*hot)));
 sky.addColorStop(1,color(34+sun*183,49+sun*(134-40*hot),69+sun*(99-96*hot)));
 g.fillStyle=sky;g.fillRect(0,0,w,h);
 if(showStars){
  g.fillStyle='#f7f4ef';g.globalAlpha=.66-.56*sun;
  for(let i=1;i<950;i++){const x=((obsHash(i)-bearing/(Math.PI*2))%1+1)%1*w;g.fillRect(x,obsHash(i*71)*horizon,1,1)}
  g.globalAlpha=1;
 }
 const arc=Math.PI*2,wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
 const field=arc/zoom;
 for(const l of visible){
   const angle=wrap(l.az-bearing);
   if(Math.abs(angle)>field/2+.1)continue;
   const x=w/2+angle*w/field,y=horizon-l.alt*(horizon*.92)/(Math.PI/2)*zoom;
   const radius=Math.max(1.3,l.radius*unit*8),glowR=Math.max(19,Math.min(2*w,radius*16));
   const glowG=g.createRadialGradient(x,y,0,x,y,glowR);
   const col=colors[l.id];
   for(const [stop,alpha]of [[0,1],[.06,.89],[.15,.3],[.52,.074],[1,0]])glowG.addColorStop(stop,'rgba('+col+','+alpha+')');
   g.fillStyle=glowG;g.fillRect(x-glowR,y-glowR,2*glowR,2*glowR);
   g.fillStyle='#fff9e9';g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.fill();
   if(showLabels){g.font='16px Georgia';g.fillText(names[l.id],x+radius+8,y-4);}
 }
 // Fixed terrain in a cylindrical panorama. Occlusion is applied after the sky pass.
 for(let layer=0;layer<4;layer++){
  const y0=horizon;
  const shade=(1-layer*.16)*(.14+.86*sun);
  const path=new Path2D();path.moveTo(0,h);
  for(let x=0;x<=w+2;x+=2){
    const a=bearing+field*(x/w-.5);
    path.lineTo(x,y0-ridgeAt(a,layer)*h*zoom);
  }
  path.lineTo(w,h);path.closePath();
  g.fillStyle=color(10+shade*(97+78*frozen+48*hot),17+shade*(95+96*frozen-24*hot),27+shade*(101+104*frozen-47*hot));g.fill(path);
 }
 const line=horizon+h*.086,gnd=g.createLinearGradient(0,line,0,h);
 gnd.addColorStop(0,color(17+sun*(101+90*frozen),23+sun*(87+118*frozen),31+sun*(70+144*frozen)));
 gnd.addColorStop(1,'#070c13');g.fillStyle=gnd;g.fillRect(0,line,w,h-line);
 for(let i=0;i<2100;i++){
  const z=obsHash(i*13+215),x=obsHash(i*5+912)*w,y=line+(h-line)*z*z;
  g.fillStyle=i%2?'#06061542':'#f5d2ba19';g.fillRect(x,y,1+obsHash(i)*z*17,.5+z);
 }
 // Visible settlements refer to the same site across collapse, dormancy and rebuilding.
 if(c.eco.hasSettled)for(let i=0;i<83;i++){
   const a=wrap((obsHash(i+200)-.5)*1.5+1.56-bearing),x=w/2+a*w/field;
   const height=h*(.003+.045*obsHash(i+495))*(c.alive?1:.45);
   g.fillStyle='#162331';g.fillRect(x,line-height,2+obsHash(i)*6,height+1);
   if(c.alive&&c.climate.bodyState==='浸泡'){g.fillStyle='#ffd497';g.fillRect(x+1,line-2-height*.55,1.5,1.5)}
 }
 const px=w*.53,py=line+h*.032,ph=h*.159,sw=Math.max(6,ph*.065);
 stationDial(g,px,py,Math.min(.25*w,ph*1.33),sun,bearing);
 for(const l of direct){
   const len=Math.min(4*ph,ph/Math.tan(l.alt)),a=l.az-bearing;
   g.beginPath();g.moveTo(px-sw,py);g.lineTo(px+sw,py);g.lineTo(px-len*Math.sin(a)+sw,py+len*.27*Math.cos(a));g.lineTo(px-len*Math.sin(a)-sw,py+len*.27*Math.cos(a));g.fillStyle='rgba(2,7,18,'+(.15+.55*l.power*Math.sin(l.alt)/(sum+.001))+')';g.fill();
 }
 g.fillStyle='#0d1420';g.fillRect(px-sw,py-ph,sw*2,ph);g.fillRect(px-2*sw,py-5,sw*4,6);
 g.fillStyle=color(40+125*sun,48+106*sun,56+85*sun);g.fillRect(px,py-ph,sw,ph-6);
 g.fillStyle='#dcb77a';g.fillRect(px-sw,py-ph+5,sw*2,2);g.fillRect(px-sw,py-ph+9,sw*2,1);
 for(let i=1;i<12;i++)g.fillRect(px,py-ph+13+i*(ph-24)/12,sw*.46,1);
 g.fillStyle='#f0d5ae';g.font='13px sans-serif';g.textAlign='center';
 const desc=Math.abs(lat)+'°'+(lat<0?'S':'N')+'    '+direct.length+' 颗可见';
 if(w>860)g.fillText('地表观测台   /   '+desc+(visible.length>direct.length?' · 山后 '+(visible.length-direct.length)+' 颗':''),w/2,h*.188);
 else{g.textAlign='right';g.fillText(desc,w-18,Math.max(104,h*.155));}
 g.textAlign='start';
}
if(typeof module!=='undefined')module.exports={skyAt};
