// Navigation and diagnostics use observation samples only. They never advance the model.
let siteLongitude=0,siteKey='',digestBase=null,digestWorld='',filmShot='',filmFollow='',lastMeasure=0;
const facilityTitles={archive:'档案库',observatory:'天文台',reservoir:'蓄水库',calendar:'历法',probe:'探测器',refuge:'庇护网',power:'能源系统',watch:'观测阵列',orbit:'轨道平台',voyage:'远航工程',ephemeris:'历法观测记录'};
function stationList(s){
 const local=stationState(s,siteLatitude,siteLongitude);
 return {local,targets:[
  ...local.settlements.map(x=>({id:'city'+x.owner,title:'第 '+x.owner+' 号文明'+(x.ruin?'旧址':'聚落'),info:x.ruin?'遗迹 · '+(x.stage+1)+' 级聚落':x.brightness?'聚落在运转':'已封仓 · 地面熄灯',az:x.bearing,plan:x.plan,stage:x.stage})),
  ...local.facilities.map(x=>({id:x.id,title:facilityTitles[x.id],info:'建于 '+x.built.toFixed(0)+' 年 · 完好度 '+x.condition.toFixed(1)+'%',az:x.bearing}))
 ]};
}
const planLabel={ring:'环城',bridge:'桥城',vault:'穹顶城'};
function pointAtSite(id,manual=true,above=false){
 clearVisit();
 const {targets}=stationList(review?.view||state),where=targets.find(x=>x.id===id);
 if(manual)userCamera();
 stationAerial=above&&where?.plan?Number(id.slice(4)):0;
 stationAz=where?where.az+(w<=860&&h>w?0:where.stage===0?.095:.18):1.13;
 stationZoom=where?.stage===0?1.86:where?1.48:1;
 // A slightly higher coastal view leaves space for the sun above the bay.
 stationTilt=where?.stage===0?-.226:where?(stationTerrain.location(0,siteLatitude,siteLongitude).type===1&&w>h?-.067:-.166):0;
 if(stationAerial){
  stationAz=where.az+.5;stationTilt=-.77;stationZoom=w<=860&&h>w?1.32:1.63;
 }
 $('destination').value=where?id:'';stationReadings(review?.view||state);canvasDirty=true;
}
function stationReadings(s){
 const {local,targets}=stationList(s);
 const key=targets.map(a=>a.id+a.title).join();
 if(key!==siteKey||!$('destination').options.length){
  const prior=$('destination').value;siteKey=key;
  $('destination').replaceChildren(new Option('定位聚落与工程',''),...targets.map(x=>new Option(x.title,x.id)));
  if(targets.some(x=>x.id===prior))$('destination').value=prior;
 }
 const selected=targets.find(x=>x.id===$('destination').value);
 const {shutters,damage}=local.conditions;
 const city=selected&&selected.id==='city'+s.civilization.number&&s.civilization.alive;
 const buildStep=local.work<24?'奠基施工':local.work<67&&selected?.plan==='bridge'?'架设桥面':local.work<108?'街区扩建':'撤收吊机';
 const status=damage>0?'街区受损 · 生存余量 '+s.civilization.eco.health.toFixed(1):s.civilization.climate.bodyState==='脱水'?'已封仓 · 地面熄灯':local.work<120?buildStep:shutters>=.995?'防护闸接近闭合':shutters>.08?'防护闸闭合 '+Math.round(shutters*100)+'%':'聚落在运转';
 const label=selected?.plan?planLabel[selected.plan]+' · ':'';
 const ruin=local.remains.find(x=>'city'+x.owner===selected?.id);
 const tradition=s.civilization.schools&&selected?.plan?['观星','避难','远航'][local.settlements.find(x=>'city'+x.owner===selected.id).tradition]:'';
 const siteInfo=ruin?'遗迹 · '+Math.floor(ruin.years)+' 年':selected?.info||'';
 setText('siteRecord',label+(city?status:siteInfo)+(tradition?' · '+tradition:''));
 const aerial=$('aerial');
 aerial.hidden=!selected?.plan||!bodyRenderer?.available||terrainFailed;
 const entry=selected?.plan?local.settlements.find(x=>'city'+x.owner===selected.id):local.settlements.find(x=>!x.ruin);
 const allowed=!!(entry&&bodyRenderer?.available&&!terrainFailed&&(!review||selected?.plan)&&(!selected||selected.plan));
 const street=stationVisit==='street',flying=stationVisit==='fly';
 $('street').hidden=!allowed||!entry.ruin&&local.work<67;
 $('fly').hidden=!allowed;
 $('streetSteps').hidden=!street;
 if(street&&Math.abs(+$('walkDistance').value-walkDistance)>.05)$('walkDistance').value=walkDistance;
 pressing($('street'),street);pressing($('fly'),flying);
 setText('flyText',flying?'悬停':stationVisit==='hover'?'续飞':'巡航');
 $('fly').title=flying?'停在当前位置，拖动可调节角度':'沿城外低空绕行，只移动镜头';
 setText('aerial',stationAerial&&!stationVisit?'平视':'俯瞰');
 aerial.setAttribute('aria-pressed',String(!!stationAerial&&!stationVisit));
 aerial.title=stationAerial&&!stationVisit?'返回地面看聚落':'俯瞰所选聚落，拖动旋转，滚轮或双指缩放';
 $('destination').disabled=!targets.length;
 const lat=siteLatitude,lon=Math.round(siteLongitude*180/Math.PI);
 const place=stationTerrain.places.findIndex(p=>p.lat===lat&&p.lon===lon);
 const coords=Math.abs(lat)+'°'+(lat<0?'S':'N')+' '+Math.abs(lon)+'°'+(lon<0?'W':'E');
 const picker=$('regionSite');
 if(picker.value!==String(place))picker.value=String(place);
 if(place<0)setText('customRegion',local.field.name+' · 自定');
 picker.title=local.field.name+' · '+coords+' · '+local.direct.length+' 颗可见';
 setText('stationLabel',coords+' · '+local.direct.length+' 颗可见');
 local.all.forEach(l=>{
   const button=$('sunList').children[l.id],alt=l.alt*180/Math.PI;
   button.disabled=!l.above;
   const status=l.above?(l.faint?'飞星 ':'')+alt.toFixed(1)+'°':l.alt<=0?'未升起':'山脊后';
   button.title='方位角 '+stationDegrees(l.az)+'° · 高度角 '+alt.toFixed(1)+'° · 视直径 '+(l.radius*360/Math.PI).toFixed(3)+'°';
   const caption=names[l.id]+'  '+status;
   if(button.textContent!==caption)button.textContent=caption;
 });
}
function setRegion(lat,lon){
 $('latitude').value=lat;$('longitude').value=lon;
 setLatitude();canvasDirty=true;
}
function moveAlongStreet(value){
 const pos=Math.min(18,Math.max(0,value));
 if(pos===walkDistance)return;
 const face=d=>Math.atan2(3.18*Math.min(1,d/3.2),31-d);
 stationAz+=face(walkDistance)-face(pos);
 walkDistance=pos;canvasDirty=true;
}
function visitDistrict(next){
 const s=review?.view||state,{local}=stationList(s);
 const site=local.settlements.find(x=>'city'+x.owner===$('destination').value)??local.settlements.find(x=>!x.ruin);
 if(!site||!bodyRenderer?.available||terrainFailed)return;
 const prior=stationVisit,id='city'+site.owner;
 userCamera();
 if(next==='fly'&&(prior==='hover'||prior==='fly')){
  stationVisit=prior==='fly'?'hover':'fly';
 }else{
  dissolve();
  if(next===prior){pointAtSite(id,false);return;}
  pointAtSite(id,false,true);
  stationVisit=next;
  if(next==='street'){
   stationAz=BodyRenderer.entrance(site).az;
   stationTilt=.103;stationZoom=1.13;
  }else{
   stationTilt=-.33;stationZoom=w<=860&&h>w?1.17:1.45;
  }
 }
 stationReadings(s);canvasDirty=true;
}
function stationControls(){
 // Expanding the review while paused must also reframe the camera.
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(()=>{if(stationAerial)canvasDirty=true;});
  observer.observe($('review'));observer.observe($('research'));
 }
 const picker=$('regionSite');
 stationTerrain.places.forEach((p,i)=>picker.add(new Option(p.name,String(i))));
 const custom=new Option('自定地点','-1');custom.hidden=true;custom.id='customRegion';picker.add(custom);
 picker.onchange=()=>{
  const place=stationTerrain.places[+picker.value];if(!place)return;
  userCamera();dissolve();setRegion(place.lat,place.lon);
  if(!stationAerial)pointAtSite($('destination').value,false);else stationReadings(review?.view||state);
  if(review?.demo===true&&review.view.t===7.6388&&!$('destination').value)frameSuns(review.view);
  prefs();
 };
 $('destination').onchange=e=>pointAtSite(e.target.value);
 $('aerial').onclick=()=>{dissolve();pointAtSite($('destination').value,true,!stationAerial||!!stationVisit);};
 $('street').onclick=()=>visitDistrict('street');
 $('walkDistance').oninput=e=>{userCamera();moveAlongStreet(+e.target.value);};
 $('fly').onclick=()=>visitDistrict('fly');
 $('panorama').onclick=()=>pointAtSite('');
 for(let i=0;i<3;i++){
  const button=document.createElement('button');button.style.color='rgb('+colors[i]+')';
  button.onclick=()=>{
   userCamera();const s=review?.view||state;
   const l=skyAt(s,siteLatitude,siteLongitude)[i];
   clearVisit();stationAerial=0;stationAz=l.az;stationZoom=1;stationTilt=Math.min(1,l.alt*.8);$('destination').value='';
  };
  $('sunList').append(button);
 }
}
function dissolve(){
 if(reduced||!state||document.hidden)return;
 const fade=$('cutFade');fade.getAnimations().forEach(a=>a.cancel());
 fade.width=canvas.width;fade.height=canvas.height;
 fade.getContext('2d').drawImage(canvas,0,0);fade.hidden=false;
 const anim=fade.animate([{opacity:1},{opacity:0}],{duration:720,easing:'ease-in-out'});
 anim.onfinish=()=>{fade.hidden=true;fade.width=fade.height=1;};
}
// Follow the angular separation across the ±π seam when β passes overhead.
// Both the chapter button and the film use the very same sky and station.
function frameSuns(s){
 const [alpha,beta,gamma]=skyAt(s,siteLatitude,siteLongitude);
 const anchor=gamma.alt>0?gamma:alpha;
 const separation=wrapBearing(beta.az-anchor.az);
 const fade=Math.max(0,Math.min(1,(beta.alt+.41)/.48));
 const portrait=w<=860&&h>w;
 clearVisit();stationAerial=0;stationAz=anchor.az+separation*(portrait?.53:h<=510?.682:.612)*fade;
 stationTilt=Math.max(.095,Math.min(1,beta.alt-.667));
 $('destination').value='';
}
function autoShot(id,label,follow=''){
 if(station!==(id==='land')||station&&follow!==filmFollow)dissolve();
 if(id==='land'){
  toggleStation(true);clearVisit();stationAerial=0;stationZoom=1;stationTilt=0;
  if(follow.startsWith('city'))pointAtSite(follow,false);
  else if(follow==='sky')frameSuns(review?.view||state);
 }else if(station||cameraMode!==id)focusOn(id);
 filmFollow=follow;filmShot=label;lastCut=performance.now();
}
function filmEvent(e){
 const c=state.civilization;
 if(c.terminal||e.kind==='terminal')return autoShot('orbit','行星历史封存');
 if(e.kind==='death')return autoShot('land',c.eco.extinct?'群体消亡':'旧城沉寂','city'+(c.number-1));
 if(e.kind==='birth')return autoShot('land','新聚落出现','city'+c.number);
 if(e.eventId==='sky_change'&&c.climate.sky){
  const shares=fluxShares(c.climate.planetDistances,c.rules.luminosity),i=shares.indexOf(Math.max(...shares));
  return autoShot(String(i),c.climate.sky+' · 主要辐射源 '+names[i]);
 }
 autoShot('planet',e.eventId==='sky_change'?'天象结束 · 地表余温':c.eco.phase);
}
function updateFilm(now){
 if(mode!=='film'||dual||reduced||!state||!$('panel').hidden){$('filmCue').hidden=true;return;}
 const manual=now<manualUntil;
 if(!manual&&review?.demo===true&&review.playing&&!review.segment){
  const t=review.t;
  const shot=t<7.30?['orbit','三颗恒星的轨道']:t<7.51?['planet','脱水与避难']:t<7.58?['1','巨日凌空 · 恒星 β']:t<7.73?['land','三日同天 · 地表升温','sky']:t<7.7886?['planet','天象消退 · 高温持续']:t<9.6518?['land','第 1 号文明旧址','city1']:['land','幸存者重建','city2'];
  if(shot[1]!==filmShot)autoShot(...shot);
  else if(filmFollow==='sky')frameSuns(review.view);
 }
 $('filmCue').hidden=!manual&&!filmShot;$('resumeFilm').hidden=!manual;
 setText('filmText',manual?'手动控制中':filmShot);
}
function decisionSummary(decision){
 const stats={resources:'储备',knowledge:'知识',cohesion:'协作',shelter:'庇护'};
 const impact=Object.entries(decision.changes||{}).map(([id,n])=>(stats[id]||id)+' '+(n>0?'+':'')+Number(n).toFixed(1));
 if(decision.project)impact.push('获得'+(facilityTitles[decision.project]||decision.project));
 return '本代偏向'+decision.school+'，该类事件权重 ×'+decision.weight+'。'+(impact.join('，')||'本次没有即时数值变化。');
}
function drawDigest(){
 if(digestBase===null||digestWorld!==worldId||$('panel').hidden||!$('civDetails').open)return;
 const fresh=archiveEvents.filter(x=>x.id>digestBase),rows=fresh.filter(eventHighlights);
 $('catchUp').hidden=!fresh.length;
 if(!fresh.length)return;
 setText('digest','新增 '+fresh.length+' 条记录，包含 '+rows.length+' 条大事。'+(rows.length>8?'下方列出最近 8 条。':''));
 fillEvents($('highlights'),rows.slice(0,8));
 markRead();
}
function calendarLine(f){
 const drift=x=>Math.abs(x)<.05?'符合预估':(x>0?'晚了 ':'早了 ')+Math.abs(x).toFixed(1)+' 年';
 const samples=f.samples?.map(n=>n.toFixed(1)).join('、');
 const out=['第 '+f.owner+' 号文明 · '+f.at.toFixed(1)+' 年发布','参考 '+f.count+' 段'+f.era+(samples?'，分别持续 '+samples+' 年。':'。'),
  '原估 '+f.expected.toFixed(1)+' 年转入'+(f.next||(f.era==='乱纪元'?'恒纪元':'乱纪元'))+'。'];
 if(f.revision){
  const a=f.revision;
  out.push(a.at.toFixed(1)+' 年修订。'+(a.expected==null?'超过以往最长记录，暂不推算新日期。':'参考 '+a.count+' 段更长记录，改估 '+a.expected.toFixed(1)+' 年。'));
 }
 if(Number.isFinite(f.interrupted))out.push(f.interrupted.toFixed(1)+' 年因'+f.reason+'停止观测，无法核对转折时间。');
 if(Number.isFinite(f.observed))out.push('实际转折发生在 '+f.observed.toFixed(1)+' 年，较原估'+drift(f.error)+(Number.isFinite(f.revisionError)?'，较修订值'+drift(f.revisionError):'')+'。');
 return out.join('\n');
}
function legacyLine(h){
 const items=ids=>ids.map(k=>(facilityTitles[k]||k)+(h.provenance?.[k]&&h.provenance[k]!==h.owner?'（源自第 '+h.provenance[k]+' 号文明）':'')).join('、');
 const out=['第 '+h.owner+' 号文明 · '+h.at.toFixed(1)+' 年','留下'+(items(h.items)||'聚落旧址')+'。'];
 if(h.next){
  out.push((Number.isFinite(h.foundAt)?h.foundAt.toFixed(1)+' 年，':'')+'第 '+h.next+' 号文明'+(h.rebuild?'由幸存者重建。':'独立出现，没有自动获得前代知识。'));
  if(h.kept.length)out.push('继承了'+items(h.kept)+'。');
  const lost=h.lost||h.items.filter(id=>!h.kept.includes(id));
  if(lost.length)out.push('未继承'+items(lost)+'。');
 }else out.push('尚无后继文明。');
 return out.join('\n');
}

let plotWindow=null,plotSerial='';
function jumpReview(t){
 if(!review){startReview(false,t,true);return;}
 review.segment=null;review.playing=false;review.end=review.frames.at(-1).t;
 if(t<review.initial)review.initial=review.frames[0].t;
 seekReview(t);renderReview();
}
function toggleChart(show){
 if(!review)return;
 if(show)review.segment=null;
 review.chart=show;document.body.classList.toggle('chartReview',show);
 $('research').hidden=!show;
 if(show)plotHistory();
}
function goToSample(t){
 if(!review){
  alignedAction(()=>{startReview(false,t,true);toggleChart(true);});
 }else jumpReview(t);
}
function bindResearch(){
 for(const [id,kind] of [['peakLight','light'],['peakTemp','temp']]){
  $(id).onclick=()=>{if(plotWindow)goToSample(plotWindow.stats[kind].t);};
 }
 $('caseChart').onclick=()=>{
  if(review){toggleChart(false);renderReview();return;}
  alignedAction(()=>{startReview(true);jumpReview(7.6388);toggleChart(true);});
 };
 $('reviewScience').onclick=()=>toggleChart(true);
 for(const [id,step] of [['prevMark',-1],['nextMark',1]]){
  $(id).onclick=()=>{
   const r=review,lo=r.frames[0].t,hi=r.frames.at(-1).t;
   const choices=r.events.filter(e=>e.t>=lo&&e.t<=hi&&step*(e.t-r.view.t)>1e-8);
   const target=choices.sort((a,b)=>step*(a.t-b.t))[0];
   jumpReview(target?.t??(step<0?lo:hi));
  };
 }
 for(const [id,t,site] of heatChapters){
  $(id).onclick=()=>{
   jumpReview(t);userCamera();toggleStation(true);pointAtSite(site,false);
   if(!site)frameSuns(review.view);
  };
 }
 const plot=$('plot');
 function pick(ev){
  if(!plotWindow)return;
  const box=plot.getBoundingClientRect(),d=plotWindow;
  const t=d.lo+(ev.clientX-box.left)/box.width*(d.hi-d.lo);
  goToSample(Math.min(d.hi,Math.max(d.lo,t)));
 }
 plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);pick(e);};
 plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))pick(e);};
 plot.onkeydown=e=>{
  if(!plotWindow||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  const f=plotWindow.frames,i=precedingFrame(f,review?.t??plotWindow.hi);
  goToSample(f[Math.min(f.length-1,Math.max(0,i+(e.key==='ArrowLeft'?-1:1)))].t);
 };
}
function plotHistory(){
 const group=review?.frames||liveFrames,plot=$('plot');
 if(!group.length)return;
 const cursor=review?.view?.t??group.at(-1).t;
 const loIndex=review?.demo===true&&cursor>=7.12?precedingFrame(group,7.12):0;
 const frames=group.slice(loIndex);
 const lo=frames[0].t,hi=frames.at(-1).t;
 const serial=[worldId,!!review,!!review?.demo,cursor,lo,hi,frames.length,review?.events.length].join('/');
 if(plotSerial===serial)return;
 plotSerial=serial;
 const lum=(review?.view||state).civilization.rules.luminosity;
 const stats=researchStats(frames,lum),at=frames[precedingFrame(frames,cursor)];
 plotWindow={frames,lo,hi,stats};
 const g=plot.getContext('2d'),W=plot.width,H=plot.height,dx=t=>6+(W-12)*(t-lo)/Math.max(hi-lo,1e-8);
 const top=Math.max(1,...frames.map(f=>Math.log1p(f.flux))),cold=Math.min(-20,...frames.map(f=>f.temperature)),warm=Math.max(60,...frames.map(f=>f.temperature));
 const yL=f=>H-14-Math.log1p(f.flux)/top*(H-36),yT=f=>H-14-(f.temperature-cold)/(warm-cold)*(H-36);
 g.clearRect(0,0,W,H);
 g.fillStyle='#b6cbd51b';for(let y=24;y<H;y+=45)g.fillRect(0,y,W,2);
 // Each colour occupies the corresponding share of total incident flux.
 let lower=frames.map(()=>H-14);
 const shares=frames.map(f=>fluxShares(f.planetDistances,lum));
 for(let i=0;i<3;i++){
  const upper=frames.map((f,k)=>lower[k]-(H-14-yL(f))*shares[k][i]);
  g.beginPath();frames.forEach((f,k)=>g.lineTo(dx(f.t),upper[k]));
  for(let k=frames.length-1;k>=0;k--)g.lineTo(dx(frames[k].t),lower[k]);
  g.closePath();g.fillStyle='rgba('+colors[i]+',.19)';g.fill();lower=upper;
 }
 for(const e of review?.events||state.civilization.logs){
  if(e.t<lo||e.t>hi||!['birth','death','terminal','era'].includes(e.kind))continue;
  g.fillStyle=e.kind==='birth'?'#82e0bc99':e.kind==='era'?'#bab5f578':'#ff8d7799';
  g.fillRect(dx(e.t),5,2,H-12);
 }
 for(const [color,y,peak] of [['#f7bf7f',yL,stats.light],['#79e5eb',yT,stats.temp]]){
  g.strokeStyle=g.fillStyle=color;g.lineWidth=3;g.beginPath();
  for(const f of frames)g.lineTo(dx(f.t),y(f));g.stroke();
  g.beginPath();g.arc(dx(peak.t),y(peak),6,0,2*Math.PI);g.fill();
 }
 g.fillStyle='#f9f4dd';g.fillRect(dx(at.t)-1,0,2,H);
 for(const [id,color,y,peak] of [['peakLight','#f7bf7f',yL,stats.light],['peakTemp','#79e5eb',yT,stats.temp]]){
  if(peak.t===at.t)$(id).setAttribute('aria-current','step');else $(id).removeAttribute('aria-current');
  g.strokeStyle='#071322';g.lineWidth=3;g.fillStyle=color;
  g.beginPath();g.arc(dx(at.t),y(at),8,0,2*Math.PI);g.fill();g.stroke();
 }
 const v=fluxShares(at.planetDistances,lum);
 v.forEach((n,i)=>{const bar=$('bands').children[i];bar.style.width=100*n+'%';bar.style.background='rgb('+colors[i]+')';});
 plot.setAttribute('aria-valuemin',lo*1000);plot.setAttribute('aria-valuemax',hi*1000);plot.setAttribute('aria-valuenow',at.t*1000);
 plot.setAttribute('aria-valuetext',yearsLabel(at.t)+' 年，'+at.temperature.toFixed(1)+' 摄氏度');
 setText('chartYear',yearsLabel(lo)+' — '+yearsLabel(hi)+' 年');
 const gap=Math.abs(stats.gap).toFixed(1);
 setText('researchDetails',yearsLabel(at.t)+' 年     '+at.flux.toFixed(0)+' W/m²    '+at.temperature.toFixed(1)+' °C\n'+v.map((n,i)=>names[i]+' '+(100*n).toFixed(1)+'%').join('     ')+'\n'+
   '辐射峰值 '+yearsLabel(stats.light.t)+' 年，温度峰值 '+yearsLabel(stats.temp.t)+' 年。'+(stats.gap===0?'同一采样时刻。':'温峰'+(stats.gap>0?'晚':'早')+gap+' 年。'));
 setText('caseChart',review?'返回回放':'种子 2');
}
function updateMemoryInfo(){
 if($('panel').hidden||performance.now()-lastMeasure<1200)return;
 lastMeasure=performance.now();
 const count=liveFrames.length;
 const bytes=o=>new Blob([JSON.stringify(o)]).size;
 const unit=n=>n>1024*1024?(n/1048576).toFixed(2)+' MB':(n/1024).toFixed(1)+' KB';
 const sample=liveFrames.slice(-60);
 const approx=sample.length?bytes(sample)*count/sample.length:0;
 setText('memoryInfo','本次回放 '+count+' / '+$('bufferLimit').value+' 帧，按近期样本估算约 '+unit(approx)+'。当前检查点 '+unit(bytes(latestCheckpoint))+'。均按 JSON 大小计。');
}
