// The station uses a cylindrical panorama with a compressed vertical angle.
// The projection and inverse below also position the stellar discs and labels.
const common=`
uniform vec3 skySun[3],lightDir[3],starTint[3];
uniform vec3 eye;
uniform vec4 lens;
uniform float aperture,overhead,principalX;
uniform vec2 screen;
uniform sampler2D grains;
uniform float day,heat,ice,lit,time,stars,glow,phase,terrain,shutters,damage,work;
uniform float street,tradition,platformLight;
uniform vec4 entry;
uniform vec4 weather; // blowing dust, snow, vapour, exposed seabed
uniform float glacier,scorch;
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
 if(terrain==1.)twilight=mix(twilight,vec3(.49,.776,.88),day*.77);
 if(terrain==2.)twilight=mix(twilight,vec3(.989,.644,.412),day*.67);
 if(terrain==3.)twilight=mix(twilight,vec3(.492,.731,.911),day*.89);
 vec3 dust=mix(twilight,vec3(.994,.411,.172),heat*(.21+.79*day));
 dust=mix(dust,vec3(.543,.725,.85),ice*.42*day);
 dust=mix(dust,vec3(.65,.79,.89)*(.41+day*.68),.75*weather.y);
 dust=mix(dust,vec3(.97,.633,.38)*(.39+day*.62),.35*weather.x);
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
 if(overhead>0.){
  // The overhead camera has a rectilinear lens, including sky and water.
  vec2 forward=vec2(sin(lens.x),-cos(lens.x));
  vec2 horiz=forward*(cos(lens.z)-offset*sin(lens.z))
     +vec2(-forward.y,forward.x)*(coord.x-principalX)*lens.y;
  ray=normalize(vec3(horiz.x,sin(lens.z)+offset*cos(lens.z),horiz.y));
  e=asin(ray.y);a=atan(ray.x,-ray.z);
 }
 float altitude=max(.002,ray.y);
 vec3 rim=haze(ray);
 vec3 zenith=mix(vec3(.009,.019,.054),vec3(.075,.208,.347),day);
 zenith=mix(zenith,vec3(.265,.037,.027),day*heat);
 if(terrain==1.)zenith=mix(zenith,vec3(.031,.244,.512),day*(1.-heat));
 vec3 c=mix(zenith,rim,exp(-altitude*(3.2-heat)));
 if(terrain==3.&&day<.61){
  float curtain=detail(vec2(ray.x*3.+ray.z*1.7,ray.y+time*.051)+phase);
  float line=ray.y-.36-.21*sin(a*2.+phase+curtain*2.)-.14*(curtain-.5);
  float streak=detail(vec2(a*28.+phase,ray.y*.6-time*.03));
  c+=mix(vec3(.087,.741,.645),vec3(.52,.25,.9),smoothstep(-.02,.21,line))
    *(1.-smoothstep(.12,.61,day))*exp(-abs(line)*7.)*smoothstep(-.09,0.,line)*(.13+.78*streak);
 }
 float fade=(1.-smoothstep(.14,.68,day))*stars*(1.-weather.y*.9-weather.x*.62);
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
 float front=weather.x*.54+weather.y*.87+weather.z*.31;
 c=mix(c,rim*(.76+.43*veil),front*(1.-smoothstep(.18,.86,altitude)*.6));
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
uniform float aperture,heat,time,overhead,principalX;
varying float facing;
vec4 projectLocal(vec3 d){
 float len=length(d),pr=max(.001,length(d.xz));
 vec2 forward=vec2(sin(lens.x),-cos(lens.x));
 if(overhead>0.){
  float along=dot(d.xz,forward);
  float depth=along*cos(lens.z)+d.y*sin(lens.z);
  float y=d.y*cos(lens.z)-along*sin(lens.z);
  float x=dot(d.xz,vec2(-forward.y,forward.x));
  facing=1.;
  return vec4(2.*x/lens.y+(2.*principalX-1.)*depth,2.*aperture*y+(2.*lens.w-1.)*depth,depth-.36,depth);
 }
 facing=dot(d.xz,forward)/pr;
 // Clip the back seam before interpolation instead of sending triangles
 // spanning the entire display to an expensive fragment shader.
 if(facing<-.42)return vec4(sign(dot(d.xz,vec2(-forward.y,forward.x)))*3.,-3.,3.,1.);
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
// Only blocks tagged by the settlement builder participate in the fall.
// Camera, depth and reflected passes all use the same rigid transformation.
const structural=`
attribute vec4 foundation;
attribute vec3 assembly;
#ifdef USE_INSTANCING
attribute float joint;
attribute vec3 stride;
void hinge(inout vec3 p,inout vec3 n,float y,float angle){
 float c=cos(angle),s=sin(angle);
 mat2 turn=mat2(c,s,-s,c);
 p.yz=turn*(p.yz-vec2(y,0.))+vec2(y,0.);
 n.yz=turn*n.yz;
}
void gait(inout vec3 p,inout vec3 n){
 float phase=stride.x,drive=sin(phase)*sign(joint);
 if(abs(joint)==1.){
  float flex=max(0.,cos(phase)*sign(joint));
  if(p.y<.45)hinge(p,n,.48,.55*flex*stride.y);
  hinge(p,n,.9,(-.37*drive-.22*flex)*stride.y);
 }else if(abs(joint)==2.)hinge(p,n,1.32,.38*drive*stride.y);
 p.y-=.048*sin(phase)*sin(phase)*stride.y;
}
#endif
uniform float damage,shutters,work,glacier;
uniform vec4 weather,deposits[4];
attribute vec2 surface;
bool settle(inout vec3 p,inout vec3 n){
 if(surface.x==13.)p.y-=3.72*(1.-shutters);
 if(surface.x==12.){
  if(glacier<.01)return false;
  p.y-=38.*(1.-glacier);
 }
 if(surface.x==0.&&(weather.y>0.||deposits[0].w>0.)){
  float drift=.5+.24*sin(p.x*.137+p.z*.09+1.36*sin(p.z*.14))+.21*cos(p.z*.28+p.x*.046);
  float cover=weather.y*(2.2+4.1*drift);
  for(int i=0;i<4;i++){
   vec4 site=deposits[i];if(site.w<=0.)break;
   vec2 delta=(p.xz-site.xy)/site.w;
   float berm=1.-smoothstep(.23,1.,dot(delta,delta));
   cover+=site.z*berm*(1.1+4.2*drift+delta.x*1.65);
   n=normalize(n-vec3(.16*cos(p.x*.137+p.z*.09),0.,-.25*sin(p.z*.28+p.x*.046))*berm*site.z);
  }
  p.y+=cover*smoothstep(12.,52.,length(p.xz));
 }
 if(assembly.z!=0.){
  float t=smoothstep(assembly.x,assembly.y,work);
  if(assembly.z<0.)t=1.-t;
  if(t<=0.)return false;
  p.y-=abs(assembly.z)*(1.-t);
 }
 if(damage<=0.||foundation.z==0.||foundation.w==0.)return true;
 float t=clamp((damage-foundation.z)/.245,0.,1.);
 if(foundation.w<0.){
  if(t<=.22)return false;
  p.y-=4.5*(1.-smoothstep(.22,.9,t));
  return true;
 }
 if(t>=1.)return false;
 vec3 root=vec3(foundation.x,-18.15,foundation.y);
 vec3 d=p-root;
 // Rotate around the foot of each building. Sink the remains into the
 // rubble as the impact finishes, keeping wide causeways close to grade.
 float theta=foundation.z*371.;
 vec3 axis=vec3(cos(theta),0.,sin(theta));
 float angle=t*t*(foundation.w>1.5?.011:.98);
 float sn=sin(angle),cs=cos(angle);
 p=root+d*cs+cross(axis,d)*sn+axis*dot(axis,d)*(1.-cs);
 n=n*cs+cross(axis,n)*sn+axis*dot(axis,n)*(1.-cs);
 p.y-=smoothstep(.46,1.,t)*(max(d.y,0.)+6.);
 return true;
}`;
export const depthVertex=structural+`
void main(){
 vec3 v=position,n=normal;
 mat4 world=modelMatrix;
 #ifdef USE_INSTANCING
  gait(v,n);world*=instanceMatrix;
 #endif
 vec3 p=(world*vec4(v,1.)).xyz;
 gl_Position=settle(p,n)?projectionMatrix*viewMatrix*vec4(p,1.):vec4(0.,0.,2.,1.);
}`;
export const landVertex=projection+structural+`
varying vec2 material;
varying vec3 wp,norm;
uniform float waterLine;
void main(){
 #ifdef USE_INSTANCING
  mat4 objectWorld=modelMatrix*instanceMatrix;
 #else
  mat4 objectWorld=modelMatrix;
 #endif
 vec3 v=position,n=normal;material=surface;
 #ifdef USE_INSTANCING
  gait(v,n);if(surface.x==18.)material.y=stride.z;
 #endif
 wp=(objectWorld*vec4(v,1.)).xyz;norm=mat3(objectWorld)*n;
 if(!settle(wp,norm)){gl_Position=vec4(0.,0.,2.,1.);return;}
 vec3 ray=wp-eye;
 #ifdef MIRROR
  ray.y=2.*waterLine-wp.y-eye.y;
 #endif
 gl_Position=projectLocal(ray);
}`;
export const mirrorFragment=common+`
uniform float waterLine;
varying vec2 material;
varying vec3 wp,norm;
varying float facing;
void main(){
 if(facing<-.15||wp.y<waterLine)discard;
 vec3 n=normalize(norm),light=vec3(.12,.17,.21)*(.71+day);
 for(int i=0;i<3;i++)light+=starTint[i]*max(0.,dot(n,lightDir[i]))*contribution[i];
 vec3 c=mix(vec3(.51,.59,.61),vec3(.48,.39,.28),step(1.,material.x))*light;
 if(material.x==5.||material.x==7.)c+=vec3(1.,.48,.11)*lit;
 if(material.x==14.)c=vec3(.12,.55,.76)*(.31+lit);
 if(material.x==6.)c+=vec3(.3,.9,1.)*lit;
 if(material.x==3.)c+=vec3(.55,.31,.12)*day;
 c=mix(c,haze(normalize(wp-eye)),smoothstep(160.,2450.,length(wp-eye))*.81);
 gl_FragColor=vec4(c,1.);
}`;

// The clock belongs to the observation. Scrubbing in either direction
// reconstructs the same puffs without a particle simulation to rewind.
export const plumeVertex=projection+`
attribute vec3 source;
uniform float damage,ice,day;
uniform vec2 screen,village;
varying vec4 pigment;
varying vec2 cloud;
void main(){
 vec3 p;
 float age,radius,amount;
 vec3 color;
 if(damage>0.){
  age=(damage-source.y-.101-.073*position.z)/.294;
  if(age<=0.||age>=1.){gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=1.;return;}
  vec2 spread=(position.xy-.5)*(3.+age*11.);
  p=vec3(source.x,-15.7,source.z);
  p.xz+=spread+vec2(8.,2.)*age*age;
  p.y+=age*(6.+19.*position.z);
  color=mix(vec3(.235,.169,.135),vec3(.997,.582,.307),position.y*.84+.14*heat);
  color=mix(color,vec3(.754,.854,.912),ice);
  amount=.39*smoothstep(0.,.13,age)*(1.-smoothstep(.16,1.,age))*(1.-smoothstep(.92,1.,damage));
  radius=4.+age*15.+4.*position.z;
 }else{
  age=fract(position.z+time*5.1);
  vec2 side=normalize(vec2(-village.y,village.x));
  vec2 vent=village+side*(position.x<.5?-30.:30.);
  vent+=(position.xy-.5)*(.87+age*4.)+vec2(8.,3.)*age*age;
  p=vec3(vent.x,2.16+age*(11.+position.y*5.),vent.y);
  radius=1.7+age*7.;
  amount=(.12+.06*ice)*smoothstep(.0,.14,age)*(1.-smoothstep(.1,.99,age));
  color=vec3(.779,.867,.948);
 }
 cloud=position.xy+age*vec2(.045,.018);
 pigment=vec4(color*(.46+.6*day),amount);
 vec3 ray=p-eye;
 gl_Position=projectLocal(ray);
 gl_PointSize=clamp(screen.y*aperture*radius/max(1.,length(ray)),1.,98.);
}`;
export const plumeFragment=`
varying float facing;
varying vec4 pigment;
varying vec2 cloud;
uniform sampler2D grains;
void main(){
 if(facing<-.15)discard;
 vec2 d=gl_PointCoord-.5;
 float k=texture2D(grains,cloud+d*.079).g;
 float fade=1.-smoothstep(.016,.25,dot(d,d));
 gl_FragColor=vec4(pigment.rgb*(.8+.5*k),pigment.a*fade*smoothstep(.15,.77,k));
}`;

// The wind field is a repeating volume in world space. Time comes from
// the archive frame, so a paused or revisited landscape remains identical.
export const windVertex=projection+`
uniform float phase,ice,day,waterLine;
uniform vec4 weather;
uniform vec2 screen,village;
varying vec4 pigment;
varying vec2 streak;
void main(){
 float gust=weather.x+weather.y;
 if(weather.z>0.&&position.z<.15){
  // Billows rise just above the receding bay, not at the camera.
  float age=fract(position.x*13.+time*6.1);
  vec2 origin=village+(position.xy-.5)*284.;
  vec3 p=vec3(origin.x+age*14.,waterLine+age*13.,origin.y+age*3.);
  vec3 d=p-eye;
  gl_Position=projectLocal(d);
  gl_PointSize=clamp(screen.y*aperture*(12.+age*27.)/max(1.,length(d)),1.,146.);
  streak=vec2(0.);
  pigment=vec4(vec3(.93,.96,.99)*(.5+.51*day),weather.z*.29*sin(age*3.14159));
  return;
 }
 vec3 drift=mix(vec3(57.,3.,11.),vec3(24.,-26.,5.),ice);
 drift.x+=85.*gust;
 vec3 d=(fract(position+(drift*time-eye+phase)/36.)-.5)*36.;
 d.y*=.62;
 d.y+=.54*sin(d.x*.38+position.z*15.+time*9.);
 float r=length(d);
 float fade=(1.-smoothstep(11.,18.,r))*smoothstep(.6,3.,r);
 float frost=smoothstep(.32,.87,ice);
 float alpha=(.25*frost+.34*gust)*fade*(.34+.66*position.y);
 pigment=vec4(mix(vec3(1.,.69,.32),vec3(.84,.95,1.),frost)*(.73+.27*day),alpha);
 gl_Position=projectLocal(d);
 streak=vec2(gust,cos(lens.x)*(.57*ice+.16)+sin(lens.x)*overhead*.83);
 gl_PointSize=clamp(screen.y*(.015+position.z*.026+.087*gust)/max(r,1.),1.,7.+gust*14.);
}`;
export const windFragment=`
varying float facing;
varying vec4 pigment;
varying vec2 streak;
void main(){
 if(facing<-.15)discard;
 vec2 u=gl_PointCoord-.5;
 u.y=(u.y+streak.y*u.x)*(1.+streak.x*3.5);
 float intensity=1.-smoothstep(.02,.25,dot(u,u));
 gl_FragColor=vec4(pigment.rgb,pigment.a*intensity);
}`;

export const landFragment=common+`
uniform mat4 sunMatrix[4];
uniform sampler2D shadows;
uniform float texel;
uniform int primary;
uniform vec2 village;
uniform sampler2D reflection,contacts,directory;
uniform int population;
uniform vec3 cart;
uniform vec2 feet[14];
uniform vec4 deposits[4];
uniform float waterLine;
vec3 tide(vec3 p,vec3 ray){
 vec2 q=p.xz*vec2(.165,.247)+time*vec2(4.,1.);
 float chop=detail(q+detail(q*.37)),ripple=detail(q*vec2(2.6,6.1)+time*3.);
 vec3 n=normalize(vec3((chop-.5)*.126,1.,(ripple-.5)*.17));
 vec3 look=reflect(ray,n);
 vec2 drift=vec2(chop-.5,ripple-.5)*vec2(.009,.038);
 vec4 sampleLight=texture2D(reflection,gl_FragCoord.xy/screen+drift);
 vec3 horizon=haze(look);
 vec3 sky=mix(horizon,vec3(.16,.56,.85)*(.19+.86*day),sat(look.y*1.76));
 vec3 env=mix(sky,sampleLight.rgb,sampleLight.a);
 float fresnel=pow(1.-sat(-dot(n,ray)),3.1);
 vec3 c=mix(vec3(.025,.282,.311),vec3(.08,.613,.638),chop)*(.14+.87*day);
 c=mix(c,env,.29+.61*fresnel);
 for(int i=0;i<3;i++){
  float alignment=sat(dot(look,lightDir[i]));
  c+=starTint[i]*emission[i]*(.43*pow(alignment,36.)+1.62*pow(alignment,690.));
 }
 return c;
}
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
 float nearField=1.-smoothstep(12.,64.,r);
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
 float cracks=max(plate,1.-smoothstep(.0,.024,slab))*nearField;
 vec3 silt=mix(vec3(.297,.24,.208),vec3(.716,.577,.424),fine*.48+coarse*.52);
 silt*=.74+.42*rough;
 float salt=1.-smoothstep(-21.,-18.,p.y);
 silt+=salt*vec3(.12,.142,.15);
 float slope=sat(4.2*steep+.32*coarse);
 vec3 albedo=mix(silt,strata,slope);
 if(terrain==0.){
  float valley=smoothstep(222.,390.,length(p.xz))*(1.-smoothstep(894.,1580.,length(p.xz)));
  float cut=p.y+.02*p.z+.61*coarse+.2*rough;
  float stratification=.48+.19*sin(cut*.86)+.12*sin(cut*1.21)+.21*sin(cut*.214);
  vec3 scarp=mix(vec3(.166,.155,.153),vec3(.681,.537,.462),stratification);
  albedo=mix(albedo,scarp*(.72+.56*coarse),valley*sat(steep*2.9));
  float bed=1.-smoothstep(-23.7,-20.2,p.y);
  albedo=mix(albedo,vec3(.63,.522,.389)*(.59+.64*coarse+.21*fine),bed);
 }
 if(terrain==2.){
  float cut=p.y+.028*p.x+coarse*4.+7.*detail(u*.064);
  float bands=.42+.23*sin(.42*cut)+.21*sin(.166*cut+coarse)+.12*sin(1.6*cut);
  vec3 rock=mix(vec3(.46,.182,.095),vec3(.98,.64,.365),bands*.85+fine*.15);
  albedo=mix(albedo,rock*(.74+.33*fine),.82);
 }
 if(terrain==1.){
  albedo=mix(albedo,vec3(.746,.636,.48)*(.75+fine*.4),.41);
  // Residue follows the elevation contours of the seabed.
  float low=1.-smoothstep(-18.55,-17.94,p.y);
  float saltLine=abs(fract((-p.y-.12*coarse)*1.72)-.5);
  float crust=1.-smoothstep(.025,.17,saltLine);
  vec3 flats=mix(vec3(.69,.487,.301),vec3(1.,.952,.787),.17+.39*coarse+.48*crust);
  float fissure=texture2D(grains,u*.014+coarse*.002).a;
  flats*=.63+.39*fine+.22*smoothstep(.04,.43,fissure);
  albedo=mix(albedo,flats,smoothstep(.03,.34,weather.w)*low);
 }
 // Ice advances from sheltered hollows out across the exposed plain.
 float pockets=detail(p.xz*.014+phase);
 float cover=sat(ice*1.23+smoothstep(130.,890.,p.y)*(.73-.68*heat)+coarse*.38-.29+(pockets-.5)*1.54);
 float frost=smoothstep(.16,.58,cover-steep*.72+fine*.22-.089);
 vec3 snow=vec3(.79,.875,.938)*(.82+.37*fine);
 if(terrain==3.)snow=mix(vec3(.148,.406,.571),vec3(.814,.94,1.),sat(.29+coarse-.79*steep+.42*fine));
 if(terrain==3.)frost=max(frost*glacier,smoothstep(.25,.82,glacier+.83*(pockets-.5)+.36*(coarse-.5)));
 albedo=mix(albedo,snow,frost);
 if(terrain==3.){
  float melt=4.*glacier*(1.-glacier);
  float pool=1.-smoothstep(-19.6,-18.5,p.y+.4*coarse);
  vec3 water=mix(vec3(.03,.303,.392),vec3(.21,.79,.845),pockets);
  albedo=mix(albedo,water,melt*pool*(.73+.23*fine));
  float edge=texture2D(grains,p.xz*.0023+coarse*.0017).a;
  albedo*=1.-.38*glacier*(1.-smoothstep(.035,.22,edge));
 }
 if(weather.y>.01){
  float sheet=sin(p.x*.21+p.z*1.43+coarse*3.);
  albedo=mix(albedo,vec3(.863,.924,1.)*(.96+.04*sheet),weather.y*.81);
 }
 if(deposits[0].w>0.){
  for(int i=0;i<4;i++){
   vec4 site=deposits[i];if(site.w<=0.)break;
   vec2 delta=(p.xz-site.xy)/site.w;
   float dune=site.z*(1.-smoothstep(.31,1.13,dot(delta,delta)));
   float ripple=sin(.59*p.x+2.74*p.z+coarse*1.37+2.*sin(p.x*.136));
   vec3 loess=vec3(.748,.593,.42)*(.67+.45*fine+.09*ripple+.11*rough);
   albedo=mix(albedo,loess,dune*(1.-frost*.71));
  }
 }
 ao=.65+.35*coarse-.19*groove-.47*cracks*(1.-frost*.77);
 ao=mix(ao,1.,frost*.53);
 n=normalize(n+vec3(rough-.5,0.,grain(u*8.+45.)-.5)*(.43-.29*frost));
 float ridge=texture2D(grains,(p.xz+vec2(.65,-.65)*p.y)*.0031).b;
 float distMix=smoothstep(250.,1200.,r);
 albedo=mix(albedo,albedo*(.49+.69*ridge),distMix*.98);
 if(nearField>0.){
  // Fine sediment collects at the low edges of broken plates. Suppress
  // very high frequency grain as it leaves the photographic foreground.
  float face=texture2D(grains,(u+vec2(phase))*.026).b;
  float bedding=detail(vec2(.69*u.x-.73*u.y,.35*u.y+.39*u.x)*1.53);
  float ledge=smoothstep(.53,.68,face*.29+fine*.41+bedding*.47);
  float deposit=sat(.55*ledge+.44*bedding+.3*coarse);
  vec3 band=mix(vec3(.67,.62,.57),vec3(1.22,1.14,1.09),deposit);
  albedo*=mix(vec3(1.),band,nearField*(1.-frost));
  n=normalize(n+vec3((bedding-.5)*.49,0.,(face-.4)*.52)*nearField*(1.-frost));
  albedo*=1.-.35*cracks*(1.-frost);
 }
 return albedo;
}
void main(){
 if(facing<-.15)discard;
 vec3 v=wp-eye;
 float r=length(v);
 vec3 ray=v/r;
 vec3 n=normalize(norm);
 int id=int(material.x+.5);
 float contact=1.,metal=0.,occ=1.,spec=.065;
 vec3 tint,add=vec3(0.);
 float warm=lit*mix(2.16,1.08,day);
 if(terrain==0.&&id==0&&wp.y< -23.23&&heat<.34){
  float line=-23.23-28.*heat;
  if(wp.y<line){
   vec3 p=eye+ray*((line-eye.y)/min(-.0001,ray.y));
   vec2 uv=vec2(p.x*.37+time*1.24,p.z*.087-time*4.6);
   float ripple=detail(uv+detail(uv*.64));
   vec3 look=reflect(ray,normalize(vec3(.117*(ripple-.5),1.,.13*(detail(uv+53.)-.5))));
   float fresnel=pow(1.-abs(ray.y),2.);
   vec3 water=mix(vec3(.042,.288,.323),vec3(.114,.579,.599),ripple)*(.24+.84*day);
   water=mix(water,haze(look),.16+.43*fresnel);
   for(int i=0;i<3;i++)water+=starTint[i]*emission[i]*pow(sat(dot(look,lightDir[i])),132.);
   float bank=1.-smoothstep(0.,.82,line-wp.y);
   water+=vec3(.19,.19,.128)*bank*(.29+.7*day);
   water=mix(water,vec3(.756,.855,.942)*(.25+.77*day),smoothstep(.12,.85,ice+.3*ripple));
   gl_FragColor=vec4(grade(mix(water,haze(ray),smoothstep(123.,1220.,r)*.65)),1.);
   return;
  }
 }
 if(wp.y<waterLine&&terrain==1.){
  float depth=waterLine-wp.y;
  vec3 p=eye+ray*((waterLine-eye.y)/min(-.0001,ray.y));
  vec3 c=tide(p,ray);
  float surf=1.-smoothstep(.04,.34+.29*detail(p.xz*1.3+time),depth);
  c+=vec3(.26,.33,.35)*surf*(.37+.63*day);
  float floe=smoothstep(.37,.69,ice+detail(p.xz*.049)*.61-.39);
  float crack=texture2D(grains,p.xz*.0027+detail(p.xz*.062)*.0032).a;
  vec3 sheet=mix(vec3(.119,.38,.52),vec3(.77,.903,.978),smoothstep(.03,.24,crack));
  c=mix(c,sheet*(.16+.84*day),floe);
  gl_FragColor=vec4(grade(c),1.);return;
 }
 if(id==0||id==9){
  tint=ground(wp,n,r,occ)*material.y;
  if(scorch>.0&&r<710.){
   // Large fractured plates and a finer secondary network use fixed world
   // coordinates. Dark margins stay visible under all three light sources.
   vec2 uv=wp.xz+wp.y*.06;
   float rock=detail(uv*.046+phase),fracture=detail(uv*.39);
   vec2 warp=uv+vec2(rock,detail(uv*.072))*7.4+fracture*1.36;
   float edge=texture2D(grains,warp*.00145).a;
   float branch=texture2D(grains,warp*.0061).a;
   float fissure=min(edge,.092+branch*1.64);
   float extent=scorch*(1.-smoothstep(350.,710.,r));
   float crust=1.-smoothstep(.035,.46,fissure);
   tint=mix(tint,vec3(.081,.056,.044)*(.59+fracture),extent*(.31+.69*crust));
   float core=1.-smoothstep(.046,.158,fissure);
   add+=vec3(1.,.249,.039)*extent*(core*.93+crust*.19)*smoothstep(.27,.64,rock*.68+fracture*.32);
  }
  if(id==9){
   float seam=sin(wp.y*32.+.31*wp.x+wp.z*.52+detail(wp.xz)*1.8);
   tint*=vec3(.87,.842,.815)*(.9+.09*seam);
  }
  if(id==0&&r<23.){
   occ*=mix(.44,1.,smoothstep(5.,6.24,length(wp.xz)));
  }
 }else{
  float oxide=detail((wp.xy+wp.zy*vec2(.75,-.45))*3.4);
  float scratches=grain(wp.xz*60.+wp.y);
  tint=vec3(.428,.39,.343);
  if(id==2||id==7){metal=.65;tint=vec3(.216,.246,.264);}
  if(id==13){metal=.8;tint=mix(vec3(.19,.214,.23),vec3(.88,.48,.15),step(.82,fract(wp.y*1.37)));}
  if(id==3){metal=1.;tint=vec3(.853,.56,.23);}
  if(id==4){metal=.4;tint=vec3(.095,.118,.134);}
  if(id==8){metal=.56;tint=vec3(.638,.612,.52);}
  if(id==12){
   tint=mix(vec3(.064,.266,.443),vec3(.626,.917,1.),sat(n.y*.68+oxide*.77));
   tint=mix(tint,vec3(.31,.34,.39),heat);
   spec=.51;
  }
  if(id==14){
   vec3 back=reflect(ray,n);
   float rim=pow(1.-sat(-dot(ray,n)),2.2);
   float band=abs(fract(n.y*10.+.13)-.5);
   float ribs=abs(fract(atan(n.z,n.x)*3.81972+.5)-.5);
   float gasket=1.-smoothstep(.024,.083,min(band,ribs));
   float glowMask=(1.-gasket)*(.5+.5*detail(wp.xz*.76));
   tint=mix(vec3(.035,.218,.304),vec3(.58,.86,.96),rim*.71);
   tint=mix(tint,vec3(.32,.45,.49),gasket);
   add+=vec3(.035,.61,.82)*warm*glowMask*(.39+.32*(1.-n.y))*(1.-.83*shutters);
   vec2 env=back.xz/max(.09,abs(back.y)+.095);
   float reflection=detail(env*2.35+phase+time*.084);
   vec3 reflected=mix(haze(back),vec3(.086,.193,.294)*(.32+.68*day),sat(back.y*2.2));
   reflected+=vec3(.38,.46,.48)*smoothstep(.48,.76,reflection)*day;
   float skyline=.035+.12*detail(back.xz*8.2+phase);
   float litSide=smoothstep(skyline-.013,skyline+.014,back.y);
   add*=1.-.42*street;
   add+=(.17+.68*rim)*reflected*litSide*(1.-gasket);
   tint*=.72+.28*litSide;
   if(damage>.0){
    vec2 pane=wp.xz*.013+wp.y*vec2(.008,-.009);
    float split=texture2D(grains,pane+.004*oxide).a;
    float fracture=(1.-smoothstep(.08,.24,split))*smoothstep(.0,.46,damage)*step(.38,oxide+damage*.34);
    tint=mix(tint,vec3(.021,.032,.049),fracture);
    add*=1.-fracture;
   }
   metal=.78;
  }
  if((id==2||id==3||id==8||id==1)&&r<155.){
   // Use the dominant face for a stable brushed finish and panel joints.
   vec3 av=abs(n);
   vec2 surfaceUV=av.y>.7?wp.xz:vec2(av.x>av.z?wp.z:wp.x,wp.y);
   vec2 seams=abs(fract(surfaceUV*vec2(.49,.93))-.5);
   float line=min(seams.x,seams.y);
   float wear=detail(surfaceUV*2.83);
   float oxideEdge=1.-smoothstep(.004,.036,line);
   float rivet=1.-smoothstep(.01,.025,length(seams-.069));
   float brushing=detail(surfaceUV*vec2(.75,23.));
   float close=1.-smoothstep(24.,148.,r);
   tint*=1.+close*(.14*(brushing-.5)+.24*(wear-.5)-.23*oxideEdge-.27*rivet);
   if(id==3)tint=mix(tint,vec3(.098,.294,.26),close*smoothstep(.59,.77,wear+.1*oxideEdge)*.68);
   if(id==1)tint*=.79+.38*detail(surfaceUV*1.1);
   if(id!=1){
    vec3 back=reflect(ray,n);
    float grazing=pow(1.-abs(clamp(dot(ray,n),-1.,1.)),3.);
    vec3 sky=haze(back)*(.22+.55*sat(back.y));
    add+=sky*close*metal*(.17+.27*grazing)*(.54+.46*brushing);
   }
  }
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
   float gate=smoothstep(.0,.31,shutters*1.3-rnd(floor(wp.xz*.18)));
   // A deterministic phase per room. Whole rows never flash together.
   float shift=sin(time*1.73+rand*91.);
   float occupied=smoothstep(.26,.54,rand+.21*shift-.24*day);
   vec3 skyline=reflect(ray,n);
   float glint=smoothstep(.34,.59,detail(skyline.xz*3.23+phase));
   tint+=vec3(.061,.13,.18)*windows*(.19+.71*day)*(.26+.74*glint);
   windows*=1.-gate;
   tint=mix(tint,vec3(.416,.399,.37)*(.62+.37*step(.093,fract(panel.y*1.47))),.84*gate);
   add+=mix(vec3(1.,.55,.204),vec3(.68,.955,1.),step(.935,rand))*warm*(.03+.57*occupied+.45*step(.86,rand))*windows*1.53;
  }
  vec2 offset=wp.xz-entry.xy;
  vec2 road=vec2(dot(offset,entry.wz),dot(offset,vec2(-entry.z,entry.w)));
  if(id==15){
   // Staggered stone panels, brushed gutters and ceramic tactile strips.
   vec2 uv=road*vec2(.63,.78);
   uv.y+=.5*mod(floor(uv.x),2.);
   vec2 edge=abs(fract(uv+.5)-.5);
   float groove=1.-smoothstep(.004,.018,min(edge.x,edge.y));
   float tile=rnd(floor(uv));
   tint=mix(vec3(.208,.246,.277),vec3(.446,.435,.394),tile*.44+oxide*.39);
   tint*=1.-.53*groove;
   float track=abs(road.x);
   if(track<1.76){
    tint*=.76;
    if(track<.036&&fract(.57*road.y)<.48)tint=vec3(.83,.76,.55);
    if(abs(road.y-4.7)<1.14&&fract(road.y*2.51)>.5)tint*=1.62;
   }
   if(track>2.83&&track<3.08){
    float stud=1.-smoothstep(.08,.29,length(fract(road*8.)-.5));
    tint=vec3(.7,.47,.21)*(.58+.44*stud);
   }
   metal=.37;spec=.105;
   for(int j=0;j<14;j++){
    if(j>=population)break;
    vec2 gap=wp.xz-feet[j];
    contact*=1.-.77*exp(-dot(gap,gap)*6.7);
   }
  }
  if(id==15&&cart.x>0.){
   vec2 delta=road-vec2(0.,cart.x);
   vec2 local=vec2(dot(delta,vec2(cart.z,-cart.y)),dot(delta,cart.yz));
   contact*=1.-.8*exp(-dot(local,local*vec2(2.3,1.27)));
   float ahead=smoothstep(.93,1.46,local.y)*(1.-smoothstep(1.62,4.,local.y));
   add+=vec3(.38,.752,1.)*ahead*exp(-2.2*local.x*local.x)*.44;
  }
  if(id==16||id==18){
   vec3 dye=tradition<.5?vec3(.047,.463,.505):tradition<1.5?vec3(.811,.322,.115):vec3(.713,.47,.157);
   float weave=.78+.24*oxide+.14*scratches;
   if(id==16){
    float trim=smoothstep(.82,.88,fract(wp.z*entry.w*.75-wp.x*entry.z*.75));
    tint=mix(dye,vec3(.89,.789,.553),trim*.41)*weave;
   }else{
    tint=mix(dye,vec3(.76,.78,.71),material.y*.94)*weave;
    tint*=.72+.28*sat(n.y*.5+.59)+.12*detail(wp.xz*13.+wp.y*18.);
    add+=vec3(.134,.198,.23)*lit*pow(1.-sat(-dot(n,ray)),2.1);
   }
  }
  if(id==17){
   float mark=floor(material.y/3.);
   vec2 uv=vec2((mark+material.y-3.*mark)/3.,clamp((wp.y+16.53)/2.66,.01,.99));
   vec3 ink=texture2D(directory,uv).rgb;
   tint=ink*.36;add=ink*(.17+min(warm*1.32,.98));metal=.28;
  }
  if(id==19){
   vec3 reflected=reflect(ray,n);
   tint=vec3(.036,.084,.102);
   float edge=pow(1.-sat(-dot(n,ray)),3.);
   add=haze(reflected)*(.08+.4*sat(reflected.y+.33));
   add+=vec3(.81,.474,.16)*lit*(1.-smoothstep(.0,.16,abs(reflected.y-.06)))*.56;
   add+=vec3(.21,.496,.58)*edge;
   metal=.96;
  }
  float cap=smoothstep(.49,.96,n.y*.75+oxide*.5)*ice;
  if(id!=12&&id!=10&&id!=9&&id!=3){
   float soot=smoothstep(.26,.96,heat*1.31+.83*damage+oxide*.4-.36);
   tint=mix(tint,vec3(.105,.073,.059)*(.45+.65*oxide),soot*.85);
  }
  if(id!=10&&id!=3)tint=mix(tint,vec3(.82,.903,.97),cap*.85);
  if(id!=10&&id!=5&&id!=6&&id!=11)tint=mix(tint,vec3(.6,.69,.74),smoothstep(.26,.86,ice*oxide-.055*(wp.y+15.))*.7);
  if(weather.y>0.&&id!=10){
   float veil=smoothstep(.31,.76,.4*n.y+.22*oxide+weather.y*.47-.018*(wp.y+14.));
   tint=mix(tint,vec3(.8,.91,.99),veil);
   add*=1.-veil;
  }
  if(id>=5&&id<=6)tint*=.37;
  spec+=metal*.55;
 }
 vec3 fill=mix(vec3(.124,.19,.302),vec3(.339,.416,.508),day);
 fill=mix(fill,vec3(.425,.197,.163),heat*.84*day);
 float ambient=.58+.42*n.y;
 vec3 c=tint*fill*ambient*occ;
 // Cool skylight from above and a warmer bounce from the ground lift
 // rock faces and the shaded sides of buildings at dusk.
 float grazing=sat(.52-.5*n.y);
 c+=tint*mix(vec3(.073,.102,.16),vec3(.244,.164,.11),day)*grazing*occ;

 for(int i=0;i<3;i++){
  float power=contribution[i];
  if(power<=.00001)continue;
  vec3 l=lightDir[i];
  float light=sat(dot(n,l));
  if(light<=0.)continue;
  float vis=1.;
  if(r<257.){
   if(i==primary&&street>0.&&r<22.)vis=occult(3,wp,n,.056);
   else if(i==primary&&street==0.&&r<34.&&length(wp.xz)<15.)vis=occult(3,wp,n,.045);
   else vis=occult(i,wp,n,id==0?.73:.35);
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

 if(id==0&&length(wp.xz)<24.){
  vec2 q=wp.xz/48.+.5;
  float ao=texture2D(contacts,q).r;
  c*=1.-.76*ao*(1.-smoothstep(19.,24.,length(wp.xz)));
 }
 if(depth<87.&&wp.y<-.5&&dot(village,village)>0.){
  vec3 base=texture2D(contacts,(wp.xz-village)/176.+.5).gba;
  float lift=sat((wp.y+18.)*.095);
  base*=.14+.86*smoothstep(.0,103.,work);
  if(id==0)c*=1.-base.x*.81*(1.-damage);
  vec3 pool=vec3(.88,.335,.092)*base.y+vec3(.12,.686,.944)*base.z;
  c+=pool*warm*(.21+.48*(1.-day))*(1.-lift)*(.53+.47*sat(n.y));
 }
 if((street>0.||id>=15)&&platformLight>0.&&warm>0.){
  // Accumulate both rows in world space. A nearest-side lookup leaves a
  // colour boundary on the pavement and turns highlights with the town.
  vec2 offset=wp.xz-entry.xy;
  vec2 road=vec2(dot(offset,entry.wz),dot(offset,vec2(-entry.z,entry.w)));
  float lane=abs(road.x);
  if(lane<14.&&road.y> -5.&&road.y<28.&&wp.y< -4.){
   vec3 light=vec3(0.),sheen=vec3(0.);
   vec3 bounce=reflect(ray,n);
   for(int i=0;i<6;i++){
    bool right=i>=3;
    float j=float(i%3);
    float across=(right?4.63:-4.63)-road.x;
    float along=4.73+6.86*j-road.y;
    vec2 delta=across*entry.wz+along*vec2(-entry.z,entry.w);
    vec3 bulb=vec3(delta.x,-13.46+.23*mod(j,2.)-wp.y,delta.y);
    // The middle west light is built into the station marker.
    if(i==1)bulb.y-=1.52;
    float d2=max(.0001,dot(bulb,bulb));
    vec3 dir=bulb*inversesqrt(d2);
    vec3 hue=right?vec3(.32,.743,1.):vec3(1.,.532,.194);
    vec3 flux=hue*(1.-smoothstep(9.,80.,d2))/(1.+.31*d2);
    if(i==1)flux*=.46;
    light+=flux*(.28+.86*sat(dot(n,dir)));
    if(id==15)sheen+=flux*pow(sat(dot(bounce,dir)),17.);
   }
   if(id==15){
    float strip=exp(-abs(lane-3.71)*2.97)*(.5+.5*smoothstep(.24,.73,fract(road.y/1.83)));
    vec3 hue=mix(vec3(1.,.532,.194),vec3(.32,.743,1.),smoothstep(-2.,2.,road.x));
    c+=(hue*strip*.34+sheen*(.34+1.06*detail(wp.xz*3.15)))*warm*platformLight;
   }
   c+=light*warm*platformLight*(.21+1.96*tint);
  }
 }
 float spill=exp(-.00043*depth*depth);
 c+=vec3(.38,.178,.048)*warm*spill*(.4+sat(n.y)*.73);
 float streetGlow=exp(-abs(depth-43.)*.096)*exp(-abs(wp.y+17.)*.152);
 c+=vec3(.163,.092,.026)*warm*streetGlow*(1.-day);
 // At night the eye adapts to the faint sky bounce. Keep extinct districts
 // readable without switching their windows or transport back on.
 float night=(1.-day)*(1.-day)*(.54+.46*smoothstep(0.,.6,overhead));
 c+=tint*vec3(.109,.132,.166)*night*(.67+.33*n.y)*occ;
 if(id>0&&id!=9)c+=vec3(.091,.116,.15)*night*(.2+.8*reliefLight);
 if(terrain==3.&&id==0&&glacier>0.&&glacier<1.){
  float melt=glacier*(1.-glacier)*4.;
  float pool=1.-smoothstep(-19.64,-18.48,wp.y+.39*detail(wp.xz*.27));
  c+=vec3(.022,.265,.322)*melt*pool*(.54+.37*day);
 }
 c+=add;
 if(id==15)c*=contact;
 if(damage>0.&&depth<80.){
  float embers=smoothstep(.56,.77,detail(wp.xz*.16+wp.y*.9+time*5.));
  c+=vec3(1.,.263,.037)*heat*embers*exp(-abs(wp.y+17.)*.33)*damage*1.67;
 }
 // Valley inversions, distance haze and light scattered in drifting dust.
 float layer=detail(wp.xz*.008+vec2(time*.014,0.));
 float fog=1.-exp(-r*(.00036+.00018*heat+.00007*ice));
 float inversion=1.-smoothstep(-40.,120.,wp.y-63.*layer);
 fog+=.36*smoothstep(37.,485.,r)*inversion*(layer+.49);
 fog+=.089*smoothstep(98.,640.,r)*(.5+layer);
 fog*=.93-.31*smoothstep(200.,1300.,wp.y);
 vec3 airborne=haze(ray)*(.82+.24*layer);
 c=mix(c,airborne,sat(fog)*.93);
 if(weather.x+weather.y+weather.z>.001){
  vec2 fetch=wp.xz*vec2(.013,.061)-time*vec2(2.51,.47);
  float billow=detail(fetch+phase+detail(fetch*2.1)*.72);
  float low=1.-smoothstep(-14.,10.,wp.y-11.*billow);
  float gust=(.42+weather.y*.26)*weather.y+.38*weather.x;
  float deck=smoothstep(.24,.79,billow)*low*(gust+weather.z*.57);
  float wall=smoothstep(69.,446.,r)*gust*(.66+.71*layer);
  vec3 fogColor=mix(airborne,vec3(.89,.932,.957)*(.36+.64*day),weather.z+.34*weather.y);
  c=mix(c,fogColor,min(.82,wall+deck)*smoothstep(9.,62.,r));
 }
 c+=vec3(.06,.024,.004)*heat*day*layer;
 gl_FragColor=vec4(grade(c),1.);
}`;
