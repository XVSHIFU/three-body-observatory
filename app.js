const $=id=>document.getElementById(id),canvas=$('universe'),ctx=canvas.getContext('2d',{alpha:false});
const colors=['255,239,215','255,213,162','255,169,110'],names=['α','β','γ'];
const presets={
 spatial:{name:'空间三体',note:'非周期空间种子 · 文档 §5.5',m:[1,1,1],p:[-1,0,0,1,0,0,0,1,0],v:[.2,.4,.3,-.3,-.1,.2,.1,-.3,-.5]},
 eight:{name:'八字轨道',note:'平面周期轨道 · 文档 §5.1',m:[1,1,1],p:[-.97000436,.24308753,0,.97000436,-.24308753,0,0,0,0],v:[.466203685,.43236573,0,.466203685,.43236573,0,-.93240737,-.86473146,0]},
 triangle:{name:'拉格朗日三角',note:'平面相对平衡 · 文档 §5.2',m:[1,1,1],p:[1/Math.sqrt(3),0,0,-1/(2*Math.sqrt(3)),.5,0,-1/(2*Math.sqrt(3)),-.5,0],v:[0,1,0,-Math.sqrt(3)/2,-.5,0,Math.sqrt(3)/2,-.5,0]}
};
function freshWorld(){return generateWorld(crypto.getRandomValues(new Uint32Array(1))[0],'v5');}
let w=innerWidth,h=innerHeight,dpr=1,state=null,twin=null,busy=false,ready=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,speed=170,customSpeed=170,credit=0,last=0,lastUI=0,scene=freshWorld(),history=[],generation=0;
let yaw=.15,pitch=.30,roll=0,distance=5.3,cameraMode='orbit',frame='inertial',freePos=[0,0,5.3],target=[0,0,0],autoOrbit=!paused,showTrails=true,showLabels=true,showStars=true,glow=1,trailLength=12,compare='',clean=false;
let showPlanet=true,lastEventKey='',bodyScale=0;
let cameraPan=[0,0,0];
let cameraZoom=1,orbitAutoFrame=true,orbitAnchor=[0,0,0],orbitDistance=5.3,overviewView=null,rigReady=false,returningUntil=0,orientationGoal=null,selectionIndex=null,pointerStart=null;
let bodyRenderer=null;try{bodyRenderer=new BodyRenderer.CelestialRenderer();}catch(e){console.warn('WebGL2 unavailable; using simplified bodies.',e.message);}
function displayRadius(i){return state?.model&&bodyScale!==0?(i===3?4.2635e-5:state.radii[i])*bodyScale:bodyRadius(i,state?.m||[1,1,1],bodyScale);}
function minimumCameraDistance(){return cameraMode==='planet'?distanceForDiameter(displayRadius(3),.26):/^[012]$/.test(cameraMode)?distanceForDiameter(displayRadius(Number(cameraMode)),.26):.3;}
function focusDistance(){return cameraMode==='planet'?distanceForDiameter(displayRadius(3),.085):/^[012]$/.test(cameraMode)?distanceForDiameter(displayRadius(Number(cameraMode)),.085):5.3;}

let quality='balanced',fps=30,hostFps=Infinity,hostPaused=false,loading=false,lastRender=0,lastSave=0,latestCheckpoint=null,pendingWorker=null,worldId=crypto.randomUUID?.()||String(Date.now()),worldStarted=new Date().toISOString();
const chronicles=new ChronicleStore(message=>queueMicrotask(()=>notify(message,true)));
const worldLibrary=new WorldLibrary(message=>queueMicrotask(()=>notify(message,true)));
const storageKeys={settings:'threeBody.settings.v1',manual:'threeBody.manual.v2',auto:'threeBody.auto.v2'};
presets.eight.observer={p:[0,.85,.25],v:[-.7,0,0]};
presets.triangle.observer={p:[0,0,.6],v:[.4,0,0]};
function stopped(){return paused||hostPaused;}
function storageRead(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function storageWrite(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{notify('本机保存不可用或空间不足，请导出 JSON 保留世界。');return false;}}
function saveSettings(){const values={};for(const id of ['speed','customSpeed','bodyScale','quality','fps','camera','frame','autoOrbit','trails','showLabels','starfield','glow','trailLength','showChronicle','showPlanet']){const el=$(id);values[id]=id==='customSpeed'?String(customSpeed):el.type==='checkbox'?el.checked:el.value;}storageWrite(storageKeys.settings,{version:1,displayVersion:2,trailVersion:2,values});}
function saveEnvelope(){return {format:'three-body-world/v2',name:scene.name,note:scene.note,worldId,worldStarted,savedAt:new Date().toISOString(),initial:scene,checkpoint:latestCheckpoint,view:{yaw,pitch,roll,distance,freePos,cameraMode,frame,bodyScale,displayVersion:2,cameraVersion:3,cameraZoom,cameraPan,orbitAnchor,orbitDistance,orbitAutoFrame,overviewView},compare};}
function refreshSaveStatus(){const m=storageRead(storageKeys.manual),a=storageRead(storageKeys.auto);$('loadWorld').disabled=!m;$('resumeWorld').disabled=!a;$('saveStatus').textContent=m?'手动检查点：'+new Date(m.savedAt).toLocaleString('zh-CN'):'尚无手动检查点。';}
function restoreView(v){if(!v)return;if(v.displayVersion===2&&[0,1,12].includes(v.bodyScale))bodyScale=Number($('bodyScale').value=v.bodyScale);for(const key of ['yaw','pitch','roll','distance'])if(!Number.isFinite(v[key]))return;if(!Array.isArray(v.freePos)||v.freePos.length!==3||v.freePos.some(x=>!Number.isFinite(x)))return;yaw=v.yaw;pitch=Math.max(-1.5,Math.min(1.5,v.pitch));roll=v.roll;distance=Math.max(1e-6,Math.min(10000,v.distance));freePos=[...v.freePos];if([...$('camera').options].some(o=>o.value===v.cameraMode))cameraMode=$('camera').value=v.cameraMode;if([...$('frame').options].some(o=>o.value===v.frame))frame=$('frame').value=v.frame;if(v.cameraVersion!==3&&!['orbit','free'].includes(cameraMode))distance=focusDistance();
 cameraPan=Array.isArray(v.cameraPan)&&v.cameraPan.length===3&&v.cameraPan.every(Number.isFinite)?[...v.cameraPan]:[0,0,0];
 cameraZoom=v.cameraVersion===3&&Number.isFinite(v.cameraZoom)?Math.max(.3,Math.min(8,v.cameraZoom)):1;
 if(v.cameraVersion===3&&Array.isArray(v.orbitAnchor)&&v.orbitAnchor.length===3&&v.orbitAnchor.every(Number.isFinite))orbitAnchor=[...v.orbitAnchor];
 orbitDistance=Number.isFinite(v.orbitDistance)?Math.max(.3,Math.min(10000,v.orbitDistance)):5.3;orbitAutoFrame=v.orbitAutoFrame!==false;
 const ov=v.overviewView;if(ov&&['yaw','pitch','roll','distance'].every(k=>Number.isFinite(ov[k]))&&Array.isArray(ov.target)&&ov.target.length===3&&ov.target.every(Number.isFinite))overviewView={yaw:ov.yaw,pitch:Math.max(-1.5,Math.min(1.5,ov.pitch)),roll:ov.roll,distance:Math.max(.3,Math.min(10000,ov.distance)),target:[...ov.target]};rigReady=false;
} 
function download(data,name,type='application/json'){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}

let worker=null,noticeTimer,keys=new Set(),pointers=new Map(),previousPinch=0,lastInteraction=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
$('autoOrbit').checked=autoOrbit;
function notify(message,permanent=false){$('notice').textContent=message;$('notice').hidden=false;clearTimeout(noticeTimer);if(!permanent)noticeTimer=setTimeout(()=>$('notice').hidden=true,5000);}
function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,QUALITY[quality].dpr);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
addEventListener('resize',resize);resize();
let rngSeed=3509243656;function random(){rngSeed=(Math.imul(rngSeed,1664525)+1013904223)>>>0;return rngSeed/4294967296;}
const stars=[];
for(let i=0;i<4700;i++){
 const band=i>2700,az=random()*Math.PI*2,z=band?(random()+random()+random()-1.5)*.14:random()*2-1,r=Math.sqrt(1-z*z);
 // Tilt the galactic band in world space.
 let x=r*Math.cos(az),y=z,zz=r*Math.sin(az);const a=.65;
 stars.push({p:[x,y*Math.cos(a)-zz*Math.sin(a),y*Math.sin(a)+zz*Math.cos(a)],size:random()>.992?1.25:.25+random()*.65,alpha:(band?.12:.2)+random()*(band?.21:.5),phase:random()*6.28,color:random()>.7?'198,213,234':'224,214,196'});
}
function makeGlow(color){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),r=g.createRadialGradient(128,128,0,128,128,128);r.addColorStop(0,'rgba(255,249,231,1)');r.addColorStop(.015,'rgba(255,242,222,1)');r.addColorStop(.035,`rgba(${color},.95)`);r.addColorStop(.065,`rgba(${color},.4)`);r.addColorStop(.13,`rgba(${color},.13)`);r.addColorStop(.30,`rgba(${color},.036)`);r.addColorStop(.65,`rgba(${color},.008)`);r.addColorStop(1,`rgba(${color},0)`);g.fillStyle=r;g.fillRect(0,0,256,256);return c;}
const glows=colors.map(makeGlow);
function basis(){const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),cr=Math.cos(roll),sr=Math.sin(roll);let right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp];return {right:right.map((x,k)=>x*cr+up[k]*sr),up:up.map((x,k)=>x*cr-right[k]*sr),back:[sy*cp,sp,cy*cp]};}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function project(p,b,origin,sky=false){const q=sky?p:p.map((v,k)=>v-origin[k]);const depth=sky?-dot(q,b.back):distance-dot(q,b.back);if(depth<=1e-7)return null;const f=Math.min(w,h)*1.22,scale=f/depth;return {x:w*.5+dot(q,b.right)*scale,y:h*.50-dot(q,b.up)*scale,z:depth,scale};}
function pointProject(p,b,origin){if(cameraMode==='free'){const q=p.map((x,k)=>x-freePos[k]);const depth=-dot(q,b.back);if(depth<=1e-7)return null;const scale=Math.min(w,h)*1.22/depth;return{x:w/2+dot(q,b.right)*scale,y:h/2-dot(q,b.up)*scale,z:depth,scale};}return project(p,b,origin);}
function drawSky(b,now){
 if(!showStars)return;ctx.globalCompositeOperation='source-over';
 for(const s of stars.slice(0,QUALITY[quality].stars)){const p=project(s.p,b,[0,0,0],true);if(!p||p.x<0||p.x>w||p.y<0||p.y>h)continue;const brightness=s.alpha*(reduced?1:.9+.1*Math.sin(now*.0002+s.phase));ctx.fillStyle=`rgba(${s.color},${brightness})`;ctx.beginPath();ctx.arc(p.x,p.y,s.size,0,Math.PI*2);ctx.fill();if(s.size>1.1){ctx.fillStyle=`rgba(${s.color},.07)`;ctx.fillRect(p.x-4,p.y-.3,8,.6);ctx.fillRect(p.x-.3,p.y-4,.6,8);}}
}
function relative(p,index,ref){let x=p.slice(index*3,index*3+3);if(ref!=='inertial')x=x.map((v,k)=>v-p[Number(ref)*3+k]);return x;}
function drawTrails(b,origin){if(!showTrails||!history.length)return;
 const samples=history.concat([{p:state.p,planet:state.civilization.terminal?null:state.civilization.planet.p,t:state.t}]);
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 for(let i=0;i<4;i++){
  if(i===3&&!showPlanet)continue;
  ctx.lineWidth=i===3?1.35:1;
  const chunks=16;for(let c=0;c<chunks;c++){const start=Math.max(0,Math.floor(samples.length*c/chunks)-1),end=Math.floor(samples.length*(c+1)/chunks);ctx.beginPath();let pen=false;
   for(let j=start;j<end;j++){const sample=samples[j];if(sample.t<state.t-trailLength||i===3&&!sample.planet){pen=false;continue;}const pos=i===3?sample.planet.map((x,k)=>x-(frame==='inertial'?0:sample.p[Number(frame)*3+k])):relative(sample.p,i,frame),q=pointProject(pos,b,origin);if(!q){pen=false;continue;}if(!pen){ctx.moveTo(q.x,q.y);pen=true;}else ctx.lineTo(q.x,q.y);}
   const t=samples[Math.min(samples.length-1,Math.max(start,end-1))]?.t||0,age=Math.max(0,Math.min(1,1-(state.t-t)/trailLength));
   ctx.strokeStyle=`rgba(${i===3?'119,190,222':colors[i]},${(i===3?.6:.42)*age**1.4})`;ctx.stroke();
  }
 }
 ctx.restore();
}
function drawSun(i,p,now){
 if(!p||p.x< -250||p.x>w+250||p.y< -250||p.y>h+250){$('label'+i).style.display='none';return;}
 const core=p.scale*displayRadius(i),scale=Math.min(2.8,Math.max(.4,5.3/p.z)),radius=Math.max(core*1.6,(i===0?125:i===1?101:82)*scale)*glow;
 if(bodyScale===0&&core>3){const halo=ctx.createRadialGradient(p.x,p.y,core*.8,p.x,p.y,core*2.5);halo.addColorStop(0,`rgba(${colors[i]},${.18*glow})`);halo.addColorStop(.35,`rgba(${colors[i]},${.045*glow})`);halo.addColorStop(1,`rgba(${colors[i]},0)`);ctx.fillStyle=halo;ctx.fillRect(p.x-core*2.5,p.y-core*2.5,core*5,core*5);}
 ctx.globalCompositeOperation='lighter';ctx.drawImage(glows[i],p.x-radius,p.y-radius,radius*2,radius*2);
 const len=(i===0?39:30)*scale*glow;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-.08+i*.035);
 for(let a=0;a<2;a++){ctx.rotate(Math.PI/2);let gradient=ctx.createLinearGradient(-len,0,len,0);gradient.addColorStop(0,`rgba(${colors[i]},0)`);gradient.addColorStop(.42,`rgba(${colors[i]},.12)`);gradient.addColorStop(.5,`rgba(${colors[i]},.66)`);gradient.addColorStop(.58,`rgba(${colors[i]},.12)`);gradient.addColorStop(1,`rgba(${colors[i]},0)`);ctx.fillStyle=gradient;ctx.fillRect(-len,-.42,len*2,.84);}
 ctx.restore();ctx.globalCompositeOperation='source-over';
 if(!bodyRenderer?.available){const tex=sphereSurface('sun'+i,QUALITY[quality].sphere,[],(state?.t||0)*.2+i);ctx.drawImage(tex,p.x-core,p.y-core,core*2,core*2);}
 const label=$('label'+i);label.style.display=showLabels?'block':'none';label.style.transform=`translate(${Math.min(w-40,p.x+Math.max(core+10,14*scale))}px,${Math.max(10,Math.min(h-40,p.y+11*scale))}px)`;
}
function drawPlanet(b,origin){
 const civ=state?.civilization,label=$('planetLabel');
 $('findPlanet').hidden=true;
 if(!civ||!showPlanet){label.style.display='none';return;}
 let p=civ.planet.p;if(frame!=='inertial')p=p.map((x,k)=>x-state.p[Number(frame)*3+k]);
 const q=pointProject(p,b,origin);if(!q||q.x<0||q.x>w||q.y<0||q.y>h){label.style.display='none';$('findPlanet').hidden=false;$('findPlanet').textContent=civ.terminal?'行星最后位置在视野外 · 查看':'行星在视野外 · 跟随';return;}
 const r=q.scale*displayRadius(3),marker=r<3;
 if(!bodyRenderer?.available&&r>=.3){const lights=[0,1,2].map(i=>{const delta=civ.planet.p.map((x,k)=>state.p[i*3+k]-x),len=Math.hypot(...delta),unit=delta.map(x=>x/len);return[dot(unit,b.right),dot(unit,b.up),dot(unit,b.back),Math.min(1.5,civ.rules.luminosity[i]/(len*len))];});ctx.drawImage(sphereSurface('planet',QUALITY[quality].sphere,lights,state.t*.03,civ.climate.temperature),q.x-r,q.y-r,r*2,r*2);}
 if(marker){ctx.strokeStyle='#9bcfe5b3';ctx.lineWidth=.8;ctx.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2+.22;ctx.moveTo(q.x+5.5*Math.cos(a),q.y+5.5*Math.sin(a));ctx.arc(q.x,q.y,5.5,a,i*Math.PI/2+1.0);}ctx.stroke();}
 label.textContent=civ.terminal?`行星 · 第 ${((state.retiredPlanet?.at??civ.t)*1000).toFixed(0)} 年记录`:marker?'三体星 · 定位':'三体星';label.style.display=showLabels||civ.terminal?'block':'none';label.style.transform=`translate(${Math.max(8,Math.min(w-(marker||civ.terminal?130:80),q.x+Math.max(r,5.5)+9))}px,${Math.max(10,Math.min(h-40,q.y+8))}px)`;
}
function fillEvents(element,entries){element.replaceChildren(...entries.map(e=>{const li=document.createElement('li'),time=document.createElement('time'),text=document.createElement('span');time.textContent=`第 ${e.year.toFixed(1)} 叙事年`;text.textContent=e.text;li.className=e.kind;time.title=e.kind==='civilization'?'文明纪事':e.kind==='astronomy'?'天文观测':'世界记录';if(e.superseded){li.classList.add('superseded');text.textContent='[旧版误判 · 已更正] '+e.text;}li.append(time,text);return li;}));}
function readoutText(id,text){const el=$(id);if(el.textContent!==text)el.textContent=text;}
function updateYearReadout(year){const display=readoutYears(year);readoutText('yearNumber',display.number);readoutText('yearUnit',display.unit);$('worldYear').title=`第 ${year.toFixed(1)} 年`;}
function civilizationUI(){
 const civ=state?.civilization;if(!civ)return;
 readoutText('worldEra',civ.climate.era);readoutText('temperatureNumber',readoutDecimal(civ.climate.temperature));readoutText('hydration',civ.terminal?'观测终止':civ.climate.bodyState);
 const evidence=civ.climate.eraEvidence;$('eraContext').hidden=!evidence;$('eraAssessment').hidden=!evidence;
 if(evidence){
  const brief=civ.climate.era==='观测中'?'积累连续观测':evidence.reason.includes('确认')?'环境变化确认中':civ.climate.radiationTemperature< -55?'辐射偏冷':civ.climate.radiationTemperature>70?'辐射偏热':civ.climate.era==='乱纪元'?'辐射环境波动':'近期辐射平稳';
  readoutText('eraContext',(civ.climate.sky?civ.climate.sky+' · ':'')+brief);
  readoutText('eraRadiation',readoutDecimal(civ.climate.radiationTemperature)+' ℃');readoutText('eraFlux',civ.climate.flux.toFixed(1)+' W/m²');readoutText('eraSwing',(evidence.fluxSwing*100).toFixed(1)+'%');readoutText('eraRange',evidence.tempRange.toFixed(1)+' ℃');readoutText('eraCoverage',Math.floor(evidence.coverage*100)+'%');readoutText('eraReason',evidence.reason+'。');
 }
 const incubation=!civ.alive&&!civ.terminal&&!civ.eco?.extinct&&!civ.climate.cause&&(!civ.eco||civ.climate.bodyState==='浸泡'&&civ.eco.health>=35&&(!civ.eco.collapsed||civ.climate.era==='恒纪元'));
 readoutText('civIdentity',civ.alive?`第 ${civ.number} 号文明 · ${civ.eco?civ.status:civ.stageName||"复苏初期"}`:civ.terminal?(civ.lastDeath?`第 ${civ.lastDeath.number} 号文明已毁灭`:'行星观察已终止'):civ.eco?.extinct?(civ.history?.recovery?'遗迹世界 · 生命恢复中':'遗迹世界 · 生存群体已消亡'):civ.eco?.collapsed?'社会崩溃 · 幸存者等待重建':incubation?'环境适宜 · 等待文明苏醒':'环境不适宜 · 等待文明苏醒');
 const years=readoutYears(civ.alive?civ.lifespan:Math.max(0,(civ.rules.birthDuration-civ.suitable)*YEARS_PER_UNIT));
 readoutText('civMetricLabel',civ.alive?'已存活':incubation?'还需':civ.terminal?'观测记录已封存':'等待适宜环境');
 readoutText('civMetricNumber',civ.alive||incubation?years.number:'');
 readoutText('civMetricUnit',civ.alive||incubation?years.unit:'');
 $('civilizationStatus').title=civ.alive?`已存活 ${civ.lifespan.toFixed(1)} 叙事年`:'';
 $('civSummary').textContent=civ.terminal?(civ.history?'行星历史已封存。三星继续演算，忽略无法解析的行星残余物。':'行星历史已封存，最后状态已保存。'):civ.eco?.extinct?(civ.history?.recovery?'文明群体已消亡；深层生命进入漫长恢复，复苏过程受环境制约。':'行星仍在运行；没有可用的生命恢复途径。'):civ.eco?.collapsed?'幸存群体保留着部分知识，等待环境与储备允许重建。':civ.alive?`第 ${civ.number} 号文明 · ${civ.stageName}。${civ.status||civ.climate.bodyState}。`:`正在等待第 ${civ.number} 号文明的适宜环境。`;
 const continuity=civ.historyPolicy==='persistent-world/v4'?null:civ.eco?.continuity;
 $('continuityInfo').hidden=!continuity&&!civ.history;
 if(civ.history)$('continuityInfo').textContent=civ.history.recovery?'生命恢复 '+Math.floor(civ.history.recovery.progress/civ.history.recovery.required*100)+'%。只有适宜环境才能积累恢复进度，再次受灾会倒退；不保证何时出现下一轮文明。':'同一个世界，多轮文明兴亡。正常脱水与纪元更替不换号；严重损伤或储备耗尽可能终结文明。';
 if(continuity)$('continuityInfo').textContent=`社会延续 ${continuity.value.toFixed(0)} / 100。长期乱纪元与休眠会损耗社会联系；归零时本轮文明终结，幸存者须等待恒纪元重建。短暂避难不换号。`;
 $('cycleStatus').textContent=civ.alive?`第 ${civ.number} 号文明 · ${civ.status||civ.stageName}${continuity?' · 社会延续 '+continuity.value.toFixed(0)+'/100':''}`:civ.eco?.collapsed?`第 ${civ.number-1} 号文明已结束 · 等待第 ${civ.number} 号文明重建`:civ.terminal?'行星历史已封存':civ.eco?.extinct?(civ.history?.recovery?'生命恢复中 · 等待新的文明条件':'遗迹世界 · 无可用的生命恢复途径'):`等待第 ${civ.number} 号文明苏醒`;
 $('civilizationHealth').hidden=!civ.eco;$('civilizationHealth').textContent=civ.eco?`生存余量 ${civ.eco.health.toFixed(0)} / 100 · 储备 ${civ.narrative.stats.resources.toFixed(0)} / 100 · 庇护 ${civ.narrative.stats.shelter.toFixed(0)} / 100` : '';renderEngineering(civ);const key=JSON.stringify(civ.logs);if(key===lastEventKey)return;lastEventKey=key;
 fillEvents($('recentEvents'),civ.logs.slice(0,3));fillEvents($('allEvents'),civ.logs);if($('civDetails').open)refreshChronicle();
 $('civRanking').replaceChildren(...[...civ.records].sort((a,b)=>b.lifespan-a.lifespan).slice(0,8).map(r=>{const li=document.createElement('li');li.textContent=`第 ${r.number} 号文明 · ${r.lifespan.toFixed(1)} 叙事年 · 终结于${r.cause}`;return li;}));
 if(!civ.records.length){const li=document.createElement('li');li.textContent='尚无已结束的文明记录。';$('civRanking').append(li);}
}
let engineeringViewKey='';
function renderEngineering(civ){
 const root=$('lateEngineering'),data=civ.engineering;root.hidden=!data;if(!data)return;
 const labels={refuge:'分布式深层庇护网',power:'地下能源与循环系统',watch:'深空联合观测阵列',orbit:'轨道科研平台',voyage:'远航技术验证工程'};
 const key=JSON.stringify([data.job&&[data.job.id,Math.floor(data.job.progress/data.job.required*100),data.job.blocked],Object.entries(data.facilities).map(([id,f])=>[id,Math.floor(f.condition)]),data.discoveries]);if(key===engineeringViewKey)return;engineeringViewKey=key;
 $('engineeringJob').textContent=data.job?`${labels[data.job.id]} · ${Math.floor(data.job.progress/data.job.required*100)}%${data.job.blocked?' · '+data.job.blocked+'，暂停施工':''}`:Object.keys(data.facilities).length===5?'主要工程已建成，后续继续维护、修复和运行验证。':'暂无在建工程，成熟文明会根据知识、储备与协作条件评估立项。';
 $('engineeringFacilities').replaceChildren(...Object.entries(data.facilities).map(([id,f])=>{const li=document.createElement('li');li.textContent=`${labels[id]} · 完好度 ${Math.floor(f.condition)}%${f.condition===0?' · 停止运行':f.condition<35?' · 低效运行':''}`;return li;}));
 $('engineeringResults').textContent=`已完成 ${Object.keys(data.facilities).length} 项工程 · 累计 ${data.discoveries} 次运行与验证记录`;
}
function updateClock(){let date=new Date();$('clockTime').textContent=date.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});$('clockDay').textContent=date.toLocaleDateString('en-US',{weekday:'long'}).toUpperCase();$('clockDate').textContent=`${date.getFullYear()} / ${String(date.getMonth()+1).padStart(2,'0')} / ${String(date.getDate()).padStart(2,'0')}`;}
setInterval(updateClock,1000);updateClock();
function protectLabels(){
 const obstacles=['clock','chronicle'].map(id=>$(id).getBoundingClientRect()).filter(r=>r.width&&r.height);
 for(const id of ['label0','label1','label2','planetLabel']){const label=$(id),r=label.getBoundingClientRect();label.style.visibility=obstacles.some(o=>r.right>o.left&&r.left<o.right&&r.bottom>o.top&&r.top<o.bottom)?'hidden':'visible';}
}
function ui(){if(!state)return;civilizationUI();protectLabels();$('simTime').textContent=state.t.toFixed(5);$('energyError').textContent=Math.abs(state.de).toExponential(2);$('diagEnergy').textContent=state.e.toFixed(8);$('diagDist').textContent=state.r.toFixed(5);$('diagStep').textContent=state.model?(state.minStep.toExponential(2)+'～'+state.h):state.h;$('diagIntegrator').textContent=state.model?'DOPRI 5(4) · 自适应':'Velocity Verlet · 固定步长';$('diagPhysicalTime').textContent=state.model?state.physicalYears.toFixed(4)+' 年':'未标定';$('diagAngular').textContent=state.model?state.angularError.toExponential(2):'—';
 for(let i=0;i<3;i++)$('coords'+i).textContent=state.p.slice(i*3,i*3+3).map(v=>(v>=0?'+':'')+v.toFixed(2)).join('  ');
 $('diagCompare').textContent=twin?(twin.reason||Math.abs(twin.t-state.t)>1e-8?'对照已停止':Math.sqrt(state.p.reduce((s,x,i)=>s+(x-twin.p[i])**2,0)/3).toExponential(3)):'未启用';
 $('runStatus').textContent=loading?'正在读取世界':state.reason?'演算已停止':hostPaused?'宿主已暂停':stopped()?'演算已暂停':'实时演算中';
 updateYearReadout(state.t*YEARS_PER_UNIT);
 $('step').textContent=`单步 +${(state.h*YEARS_PER_UNIT).toFixed(2).replace(/0+$/,'').replace(/\.$/,'')} 年`;
 $('performanceInfo').textContent=`${bodyRenderer?.available?'WebGL2 球体':'兼容绘图'} · 上限 ${Math.min(fps,hostFps)} FPS · 像素密度 ${dpr.toFixed(1)}×。画质不改变积分精度。`;
 $('viewName').textContent=$('camera').selectedOptions[0].textContent.split(' · ')[0];
}
function playbackUI(){$('pause').innerHTML=stopped()?'<svg viewBox="0 0 24 24"><path d="m8 5 11 7-11 7Z"/></svg>':'<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>';$('pause').ariaLabel=paused?'继续':'暂停';$('panelPause').textContent=paused?'继续演算':'暂停演算';$('step').disabled=!paused||busy||!ready||loading||hostPaused;ui();}
function togglePause(){if(state?.reason){notify(state.reason,true);return;}paused=!paused;credit=0;playbackUI();}
function init(newScene=scene,center=true,onReady=null){
 const request=structuredClone(newScene),token=++generation;
 if(request.checkpoint?.civilization?.terminal&&request.checkpoint.civilization.climate.cause==='天体逃逸'&&request.checkpoint.civilization.observationVersion!==2){const backup='threeBody.beforeRecovery.'+(request.worldId||'import');if(!storageRead(backup)&&!storageWrite(backup,request)){notify('未能备份旧世界，请先导出完整检查点后再接续。',true);return;}}
 pendingWorker?.terminate();loading=true;credit=0;
 const url=URL.createObjectURL(new Blob([$('physics-source').textContent,'\n',$('worker-source').textContent],{type:'text/javascript'}));
 let candidate;try{candidate=new Worker(url);}catch{loading=false;notify('无法启动演算线程，当前世界已保留。',true);return;}finally{URL.revokeObjectURL(url);}
 pendingWorker=candidate;
 const timer=setTimeout(()=>fail('演算线程启动超时。原存档未修改。'),180000);
 function fail(message){if(token!==generation)return;clearTimeout(timer);candidate.terminate();pendingWorker=null;loading=false;if(!ready&&request.checkpoint){notify(message+' 原存档已保留，可导出后检查。',true);return;}notify(message+' 当前世界已保留。',true);playbackUI();}
 candidate.onerror=()=>{if(worker===candidate){busy=false;paused=true;playbackUI();notify('演算线程异常，已保留最后状态，可导出检查点。',true);}else fail('演算线程启动失败。');};
 candidate.onmessage=({data:d})=>{
  if(d.type==='progress'){notify(d.message,true);return;}
  if(d.type==='error'){if(worker===candidate){busy=false;paused=true;notify(d.message,true);playbackUI();}else fail(d.message);return;}
  if(d.type==='ready'){
   if(token!==generation){candidate.terminate();return;}
   if(latestCheckpoint&&ready)worldLibrary.save(saveEnvelope());
   clearTimeout(timer);worker?.terminate();worker=candidate;pendingWorker=null;loading=false;ready=true;busy=false;history=[];target=[0,0,0];lastEventKey='';
   scene=structuredClone(request.initial||request);delete scene.checkpoint;delete scene.view;
   worldId=request.worldId||crypto.randomUUID?.()||String(Date.now());worldStarted=request.worldStarted||new Date().toISOString();
   if(request.checkpoint){paused=true;compare=['same','half','perturb'].includes(request.compare)?request.compare:'';$('compare').value=compare;restoreView(request.view);}
   $('sceneName').textContent=scene.name||'自定义三体';$('sceneNote').textContent=scene.note||'自定义初始状态';
   $('worldSeed').value=Number.isInteger(scene.seed)?String(scene.seed):'';
   $('seedVersion').value=scene.confinement?'v5':scene.historyPolicy==='persistent-world/v4'?'v4':scene.model==='science-fiction/v3'?'v3':scene.generator==='bounded-three-body/v1'?'v1':'v2';
   $('modelVersion').textContent=scene.confinement?'文明世界 v5':scene.historyPolicy==='persistent-world/v4'?'持续世界 v4':scene.model==='science-fiction/v3'?'环境与文明 v3':'历史规则 v1 / v2';$('modelHelp').textContent=scene.confinement?'引力演算叠加科幻外围约束，使远离的天体有机会返回；同一世界持续演化，不自动重置轨道。约束不保证文明存活，恒星接触时暂停。':scene.historyPolicy==='persistent-world/v4'?'层级三星随机初值；同一世界内文明兴亡，轨道持续演算。稳定性筛选不能保证永久稳定；生命恢复是科幻演绎。':scene.model==='science-fiction/v3'?'引力与温度按统一物理单位计算；文明能力、灾害耐受与叙事年属于科幻设定。':'这个世界保留历史计算规则。生成随机新世界即可使用文明世界 v5，旧存档不会自动改写。';$('seedInfo').textContent=Number.isInteger(scene.seed)?`种子 ${scene.seed} · ${scene.familyName||'紧凑分布 v1'}。重演保留当前初值；生成新世界使用文明世界 v5。`:'当前是固定初值场景；重演不会随机改变轨道。';
   $('preset').value=Number.isInteger(scene.seed)?'random':Object.keys(presets).find(k=>presets[k].name===scene.name)||'custom';
   $('sceneEditor').value=JSON.stringify({m:scene.m,p:scene.p,v:scene.v,h:scene.h||.0002,observer:scene.observer,...(scene.model?{model:scene.model}:{}),...(scene.historyPolicy?{historyPolicy:scene.historyPolicy}:{}),...(scene.confinement?{confinement:scene.confinement}:{})},null,2);
   $('notice').hidden=true;lastSave=performance.now();onReady?.();
  }
  if(worker!==candidate)return;
  busy=false;state=d.state;twin=d.compare;latestCheckpoint=d.checkpoint;
  if(d.type==='ready'){const saved=saveEnvelope();worldLibrary.save(saved);storageWrite(storageKeys.auto,saved);refreshSaveStatus();}
  const incoming=d.type==='ready'?[...(request.chronicle||[]),...state.civilization.logs,...(d.newEvents||[])]:d.newEvents||[];if(incoming.length)chronicles.append(worldId,incoming);
  if(d.recoveryNotice){compare='';$('compare').value='';notify(d.recoveryNotice,true);}
  if(!history.length&&!d.samples.length)history.push({p:[...state.p],planet:state.civilization.terminal?null:[...state.civilization.planet.p],t:state.t});history.push(...d.samples);
  let cut=0;while(cut<history.length&&history[cut].t<state.t-trailLength)cut++;if(cut)history.splice(0,cut);
  if(history.length>7600)history.splice(0,history.length-7600);
  if(state.reason){paused=true;notify(state.reason,true);}playbackUI();
  if(d.type==='ready'&&$('worldHistory').open)refreshWorldHistory().catch(e=>notify(e.message,true));
 };
 candidate.postMessage({type:'init',scene:request,center,compare});ui();
}
$('bodyRows').innerHTML=names.map((name,i)=>`<div class="body-row" style="--star:rgb(${colors[i]})"><i></i><span>恒星 ${name}</span><code id="coords${i}">—</code></div>`).join('');
function resetCamera(){cameraPan=[0,0,0];yaw=.15;pitch=.30;roll=0;orientationGoal=null;cameraZoom=1;orbitAutoFrame=true;orbitAnchor=[0,0,0];orbitDistance=5.3;overviewView=null;returningUntil=0;freePos=[0,0,5.3];}
function chooseCamera(next){
 if(next===cameraMode)return;
 if(cameraMode==='orbit')overviewView={yaw,pitch,roll,distance,target:[...target]};
 if(next==='free'){const b=basis();freePos=target.map((x,k)=>x+b.back[k]*distance);}
 if(next==='orbit'&&overviewView){orientationGoal={yaw:overviewView.yaw,pitch:overviewView.pitch,roll:overviewView.roll};orbitAnchor=[...overviewView.target];orbitDistance=overviewView.distance;orbitAutoFrame=false;returningUntil=performance.now()+2800;}
 cameraMode=next;cameraZoom=1;cameraPan=[0,0,0];$('selectionBar').hidden=true;lastInteraction=performance.now();$('camera').value=next;
 $('returnOverview').hidden=['orbit','free'].includes(next);
}
function updateCameraRig(dt,b,now){
 if(cameraMode==='free')return;
 const stars=[0,1,2].map(i=>relative(state.p,i,frame));
 const planet=state.civilization.planet.p.map((x,k)=>x-(frame==='inertial'?0:state.p[Number(frame)*3+k]));
 let desired;
 if(cameraMode==='orbit'){
  const initialExtent=(scene.generator==='structured-three-body/v2'||scene.model==='science-fiction/v3')?Math.max(...[0,1,2].map(i=>Math.hypot(...scene.p.slice(i*3,i*3+3)))):0;
  const nearby=[...stars,...(showPlanet&&!state.civilization.terminal?[planet]:[])].filter(p=>Math.hypot(...p)<Math.max(8,initialExtent*3));
  desired=orbitAutoFrame&&nearby.length?cameraFrame(nearby,b,w,h,{maximum:Math.max(12,initialExtent*5),...(scene.historyPolicy==='persistent-world/v4'?{verticalSpan:.13,verticalOffset:.15}:{})}):{target:orbitAnchor,distance:orbitDistance};
 }else{
  const index=cameraMode==='planet'?3:Number(cameraMode),positions=[...stars,planet];
  desired=observationFrame(positions[index],positions.filter((_,i)=>i!==index),displayRadius(index),b,w,h);
  desired.distance=Math.max(minimumCameraDistance(),desired.distance*cameraZoom);
  desired.target=desired.target.map((x,k)=>x+cameraPan[k]);
 }
 if(!rigReady||reduced){distance=desired.distance;target=[...desired.target];rigReady=true;}
 else{distance=cameraDampDistance(distance,desired.distance,dt);target=target.map((x,k)=>Math.abs(x-desired.target[k])<distance*.0008?x:cameraDamp(x,desired.target[k],dt));}
 $('returnOverview').hidden=['orbit','free'].includes(cameraMode);
}
function zoomCamera(factor,x=w/2,y=h/2){
 if(!state||!Number.isFinite(factor)||factor<=0)return;
 const b=basis();let nextDistance,base;
 if(cameraMode==='free'){
  const change=distance*(factor-1),shift=cursorZoomShift(b,w,h,x,y,-change);
  freePos=freePos.map((v,k)=>v+b.back[k]*change+shift[k]);
 }else{
  if(cameraMode==='orbit')nextDistance=Math.max(.3,Math.min(10000,distance*factor));
  else{
   const positions=[0,1,2].map(i=>relative(state.p,i,frame));
   positions.push(state.civilization.planet.p.map((v,k)=>v-(frame==='inertial'?0:state.p[Number(frame)*3+k])));
   const index=cameraMode==='planet'?3:Number(cameraMode);
   base=observationFrame(positions[index],positions.filter((_,i)=>i!==index),displayRadius(index),b,w,h);
   nextDistance=Math.max(minimumCameraDistance(),Math.min(base.distance*8,Math.max(base.distance*.34,distance*factor)));
  }
  const shift=cursorZoomShift(b,w,h,x,y,distance-nextDistance);
  target=target.map((v,k)=>v+shift[k]);distance=nextDistance;rigReady=true;
  if(cameraMode==='orbit'){orbitAutoFrame=false;orbitAnchor=[...target];orbitDistance=distance;}
  else{cameraZoom=distance/base.distance;cameraPan=target.map((v,k)=>v-base.target[k]);}
 }
 orientationGoal=null;lastInteraction=performance.now();
}
function setPanel(open){$('panel').hidden=!open;$('clock').setAttribute('aria-expanded',String(open));if(open)$('closePanel').focus();else $('clock').focus();}
function toggleClean(){clean=!clean;document.body.classList.toggle('clean',clean);$('restore').hidden=!clean;if(clean){setPanel(false);document.body.classList.add('active');setTimeout(()=>document.body.classList.remove('active'),2500);}}
async function fullScreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notify('当前窗口不支持全屏，请在独立浏览器中按 F11。');}}
$('clock').onclick=$('settings').onclick=()=>setPanel($('panel').hidden);$('closePanel').onclick=()=>setPanel(false);$('pause').onclick=$('panelPause').onclick=togglePause;$('reset').onclick=()=>{resetCamera();init();};$('fullscreen').onclick=fullScreen;$('hide').onclick=$('restore').onclick=toggleClean;
$('preset').onchange=e=>{resetCamera();if(e.target.value==='random')newWorld();else if(presets[e.target.value])init(presets[e.target.value]);};function applyPlaybackSpeed(){speed=$('speed').value==='custom'?customSpeed:170;credit=0;$('speedValue').textContent=(speed>=1e6?speed.toExponential(2):speed)+' 叙事年/秒';$('speedValue').title=String(speed)+' 叙事年/秒';ui();}
$('speed').onchange=()=>{const custom=$('speed').value==='custom';$('customSpeedControl').hidden=!custom;$('customSpeed').value=customSpeed;$('customSpeed').removeAttribute('aria-invalid');$('customSpeedError').hidden=true;applyPlaybackSpeed();};
$('customSpeed').oninput=e=>{const field=$('customSpeed'),value=field.valueAsNumber,valid=Number.isFinite(value)&&value>=.01;field.setAttribute('aria-invalid',String(!valid));$('customSpeedError').hidden=valid;if(valid){customSpeed=value;applyPlaybackSpeed();if(e?.type==='input')saveSettings();}};
$('step').onclick=()=>{if(!busy&&ready&&paused&&!loading&&!hostPaused){busy=true;$('step').disabled=true;worker.postMessage({type:'advance',steps:1});}};
$('camera').onchange=e=>{chooseCamera(e.target.value);$('viewName').textContent=e.target.selectedOptions[0].textContent.split(' · ')[0];$('cameraHelp').textContent=cameraMode==='free'?'拖动转向；WASD 移动，Q / E 升降，Z / C 滚转，Shift 加速。':'选择天体进入中景，滚轮以鼠标位置为中心缩放；返回全景可恢复先前构图。';};
$('returnOverview').onclick=()=>{chooseCamera('orbit');saveSettings();};
$('frame').onchange=e=>{frame=e.target.value;cameraPan=[0,0,0];overviewView=null;orbitAutoFrame=true;rigReady=false;};$('autoOrbit').onchange=e=>autoOrbit=e.target.checked;$('trails').onchange=e=>showTrails=e.target.checked;$('showLabels').onchange=e=>showLabels=e.target.checked;$('starfield').onchange=e=>showStars=e.target.checked;
$('glow').oninput=e=>{glow=+e.target.value;$('glowValue').textContent=Math.round(glow*100)+'%';};$('trailLength').oninput=e=>{trailLength=+e.target.value;$('trailValue').textContent=(trailLength*1000).toLocaleString('zh-CN')+' 年';};$('compare').onchange=e=>{compare=e.target.value;init();};
async function chronicleEvents(){const id=worldId,at=state?.t,serial=state?.civilization.eventSerial;const events=await chronicles.all(id);return events.filter(e=>e.t<=at+1e-9&&(!Number.isSafeInteger(e.id)||e.id<=serial));}
let chronicleViewToken=0;
async function refreshChronicle(){const token=++chronicleViewToken,id=worldId;const events=await chronicleEvents();if(token!==chronicleViewToken||id!==worldId)return;fillEvents($('allEvents'),events.slice(0,1000));$('archiveStatus').textContent=`已收录 ${events.length} 条记录。面板显示最近 1000 条，导出包含本机已保存的完整档案。`; }
$('civDetails').addEventListener('toggle',()=>{if($('civDetails').open)refreshChronicle();});
$('openArchive').onclick=()=>{setPanel(true);$('civDetails').open=true;$('civDetails').scrollIntoView({block:'start'});};
let worldListToken=0,worldListLimit=12,worldLogRecovery=null;
async function refreshWorldHistory(){
 const token=++worldListToken;$('worldHistoryStatus').textContent='正在读取本机世界历史…';
 if(latestCheckpoint)await worldLibrary.save(saveEnvelope());
 worldLogRecovery??=chronicles.worlds().then(rows=>worldLibrary.recoverLogs(rows));await worldLogRecovery;
 const rows=await worldLibrary.list();if(token!==worldListToken)return;
 const query=$('worldHistorySearch').value.trim(),matches=rows.filter(r=>!query||String(r.seed??'').includes(query)||r.name.includes(query));
 $('worldHistoryStatus').textContent=`本机共 ${rows.length} 次世界记录，匹配 ${matches.length} 次。同一种子重演会保留为不同记录。`;
 $('worldHistoryList').replaceChildren(...matches.slice(0,worldListLimit).map(r=>{
  const li=document.createElement('li'),title=document.createElement('strong'),meta=document.createElement('p'),actions=document.createElement('div');
  title.textContent=r.seed===null?r.name:`种子 ${r.seed}`;meta.className='help';meta.textContent=`${r.version} · 第 ${Number(r.year).toLocaleString('zh-CN',{maximumFractionDigits:1})} 叙事年 · ${r.status}${r.id===worldId?' · 当前世界':''}${r.updated?' · '+new Date(r.updated).toLocaleString('zh-CN'):''}`;
  actions.className='history-actions';
  const action=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){notify(e.message,true);}finally{b.disabled=false;}};actions.append(b);};
  if(r.envelope){action('继续',async()=>importWorld(structuredClone(r.envelope)));action('重演初值',async()=>{resetCamera();init(structuredClone(r.envelope.initial),true,()=>notify('已从历史初值开启新一轮，原记录保留。'));});}
  else if(r.seed!==null&&['narrative-world/v5','persistent-world/v4','science-fiction/v3','structured-three-body/v2','bounded-three-body/v1'].includes(r.version))action('按种子重演',async()=>{resetCamera();init(generateWorld(r.seed,r.version));});
  action('查看日志',async()=>{const events=await chronicles.all(r.id);$('historyLogTitle').textContent=r.seed===null?'旧世界日志':`种子 ${r.seed} · 历史日志`;$('historyLogStatus').textContent=`共 ${events.length} 条记录，显示最近 200 条；导出可保存全部。`;$('historyLog').hidden=false;fillEvents($('historyLogEvents'),events.slice(0,200));});
  action('导出',async()=>{const events=await chronicles.all(r.id);const output=r.envelope?{...r.envelope,chronicle:events.filter(e=>e.t<=r.envelope.checkpoint.physics.t+1e-9&&(!Number.isSafeInteger(e.id)||e.id<=r.envelope.checkpoint.civilization.eventSerial))}:r.archive?{...r.archive,civilization:{...r.archive.civilization,logs:events}}:{format:'three-body-history-log/v1',worldId:r.id,seed:r.seed,logs:events};download(JSON.stringify(output,null,2),`world-${r.seed??'unknown'}-${r.id}.json`);});
  li.append(title,meta,actions);return li;
 }));$('moreWorlds').hidden=matches.length<=worldListLimit;
}
$('worldHistory').addEventListener('toggle',()=>{if($('worldHistory').open)refreshWorldHistory().catch(e=>notify(e.message,true));});
$('worldHistorySearch').oninput=()=>{worldListLimit=12;refreshWorldHistory().catch(e=>notify(e.message,true));};
$('refreshWorldHistory').onclick=()=>refreshWorldHistory().catch(e=>notify(e.message,true));
$('moreWorlds').onclick=()=>{worldListLimit+=12;refreshWorldHistory().catch(e=>notify(e.message,true));};
$('closeHistoryLog').onclick=()=>$('historyLog').hidden=true;
async function importCivilizationArchive(s){
 const c=s.civilization;if(!c||!Array.isArray(c.logs)||c.logs.length>100000||c.logs.some(e=>!e||!Number.isFinite(e.t)||!Number.isFinite(e.year)||typeof e.text!=='string'||e.text.length>500||!['observation','era','birth','death','terminal','civilization','astronomy'].includes(e.kind))||!Number.isFinite(c.t)||c.t<0||!Number.isInteger(s.seed)||s.seed<0||s.seed>0xffffffff)throw Error('文明日志格式无效。');
 const id=typeof s.worldId==='string'&&s.worldId.length<=150?s.worldId:crypto.randomUUID(),version=s.generator==='narrative-world/v5'?'narrative-world/v5':c.historyPolicy==='persistent-world/v4'?'persistent-world/v4':c.model==='science-fiction/v3'?'science-fiction/v3':'版本未记录';
 await chronicles.append(id,c.logs);await worldLibrary.put({id,seed:s.seed,name:'导入的文明日志',version,year:c.t*1000,updated:new Date().toISOString(),started:'',status:'仅日志 · 无完整检查点',logsOnly:true,archive:structuredClone(s)});
 $('worldHistory').open=true;await refreshWorldHistory();notify('日志已加入世界历史。仅日志不能恢复轨道进度；可查看历史，已知版本可从种子重演。');
}
function newWorld(seed){try{const next=seed===undefined?freshWorld():generateWorld(seed,$('seedVersion').value);resetCamera();init(next,true,()=>{paused=reduced;notify(`新世界已生成 · 种子 ${next.seed}`);});}catch(e){notify(e.message,true);}}
$('newWorld').onclick=$('restartWorld').onclick=()=>newWorld();
$('replayWorld').onclick=()=>{resetCamera();init(scene,true,()=>notify('已重演相同初值，轨道与事件会再次复现。'));};
$('applySeed').onclick=()=>{const raw=$('worldSeed').value.trim();if(!/^\d{1,10}$/.test(raw)){notify('请输入 0～4294967295 的整数种子。');return;}newWorld(Number(raw));};
$('showChronicle').onchange=e=>$('chronicle').hidden=!e.target.checked;
$('showPlanet').onchange=e=>showPlanet=e.target.checked;
$('exportChronicle').onclick=async()=>{if(!state?.civilization)return;const id=worldId,snapshot=structuredClone(state.civilization),metadata={scene:scene.name,seed:scene.seed,generator:scene.generator,worldId:id};await chronicles.append(id,snapshot.logs);const events=(await chronicles.all(id)).filter(e=>e.t<=snapshot.t+1e-9&&(!Number.isSafeInteger(e.id)||e.id<=snapshot.eventSerial));download(JSON.stringify({format:'civilization-archive/v2',...metadata,model:'轨道观测与随机文明纪事；非真实气候或社会预测',civilization:{...snapshot,logs:events}},null,2),'civilization-archive.json');notify('本机已保存的完整文明日志已导出。');};
$('export').onclick=async()=>{if(!latestCheckpoint||loading)return;const envelope=structuredClone(saveEnvelope());const events=await chronicles.all(envelope.worldId);envelope.chronicle=events.filter(e=>e.t<=envelope.checkpoint.physics.t+1e-9&&(!Number.isSafeInteger(e.id)||e.id<=envelope.checkpoint.civilization.eventSerial));download(JSON.stringify(envelope,null,2),'three-body-world-'+envelope.checkpoint.physics.t.toFixed(3)+'.json');notify('完整世界与文明档案已导出。');};
// The same validation source is also evaluated locally to reject malformed input before resetting a running scene.
const validate=Function($('physics-source').textContent+'; return validateScene;')();
function importWorld(s){
 if(s?.format==='civilization-archive/v2'){importCivilizationArchive(s).catch(e=>notify('日志导入失败：'+e.message,true));return;}

 if(s?.format==='three-body-world/v2'){
  if(s.chronicle!==undefined&&(!Array.isArray(s.chronicle)||s.chronicle.some(e=>!e||!Number.isFinite(e.t)||!Number.isFinite(e.year)||typeof e.text!=='string'||e.text.length>500||!['observation','era','birth','death','terminal','civilization','astronomy'].includes(e.kind))))throw Error('完整事件档案格式无效。');
  validate(s.initial);validate(s.checkpoint?.physics);init(s,false,()=>notify('世界检查点已恢复。点击继续接着演变。'));
 }else{validate(s);init(s,false,()=>{paused=true;notify('旧格式状态已导入，文明从新的观测段开始。');});}
}
$('import').onclick=()=>$('fileInput').click();$('fileInput').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>20000000)throw Error('文件过大，请选择小于 20 MB 的 JSON。');importWorld(JSON.parse(await file.text()));}catch(err){notify('导入失败：'+err.message,true);}e.target.value='';};
$('saveWorld').onclick=()=>{if(!latestCheckpoint||loading)return;worldLibrary.save(saveEnvelope());if(storageWrite(storageKeys.manual,saveEnvelope())){refreshSaveStatus();notify('已保存完整检查点。');}};
for(const [id,key] of [['loadWorld','manual'],['resumeWorld','auto']])$(id).onclick=()=>{try{const saved=storageRead(storageKeys[key]);if(!saved)throw Error('没有可用的本机存档。');importWorld(saved);}catch(e){notify('读取失败：'+e.message,true);}};
$('bodyScale').onchange=e=>{bodyScale=Number(e.target.value);cameraZoom=1;cameraPan=[0,0,0];};
$('quality').onchange=e=>{quality=e.target.value;resize();};$('fps').onchange=e=>fps=Number(e.target.value);
document.querySelector('.panel-content').addEventListener('change',saveSettings);
refreshSaveStatus();
for(const key of [storageKeys.manual,storageKeys.auto]){const saved=storageRead(key);if(saved?.format==='three-body-world/v2'&&saved.worldId&&saved.initial&&saved.checkpoint?.civilization&&saved.checkpoint?.physics)worldLibrary.save(saved);}
$('applyScene').onclick=()=>{try{let s=JSON.parse($('sceneEditor').value);validate(s);s.name='自定义三体';s.note='自定义初值 · 质心参考系';delete s.t;init(s,true,()=>{paused=true;notify('初值已应用。点击继续开始演算。');});}catch(err){notify('初值无效：'+err.message,true);}};
canvas.addEventListener('pointerdown',e=>{pointerStart={x:e.clientX,y:e.clientY,moved:false};orientationGoal=null;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);lastInteraction=performance.now();});
canvas.addEventListener('pointermove',e=>{let old=pointers.get(e.pointerId);if(!old)return;if(pointerStart&&!pointerStart.moved&&(Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>6||pointers.size>1)){pointerStart.moved=true;if(cameraMode==='orbit'){orbitAutoFrame=false;orbitAnchor=[...target];orbitDistance=distance;}}const dx=e.clientX-old.x,dy=e.clientY-old.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){let a=[...pointers.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(previousPinch&&d>0)zoomCamera(previousPinch/d,(a[0].x+a[1].x)/2,(a[0].y+a[1].y)/2);previousPinch=d;}else{yaw-=dx*.004;pitch=Math.max(-1.5,Math.min(1.5,pitch+dy*.004));}lastInteraction=performance.now();});
function release(e){
 if(e.type==='pointerup'&&pointerStart&&!pointerStart.moved&&state){const b=basis(),positions=[0,1,2].map(i=>relative(state.p,i,frame));positions.push(state.civilization.planet.p.map((x,k)=>x-(frame==='inertial'?0:state.p[Number(frame)*3+k])));let hit=null,depth=Infinity;positions.forEach((pos,i)=>{if(i===3&&!showPlanet)return;const q=pointProject(pos,b,target);if(q&&q.z<depth&&Math.hypot(q.x-e.clientX,q.y-e.clientY)<Math.max(12,q.scale*displayRadius(i)+6)){hit=i;depth=q.z;}});selectionIndex=hit;$('selectionBar').hidden=hit===null;if(hit!==null)$('selectedBodyName').textContent=hit===3?(state.civilization.terminal?'行星 · 最后观测':'三体星'):'恒星 '+names[hit];}
 pointers.delete(e.pointerId);previousPinch=0;pointerStart=null;
}canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
canvas.addEventListener('wheel',e=>{e.preventDefault();const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?h:1),rect=canvas.getBoundingClientRect();zoomCamera(Math.exp(Math.max(-.7,Math.min(.7,pixels*.001))),(e.clientX-rect.left)*w/rect.width,(e.clientY-rect.top)*h/rect.height);},{passive:false});canvas.ondblclick=resetCamera;
addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){if(e.key==='Escape')setPanel(false);return;}keys.add(e.code);if(e.repeat)return;if(e.code==='Space'&&!['BUTTON','SUMMARY'].includes(document.activeElement.tagName)){e.preventDefault();togglePause();}if(e.code==='KeyH')toggleClean();if(e.code==='KeyF')fullScreen();if(e.code==='KeyR'){resetCamera();init();}if(e.code==='Escape')setPanel(false);});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();pointers.clear();});document.addEventListener('visibilitychange',()=>{last=0;credit=0;keys.clear();if(document.hidden&&latestCheckpoint&&!loading){const saved=saveEnvelope();storageWrite(storageKeys.auto,saved);worldLibrary.save(saved);}});
addEventListener('pointermove',()=>{if(clean){document.body.classList.add('active');clearTimeout(window.cleanTimer);window.cleanTimer=setTimeout(()=>document.body.classList.remove('active'),2000);}});
function animate(now){requestAnimationFrame(animate);const dt=last?Math.min((now-last)/1000,.1):0;last=now;if(document.hidden||hostPaused)return;
 if(orientationGoal){const goal=orientationGoal;let diff=((goal.yaw-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;yaw=cameraDamp(yaw,yaw+diff,dt);pitch=cameraDamp(pitch,goal.pitch,dt);roll=cameraDamp(roll,goal.roll,dt);if(Math.abs(diff)+Math.abs(pitch-goal.pitch)+Math.abs(roll-goal.roll)<.0001)orientationGoal=null;}
 if(!orientationGoal&&autoOrbit&&cameraMode!=='free'&&!pointers.size&&now-lastInteraction>12000&&now>returningUntil)yaw+=dt*.012;
 const b=basis();if(cameraMode==='free'){let move=dt*(keys.has('ShiftLeft')?2.5:.65);for(let k=0;k<3;k++){freePos[k]+=move*((Number(keys.has('KeyD'))-Number(keys.has('KeyA')))*b.right[k]+(Number(keys.has('KeyE'))-Number(keys.has('KeyQ')))*b.up[k]+(Number(keys.has('KeyS'))-Number(keys.has('KeyW')))*b.back[k]);}roll+=(Number(keys.has('KeyC'))-Number(keys.has('KeyZ')))*dt*.65;}
 if(ready&&!loading&&!stopped()&&!state?.reason){credit=playbackCredit(credit,dt,speed,state.h);if(!busy&&credit>=1){let steps=Math.floor(credit);credit-=steps;busy=true;worker.postMessage({type:'advance',steps});}}
 if(now-lastSave>15000&&latestCheckpoint&&!loading){lastSave=now;const envelope=saveEnvelope();storageWrite(storageKeys.auto,envelope);worldLibrary.save(envelope);refreshSaveStatus();}
 const interval=1000/Math.min(fps,hostFps);if(now-lastRender<interval-.25)return;const renderDt=lastRender?Math.min((now-lastRender)/1000,.2):0;lastRender=now-((now-lastRender)%interval);
 ctx.fillStyle='#030405';ctx.fillRect(0,0,w,h);drawSky(b,now);
 if(state){updateCameraRig(renderDt,b,now);drawTrails(b,target);
  const points=[0,1,2].map(i=>({i,p:pointProject(relative(state.p,i,frame),b,target)})).sort((a,b)=>(b.p?.z||0)-(a.p?.z||0));
  const planetPosition=state.civilization.planet.p.map((v,k)=>v-(frame==='inertial'?0:state.p[Number(frame)*3+k])),planetQ=pointProject(planetPosition,b,target);
  points.push({i:3,p:planetQ});points.sort((a,b)=>(b.p?.z||0)-(a.p?.z||0));for(const {i,p}of points)if(i===3)drawPlanet(b,target);else drawSun(i,p,now);
  if(bodyRenderer?.available){bodyRenderer.render({state,basis:b,origin:target,distance,freePos,free:cameraMode==='free',width:w,height:h,dpr,positions:[0,1,2].map(i=>relative(state.p,i,frame)).concat([planetPosition]),radii:[0,1,2,3].map(displayRadius),showPlanet,quality,ctx,presentation:bodyScale===0});} 
  if(twin&&!twin.reason&&Math.abs(twin.t-state.t)<1e-8){ctx.strokeStyle='#cddfea88';ctx.lineWidth=.8;ctx.setLineDash([2,3]);for(let i=0;i<3;i++){const p=pointProject(relative(twin.p,i,frame),b,target);if(p){ctx.beginPath();ctx.arc(p.x,p.y,10,0,Math.PI*2);ctx.stroke();}}ctx.setLineDash([]);}
 }
 if(now-lastUI>180){ui();lastUI=now;}
}
// Wallpaper Engine can import the same standalone HTML as a web wallpaper.
window.wallpaperPropertyListener={setPaused(value){hostPaused=Boolean(value);credit=0;last=0;playbackUI();},applyGeneralProperties(p){if(Number.isFinite(p.fps)&&p.fps>0)hostFps=p.fps;}};
const savedSettings=storageRead(storageKeys.settings);
if(savedSettings?.version===1&&savedSettings.values){for(const [id,value] of Object.entries(savedSettings.values)){if(id==='bodyScale'&&savedSettings.displayVersion!==2)continue;if(id==='trails'&&savedSettings.trailVersion!==2)continue;if(!['speed','customSpeed','bodyScale','quality','fps','camera','frame','autoOrbit','trails','showLabels','starfield','glow','trailLength','showChronicle','showPlanet'].includes(id))continue;const el=$(id);if(el.type==='checkbox'){if(typeof value!=='boolean')continue;el.checked=reduced&&id==='autoOrbit'?false:value;}else if(el.tagName==='SELECT'){if(![...el.options].some(o=>o.value===String(value)))continue;el.value=value;}else{if(!Number.isFinite(+value)||(el.min!==''&&+value<+el.min)||(el.max!==''&&+value>+el.max))continue;el.value=value;}const handler=el.onchange||el.oninput;handler?.({target:el});}}
const autoResume=storageRead(storageKeys.auto);
if(autoResume?.format==='three-body-world/v2'){try{validate(autoResume.initial);validate(autoResume.checkpoint?.physics);init(autoResume,false,()=>{paused=reduced;notify(scene.model?'已接续上次自动保存的世界。':'已接续历史世界。生成随机新世界可使用文明世界 v5。');});}catch{init();notify('自动存档格式无效，已开启新世界。');}}else init();
requestAnimationFrame(animate);

$('findPlanet').onclick=()=>{$('camera').value='planet';$('camera').onchange({target:$('camera')});saveSettings();};

$('observeSelection').onclick=()=>{if(selectionIndex!==null){chooseCamera(selectionIndex===3?'planet':String(selectionIndex));saveSettings();}};
$('clearSelection').onclick=()=>{$('selectionBar').hidden=true;selectionIndex=null;};
