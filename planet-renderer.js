import * as T from './vendor/three.module.js';
export {SurfaceRenderer} from './surface-renderer.js';

const vertex=`varying vec2 vUv; varying vec3 vNormal; varying vec3 vPosition; varying vec3 vLocal;
void main(){vUv=uv;vLocal=position;vNormal=normalize(mat3(modelMatrix)*normal);vPosition=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);}`;
const lightUniforms=()=>({starPos:{value:[new T.Vector3(),new T.Vector3(),new T.Vector3()]},starColor:{value:[new T.Color('#c3e4ff'),new T.Color('#ffe2b4'),new T.Color('#ff9c69')]},power:{value:[1.5,.5,.1]}});
const lighting=`uniform vec3 starPos[3];uniform vec3 starColor[3];uniform float power[3];
vec3 irradiance(vec3 normal,vec3 point){vec3 sum=vec3(0.);for(int i=0;i<3;i++){vec3 d=starPos[i]-point;float r2=max(dot(d,d),.01);sum+=starColor[i]*min(2.5,power[i]/r2)*max(dot(normal,normalize(d)),0.);}return sum;}`;
const noise=`float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec3(4.1,2.7,1.3);a*=.5;}return s;}`;
// Original spherical terrain: continuous in 3D, no Earth map or UV seam.
const terrain=`
float terrainHeight(vec3 p){
 vec3 warp=vec3(fbm(p*3.1+2.7),fbm(p*3.1+17.2),fbm(p*3.1+31.8))-.45;
 vec3 q=p*4.6+warp*1.7;
 float base=fbm(q),ridge=1.-abs(2.*fbm(q*3.7+9.3)-1.);
 return base*.72+pow(ridge,5.)*.19+fbm(q*16.)*.09;
}
float fissures(vec3 p){return 1.-smoothstep(.008,.038,abs(fbm(p*13.+fbm(p*4.)*2.)-.49));}
`;
// The translucent shell and its shadow share the same rotating volume.
const vapourField=`
float cloudOpacity(vec3 p,float temperature) {
 float vapor=smoothstep(35.,140.,temperature)*(1.-smoothstep(220.,600.,temperature));
 float shear=.24*sin(p.y*7.8)+.33*fbm(p*3.);
 p.xz=mat2(cos(shear),-sin(shear),sin(shear),cos(shear))*p.xz;
 float cover=smoothstep(.451-vapor*.068,.677,fbm(p*8.+fbm(p*3.)*2.+fbm(p*31.)*.39));
 return cover*(.66+vapor*.25)*smoothstep(-200.,-100.,temperature)*(1.-smoothstep(420.,845.,temperature));
}
`;
const planetFragment=`uniform float temperature;uniform float time;uniform float ambient;uniform float recordFade;uniform float reliefScale;uniform float settlement;uniform float ruins;uniform float seedPhase;
varying vec2 vUv;varying vec3 vNormal;varying vec3 vPosition;varying vec3 vLocal;
${lighting}
${noise}
${terrain}
${vapourField}
void main(){
 vec3 p=normalize(vLocal),N=normalize(vNormal),V=normalize(cameraPosition-vPosition);
 float elevation=terrainHeight(p),grain=fbm(p*68.),strata=fbm(p*22.+elevation*10.);
 vec3 curl=vec3(fbm(p*3.),fbm(p*4.+6.),fbm(p*5.+14.))-.46;
 float continent=.88*fbm(p*2.72+curl*1.54+vec3(7.3+seedPhase,1.8,4.2))+.045*grain+.075*strata;
 float basin=1.-smoothstep(.49,.503,continent),shore=1.-smoothstep(.008,.028,abs(continent-.496));
 float riftField=abs(p.y+.48*p.x-.1+(.5-fbm(p*6.))*1.25);
 float rift=(1.-smoothstep(.025,.095,riftField))*smoothstep(-.4,.25,p.z);
 float fault=fissures(p),highland=smoothstep(.44,.57,elevation);
 float frost=1.-smoothstep(-110.,-8.,temperature),frozen=1.-smoothstep(-12.,3.,temperature);
 float arid=smoothstep(45.,160.,temperature),molten=smoothstep(850.,1300.,temperature);
 float water=basin*(1.-arid)*(1.-frozen);
 // Muted mineral terrain and salt margins; no Earth continents or vegetation.
 vec3 rock=mix(vec3(.25,.235,.22),vec3(.53,.46,.34),smoothstep(.34,.57,continent));
 rock=mix(rock,vec3(.64,.61,.52),highland*.44+shore*.28);
 rock*=.6+.52*strata+.22*grain;rock*=1.-fault*.12;
 rock=mix(rock,vec3(.095,.11,.115),basin*.65+rift*.65);
 vec3 surface=mix(rock,mix(vec3(.035,.18,.30),vec3(.13,.55,.61),shore*.9),water);
 surface=mix(surface,vec3(.60,.66,.65)*(.70+.36*grain),basin*frozen*.88);
 surface=mix(surface,vec3(.63,.68,.68)*(.75+.30*strata),frost*(.38+highland*.25+basin*.28)*(1.-rift*.72));
 surface=mix(surface,rock*vec3(.93,.79,.62),arid*.6*(1.-frost));
 float snowLine=smoothstep(.24,.76,highland*.58+abs(p.y)*.32+grain*.22);
 surface=mix(surface,vec3(.78,.88,.96)*(.7+.41*strata),snowLine*frost*.74);
 surface*=1.-.32*molten;
 float polar=smoothstep(.75,.99,abs(p.y)+grain*.15-temperature*.002);
 surface=mix(surface,vec3(.78,.89,.95),polar*(1.-arid)*(.7+.25*grain));
 float relief=elevation*.44-rift*.10+.055*grain+.09*strata;
 float cell=fbm(p*19.+seedPhase);
 float district=smoothstep(.535,.66,cell+shore*.08);
 float buildings=smoothstep(.68,.83,noise(p*360.))*district*(1.-basin);
 surface*=1.-.42*ruins*buildings;
 vec3 sx=dFdx(vPosition),sy=dFdy(vPosition),r1=cross(sy,N),r2=cross(N,sx);
 float det=dot(sx,r1);
 vec3 gradient=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2);
 N=normalize(abs(det)*N-reliefScale*gradient*(1.-water*.92));
 vec3 light=irradiance(N,vPosition);
 float drift=time*.018;
 vec3 column=vec3(p.x*cos(drift)-p.z*sin(drift),p.y,p.z*cos(drift)+p.x*sin(drift));
 float cloudShadow=cloudOpacity(column,temperature);
 vec3 color=pow(surface,vec3(2.2))*(vec3(.21,.38,.66)*ambient+min(light,vec3(3.0))*1.48*(1.-cloudShadow*.45));
 float night=1.-smoothstep(.01,.24,length(light));
 float grid=smoothstep(.56,.74,noise(p*146.+seedPhase));
 color+=vec3(1.,.53,.16)*settlement*night*(buildings*3.+grid*district*.36*(1.-basin));
 color+=vec3(.03,.15,.38)*pow(1.-max(0.,dot(N,V)),4.)*(.16+min(1.,length(light)))*(1.-arid);
 for(int i=0;i<3;i++){
  vec3 d=starPos[i]-vPosition,L=normalize(d),H=normalize(L+V);
  float spec=pow(max(dot(N,H),0.),mix(20.,110.,water))*max(dot(N,L),0.);
  color+=starColor[i]*spec*(.018+water*.38)*min(1.,power[i]/max(dot(d,d),.01));
 }
 // Incandescence is reserved for rock-melting temperatures, not ordinary heat.
 color+=vec3(1.,.17,.025)*molten*(fault*.3+rift*.9+basin*.3);
 color+=vec3(.09,.13,.20)*pow(1.-max(dot(N,V),0.),3.)*min(1.,length(light)+.1);
 color=mix(color,vec3(dot(color,vec3(.21,.72,.07))),1.-recordFade);gl_FragColor=vec4(color,recordFade);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const cloudFragment=`uniform float temperature;
varying vec2 vUv;varying vec3 vNormal;varying vec3 vPosition;varying vec3 vLocal;
${lighting}
${noise}
${vapourField}
void main(){
 vec3 p=normalize(vLocal);
 float alpha=cloudOpacity(p,temperature);
 vec3 light=irradiance(normalize(vNormal),vPosition);
 gl_FragColor=vec4(vec3(.79,.84,.93)*(.035+light),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const atmosphereFragment=`uniform float temperature;varying vec2 vUv;varying vec3 vNormal;varying vec3 vPosition;varying vec3 vLocal;
${lighting}
void main(){vec3 N=normalize(vNormal),V=normalize(cameraPosition-vPosition);float rim=pow(1.-abs(dot(N,V)),3.4);float lit=clamp(length(irradiance(N,vPosition)),.12,1.);float density=smoothstep(-200.,-100.,temperature);vec3 tint=mix(vec3(.12,.52,1.),vec3(1.,.49,.18),smoothstep(50.,240.,temperature));gl_FragColor=vec4(tint*(.45+lit),rim*.57*lit*density);
 #include <colorspace_fragment>
}`;
const starFragment=`uniform vec3 tint;uniform float time;uniform float detail;uniform float indexStar;varying vec2 vUv;varying vec3 vNormal;varying vec3 vPosition;varying vec3 vLocal;
${noise}
void main(){
 vec3 p=normalize(vLocal);
 float size=1.+indexStar*.38;
 vec3 eddy=vec3(fbm(p*6.),fbm(p*5.+8.),fbm(p*8.+18.))-.46;
 float cell=fbm(p*84.*size+eddy*6.+time*.08);
 float broad=fbm(p*10.+eddy*1.8+time*.015);
 float filament=1.-smoothstep(.008,.105,abs(fbm(p*20.+eddy*5.)-.47));
 float spots=smoothstep(.59,.71,broad+.18*(cell-.5));
 float facing=max(dot(normalize(vNormal),normalize(cameraPosition-vPosition)),0.);
 float limb=.095+.905*pow(facing,.49);
 float texturePower=1.+detail*(1.65*(cell-.47)+1.22*(broad-.47)-spots*1.02+filament*.23);
 vec3 core=mix(tint,vec3(1.,.83,.57),indexStar*.09);
 vec3 color=mix(tint*.44,core,smoothstep(.0,.78,facing))*limb*max(.03,texturePower)*(1.65-indexStar*.175);
 gl_FragColor=vec4(color,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

export class CelestialRenderer{
 constructor(){
  this.canvas=document.createElement('canvas');
  this.renderer=new T.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true});
  this.renderer.setClearColor(0,0);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(45,1,1e-5,300);this.geometries={};this.available=true;
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.available=false;});this.canvas.addEventListener('webglcontextrestored',()=>{this.available=true;});
  this.planetMat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:planetFragment,transparent:true,uniforms:{...lightUniforms(),temperature:{value:15},time:{value:0},ambient:{value:.075},recordFade:{value:1},reliefScale:{value:.001},settlement:{value:0},ruins:{value:0},seedPhase:{value:0}}});
  this.cloudMat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:cloudFragment,uniforms:{...lightUniforms(),temperature:{value:15}},transparent:true,depthWrite:false});
  this.atmosMat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:atmosphereFragment,uniforms:{...lightUniforms(),temperature:{value:15}},side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const geo=this.geometry('balanced');this.planet=new T.Mesh(geo,this.planetMat);this.clouds=new T.Mesh(geo,this.cloudMat);this.atmosphere=new T.Mesh(geo,this.atmosMat);
  this.scene.add(this.planet,this.clouds,this.atmosphere);
  this.stars=['#e0f3ff','#ffd18b','#ff7243'].map((tint,index)=>{const mesh=new T.Mesh(geo,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:starFragment,uniforms:{tint:{value:new T.Color(tint)},time:{value:0},detail:{value:0},indexStar:{value:index}}}));this.scene.add(mesh);return mesh;});
 }
 geometry(quality){if(!this.geometries[quality]){const n={eco:48,balanced:96,high:160}[quality];this.geometries[quality]=new T.SphereGeometry(1,n,n/2);}return this.geometries[quality];}
 render({state,basis,origin,distance,freePos,free,width,height,dpr,positions,radii,showPlanet,quality,ctx,illumination=0,presentation}){
  if(!this.available)return false;
  if(this.width!==width||this.height!==height||this.dpr!==dpr){this.renderer.setPixelRatio(dpr);this.renderer.setSize(width,height,false);this.width=width;this.height=height;this.dpr=dpr;}
  const f=Math.min(width,height)*1.22;this.camera.fov=2*Math.atan(height/(2*f))*180/Math.PI;this.camera.aspect=width/height;this.camera.near=free?1e-5:Math.max(1e-6,Math.min(.003,distance*.008));this.camera.updateProjectionMatrix();
  const eye=free?freePos:origin.map((x,k)=>x+basis.back[k]*distance);this.camera.position.fromArray(eye);this.camera.up.fromArray(basis.up);this.camera.lookAt(...eye.map((x,k)=>x-basis.back[k]));
  const geometry=this.geometry(quality);this.stars.forEach((mesh,i)=>{mesh.geometry=geometry;mesh.position.fromArray(positions[i]);mesh.scale.setScalar(radii[i]);mesh.rotation.set(.1,state.t*.02+i,0);mesh.material.uniforms.time.value=state.t;const pixels=2*radii[i]*f/Math.max(radii[i],mesh.position.distanceTo(this.camera.position));mesh.material.uniforms.detail.value=T.MathUtils.smoothstep(pixels,18,110);});
  const civ=state.civilization,visible=showPlanet;
  this.planetMat.uniforms.ambient.value=presentation?.24:.075;this.planetMat.uniforms.recordFade.value=civ.terminal?.45:1;
  const planetTime=civ.terminal?(state.retiredPlanet?.at??civ.t):state.t;
  for(const mesh of [this.planet,this.clouds,this.atmosphere]){mesh.geometry=geometry;mesh.visible=visible&&(mesh===this.planet||!civ.terminal);mesh.position.fromArray(positions[3]);mesh.rotation.set(.31,planetTime*.37,0);for(let i=0;i<3;i++){mesh.material.uniforms.starPos.value[i].fromArray(positions[i]);mesh.material.uniforms.power.value[i]=civ.rules.luminosity[i];}}
  this.planet.scale.setScalar(radii[3]);this.clouds.scale.setScalar(radii[3]*1.006);this.atmosphere.scale.setScalar(radii[3]*1.037);this.clouds.rotation.y+=planetTime*.018;
  this.planetMat.uniforms.temperature.value=this.cloudMat.uniforms.temperature.value=this.atmosMat.uniforms.temperature.value=civ.climate.temperature;
  this.planetMat.uniforms.reliefScale.value=radii[3]*.022;
  this.planetMat.uniforms.time.value=planetTime;
  this.planetMat.uniforms.settlement.value=illumination;
  this.planetMat.uniforms.ruins.value=civ.eco.hasSettled?1:0;
  this.planetMat.uniforms.seedPhase.value=((state.seed||0)%131)*.08;
  this.renderer.render(this.scene,this.camera);ctx.drawImage(this.canvas,0,0,width,height);return true;
 }
}
export {entrance} from './quarter.js';
