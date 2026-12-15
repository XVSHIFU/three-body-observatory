// Observation UI. Live state, replay records and twin workers have separate lifetimes.
let review=null,dual=null,liveFrames=[],archiveEvents=[],cameraTracking=null,deferredAction=null;
let mode='quiet',station=false,stationAz=1.13,stationTilt=0,stationZoom=1,stationAerial=0,siteLatitude=28;
let stationVisit='',walkDistance=0;
function clearVisit(){
 stationVisit='';walkDistance=0;canvasDirty=true;
}
let slowUntil=0,manualUntil=0,lastCut=0,unreadBase=0,railStamp='',returnTo=null;
const specimenFrames=specimen.frames.map(row=>Object.fromEntries(specimen.keys.map((k,i)=>[k,row[i]])));
const winterFrames=winter.frames.map(row=>Object.fromEntries(winter.keys.map((k,i)=>[k,row[i]])));
const icons={
 expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
 eye:'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
 settings:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
 book:'M12 6Q8 3 3 5v14q5-2 9 1q4-3 9-1V5q-5-2-9 1v14',
 temp:'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0M12 10v8',
 reset:'M4 5v5h5M4 10a8.2 8.2 0 1 1 2 8',
 replay:'M4 5v5h5M4 10a8.2 8.2 0 1 1 2 8M11 9l5 3-5 3Z',
 orbit:'M3 14a9 4 0 1 1 18-4a9 4 0 1 1-18 4M16 12a4 8 25 1 1-7-4a4 8 25 1 1 7 4',
 planet:'M5 12a7 7 0 1 1 14 0a7 7 0 1 1-14 0M5 12q-5 5 2 4q13-3 15-7q1-2-4-1',
 land:'M2 17h20M6 14a6 6 0 0 1 12 0M12 3v2M4 6l2 2m14-2-2 2M6 21h12',
 trail:'M3 20C18 17 25 2 17 3C9 4 4 14 13 15M18 17l-2-3 3-2'};
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[el.dataset.icon]+'"/></svg>'));
const pressing=(el,yes)=>el.setAttribute('aria-pressed',String(yes));
const yearsLabel=t=>(t*1000).toLocaleString('zh-CN',{maximumFractionDigits:1});
const setText=(id,x)=>readoutText(id,String(x));
const camIds=['0','1','2','planet'];
const bodyButtons=[...document.querySelectorAll('[data-body]')];
const modeButtons=[...document.querySelectorAll('[data-mode]')];
const atlasKey='observatory.console.1';
const displayOptions=storageRead(atlasKey)||{};
const prefs=()=>{
 if(dual||review)return;
 storageWrite(atlasKey,{mode,station,limit:$('bufferLimit').value,lat:siteLatitude,lon:+$('longitude').value,slow:$('autoSlow').checked,schools:$('schools').checked});
};
if(['900','3000','6000'].includes(displayOptions.limit))$('bufferLimit').value=displayOptions.limit;
$('autoSlow').checked=displayOptions.slow===true;
$('schools').checked=displayOptions.schools===true;
function cameraHold(){
 return {view:structuredClone(saveEnvelope().view),lat:siteLatitude,lon:+$('longitude').value,station,stationAz,stationTilt,stationZoom,stationAerial,stationVisit,walkDistance,destination:$('destination').value,target:[...target],autoOrbit,showPlanet,showTrails,paused};
}
function cameraReturn(hold){
 if(review==null&&hold.fromReview)setRegion(hold.lat,hold.lon);
 restoreView(hold.view);target=hold.target;station=hold.station;stationAz=hold.stationAz;stationTilt=hold.stationTilt;stationZoom=hold.stationZoom;stationAerial=hold.stationAerial;stationVisit=hold.stationVisit||'';walkDistance=hold.walkDistance||0;
 autoOrbit=hold.autoOrbit;showPlanet=$('showPlanet').checked=hold.showPlanet;showTrails=$('trails').checked=hold.showTrails;
 paused=hold.paused;last=credit=0;rigReady=true;cameraTracking=null;orientationGoal=null;lastInteraction=performance.now();
 if(state?.civilization?.terminal)station=false;
 document.body.classList.toggle('ground',station);$('stationView').hidden=!station;$('selectionBar').hidden=true;
 if(station){stationReadings(state);$('destination').value=hold.destination||'';stationReadings(state);}
}
function startFirstWorld(){
 // A named example for the first visit. New random worlds still start at year zero.
 const demo=generateWorld(2);demo.example=true;
 const warm={initial:demo,checkpoint:specimen.checkpoint};
 init(warm,false,()=>{paused=reduced;});
}
function resetObservations(request){
 clearVisit();
 liveFrames=[];archiveEvents=[];railStamp='';cameraTracking=null;slowUntil=0;manualUntil=0;deferredAction=null;
 $('selectionBar').hidden=true;$('rates').hidden=true;$('unread').hidden=true;
 digestBase=null;$('catchUp').hidden=true;filmShot='';siteKey='';
 if(request.checkpoint===undefined)unreadBase=0;
 else unreadBase=Math.min(request.checkpoint.civilization.eventSerial,storageRead('observatory.read.'+worldId)?.serial??0);
 if(request.checkpoint?.tick===26000&&request.initial?.seed===2&&!request.worldId){
   liveFrames=specimenFrames.filter(f=>f.t<5.2);
   history=liveFrames.map(f=>({p:f.p,planet:f.planet,t:f.t}));
   yaw=-1.47;pitch=.41;orbitAutoFrame=true;rigReady=false;
 }
}
function ingestObservations(d){
 const batch=d.frames||[];
 for(const f of batch){
   if(liveFrames.at(-1)?.t===f.t)liveFrames.pop();
   liveFrames.push(f);
 }
 trimFrames();
 if(d.type==='ready'){
   const count=Math.max(0,state.civilization.eventSerial-unreadBase);
   if(count&&unreadBase){$('unread').hidden=false;setText('unread','未读记录 '+count+' 条  ↗');}
   if(!unreadBase)markRead();
   if(station&&state.civilization.terminal)toggleStation(false);
   return;
 }
 if(d.newEvents?.length&&$('panel').hidden&&state.civilization.eventSerial>unreadBase){
  $('unread').hidden=false;setText('unread','未读记录 '+(state.civilization.eventSerial-unreadBase)+' 条  ↗');
 }
 const now=performance.now();
 if(station&&state.civilization.terminal)toggleStation(false);
 const hit=d.newEvents?.find(e=>e.kind==='terminal')||d.newEvents?.find(eventFocus);
 if(!hit)return;
 if($('autoSlow').checked){slowUntil=now+5200;credit=0;}
 if(mode==='film'&&now>manualUntil&&!reduced&&$('panel').hidden)filmEvent(hit);
}
function trimFrames(){
 const cap=+$('bufferLimit').value;
 if(liveFrames.length>cap)liveFrames.splice(0,liveFrames.length-cap);
}
function effectiveSpeed(){return performance.now()<slowUntil?Math.min(speed,15):speed;}
function markRead(){
 unreadBase=state?.civilization?.eventSerial||0;
 if(unreadBase)storageWrite('observatory.read.'+worldId,{serial:unreadBase});
 $('unread').hidden=true;
}
function updateReadings(s){
 const c=s.civilization,k=c.climate,ec=c.eco;
 setText('worldEra',c.terminal?'历史封存':k.era);
 setText('temperatureNumber',readoutDecimal(k.temperature));setText('hydration',c.terminal?'终止':ec.extinct?'遗迹':k.bodyState);
 setText('seedTag',Number.isInteger(s.seed)?(review?.demo||scene.example?'示例 · ':'')+'种子 '+s.seed:'自定义世界');
 const e=k.eraEvidence;
 const brief=k.era==='观测中'?'积累连续观测':e?.reason.includes('确认')?'环境变化确认中':k.radiationTemperature< -55?'辐射偏冷':k.radiationTemperature>70?'辐射偏热':k.era==='乱纪元'?'辐射环境波动':'近期辐射平稳';
 setText('eraContext',[k.sky,brief].filter(Boolean).join(' · '));
 if(e){
  $('eraAssessment').hidden=false;
  setText('eraRadiation',readoutDecimal(k.radiationTemperature)+' ℃');setText('eraFlux',k.flux.toFixed(1)+' W/m²');
  setText('eraSwing',(e.fluxSwing*100).toFixed(1)+'%');setText('eraRange',e.tempRange.toFixed(1)+' ℃');
  setText('eraCoverage',Math.floor(e.coverage*100)+'%');setText('eraReason',e.reason+'。');
 }
 const incubating=!c.alive&&!c.terminal&&!ec.extinct&&k.bodyState==='浸泡'&&ec.health>=35;
 const identity=c.alive?'第 '+c.number+' 号文明 · '+c.status:c.terminal?'行星观测终止':ec.extinct?'遗迹世界':ec.collapsed?'幸存者 · '+(incubating?'正在重建':'等待重建'):'等待文明苏醒';
 setText('civIdentity',identity);const y=readoutYears(c.lifespan);
 setText('civMetricLabel',c.alive?'已存活':incubating?'重建条件已满足':ec.extinct&&c.history.recovery?'深层生命恢复期':c.terminal?'':'等待适宜条件');
 setText('civMetricNumber',c.alive?y.number:'');setText('civMetricUnit',c.alive?y.unit:'');
 setText('reasonNow',restoration(c));updateYearReadout(s.t*1000);
}
function drawRail(frames,t,events){
 if(!frames.length)return;
 const start=review?.segment?.start??frames[0].t,end=review?.segment?.end??frames.at(-1).t,span=Math.max(1e-9,end-start);
 // Keep the handle responsive between archived samples. The time printed
 // beside it must still match the year of the displayed observations.
 const cursor=review?.segment?review.t:t;
 const pct=Math.max(0,Math.min(1,(cursor-start)/span));
 $('scrub').disabled=frames.length<2;
 $('scrub').value=Math.round(pct*1000);$('track').style.width=(pct*100)+'%';
 $('scrub').setAttribute('aria-valuetext',yearsLabel(t)+' 年');
 setText('beginYear',yearsLabel(start)+' 年');setText('lastYear',yearsLabel(end)+' 年');
 setText('timelineNote',review?(review.demo?'种子 '+review.base.seed+' · ':'')+'回放中  '+yearsLabel(t)+' 年':'拖动回看  ·  观测时间轴');
 const marks=events.filter(e=>e.t>=start&&e.t<=end&&(['birth','death','era','terminal','astronomy'].includes(e.kind)||String(e.eventId||'').startsWith('engineering_'))).slice(0,90);
 const stamp=start+'/'+Math.round(end*100)+'/'+marks.length;
 if(railStamp===stamp)return;railStamp=stamp;
 $('milestones').replaceChildren(...marks.map(e=>{const m=document.createElement('i');m.style.left=100*(e.t-start)/span+'%';m.title=yearsLabel(e.t)+' 年 · '+e.text;m.style.background=({death:'#ff8661',terminal:'#ff8661',astronomy:'#eecd8a',engineering:'#84c5fe',birth:'#9bede3',era:'#d0bdff'})[e.kind]||'#84c5fe';return m;}));
}
function controls(){
 for(const el of bodyButtons)pressing(el,!station&&cameraMode===el.dataset.body);
 pressing($('orbitNow'),!station&&cameraMode==='orbit');pressing($('followNow'),!station&&cameraMode==='planet');pressing($('landNow'),station);
 pressing($('trailNow'),showTrails);
 $('landNow').disabled=!!(review?.view||state)?.civilization.terminal;
 if(station&&(review?.view||state))stationReadings(review?.view||state);
 const v=review?reviewSpeed(review):effectiveSpeed();
 setText('speedText',(v<speed&&!review?'慢放 ':'')+v.toLocaleString('zh-CN',{maximumFractionDigits:2})+' 年/秒');
}
function updateConsole(){
 controls();drawRail(liveFrames,state.t,state.civilization.logs);
 if(mode==='science')plotHistory();
 updateMemoryInfo();
 if(!$('panel').hidden&&$('civDetails').open)renderArchiveData();
 const now=performance.now();
 if(!dual&&mode==='film'&&!paused&&!reduced&&now>Math.max(lastCut+15500,manualUntil)&&$('panel').hidden){
  if(station)autoShot('orbit','轨道全景');else if(cameraMode==='orbit'&&!state.civilization.terminal)autoShot('planet','跟随三体星');else if(!state.civilization.terminal)autoShot('land','观测台环视');else autoShot('orbit','恒星轨道');
  lastCut=now;
 }
}
function userCamera(){
 if(stationVisit==='fly')stationVisit='hover';
 if(mode==='film'){manualUntil=performance.now()+30000;filmShot='';lastCut=0;}
}
$('resumeFilm').onclick=()=>{manualUntil=0;filmShot='';lastCut=-16000;};
function toggleStation(on){
 if(on&&(review?.view||state)?.civilization.terminal)return;
 if(!on&&stationAerial){clearVisit();stationAerial=0;stationTilt=0;stationZoom=1;stationAz=1.13;$('destination').value='';}
 station=on;$('stationView').hidden=!on;document.body.classList.toggle('ground',on);$('selectionBar').hidden=true;lastInteraction=performance.now();controls();
}
function focusOn(id){
 toggleStation(false);
 if(id==='planet')showPlanet=$('showPlanet').checked=true;
 if(id==='orbit'&&cameraMode==='orbit'){orbitAutoFrame=true;cameraPan=[0,0,0];rigReady=false;}
 else chooseCamera(id);
 controls();
}
function setMode(next){
 if(next==='twins'){if(!dual)startTwin();return;}
 if(dual)stopTwin();
 if(mode==='film'&&next!=='film'&&returnTo){slowUntil=0;filmShot='';$('filmCue').hidden=true;const oldPause=paused;cameraReturn(returnTo);paused=oldPause;returnTo=null;}
 if(mode!=='film'&&next==='film'){returnTo=cameraHold();lastCut=performance.now();manualUntil=0;if(!reduced&&state&&!state.civilization.terminal)autoShot('planet','跟随三体星');}
 mode=next;modeButtons.forEach(el=>pressing(el,el.dataset.mode===mode));document.body.classList.toggle('research',mode==='science');$('research').hidden=mode!=='science';prefs();ui();
}
function changeMode(id){if(review)return;setPanel(false);setMode(id);}
modeButtons.forEach(el=>el.onclick=()=>changeMode(el.dataset.mode));
function handleCamera(id){
 userCamera();
 if(id==='land')toggleStation(!station);else if(station&&id==='orbit'&&cameraMode==='orbit')toggleStation(false);else focusOn(id);
 saveSettings();prefs();
}
bodyButtons.forEach(el=>el.onclick=()=>handleCamera(el.dataset.body));
$('orbitNow').onclick=()=>handleCamera('orbit');$('followNow').onclick=()=>handleCamera('planet');$('landNow').onclick=()=>handleCamera('land');
$('returnOverview').onclick=()=>handleCamera('orbit');
$('trailNow').onclick=()=>{showTrails=!showTrails;$('trails').checked=showTrails;controls();saveSettings();};
$('notice').onclick=()=>$('notice').hidden=true;
$('latitude').value=Number.isFinite(displayOptions.lat)?displayOptions.lat:28;
$('longitude').value=Number.isFinite(displayOptions.lon)?displayOptions.lon:0;
function setLatitude(){siteLatitude=+$('latitude').value;siteLongitude=+$('longitude').value*Math.PI/180;setText('siteInfo',stationTerrain.location(0,siteLatitude,siteLongitude).name+' · 纬度 '+siteLatitude+'°，经度 '+$('longitude').value+'°。经纬度改变地貌与天空，气温取全球模型值。太阳视直径、地表和聚落均为示意。');}
$('longitude').oninput=$('latitude').oninput=()=>{setLatitude();prefs();};setLatitude();
for(const key of ['autoSlow','schools','bufferLimit'])$(key).onchange=()=>{prefs();trimFrames();if(!$('autoSlow').checked)slowUntil=0;};
const paneBlocks=[...document.querySelector('.panel-content').children];
function switchPane(pane){
 const labels=['view','world','view','view','archive','advanced','world','world','advanced'];
 paneBlocks.forEach((block,i)=>block.hidden=labels[i]!==pane);
 document.querySelectorAll('#panelNav button').forEach(el=>pressing(el,el.dataset.pane===pane));
 $('civDetails').open=pane==='archive';
 if(pane==='archive'&&state){
   if(digestBase===null){digestBase=unreadBase;digestWorld=worldId;}
   refreshChronicle();renderArchiveData();
 }
 if(pane==='world'){$('savePanel').open=true;$('worldHistory').open=true;}
 document.querySelector('.panel-content').scrollTop=0;
}
document.querySelectorAll('#panelNav button').forEach(el=>el.onclick=()=>switchPane(el.dataset.pane));
$('seedTag').onclick=()=>setPanel(true,'world');$('archiveNow').onclick=$('openArchive').onclick;
$('mobileMore').onclick=toggleClean;
$('unread').onclick=()=>setPanel(true,'archive');
document.querySelectorAll('[data-anchor]').forEach(b=>b.onclick=()=>{
 const el=$(b.dataset.anchor);el.scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'});
});
$('speedButton').onclick=()=>{
 const box=$('rates');box.hidden=!box.hidden;
 if(box.hidden)return;
 const options=review?.segment?[5,10,15,22,30,38,40,60]:review?[5,15,30,60,120,240,600]:[1,10,50,170,500,1500,'自定义'];
 box.replaceChildren(...options.map(n=>{const button=document.createElement('button');button.textContent=typeof n==='number'?n+' 年/秒':n;
 pressing(button,n===(review?reviewSpeed(review):speed));button.onclick=()=>{
  box.hidden=true;
  if(review){(review.segment||review).rate=n;controls();return;}
  slowUntil=0;
  if(typeof n==='number'){customSpeed=n;$('speed').value=n===170?'170':'custom';$('speed').onchange();saveSettings();}
  else{$('speed').value='custom';$('speed').onchange();setPanel(true);$('customSpeed').focus();}
 };return button;}));
};
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#rates,#speedButton'))$('rates').hidden=true;
 if(!$('panel').hidden&&!e.target.closest('#panel,#clock,#settings,#openArchive,#archiveNow,#seedTag,#unread'))setPanel(false);
});
$('reset').onclick=()=>{if(!review&&!dual&&confirm('从当前初值重新演算？这次进度会保留在世界历史中。')){resetCamera();init();}};
function renderArchiveData(){
 const c=state?.civilization;if(!c)return;
 const a=c.almanac||{},pending=a.pending;
 setText('calendar',pending?calendarLine(pending):'尚未发布下一次转折预测。文明清醒时记录完整纪元，缺少同类记录时暂不推算。');
 $('pastForecasts').hidden=!a.results?.length;
 setText('calendarLog',(a.results||[]).map(calendarLine).join('\n\n'));
 const focus=c.schools&&a.focus&&c.alive?'本代偏向'+a.focus+'，档案可筛选“文明选择”查看结果。':c.schools?'等待新文明选择发展方向。':'沿用原有工程与事件权重。';
 setText('heirlooms',focus+'\n'+((a.heritage||[]).map(legacyLine).join('\n\n')||'尚无前代记录。'));
}
function paintArchive(){
 const key=$('kindFilter').value,term=$('civFilter').value.trim();
 const list=archiveEvents.filter(e=>{
  const matchKey=!key||(key==='major'?['birth','death','terminal'].includes(e.kind):key==='choice'?!!e.decision||e.text.includes('倾向使这项工程'):key==='engineering'?String(e.eventId||'').startsWith('engineering_'):e.kind===key);
  return matchKey&&(!term||(/^\d+$/.test(term)?e.civilizationNo===+term||e.text.includes('第'+term+'号文明'):e.text.includes(term)));
 });
 fillEvents($('allEvents'),list.slice(0,1000));
 setText('archiveStatus','共 '+archiveEvents.length+' 条，匹配 '+list.length+' 条。最多显示 1000 条，导出保留全部。');
}
$('kindFilter').onchange=paintArchive;$('civFilter').oninput=paintArchive;

function alignedAction(fn){
 if(!state||!ready||loading)return;
 if(busy){deferredAction=fn;return;}
 fn();
}
function startReview(demo=false,eventTime=null,manual=false){
 if(dual||review)return;
 const captured=typeof eventTime==='number'?eventTime:null;
 alignedAction(()=>{
  if(!demo&&(liveFrames.length<2||captured!=null&&captured<liveFrames[0].t-1e-8)){notify('这一时刻在本次可回放范围之外。');return;}
  setPanel(false);$('notice').hidden=true;$('rates').hidden=true;
  if(demo==='survey')return startSurvey();
  const sleep=demo===8;
  const frames=sleep?winterFrames:demo?specimenFrames:liveFrames;
  const events=demo?[...(sleep?winter:specimen).events].reverse():[...state.civilization.logs];
  const base=sleep?winter.base:demo?{...specimen.checkpoint.physics,civilization:specimen.checkpoint.civilization,seed:2}:state;
  const start=sleep?frames[0].t:demo?7.12:Math.max(frames[0].t,(captured??state.t)-(manual?0:.55));
  const end=sleep?frames.at(-1).t:demo?9.8:Math.min(frames.at(-1).t,(captured??state.t)+(manual?Infinity:.8));
  review={frames,events,base,liveSave:saveEnvelope(),hold:cameraHold(),demo,t:start,rate:sleep?125:demo?38:60,playing:!manual,end,initial:start,at:null};
  review.hold.fromReview=true;
  if(demo)setRegion(28,0);
  document.body.classList.add('reviewing');$('review').hidden=false;$('backLive').hidden=false;$('selectionBar').hidden=true;railStamp='';lastEventKey='';
  filmShot='';if(mode==='film')manualUntil=0;
  $('chapters').hidden=!demo||sleep;$('winterChapters').hidden=!sleep;
  if(demo){toggleStation(false);cameraMode=$('camera').value='orbit';resetCamera();yaw=-1.17;pitch=.24;rigReady=false;showPlanet=true;autoOrbit=false;}
  $('analysisText').hidden=true;setText('reviewDetails','查看复盘');
  seekReview(start);
  if(sleep){toggleStation(true);pointAtSite('city1',false);}
  if(!demo&&mode==='science'&&manual)toggleChart(true);
  renderReview();
  $('pause').focus({preventScroll:true});
  if(!demo)chronicleEvents().then(arr=>{if(review?.frames===frames){review.events=arr;review.at=null;review.lastLog=null;seekReview(review.t);}});
 });
}
function seekReview(t){
 const r=review;if(!r)return;
 r.t=Math.max(r.frames[0].t,Math.min(r.frames.at(-1).t,t));
 const n=precedingFrame(r.frames,r.t);
 if(r.at===n)return;
 if(r.at!=null&&Math.abs(n-r.at)>15){rigReady=false;cameraTracking=null;}
 r.at=n;const f=r.frames[n];
 r.view=readFrame(f,r.base,r.events);r.view.seed=r.base.seed;
 const trace=r.frames.slice(Math.max(0,n-900),n+1);r.trail=trace.map(m=>({p:m.p,planet:m.terminal?null:m.planet,t:m.t}));
 if(f.terminal&&station)toggleStation(false);
}
function reviewSpeed(r){if(r.survey)return surveySpeed(r);if(r.segment)return r.segment.rate;if(r.demo===8)return r.rate===125&&r.t>4.8&&r.t<32.2?2800:r.rate;return r.demo&&r.t>7.91&&r.rate===38?215:r.rate;}
function stepReview(dt){
 if(!review.playing)return;
 const r=review,now=r.t;
 const drift=reviewSpeed(r);
 const end=r.segment?.end??r.end;
 const stop=r.survey&&!r.rate?r.survey.stops[surveyIndex(r)+1]?.[0]:null;
 seekReview(Math.min(stop??end,now+drift*dt/1000));
 if(r.t>=end-1e-8)r.playing=false;
}
function renderReview(){
 const r=review;if(!r?.view)return;
 const s=r.view,c=s.civilization,k=c.climate;
 updateReadings(s);drawRail(r.frames,s.t,r.events);controls();protectLabels();
 $('pause').innerHTML=r.playing?'<svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>':'<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';
 $('pause').ariaLabel=r.playing?'暂停回放':'播放回放';
 setText('runStatus',r.playing?'历史回放':'回放已暂停');
 if(r.lastLog!==r.frames[r.at].serial){fillEvents($('recentEvents'),compactEvents(c.logs));r.lastLog=r.frames[r.at].serial;}
 if(r.chart)plotHistory();
 if(r.survey)return renderSurvey(r);
 setText('reviewTitle',r.demo===8?'长眠与复苏 · 种子 8':r.demo?'巨日凌空 · 种子 2':'历史回放 · '+yearsLabel(s.t)+' 年');
 $('sequence').hidden=!r.demo;
 if(r.demo){
  const clip=sceneSequence(r);
  setText('sequence',r.segment?'全时段':clip.title);
  $('sequence').setAttribute('aria-pressed',String(!!r.segment));
  $('sequence').title=r.segment?'回到完整时间轴':clip.title+' · 拖动时间轴可以逐段回看';
  if(r.segment)setText('reviewTitle',clip.title+' · '+yearsLabel(s.t)+' 年');
  for(const [id,t] of r.demo===8?sleepChapters:heatChapters){
   const active=Math.abs(s.t-t)<1e-7;
   $(id).toggleAttribute('data-current',active);
   if(active)$(id).setAttribute('aria-current','step');else $(id).removeAttribute('aria-current');
  }
 }
 const share=fluxShares(k.planetDistances,c.rules.luminosity),max=Math.max(...share);
 const note=r.segment?.site==='city2'?'有效建设 '+s.civilization.story.growth.toFixed(1)+' 年':c.terminal?'行星历史已封存':c.eco.extinct?'群体已消亡':c.eco.collapsed?'协作体系瓦解，幸存者留在地下':c.eco.phase==='地下避难'&&!k.sky?'天象变化后，地表仍在承受高温或严寒':c.status;
 setText('reviewText',(r.demo===8?c.eco.phase+' · 储备 '+c.narrative.stats.resources.toFixed(2):note)+'\n恒星 '+names[share.indexOf(max)]+' 提供 '+(max*100).toFixed(1)+'% 的辐射  ·  生存余量 '+c.eco.health.toFixed(1));
 if(!$('analysisText').hidden){
  const start=r.segment?.start??r.initial,end=r.segment?.end??r.end;
  const segment=r.frames.filter(f=>f.t>=start-1e-8&&f.t<=end+1e-8);
  const peak=segment.reduce((a,b)=>b.temperature>a.temperature?b:a,segment[0]||r.frames[r.at]),lastFrame=segment.at(-1)||peak;
  const distribution=fluxShares(peak.planetDistances,c.rules.luminosity),hottest=Math.max(...distribution);
  const ending=r.events.filter(e=>e.t>=start&&e.t<=end&&(['death','birth','terminal'].includes(e.kind)||e.eventId==='sky_change'||e.eventId==='phase_地下避难'||e.eventId==='phase_休眠守望')).reverse();
  const lines=ending.slice(-8).map(e=>{
   const f=r.frames[precedingFrame(r.frames,e.t)];
   const title=({phase_休眠守望:'脱水休眠',phase_地下避难:'转入地下避难',sky_change:f.sky||'天象结束',society_end:'文明终结',life_recovery_begin:'群体消亡',survivor_rebuild:'幸存者重建',planet_end:'行星历史封存'})[e.eventId]||e.text.split('。')[0];
   return yearsLabel(e.t)+' 年 · '+title+'  '+f.temperature.toFixed(1)+' °C  · 储备 '+f.resources.toFixed(1);
  });
  const loss=segment.reduce((min,f)=>Math.min(f.shelter,min),100);
  setText('analysisText','片段采样峰值 '+peak.temperature.toFixed(1)+' °C · 第 '+yearsLabel(peak.t)+' 年，恒星 '+names[distribution.indexOf(hottest)]+' 贡献 '+(100*hottest).toFixed(1)+'%。\n庇护能力最低 '+loss.toFixed(1)+'，片段末储备 '+lastFrame.resources.toFixed(1)+'。\n'+lines.join('\n'));
 }
}
function endReview(){
 if(!review)return;
 document.body.classList.remove('surveying');$('surveyPanel').hidden=true;
 const held=review.hold;review=null;cameraReturn(held);filmShot='';
 $('research').hidden=mode!=='science';document.body.classList.remove('chartReview');
 document.body.classList.remove('reviewing');$('backLive').hidden=true;$('review').hidden=true;$('rates').hidden=true;
 railStamp=lastEventKey='';lastCut=performance.now();playbackUI();
}
$('playWinter').onclick=()=>startReview(8);
const sleepChapters=[['dormant',4.6132],['awaken',32.3846],['sleepAgain',32.8972]];
const heatChapters=[['skyView',7.6388,''],['oldTown',7.7886,'city1'],['newTown',9.6518,'city2']];
// Show the original archive at a slower pace. The time bar is now a
// magnified window onto the same samples, with no changes to the live world.
function sceneSequence(r){
 if(r.segment)return r.segment;
 if(r.demo===true&&r.t>=9.6518)return {start:9.6518,end:9.8,rate:14,title:'重建过程',site:'city2'};
 if(r.demo===true)return {start:7.558,end:7.7886,rate:22,title:'坍塌过程'};
 if(r.t<20)return {start:4.35,end:4.67,rate:38,title:'封仓过程'};
 if(r.t>32.68)return {start:32.6,end:32.95,rate:38,title:'再次封仓'};
 return {start:32.2,end:32.58,rate:40,title:'复苏过程'};
}
$('sequence').onclick=()=>{
 const r=review;if(!r?.demo)return;
 if(r.segment){r.segment=null;r.playing=false;renderReview();return;}
 r.segment=sceneSequence(r);r.playing=true;userCamera();
 const above=stationAerial===2&&r.segment.site==='city2';
 seekReview(r.segment.start);dissolve();toggleStation(true);pointAtSite(r.segment.site||'city1',false,above);
 renderReview();
};
for(const [id,t] of sleepChapters){
 $(id).onclick=()=>{jumpReview(t);userCamera();toggleStation(true);pointAtSite('city1',false);};
}
$('caseStudy').onclick=$('playCase').onclick=()=>startReview(true);
$('reviewDetails').onclick=()=>{$('analysisText').hidden=!$('analysisText').hidden;setText('reviewDetails',$('analysisText').hidden?'查看复盘':'收起复盘');renderReview();};
$('backLive').onclick=endReview;
$('pause').onclick=()=>{
 if(!review){togglePause();return;}
 if(review.t>=(review.segment?.end??review.end)-1e-8)seekReview(review.segment?.start??review.initial);
 review.playing=!review.playing;renderReview();
};
$('scrub').oninput=e=>{
 const group=review?.frames||liveFrames;
 if(group.length<2)return;
 const start=review?.segment?.start??group[0].t,end=review?.segment?.end??group.at(-1).t;
 const t=start+(end-start)*(+e.target.value/1000);
 if(!review){startReview(false,t,true);return;}
 review.playing=false;review.end=group.at(-1).t;
 if(!review.demo||t<review.initial)review.initial=group[0].t;seekReview(t);renderReview();
};
// The comparison has no connection to the live world's persistence queue.
function startTwin(){
 if(review||dual)return;
 alignedAction(()=>{
  const obj=dual={nodes:[],angle:yaw,pitch,paused:false,credit:0,trace:[[],[]],lastFrame:0};
  document.body.classList.add('dual');$('compareView').hidden=false;setText('dualPause','暂停');
  modeButtons.forEach(el=>pressing(el,el.dataset.mode==='twins'));
  const url=URL.createObjectURL(new Blob([$('physics-source').textContent,'\n',$('worker-source').textContent],{type:'text/javascript'}));
  const changed=$('delta').value==='perturb';setText('deltaLabel',changed?'微扰初值':'相同初值');
  setText('deltaInfo','从原始初值建立两个独立世界…');
  try{
   for(let n=0;n<2;n++){
    const copy=structuredClone(scene);
    if(n&&changed)copy.p[0]+=.00001;
    const node={worker:new Worker(url),records:[],busy:true,article:$('pair').children[n]};
    obj.nodes.push(node);node.article.querySelector('div').textContent='演算准备中';node.article.querySelector('ol').replaceChildren();
    const fail=err=>{if(dual!==obj)return;obj.paused=true;node.busy=false;obj.error=String(err);setText('deltaInfo','对照已停止 · '+err);};
    node.worker.onerror=e=>fail(e.message);
    node.worker.onmessage=({data:d})=>{
     if(dual!==obj)return;
     if(d.type==='error')return fail(d.message);
     node.busy=false;node.data=d.state;
     node.records.unshift(...d.newEvents.filter(e=>eventHighlights(e)||e.kind==='era').reverse());
     if(node.records.length>40)node.records.length=40;
     if(d.type==='ready'||d.newEvents.length){
       const list=node.article.querySelector('ol');
       list.replaceChildren(...node.records.map(e=>{
        const li=document.createElement('li');li.textContent=yearsLabel(e.t)+' 年 · '+e.text;return li;
       }));
     }
     obj.trace[n].push(...d.samples);
     if(obj.trace[n].length>1700)obj.trace[n].splice(0,obj.trace[n].length-1700);
     if(d.state.reason)fail((n?'世界 B':'世界 A')+' · '+d.state.reason);
    };
    node.worker.postMessage({type:'init',scene:copy,center:true});
   }
  }catch(e){stopTwin();notify(e.message,true);}finally{URL.revokeObjectURL(url);}
 });
}
function drawTwinBodies(g,bodies,W,H){
 for(const b of bodies){
  const {x,y,r,j,col}=b;
  if(j<3)paintCorona(g,b,r,j,1);
  const fill=g.createRadialGradient(x-.3*r,y-.38*r,.12*r,x,y,r);
  fill.addColorStop(0,j===3?'#ddf6ff':'#fff7dc');
  fill.addColorStop(.7,'rgb('+col+')');
  fill.addColorStop(1,j===3?'#124266':'rgba('+col+',.72)');
  g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
 }
 // Place labels after all discs, avoiding both text and neighbouring suns.
 g.font='20px sans-serif';g.textBaseline='middle';
 const used=bodies.map(b=>[b.x-b.r,b.y-b.r,b.x+b.r,b.y+b.r]);
 for(const {j,col,x,y,r} of bodies){
  const label=j===3?'三体星':names[j],width=g.measureText(label).width;
  for(const [a,b] of [[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,1],[1,1],[-1,-1]]){
   const u=x+a*(r+10+width*.5)-width*.5,v=y+b*(r+15);
   if(u<3||u+width>W-3||v<12||v>H-12)continue;
   if(used.some(([l,t,m,n])=>l<u+width+5&&m>u-5&&t<v+13&&n>v-13))continue;
   g.fillStyle='rgb('+col+')';g.fillText(label,u,v);used.push([u,v-11,u+width,v+11]);break;
  }
 }
}
function stepTwin(now,elapsed){
 const d=dual;if(d.nodes.length!==2||d.nodes.some(n=>n.busy||!n.data))return;
 if(now-d.lastFrame<1000/Math.min(30,fps))return;
 const dt=d.lastFrame?Math.min(.1,(now-d.lastFrame)/1000):elapsed;d.lastFrame=now;
 const [a,b]=d.nodes.map(n=>n.data),extent=Math.max(.01,...[a,b].flatMap(s=>[...Array.from({length:3},(_,j)=>Math.hypot(...s.p.slice(j*3,j*3+3))),s.civilization.terminal?0:Math.hypot(...s.planet.p)]));
 const sn=Math.sin(d.angle),cs=Math.cos(d.angle),sp=Math.sin(d.pitch),cp=Math.cos(d.pitch);
 d.nodes.forEach((node,i)=>{
   const s=node.data,c=s.civilization,el=node.article.querySelector('canvas');
   const k=el.getBoundingClientRect(),W=Math.round(k.width*1.5),H=Math.round(k.height*1.5);
   if(el.width!==W||el.height!==H){el.width=W;el.height=H;}
   const g=el.getContext('2d');paintDeepSpace(g,W,H,d.angle,d.pitch);
   const bodies=[],scale=Math.min(W,H)*.414/extent,point=(v,j)=>[W/2+(cs*v[j]-sn*v[j+2])*scale,H/2-(cp*v[j+1]-sp*(sn*v[j]+cs*v[j+2]))*scale];
   for(let j=0;j<4;j++){
    if(j===3&&c.terminal)continue;
    const col=j===3?'113,221,242':colors[j];g.beginPath();
    for(const f of d.trace[i]){const p=j===3?f.planet:f.p;if(p)g.lineTo(...point(p,j===3?0:j*3));}
    const [x,y]=point(j===3?c.planet.p:s.p,j===3?0:j*3);g.lineTo(x,y);g.strokeStyle='rgba('+col+',.55)';g.lineWidth=1.5;g.stroke();
    bodies.push({x,y,j,col,r:(j===3?.57:1)*Math.max(7,Math.min(17,H*.032))});
   }
   drawTwinBodies(g,bodies,W,H);
   node.article.querySelector('div').textContent='第 '+yearsLabel(s.t)+' 年  ·  '+c.climate.era+'  ·  '+c.climate.temperature.toFixed(1)+' °C\n'+(c.alive?'第 '+c.number+' 号文明 · '+c.stageName+' · ':'')+c.status+(c.lastDeath?'  /  '+c.lastDeath.cause:'');
 });
 if(!d.error)setText('deltaInfo','第 '+yearsLabel(a.t)+' 年 · 温差 '+Math.abs(a.civilization.climate.temperature-b.civilization.climate.temperature).toFixed(2)+' °C  ·  行星间距 '+Math.hypot(...a.planet.p.map((v,i)=>v-b.planet.p[i])).toExponential(3)+' AU  ·  拖动同步旋转  ·  原世界已暂停');
 if(!d.paused&&!d.error){
   d.credit=playbackCredit(d.credit,dt,Math.min(3000,Math.max(400,speed)),a.h);
   const steps=Math.floor(d.credit);if(steps>0){d.credit-=steps;
   for(const node of d.nodes){node.busy=true;node.worker.postMessage({type:'advance',steps});}}
 }
}
$('dualLogs').onclick=()=>{
 if(!dual)return;
 dual.logs=!dual.logs;
 $('pair').classList.toggle('logs',dual.logs);
 setText('dualLogs',dual.logs?'对照轨道':'对照记录');
 if(dual.logs){dual.paused=true;setText('dualPause','继续');}
};
function stopTwin(){
 if(!dual)return;dual.nodes.forEach(node=>node.worker.terminate());dual=null;last=credit=0;lastCut=performance.now();
 $('pair').classList.remove('logs');setText('dualLogs','对照记录');document.body.classList.remove('dual');$('compareView').hidden=true;
 modeButtons.forEach(el=>pressing(el,el.dataset.mode===mode));playbackUI();
}
$('quitCompare').onclick=stopTwin;
$('delta').onchange=()=>{stopTwin();startTwin();};
$('dualPause').onclick=()=>{if(dual&&!dual.error){dual.paused=!dual.paused;setText('dualPause',dual.paused?'继续':'暂停');}};
$('pair').onpointerdown=e=>{if(dual&&!e.target.closest('ol')){dual.drag=[e.clientX,e.clientY];$('pair').setPointerCapture(e.pointerId);}};
$('pair').onpointermove=e=>{if(!dual?.drag)return;dual.angle+=(dual.drag[0]-e.clientX)*.008;dual.pitch=Math.min(1.5,Math.max(-1.5,dual.pitch+(e.clientY-dual.drag[1])*.008));dual.drag=[e.clientX,e.clientY];};
$('pair').onlostpointercapture=()=>{if(dual)dual.drag=null;};
stationControls();bindResearch();startObservatory();
toggleStation(displayOptions.station===true);
if(['science','film'].includes(displayOptions.mode))setMode(displayOptions.mode);
