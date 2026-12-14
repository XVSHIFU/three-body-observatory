// View-space sphere normals, procedural terrain and three independent Lambert lights.
// Display radii are artistic; neither surfaces nor terrain change gravity.
const surfaceCache=new Map();
function sphereSurface(key,size,lights,phase,temperature=15){
 const quantized=Math.floor(phase*20)/20,stamp=JSON.stringify([size,quantized,Math.round(temperature/5),lights.map(l=>l.map(x=>Math.round(x*30)/30))]);
 const cached=surfaceCache.get(key);if(cached?.stamp===stamp)return cached.canvas;
 const canvas=cached?.canvas||document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d'),img=g.createImageData(size,size),sun=key!=='planet';
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const nx=(x+.5)/size*2-1,ny=1-(y+.5)/size*2,r2=nx*nx+ny*ny;if(r2>1)continue;
  const nz=Math.sqrt(1-r2),lon=Math.atan2(nx,nz)+quantized,lat=Math.asin(ny),i=(y*size+x)*4;
  const terrain=Math.sin(lon*4+Math.sin(lat*5))*Math.cos(lat*7)+.35*Math.sin(lon*13+lat*11)+.16*Math.cos(lon*29-lat*17);
  // Artistic fill keeps the observer visible on a dark desktop, including its night side.
  let base,light=[.24,.30,.38];
  if(sun){
   const granule=.90+.06*Math.sin(lon*87+Math.sin(lat*113))*Math.cos(lat*119)+.04*Math.sin(lon*153+lat*107),limb=.42+.58*nz**.45;
   base=key==='sun0'?[207,231,255]:key==='sun1'?[255,223,168]:[255,134,77];light=[limb*granule,limb*granule,limb*granule];
  }else{
   const frost=Math.max(0,Math.min(1,(-8-temperature)/92)),dry=Math.max(0,Math.min(1,(temperature-45)/115));
   const mineral=Math.max(0,Math.min(1,(terrain+1.3)/2.6)),ridge=Math.abs(Math.sin(lon*11+Math.sin(lat*9)+lat*6));
   base=[78+mineral*66,73+mineral*54,65+mineral*32].map(v=>v*(.8+ridge*.2));
   if(terrain<-.78&&temperature>0&&temperature<100)base=base.map((v,k)=>v*dry+[20,39,42][k]*(1-dry));
   base=base.map((v,k)=>v*(1-frost)+[164,178,179][k]*frost);
   const vapor=temperature>35&&temperature<220,cloud=Math.sin(lon*9+lat*13+Math.sin(lat*8))+.5*Math.cos(lon*17-lat*15)>1.3;
   if(cloud&&temperature>-150&&temperature<600)base=base.map(v=>v*(vapor?.6:.86)+(vapor?70:22));
   lights.forEach((l,j)=>{const diffuse=Math.max(0,nx*l[0]+ny*l[1]+nz*l[2])*l[3],tint=[[.76,.90,1],[1,.87,.68],[1,.58,.34]][j];for(let k=0;k<3;k++)light[k]+=diffuse*tint[k];});
  }
  for(let k=0;k<3;k++)img.data[i+k]=Math.min(255,base[k]*light[k]+(!sun?(1-nz)**4*[15,21,24][k]:0));
  img.data[i+3]=Math.round(Math.min(1,(1-Math.sqrt(r2))*size/2)*255);
 }
 g.putImageData(img,0,0);surfaceCache.set(key,{canvas,stamp});return canvas;
}
