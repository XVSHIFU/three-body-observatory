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
  const faint=s.civilization.climate.radiationTemperature< -70&&s.luminosity[i]/(dist*dist)<1/(2*1e12/7/1.496e11)**2;
  return {id:i,faint,alt,az:Math.atan2(project(east,dir),project(north,dir)),power:s.luminosity[i]/(dist*dist),radius:Math.asin(Math.min(1,s.radii[i]/dist))};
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
function ridgeAt(angle,layer,site){
 if(site){
  const position=(angle/(2*Math.PI)%1+1)%1*360;
  const k=Math.floor(position);
  const profile=site.skyline??=Array.from({length:360},(_,i)=>site.horizon(i*Math.PI/180)*panoramaScale);
  const rim=profile[k]+(profile[(k+1)%360]-profile[k])*(position-k);
  if(!layer)return rim;
  const offset=site.hash(site.seed+layer*47)*6.28+angle;
  const ridge=spaceNoise(Math.cos(offset)*12,Math.sin(offset)*12);
  return rim*(1-.185*layer)-layer*.009-(site.type===2?Math.round(ridge*5)/5:ridge)*.032;
 }
 const u=Math.cos(angle),v=Math.sin(angle);
 let n=0;
 for(let f=1;f<=32;f*=2)n+=(spaceNoise(u*3*f+31*layer,v*3*f)-.35)/Math.pow(f,.89);
 const y=Math.max(.02,n+.24)*(.21-layer*.042);
 return y-layer*.03;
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
const stationTerrain=typeof module!=='undefined'?require('./topography'):StationTerrain;
const landscapeData=typeof module!=='undefined'?require('./observations'):{siteHistory,settlementLight};
const panoramaScale=.56*.92/(Math.PI/2);
const wrapBearing=x=>Math.atan2(Math.sin(x),Math.cos(x));
const stationBearing=owner=>wrapBearing(1.48+(owner-1)*2.3999632297);
const stationDegrees=angle=>((Math.round(angle*180/Math.PI)%360)+360)%360;
// Visual response, evaluated from the sample itself. There is no running
// weather or damage accumulator to carry across a seek, load or camera cut.
function surfaceConditions(c,site){
 const k=c.climate,t=k.temperature;
 const sat=x=>Math.min(1,Math.max(0,x));
 const frost=sat((2-t+Math.max(0,Math.abs(site.lat)-45)*3.55)/68);
 const heat=sat((t-72)/283);
 const margin=Math.min(t+50,70-t);
 const shutters=k.bodyState==='脱水'?1:sat(1-margin/9);
 // A new settlement can start with very little reserve. Low reserve alone
 // is not evidence that its structures have been damaged by the climate.
 const exposed=c.alive&&k.bodyState==='脱水'&&(c.eco.phase==='地下避难'||t>120||t< -110);
 const damage=exposed?sat((90-c.eco.health)/70):0;
 const smooth=x=>{const v=sat(x);return v*v*(3-2*v);};
 const retreat=site.type===1?smooth((t-48)/90):0;
 const glacier=site.type===3?1-smooth((t-38)/105):0;
 const storm=smooth((-t-38)/94),dust=Math.max(smooth((t-70)/200),site.type===2?.27*(1-frost):0);
 const vapour=4*retreat*(1-retreat),scorch=smooth((t-180)/225);
 return {heat,frost,shutters,damage,retreat,glacier,storm,dust,vapour,scorch};
}
// The recorded age, not elapsed wall time, sets the windblown cover.
// Legacy saves without a dated end retain bare ruins.
function deposits(s,settlements){
 const c=s.civilization;
 return settlements.filter(x=>x.ruin).slice(0,4).flatMap(({owner,stage,bearing})=>{
  const at=c.almanac?.heritage?.find(x=>x.owner===owner)?.at??c.ruinDates?.[owner];
  if(!Number.isFinite(at))return [];
  const years=Math.max(0,s.t*1000-at),d=119+owner%3*7;
  return [{owner,years,x:d*Math.sin(bearing),z:-d*Math.cos(bearing),
    cover:Math.min(1,years/1800),radius:stage===0?44:stage===1?68:87}];
 });
}
function stationState(s,lat,lon=0){
 const relief=stationTerrain.get(s.seed,lat,lon);
 const all=skyAt(s,lat,lon).map(light=>{
  const mask=relief.horizon(light.az);
  return {...light,mask,above:light.alt>mask};
 });
 const direct=all.filter(l=>l.above);
 const sum=direct.reduce((total,l)=>total+l.power*Math.sin(l.alt),0);
 const c=s.civilization,illumination=landscapeData.settlementLight(c);
 const settlements=(c.sites||landscapeData.siteHistory(c)).map(([owner,stage])=>({owner,stage,bearing:stationBearing(owner),brightness:0,ruin:true}));
 if(c.alive)settlements.unshift({owner:c.number,stage:c.story.stage,bearing:stationBearing(c.number),brightness:illumination,ruin:false});
 for(const town of settlements){
  // Optional schools have an actual preference in the civilization model.
  // Otherwise the building style comes from the district's inherited plan.
  town.plan=stationTerrain.plan(s.seed,town.owner);
  town.layout=stationTerrain.blueprint(s.seed,town.owner);
  town.tradition=c.schools?((c.narrativeSeed>>>0)%3+town.owner-1)%3:town.layout.key%3;
 }
 const facilities=Object.entries(c.engineering?.facilities||{}).map(([id,f])=>({id,bearing:({refuge:-1.6,power:-1.23,watch:-.94,voyage:-.55,orbit:-.22})[id],condition:f.condition,built:f.built}));
 // The model accumulates productive years only when awake and safe.
 // Keep the illustrative construction schedule outside the saved world.
 const work=c.alive?Math.min(120,c.story.growth??120):120;
 return {field:relief,remains:deposits(s,settlements),conditions:surfaceConditions(c,relief),work,all,direct,sum,settlements,facilities,sun:Math.min(1,Math.sqrt(sum)*.86)};
}
function stationShadow(l,ph,bearing){
 const len=Math.min(4*ph,ph/Math.tan(l.alt));
 return [-len*Math.sin(l.az-bearing),len*.28*Math.cos(l.az-bearing)];
}
const groundColor=(...channels)=>'rgb('+channels.map(n=>Math.round(Math.max(0,Math.min(255,n)))).join(',')+')';
function landGradient(g,y,stop,low,high){
 const gradient=g.createLinearGradient(0,y,0,stop);
 gradient.addColorStop(0,low);gradient.addColorStop(1,high);return gradient;
}
// Cache the invariant angular profile. Climate only changes reflected light and snow cover.
let reliefCache;
function reliefProfiles(w,bearing,zoom,site){
 const key=[w,bearing,zoom,site.key].join('/');
 if(reliefCache?.key===key)return reliefCache.layers;
 const layers=[0,1,2,3].map(i=>Array.from({length:Math.ceil(w/2)+1},(_,x)=>ridgeAt(bearing+2*Math.PI/zoom*(2*x/w-.5),i,site)));
 reliefCache={key,layers};return layers;
}
function paintRelief(g,w,h,bearing,zoom,horizon,sun,frozen,hot,phase,site){
 const profiles=reliefProfiles(w,bearing,zoom,site);
 for(let layer=0;layer<4;layer++){
  const ridge=profiles[layer];
  const strength=(.17+.83*sun)*(1-layer*.17);
  const rust=site.type===2?1:0,coast=site.type===1?1:0;
  const high=groundColor(7+strength*(105+90*hot+62*frozen+91*rust),15+strength*(106+62*frozen-35*hot+25*coast),28+strength*(114+65*frozen-64*hot-42*rust+43*coast));
  const low=groundColor(9+strength*(138+65*hot+41*frozen+84*rust),16+strength*(119+49*frozen-42*hot+25*coast),26+strength*(111+74*frozen-58*hot-64*rust+38*coast));
  const y=(x)=>horizon-ridge[x]*h*zoom;
  const path=new Path2D();path.moveTo(0,horizon+h);
  for(let x=0;x<ridge.length;x++)path.lineTo(x*2,y(x));
  path.lineTo(w,horizon+h);path.closePath();
  g.fillStyle=landGradient(g,horizon-h*.23,horizon+h*.09,high,low);g.fill(path);
  // Facets follow the same peaks at different viewing angles.
  g.save();g.clip(path);
  for(let x=2;x<ridge.length-2;x+=4){
   const upper=y(x),rise=y(x-2)-y(x+2),deep=h*(.05+.08*Math.abs(Math.sin((bearing+2*Math.PI/zoom*(2*x/w-.5))*22)));
   g.beginPath();g.moveTo(x*2-4,upper-3);g.lineTo(2*x+6,upper+1);g.lineTo(x*2+deep*.34*Math.sin((bearing+2*Math.PI*x*2/w/zoom)*7),upper+deep);
   g.fillStyle=rise<0?'#06101d15':'#efdcbd0c';g.fill();
  }
  if(frozen>.01){
   g.beginPath();g.moveTo(0,0);
   for(let x=0;x<ridge.length;x++){
    const az=bearing+2*Math.PI/zoom*(2*x/w-.5);
    const depth=Math.max(0,ridge[x]+.075*frozen-.07)*(.12+.33*spaceNoise(Math.cos(az)*48,Math.sin(az)*48));
    g.lineTo(2*x,y(x)+h*depth*frozen*zoom);
   }
   g.lineTo(w,0);g.closePath();g.globalAlpha=frozen*(.27+sun*.61);
   g.fillStyle='#e3f0f8';g.fill();
  }
  g.restore();
 }
 if(hot>.05){
  g.save();g.lineWidth=1;g.globalAlpha=hot*.16;g.strokeStyle='#ffdb9d';
  for(let i=0;i<50;i++){
   const x=obsHash(274+i)*w,y=horizon+h*(.094-.14*obsHash(i+540));
   g.beginPath();g.moveTo(x,y);
   for(let k=1;k<10;k++)g.lineTo(x+Math.sin(phase*46+i+k*.74)*3*hot,y-k*h*.003);
   g.stroke();
  }
  g.restore();
 }
}
function paintSites(g,local,w,h,bearing,field,line,zoom,time){
 const project=az=>w/2+wrapBearing(az-bearing)*w/field;
 for(const town of local.settlements){
  const scale=Math.min(3,zoom*zoom),length=28+town.stage*17;
  const centre=project(town.bearing),span=(.36+town.stage*.068)*w/field;
  const ruin=town.ruin?1:local.conditions.damage;
  const active=town.brightness>0;
  g.fillStyle='#111c25';g.beginPath();g.ellipse(centre,line,span,span*.049,0,0,2*Math.PI);g.fill();
  const light=town.brightness*(1-.83*local.sun);
  const base=town.layout.key,work=town.ruin?120:local.work;
  const fraction=(a,b)=>Math.max(0,Math.min(1,(work-a)/(b-a)));
  for(let i=0;i<length;i++){
   const angle=town.bearing+(obsHash(base+i*7+9)-.5)*(.69+town.stage*.13);
   const x=project(angle);if(x< -20||x>w+20)continue;
   if(town.plan==='bridge'&&Math.abs(x-centre)<span*.37)continue;
   const radius=Math.min(w/84,1.6+obsHash(base+i+250)*6)*scale;
   const fall=town.ruin?1:Math.min(1,Math.max(0,(local.conditions.damage-.78*obsHash(base+i))/.22));
   const start=17+64*obsHash(base+i+11);
   const height=fraction(start,start+25)*h*scale*(town.plan==='vault'?.32:1)*(.004+(.022+town.stage*.012)*obsHash(base+i+310))*(1-fall*(.85-.48*obsHash(base+i+31)));
   g.fillStyle=town.ruin?'#222632':'#121e2c';g.fillRect(x,line-height,radius,height+2);
   g.fillStyle='#8faabb36';g.fillRect(x,line-height,1,height);
   if(town.ruin){g.fillStyle='#0e1522';g.fillRect(x,line-height-2,radius*obsHash(i+93),4);continue;}
   if(town.stage>=2&&i%11===0){g.fillStyle='#0d1c2a';g.fillRect(x+radius/2,line-height*1.6,1,height*.6);}
   if(light>0){
    g.fillStyle='rgba(255,199,119,'+Math.min(1,.26+light*1.6)+')';
    for(let row=1;row<height/4;row++)if(obsHash(i*193+row+base)<light*.9)g.fillRect(x+1,line-row*4,Math.min(2,radius*.5),1.4);
   }
  }
  // Even a 2D context can show the landmark and the occupied rail line.
  const r=Math.min(span*.32,h*scale*.054);
  g.save();g.translate(centre,line);
  const trim=active?'#f0b571':'#6b5040';
  g.strokeStyle=trim;g.lineWidth=Math.max(1,r*.045);
  if(work<116){
   for(const k of [-1,1]){
    const x=k*span*.68,y=-r*1.72*(1-fraction(102,116));
    g.beginPath();g.moveTo(x,0);g.lineTo(x,y);
    g.moveTo(x+k*span*.09,y);g.lineTo(x-k*span*.32,y);g.lineTo(x-k*span*.32,y*.71);g.stroke();
   }
  }
  if(!ruin&&work>=114&&town.stage>=2){
   for(const side of [-1,1]){
    const x=side*.696*span,y=-r*(1.22+town.stage*.17);
    g.fillStyle='#172838';
    g.fillRect(x-r*.159,y,r*.318,-y);
    g.strokeStyle=active?'#a0d5ea':'#627587';
    if(town.stage===5){
     g.fillStyle='#525968';g.fillRect(x-r*.27,y,r*.54,-y);
     g.strokeRect(x-r*.27,y,r*.54,-y);
    }else if(town.stage===3||town.stage>=7){
     g.beginPath();g.ellipse(x,y,r*.43,r*.12,0,0,2*Math.PI);g.stroke();
     g.fillRect(x-1,y-.27*r,2,.29*r);
     if(town.stage===8)g.fillRect(-span*.696,y+r*.24,span*1.392,r*.094);
    }else for(let j=0;j<town.stage;j++)g.fillRect(x-r*.24,y+j*r*.29,r*.48,2);
   }
   g.strokeStyle=trim;
  }
  if(town.plan==='vault'){
   for(const [u,k] of [[-.75,.17],[.75,.17],[0,.39],[-.41,.21],[.41,.21]]){
    const x=span*u,a=span*k,b=a*(.87-.7*ruin)*fraction(u?20:0,u?100:52);
    if(b<.1)continue;
    const shade=g.createLinearGradient(x,-b,x,0);
    shade.addColorStop(0,active?'#94c0d3':'#445166');shade.addColorStop(1,'#152431');
    g.fillStyle=shade;
    g.beginPath();g.ellipse(x,0,a,b,0,Math.PI,Math.PI*2);g.fill();g.stroke();
    for(const rib of [.37,.73]){
     g.beginPath();g.ellipse(x,0,a*rib,b,0,Math.PI,Math.PI*2);g.stroke();
    }
    g.fillStyle=active?'#cefaff':'#485666';g.fillRect(x-a*.08,-b-1,a*.16,3);
   }
  }else if(town.plan==='bridge'){
   const peak=r*(1.95-1.68*ruin)*town.layout.rise*fraction(4,40),deck=r*.44*(1-ruin);
   for(const side of [-1,1]){
    const x=side*span*town.layout.gap/town.layout.span;
    g.fillStyle='#263340';g.fillRect(x-r*.062,-peak,r*.124,peak);
    if(work>=62&&ruin<.7)for(let i=-3;i<=3;i++){
     g.beginPath();g.moveTo(x,-peak+Math.abs(i)*r*.12);g.lineTo(x+i*span*.096,-deck);g.stroke();
    }
   }
   for(const k of [-1,1]){
    const width=-k*span*fraction(21,62);
    g.fillStyle='#324653';g.fillRect(k*span,-deck,width,Math.max(2,r*.14));
    g.fillStyle=trim;g.fillRect(k*span,-deck,width,2);
   }
   if(active&&work>=67){
    g.fillStyle='#d3f8ff';
    g.fillRect(span*.89*Math.sin(time*6.4)-3,-deck-2,6,2);
   }
  }else{
   g.save();g.scale(1,Math.max(.01,fraction(4,64)*town.layout.crown));
   for(const width of [.43,1]){
    g.beginPath();g.ellipse(0,-r*(1.31-ruin*.76),r*width,r,-.18,Math.PI*(1+ruin),3*Math.PI);g.stroke();
   }
   g.fillStyle='#101821';g.beginPath();g.moveTo(-r*.24,0);g.lineTo(0,-r*(2.54-ruin*2));g.lineTo(r*.19,0);g.fill();g.restore();
  }
  if(town.stage>=2&&ruin<.78&&work>=117){
   g.strokeStyle=active?'#ec9b45':'#1c242e';g.lineWidth=2;
   g.fillStyle='#bff7ff';
   if(town.plan==='ring'){
    g.beginPath();g.ellipse(0,-span*.007,span,span*.048,0,0,Math.PI);g.stroke();
    if(active)for(let i=0;i<3;i++){
     const a=time*10.1+i*2*Math.PI/3;
     if(Math.sin(a)>=0)g.fillRect(span*Math.cos(a)-6,span*(.048*Math.sin(a)-.007)-1.5,12,3);
    }
   }else{
    const y=town.plan==='bridge'?-r*.44*(1-ruin):0;
    g.beginPath();g.moveTo(-span,y);g.lineTo(span,y);g.stroke();
    if(active)g.fillRect(.93*span*Math.sin(time*8.2)-6,y-3,12,3);
   }
  }
  const deposit=local.remains.find(x=>x.owner===town.owner);
  if(deposit?.cover){
   g.fillStyle='#7e705d';
   for(let i=0;i<14;i++){
    g.beginPath();g.ellipse(span*(i/7-1),0,span*.15,span*.083*deposit.cover*(.32+obsHash(i)),0,Math.PI,2*Math.PI);g.fill();
   }
  }
  g.restore();
 }
 for(const f of local.facilities){
  const x=project(f.bearing),size=h*zoom*.044;
  g.save();g.translate(x,line);g.fillStyle='#15222e';g.strokeStyle='#162332';g.lineWidth=2;
  g.fillRect(-size*.35,-size*.38,size*.7,size*.39);
  g.beginPath();g.moveTo(0,0);g.lineTo(0,-size);g.stroke();
  if(f.id==='watch'||f.id==='orbit'){
   g.beginPath();g.arc(0,-size,size*.42,-.55,Math.PI-.55);g.fill();
  }else{g.fillRect(-size*.16,-size,size*.32,size);}
  if(f.condition>0){g.globalAlpha=f.condition/100;g.fillStyle='#ffa560';g.fillRect(-1,-size-2,2.5,2.5);}
  g.restore();
 }
}
// The review and chart cards can move below the view or to its right.
// Only measure visible cards when the camera is framing a district.
function cityViewport(w,h){
 const panel=['review','research'].map(id=>$(id).getBoundingClientRect()).find(r=>r.width&&r.height);
 if(!panel)return null;
 const readout=document.querySelector('.telemetry').getBoundingClientRect();
 if(panel.left<w*.32){
  const top=Math.min(h*.28,Math.max(readout.bottom,$('stationView').getBoundingClientRect().bottom));
  // Tall survey landmarks need room above and below the target.
  if(review?.survey)return {x:.5,y:(top+panel.top)*.5/h,limit:Math.max(h*.19,(panel.top-top-16)/.91)};
  return {x:.5,y:Math.min(.42,(top+panel.top)*.5/h-.022),limit:Math.max(h*.23,(panel.top-top-12)/.79)};
 }
 const right=panel.left-12,left=Math.min(readout.right+12,w*.28);
 return {x:(left+right)*.5/w,y:h<=510?.414:.45,limit:Math.max(w*.22,Math.min(right-left,h*(h<=510?.84:1.04)))};
}
// Interpolate construction only within one recorded stretch of activity.
// Do not let a later awakening advance a paused or dormant settlement.
function workAt(local,s){
 if(local.work>=120||review?.view!==s||s.civilization.climate.bodyState==='脱水')return;
 const next=review.frames[review.at+1];
 if(!next?.alive||next.no!==s.civilization.number||next.t<=s.t||!Number.isFinite(next.growth))return;
 const gain=next.growth-local.work;
 if(Math.abs(gain-(next.t-s.t)*1000)<.001)local.work=Math.min(120,local.work+Math.max(0,review.t-s.t)*1000);
}
let terrainView=null,terrainFailed=false;
function paintLand(g,s,w,h,lat,bearing,tilt,zoom,longitude=0,framed=false){
 if(bodyRenderer?.available&&!terrainFailed){
  const local=stationState(s,lat,longitude),field=local.field;
  workAt(local,s);
  try{
   if(!terrainView)terrainView=new BodyRenderer.SurfaceRenderer(bodyRenderer,field);
   const aerial=stationAerial&&local.settlements.find(x=>x.owner===stationAerial);
   if(stationAerial&&!aerial){
    clearVisit();
    stationAerial=0;stationZoom=zoom=1;stationTilt=tilt=0;stationAz=bearing=1.13;
   }else if(aerial&&stationVisit==='street'&&!aerial.ruin&&local.work<67){
    // The plaza has not been built yet. Keep following its settlement.
    clearVisit();stationZoom=zoom=w<=860&&h>w?1.32:1.63;
    stationAz=bearing=aerial.bearing+.5;stationTilt=tilt=-.77;
   }
   const viewport=aerial&&!stationVisit&&framed&&!clean?cityViewport(w,h):null;
   terrainView.render({ctx:g,field,state:s,local,aerial:stationAerial&&aerial,visit:stationVisit,walkDistance,viewport,w,h,dpr,quality,az:bearing,tilt,zoom,framed,labels:showLabels,stars:showStars,glow,clean,clock:review?.view===s?review.t:s.t,moving:stationVisit==='fly'||pointers.size>0||(review?review.playing:!stopped())});
   return;
  }catch(e){
   clearVisit();stationAerial=0;terrainFailed=true;
   console.warn('Using simplified panorama.',e);
  }
 }
 paintSimpleLand(g,s,w,h,lat,bearing,tilt,zoom,longitude,framed);
}
function paintSimpleLand(g,s,w,h,lat,bearing,tilt,zoom,longitude=0,framed=false){
 const c=s.civilization,T=c.climate.temperature,local=stationState(s,lat,longitude);
 const {direct,sum,sun}=local;
 const compact=framed&&w<=860&&w<=h;
 const height=compact?h*.47:h;
 const horizon=(compact?h*(h<715?.195:.207):0)+height*(.56+.12*tilt),unit=Math.min(height*.38,w*.34)*zoom;
 const frozen=local.conditions.frost,hot=Math.max(0,Math.min(1,(T-62)/195));
 const sky=g.createLinearGradient(0,0,0,horizon+10);
 sky.addColorStop(0,groundColor(3+sun*(16+hot*88),7+sun*34,17+sun*(61-hot*42)));
 sky.addColorStop(.68,groundColor(11+sun*(51+155*hot),22+sun*(78-32*hot),42+sun*(90-101*hot)));
 sky.addColorStop(1,groundColor(37+sun*212,60+sun*(153-89*hot),79+sun*(100-146*hot)));
 g.fillStyle=sky;g.fillRect(0,0,w,h);
 const field=Math.PI*2/zoom;
 const {dust,storm,vapour,retreat,scorch,glacier}=local.conditions;
 const sea=local.field.type===1&&retreat<1;
 if(showStars){
  g.save();g.fillStyle='#f7f4ef';g.globalAlpha=.72-.65*sun;
  for(let i=1;i<1150;i++){const x=w/2+wrapBearing(obsHash(i)*Math.PI*2-bearing)*w/field;
   if(x>=0&&x<w)g.fillRect(x,horizon-obsHash(i*71)*horizon*zoom,1,1);}
  g.restore();
 }
 for(const l of local.all){
   if(l.alt<0)continue;
   const angle=wrapBearing(l.az-bearing);
   if(Math.abs(angle)>field/2+.2)continue;
   const x=w/2+angle*w/field,y=horizon-l.alt*height*panoramaScale*zoom;
   const radius=l.faint?1.35:Math.max(1.5,l.radius*unit*9),glowR=Math.max(18,Math.min(2*w,radius*14));
   const light=g.createRadialGradient(x,y,0,x,y,glowR),col=colors[l.id];
   for(const [stop,alpha]of [[0,1],[.06,.86],[.16,.33],[.52,.084],[1,0]])light.addColorStop(stop,'rgba('+col+','+alpha+')');
   g.fillStyle=light;g.fillRect(x-glowR,y-glowR,2*glowR,2*glowR);
   if(!l.above)continue;
   g.fillStyle='#fff9e9';g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.fill();
   if(l.faint){g.fillRect(x-6,y-.45,12,.9);g.fillRect(x-.45,y-6,.9,12);}
   if(showLabels){g.font='16px Georgia';g.fillText(names[l.id]+(l.faint?'  飞星':''),x+radius+8,y-4);}
 }
 paintRelief(g,w,height,bearing,zoom,horizon,sun,frozen,hot,s.t,local.field);
 const line=horizon+height*.086;
 const base=sea?groundColor(11+sun*26+frozen*99,52+sun*107+frozen*53,70+sun*113+frozen*44):groundColor(16+sun*(105+80*frozen+69*hot),24+sun*(85+107*frozen-39*hot),34+sun*(67+128*frozen-55*hot));
 g.fillStyle=landGradient(g,line,h,base,sea?'#082333':'#070c13');
 g.fillRect(0,line,w,h-line);
 for(let i=0;i<1600;i++){
  const z=obsHash(i*13+215),x=w/2+wrapBearing(obsHash(i*5+912)*6.28318-bearing)*w/field,y=line+(h-line)*z*z;
  g.fillStyle=i%2?'#06061542':'#f5d2ba19';g.fillRect(x,y,1+obsHash(i)*z*17,.5+z);
 }
 if(scorch){
  g.save();g.globalAlpha=scorch;
  for(let i=0;i<26;i++){
   const x=w/2+wrapBearing(obsHash(i+216)*Math.PI*2-bearing)*w/field;
   g.beginPath();g.moveTo(x,line);
   for(let j=1;j<=10;j++)g.lineTo(x+(obsHash(i*31+j)-.5)*9*j,line+(h-line)*j*j*.01);
   g.lineWidth=3;g.strokeStyle='#250e0c';g.stroke();
   g.lineWidth=1;g.strokeStyle='#ee834e';g.stroke();
  }
  g.restore();
 }
 const clock=review?.view===s?review.t:s.t;
 workAt(local,s);
 paintSites(g,local,w,height,bearing,field,line,zoom,clock);
 if(sea&&frozen<.84){
  const px=g.canvas.width/w;
  g.save();g.translate(0,line);g.scale(1,-.7);g.globalAlpha=.42*(1-frozen);
  g.drawImage(g.canvas,0,0,g.canvas.width,line*px,0,-line,w,line);g.restore();
  for(let i=0;i<560;i++){
   const z=obsHash(i*13+204),y=line+(h-line)*z*z;
   g.fillStyle=i%2?'#06151d38':'#d1f4ff26';
   g.fillRect(obsHash(i*5+312)*w+3*Math.sin(y*2+clock*23),y,obsHash(i)*z*35+1,.5+z);
  }
 }
 if(retreat||glacier){
  g.save();
  const amount=retreat||4*glacier*(1-glacier);
  g.globalAlpha=.76*amount;
  for(let i=0;i<130;i++){
   const z=obsHash(312+i),y=line+(h-line)*z*z;
   const x=w/2+wrapBearing(obsHash(i*7+36)*Math.PI*2-bearing)*w/field;
   g.fillStyle=retreat?'#c3a781':'#2596b5';
   g.beginPath();g.ellipse(x,y,(32+74*z)*amount,2+17*z,0,0,Math.PI*2);g.fill();
  }
  g.restore();
 }
 if(dust+storm+vapour>0){
  g.save();g.fillStyle=storm?'#adc7e4':vapour?'#fffbeb':'#bf7041';
  g.globalAlpha=.27*(storm+dust+vapour);g.fillRect(0,0,w,h);
  g.globalAlpha=.52*(storm+dust);g.strokeStyle=storm?'#fff':'#ffcd85';g.beginPath();
  for(let i=0;i<370;i++){
   const x=w*((obsHash(i)+clock*2.63)%1),y=h*((obsHash(i+379)+clock*(storm?.91:.1))%1);
   g.moveTo(x,y);g.lineTo(x+1+obsHash(i*13)*7,y+storm*2.1);
  }
  g.stroke();g.restore();
 }
 const px=w*.5,py=line+height*(.032+Math.max(0,zoom-1)*1.45),ph=height*.159,sw=Math.max(6,ph*.065);
 if(py-ph>h||compact&&zoom>=1.4)return;
 stationDial(g,px,py,Math.min(.26*w,ph*1.33),sun,bearing);
 for(const l of direct){
   const [dx,dy]=stationShadow(l,ph,bearing);
   g.beginPath();g.moveTo(px-sw,py);g.lineTo(px+sw,py);g.lineTo(px+dx+sw,py+dy);g.lineTo(px+dx-sw,py+dy);
   g.fillStyle='rgba(2,7,18,'+(.79*l.power*Math.sin(l.alt)/Math.max(.00001,sum))+')';g.fill();
   if(showLabels&&w>680){g.fillStyle='rgb('+colors[l.id]+')';g.font='15px Georgia';g.fillText(names[l.id],px+dx+7,py+dy+7);}
 }
 g.fillStyle='#0d1420';g.fillRect(px-sw,py-ph,sw*2,ph);g.fillRect(px-2*sw,py-5,sw*4,6);
 g.fillStyle=groundColor(40+125*sun,48+106*sun,56+85*sun);g.fillRect(px,py-ph,sw,ph-6);
 g.fillStyle='#dcb77a';g.fillRect(px-sw,py-ph+5,sw*2,2);g.fillRect(px-sw,py-ph+9,sw*2,1);
 for(let i=1;i<12;i++)g.fillRect(px,py-ph+13+i*(ph-24)/12,sw*.46,1);
}
if(typeof module!=='undefined')module.exports={skyAt,stationState,stationShadow,stationBearing,ridgeAt,surfaceConditions};
