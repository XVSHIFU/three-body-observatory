// The station uses a cylindrical panorama with a compressed vertical angle.
// The projection and inverse below also position the stellar discs and labels.
const common=`
uniform vec3 skySun[3],lightDir[3],starTint[3];
uniform vec3 eye;
uniform vec4 lens;
uniform float aperture;
uniform vec2 screen;
uniform sampler2D grains;
uniform float day,heat,ice,lit,time,stars,glow,phase;
uniform float contribution[3],emission[3];
float sat(float x){return clamp(x,0.,1.);}
float rnd(vec2 x){
 vec3 p=fract(vec3(x.xyx)*vec3(.1031,.103,.0973));
 p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float grain(vec2 p){return texture2D(grains,p/512.).r;}
float detail(vec2 p){return texture2D(grains,p/32.).g;}
vec3 haze(vec3 d){
 float sun=0.;
 for(int i=0;i<3;i++)sun+=emission[i]*pow(sat(dot(lightDir[i],d)),4.);
 vec3 twilight=mix(vec3(.113,.252,.364),vec3(.834,.742,.62),day);
 vec3 dust=mix(twilight,vec3(.994,.411,.172),heat*(.21+.79*day));
 dust=mix(dust,vec3(.543,.725,.85),ice*.42*day);
 return dust+vec3(1.,.7,.41)*sun*.392;
}
vec3 grade(vec3 c){
 vec2 p=gl_FragCoord.xy/screen-.5;
 c=max(vec3(.0),c);
 c=c*(1.-.485*dot(p,p));
 c=mix(c,vec3(1.)-.125*exp(-max(vec3(.0),c-.875)*8.),step(.875,c));
 return c+(rnd(gl_FragCoord.xy)-.5)*.014;
}
`;

export const vaultVertex=`
varying vec2 coord;
void main(){coord=uv;gl_Position=vec4(position.xy,1.,1.);}
`;
export const vaultFragment=common+`
varying vec2 coord;
float specks(vec2 p,float density){
 vec2 r=floor(p),v=fract(p)-.5;
 float q=rnd(r);
 if(q<density)return 0.;
 float l=length(v+vec2(rnd(r+61.),rnd(r-8.))*.58-.29);
 return (1.-smoothstep(.002,.092,l))*(.32+.68*rnd(r-74.));
}
void main(){
 float a=lens.x+(coord.x-.5)*lens.y;
 float offset=(coord.y-lens.w)/aperture;
 // Invert the same quadratic used below the centre of a tilted lens.
 float e;
 if(offset<-.2174){
  float span=max(.01,1.569+lens.z-.34);
  float lower=.2174+span*(.453+.29*span);
  float k=.29+max(0.,(lens.w+.056)/aperture-lower)/(span*span);
  e=lens.z-.34-(sqrt(.453*.453+4.*k*(-offset-.2174))-.453)/(2.*k);
 }else e=lens.z+(offset>.30?.58+(offset-.30)*2.73:tan(offset/.313)/2.45);
 // On narrow phones the very top of the image can pass the zenith.
 // Limit the arc so the opposite horizon cannot repeat in the sky.
 if(e>1.5707963)e=1.5707963+1.08*(1.-exp((1.5707963-e)/1.08));
 vec3 ray=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));
 float altitude=max(.002,ray.y);
 vec3 rim=haze(ray);
 vec3 zenith=mix(vec3(.009,.019,.054),vec3(.075,.208,.347),day);
 zenith=mix(zenith,vec3(.265,.037,.027),day*heat);
 vec3 c=mix(zenith,rim,exp(-altitude*(3.2-heat)));
 float fade=(1.-smoothstep(.14,.68,day))*stars;
 if(fade>.001){
  vec2 sph=vec2(atan(ray.x,ray.z),e);
  vec2 p=vec2(sph.x/6.2831853,sph.y*.158);
  float f=detail(ray.xy*6.+ray.z*11.+phase);
  float path=abs(dot(ray,vec3(.342,.623,.463))-.41+(f-.5)*.31);
  float milky=exp(-path*7.1)*pow(f,1.85);
  float mist=grain(ray.xy*900.)*.22+grain(ray.yz*81.)*.36;
  c+=vec3(.46,.61,.825)*milky*mist*fade;
  c+=vec3(.87,.91,1.)*fade*(specks(p*526.,.91)*.55+specks(p*1201.,.975)*.73+specks(p*234.,.975))*(.5+2.7*milky);
 }
 // Cloud layers are anchored to the viewing direction, not the display.
 vec2 cloudRay=ray.xz/(.14+altitude);
 vec2 q=cloudRay*vec2(2.4,6.8)+vec2(phase,time*.038);
 float wisps=detail(q*1.17+detail(q*.42)*1.58);
 float clouds=smoothstep(.43,.75,wisps)*(.32+.68*detail(q*4.7));
 float veil=detail(q*vec2(.59,2.13)+73.);
 float coverage=sat(.31+day*.95-ice*.33-heat*.21);
 float mistiness=clouds*coverage*(.66+.34*(1.-altitude))*(1.-smoothstep(.9,1.,altitude));
 vec3 shade=mix(zenith*.99,rim,.14+veil*.59);
 shade+=vec3(.23,.24,.218)*smoothstep(.485,.71,wisps)*day;
 c=mix(c,shade,mistiness);
 c+=vec3(.14,.092,.056)*day*heat*(veil-.32);
 for(int i=0;i<3;i++){
  vec3 sun=skySun[i];
  if(sun.z<=.0)continue;
  vec2 u=(coord-sun.xy)*vec2(screen.x/screen.y,1.);
  float dist=length(u),rd=sun.z;
  float r=dist/rd;
  vec3 tint=starTint[i];
  float strength=emission[i];
  float halo=.68*exp(-1.98*r)+.41*exp(-dist*7.3)+.39*exp(-dist*22.);
  float radial=atan(u.y,u.x);
  float corona=detail(vec2(cos(radial),sin(radial))*29.+r*1.67+time*.038);
  c+=tint*halo*strength*(.17+glow*.69)*(1.-.54*mistiness);
  c+=tint*strength*glow*exp(-abs(r-1.)*3.5)*(.2+.62*corona);
  if(r<1.03){
   vec2 p=u/rd;
   float mu=sqrt(max(0.,1.-r*r));
   vec2 s=p*10.+vec2(mu*2.38,time*.025);
   float eddy=detail(s+grain(p*26.)*.93);
   float plasma=detail(s*7.+eddy*5.1);
   float spots=smoothstep(.62,.81,eddy*.68+plasma*.32);
   float tex=(eddy*.41+.79*plasma-.60)*.91-spots*.57;
   vec3 disk=mix(tint*vec3(1.21,.85,.63),vec3(1.14,1.01,.84),pow(mu,.59));
   disk+=tex*vec3(.28,.49,.71);
   disk+=.23*(1.-smoothstep(.013,.06,rd));
   float edge=1.5/(screen.y*rd);
   c=mix(c,disk,1.-smoothstep(1.-edge,1.+edge,r));
  }
 }
 c*=1.-.088*mistiness;
 gl_FragColor=vec4(grade(c),1.);
}`;

const projection=`
uniform vec3 eye;
uniform vec4 lens;
uniform float aperture,heat,time;
varying float facing;
vec4 projectLocal(vec3 d){
 float len=length(d),pr=max(.001,length(d.xz));
 vec2 forward=vec2(sin(lens.x),-cos(lens.x));
 facing=dot(d.xz,forward)/pr;
 float da=atan(dot(d.xz,vec2(-forward.y,forward.x)),dot(d.xz,forward));
 float el=atan(d.y,pr);
 float delta=el-lens.z;
 float curve=delta>.58?.30+(delta-.58)/2.73:.313*atan(2.45*delta);
 if(delta<-.34){
  float under=-delta-.34;
  curve=-.2174-under*(.453+.29*under);
  float floorDistance=max(.01,1.569+lens.z-.34);
  float lower=.2174+floorDistance*(.453+.29*floorDistance);
  curve-=under*under*max(0.,(lens.w+.056)/aperture-lower)/(floorDistance*floorDistance);
 }
 float y=lens.w+aperture*curve;
 float mirage=heat*smoothstep(100.,580.,len)*(1.-smoothstep(.18,.38,el));
 y+=.00145*mirage*sin(el*237.+time*110.+da*30.);
 return vec4(2.*da/lens.y,2.*y-1.,1.-.36/max(.01,len),1.)*max(.01,len);
}`;
export const landVertex=projection+`
attribute vec2 surface;
varying vec2 material;
varying vec3 wp,norm;
void main(){
 wp=position;norm=normal;material=surface;
 gl_Position=projectLocal(position-eye);
}`;

// The wind field is a repeating volume in world space. Time comes from
// the archive frame, so a paused or revisited landscape remains identical.
export const windVertex=projection+`
uniform float phase,ice,day;
uniform vec2 screen;
varying vec4 pigment;
void main(){
 vec3 drift=mix(vec3(57.,3.,11.),vec3(24.,-26.,5.),ice);
 vec3 d=(fract(position+(drift*time-eye+phase)/36.)-.5)*36.;
 d.y*=.62;
 d.y+=.54*sin(d.x*.38+position.z*15.+time*9.);
 float r=length(d);
 float fade=(1.-smoothstep(11.,18.,r))*smoothstep(.6,3.,r);
 float frost=smoothstep(.32,.87,ice);
 float dust=smoothstep(.28,.93,heat);
 float alpha=(.31*frost+.19*dust)*fade*(.24+.76*position.y);
 pigment=vec4(mix(vec3(1.,.69,.32),vec3(.84,.95,1.),frost)*(.73+.27*day),alpha);
 gl_Position=projectLocal(d);
 gl_PointSize=clamp(screen.y*(.014+position.z*.027)/max(r,1.),1.,7.);
}`;
export const windFragment=`
varying float facing;
varying vec4 pigment;
void main(){
 if(facing<-.15)discard;
 vec2 u=gl_PointCoord-.5;
 float intensity=1.-smoothstep(.02,.25,dot(u,u));
 gl_FragColor=vec4(pigment.rgb,pigment.a*intensity);
}`;

export const landFragment=common+`
uniform mat4 sunMatrix[4];
uniform sampler2D shadows;
uniform float texel;
uniform int primary;
uniform vec2 village;
varying vec2 material;
varying vec3 wp,norm;
varying float facing;
float occult(int idx,vec3 p,vec3 n,float scale){
 vec4 clip=sunMatrix[idx]*vec4(p+n*scale,1.);
 vec3 q=clip.xyz*.5+.5;
 if(any(greaterThan(abs(q-.5),vec3(.493))))return 1.;
 vec2 pos=q.xy*.5+vec2(float(idx%2),float(idx/2))*.5;
 float z=q.z-scale*.0008;
 vec2 offset=vec2(texel*.67,0.);
 vec4 lit=vec4(texture2D(shadows,pos+offset.xy).r,texture2D(shadows,pos+offset.yx).r,
    texture2D(shadows,pos-offset.xy).r,texture2D(shadows,pos-offset.yx).r);
 return dot(step(vec4(z),lit),vec4(.25));
}
vec3 ground(vec3 p,inout vec3 n,float r,out float ao){
 float steep=1.-sat(n.y);
 vec2 u=p.xz+vec2(.49,.18)*p.y;
 float coarse=detail(u*.27+phase);
 float fine=detail(u*3.64);
 float rough=grain(u*19.);
 float height=p.y*.17+coarse*1.46;
 float graininess=grain(vec2(dot(u,vec2(.34,.58)),height)*2.48);
 float stratum=sin(height*3.75+p.x*.056-p.z*.089+coarse*3.+fine*1.65);
 float groove=pow(abs(stratum),9.);
 vec3 strata=mix(vec3(.234,.208,.202),vec3(.592,.473,.351),coarse);
 strata=mix(strata,vec3(.38,.303,.278),heat*.41);
 strata*=.65+fine*.57+graininess*.27-.16*groove;
 strata*=.87+.33*rough;
 // Split slabs and narrow salt-filled seams inside the impact basin.
 float slab=abs(detail(u*.54+fine*.29)-.49);
 float seam=texture2D(grains,u*.051+vec2(coarse,fine)*.008).a;
 float plate=(1.-smoothstep(.018,.214,seam))*(.42+.58*heat);
 float cracks=max(plate,1.-smoothstep(.0,.024,slab))*(1.-smoothstep(14.,65.,r));
 vec3 silt=mix(vec3(.297,.24,.208),vec3(.716,.577,.424),fine*.48+coarse*.52);
 silt*=.74+.42*rough;
 float salt=1.-smoothstep(-21.,-18.,p.y);
 silt+=salt*vec3(.12,.142,.15);
 float slope=sat(4.2*steep+.32*coarse);
 vec3 albedo=mix(silt,strata,slope);
 float cover=sat(ice*1.18+smoothstep(130.,890.,p.y)*(.73-.68*heat)+coarse*.38-.26);
 float frost=smoothstep(.16,.58,cover-steep*.72+fine*.22-.089);
 vec3 snow=vec3(.79,.875,.938)*(.82+.37*fine);
 albedo=mix(albedo,snow,frost);
 ao=.65+.35*coarse-.19*groove-.47*cracks*(1.-frost*.77);
 ao=mix(ao,1.,frost*.53);
 n=normalize(n+vec3(rough-.5,0.,grain(u*8.+45.)-.5)*(.43-.29*frost));
 float ridge=texture2D(grains,(p.xz+vec2(.65,-.65)*p.y)*.0031).b;
 float distMix=smoothstep(250.,1200.,r);
 albedo=mix(albedo,albedo*(.49+.69*ridge),distMix*.98);
 albedo*=.88+.12*grain(u*22.);
 return albedo;
}
void main(){
 if(facing<-.15)discard;
 vec3 v=wp-eye;
 float r=length(v);
 vec3 ray=v/r;
 vec3 n=normalize(norm);
 int id=int(material.x+.5);
 float metal=0.,occ=1.,spec=.065;
 vec3 tint,add=vec3(0.);
 float warm=lit*mix(1.72,1.,day);
 if(id==0||id==9){
  tint=ground(wp,n,r,occ)*material.y;
  if(id==9)tint*=.69;
  if(id==0&&r<23.){
   occ*=mix(.44,1.,smoothstep(5.,6.24,length(wp.xz)));
  }
 }else{
  float oxide=detail((wp.xy+wp.zy*vec2(.75,-.45))*3.4);
  float scratches=grain(wp.xz*60.+wp.y);
  tint=vec3(.428,.39,.343);
  if(id==2||id==7){metal=.65;tint=vec3(.216,.246,.264);}
  if(id==3){metal=1.;tint=vec3(.853,.56,.23);}
  if(id==4){metal=.4;tint=vec3(.095,.118,.134);}
  if(id==8){metal=.56;tint=vec3(.638,.612,.52);}
  if(id==10){
   metal=.17;tint=vec3(.284,.276,.247);
   float a=atan(wp.z,wp.x)/6.2831853;
   float joints=abs(fract(a*24.)-.5);
   tint*=.71+smoothstep(.0,.027,joints)*.28;
  }
  tint*=material.y*(.73+.36*oxide+.178*scratches);
  if(id==5)add=vec3(1.,.525,.196)*warm*1.71;
  if(id==6)add=vec3(.51,.92,1.)*warm;
  if(id==11)add=vec3(.51,.92,1.)*.81;
  if(id==7){
   vec2 panel=vec2(dot(wp.xz,vec2(.95,.81))*1.52,wp.y*.826);
   float windows=smoothstep(.12,.21,fract(panel.y))*(1.-smoothstep(.5,.63,fract(panel.y)));
   windows*=smoothstep(.11,.27,fract(panel.x))*(1.-smoothstep(.71,.96,fract(panel.x)));
   float rand=rnd(floor(panel));
   add+=mix(vec3(1.,.55,.204),vec3(.68,.955,1.),step(.935,rand))*warm*(.02+.45*step(.47,rand)+.71*step(.86,rand))*windows*1.67;
  }
  float cap=smoothstep(.49,.96,n.y*.75+oxide*.5)*ice;
  if(id!=10&&id!=3)tint=mix(tint,vec3(.82,.903,.97),cap*.85);
  if(id!=10&&id!=5&&id!=6&&id!=11)tint=mix(tint,vec3(.6,.69,.74),smoothstep(.26,.86,ice*oxide-.055*(wp.y+15.))*.7);
  if(id>=5&&id<=6)tint*=.37;
  spec+=metal*.55;
 }
 vec3 fill=mix(vec3(.124,.19,.302),vec3(.339,.416,.508),day);
 fill=mix(fill,vec3(.425,.197,.163),heat*.84*day);
 float ambient=.58+.42*n.y;
 vec3 c=tint*fill*ambient*occ;
 float farField=smoothstep(170.,1400.,r);
 for(int i=0;i<3;i++){
  float power=contribution[i];
  if(power<=.00001)continue;
  vec3 l=lightDir[i];
  float light=sat(dot(n,l));
  if(light<=0.)continue;
  float vis=1.;
  if(r<257.){
   if(i==primary&&r<34.&&length(wp.xz)<15.)vis=occult(3,wp,n,.045);
   else vis=occult(i,wp,n,.35);
  }
  float sparkle=pow(sat(dot(n,normalize(l-ray))),12.+metal*32.);
  c+=vis*power*starTint[i]*light*(tint*(.94+.22*occ)+spec*sparkle);
 }
 float depth=length(wp.xz-village);
 float reliefLight=sat(dot(n,normalize(vec3(-.53,.27,-.84))));
 c+=vec3(.067,.11,.17)*tint*reliefLight*(1.-day);
 c*=1.-.29*smoothstep(245.,590.,r);
 if(id==0||id==9)c*=1.-.25*(1.-smoothstep(10.,220.,r));
 if(id==0)c+=vec3(.33,.26,.1)*warm*exp(-depth*.149);

 float spill=exp(-.00043*depth*depth);
 c+=vec3(.38,.178,.048)*warm*spill*(.4+sat(n.y)*.73);
 float street=exp(-abs(depth-43.)*.096)*exp(-abs(wp.y+17.)*.152);
 c+=vec3(.163,.092,.026)*warm*street*(1.-day);
 c+=add;
 // Valley inversions, distance haze and light scattered in drifting dust.
 float layer=detail(wp.xz*.008+vec2(time*.014,0.));
 float fog=1.-exp(-r*(.00036+.00018*heat+.00007*ice));
 float inversion=1.-smoothstep(-40.,120.,wp.y-63.*layer);
 fog+=.36*smoothstep(37.,485.,r)*inversion*(layer+.49);
 fog+=.089*smoothstep(98.,640.,r)*(.5+layer);
 fog*=.93-.31*smoothstep(200.,1300.,wp.y);
 vec3 airborne=haze(ray)*(.82+.24*layer);
 c=mix(c,airborne,sat(fog)*.93);
 c+=vec3(.06,.024,.004)*heat*day*layer;
 gl_FragColor=vec4(grade(c),1.);
}`;
