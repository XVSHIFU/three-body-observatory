// Project the initial positions only. Choose an orthographic view with
// clean separation, without stepping the integrator or looking at events.
function startingProjection(scene){
 const bodies=[0,3,6].map(i=>scene.p.slice(i,i+3)).concat([scene.observer.p]);
 let best=-1,positions;
 for(const [u,v] of [[0,1],[1,2],[2,0]]){
  for(let k=0;k<12;k++){
   const a=k*Math.PI/12,co=Math.cos(a),si=Math.sin(a);
   const x=bodies.map(p=>p[u]*co-p[v]*si),y=bodies.map(p=>p[v]*co+p[u]*si);
   const minX=Math.min(...x),minY=Math.min(...y);
   const width=Math.max(...x)-minX,height=Math.max(...y)-minY;
   const scale=Math.min(282/width,78/height);
   if(!Number.isFinite(scale))continue;
   let separation=Infinity;
   for(let i=0;i<x.length;i++)for(let j=0;j<i;j++)
    separation=Math.min(separation,scale*Math.hypot(x[i]-x[j],y[i]-y[j]));
   if(separation<=best)continue;
   best=separation;
   positions=x.map((px,i)=>[180+(px-minX-width*.5)*scale,62-(y[i]-minY-height*.5)*scale]);
  }
 }
 return positions;
}

function drawSeedSky(scene){
 const view=$('seedSky'),g=view.getContext('2d');
 const pos=startingProjection(scene);
 g.setTransform(2,0,0,2,0,0);
 g.fillStyle='#07121e';g.fillRect(0,0,360,124);
 g.lineWidth=.6;g.strokeStyle='#7bd6e11a';
 g.beginPath();
 for(let x=0;x<=360;x+=30){g.moveTo(x,0);g.lineTo(x,124);}
 for(let y=2;y<=124;y+=30){g.moveTo(0,y);g.lineTo(360,y);}
 g.stroke();
 g.beginPath();g.moveTo(...pos[0]);g.lineTo(...pos[1]);g.lineTo(...pos[2]);g.closePath();
 g.strokeStyle='#aac4de70';g.setLineDash([4,4]);g.stroke();g.setLineDash([]);
 const disc=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);};
 const labels=[];
 g.font='16px "Noto Sans CJK SC", sans-serif';g.textAlign='center';g.textBaseline='middle';
 for(let i=0;i<3;i++){
  const [x,y]=pos[i],col=colors[i],radius=3.4+scene.m[i]*2.6;
  const halo=g.createRadialGradient(x,y,1,x,y,radius*5.2);
  halo.addColorStop(0,'rgba('+col+',.72)');halo.addColorStop(.32,'rgba('+col+',.21)');halo.addColorStop(1,'rgba('+col+',0)');
  g.fillStyle=halo;g.fillRect(x-40,y-40,80,80);
  disc(x,y,radius);g.fillStyle='rgb('+col+')';g.fill();
  disc(x,y,radius*.6);g.fillStyle='#fff5de';g.fill();
  // Label the emptiest side of each sun. This still works at conjunction.
  let best=-1,loc;
  for(const [dx,dy] of [[19,0],[-19,0],[0,17],[0,-17]]){
   const px=x+dx,py=y+dy;if(py<9||py>115)continue;
   const gap=Math.min(...pos.concat(labels).map(([a,b])=>a===x&&b===y?Infinity:Math.hypot(a-px,b-py)));
   if(gap>best){best=gap;loc=[px,py];}
  }
  labels.push(loc);g.fillStyle='rgb('+col+')';g.fillText(names[i],...loc);
 }
 const [x,y]=pos[3];
 disc(x,y,6.3);g.strokeStyle='#8bf3e8';g.lineWidth=1.1;g.stroke();
 disc(x,y,3.1);g.fillStyle='#a5fff6';g.fill();
 view.setAttribute('aria-label','种子 '+scene.seed+'，初始位置投影。恒星质量按太阳质量计，'+scene.m.map((m,i)=>names[i]+' '+m.toFixed(2)).join('，'));
}

function previewSeed(){
 const raw=$('worldSeed').value.trim();
 let sample;
 try{
  if(!/^\d{1,10}$/.test(raw)||Number(raw)>0xffffffff)throw Error('请输入 0 到 4294967295 之间的整数。');
  sample=generateWorld(Number(raw));
 }catch(error){
  $('seedPreview').hidden=true;$('applySeed').disabled=true;
  $('seedError').hidden=false;$('seedError').textContent=error.message;
  return;
 }
 $('seedError').hidden=true;$('seedPreview').hidden=false;$('applySeed').disabled=false;
 const type=stationTerrain.plan(sample.seed,1),layout=stationTerrain.blueprint(sample.seed,1);
 const feature=type==='ring'?layout.gates+' 座城门':type==='bridge'?(layout.terraces?'外高内低':'内高外低'):layout.ribs+' 道主穹肋架';
 drawSeedSky(sample);
 $('seedFamily').textContent=sample.familyName;
 $('seedDescription').textContent='若首代文明诞生，将建起'+planLabel[type]+' · '+feature;
}
