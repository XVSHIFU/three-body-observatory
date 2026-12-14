// Observation UI. Live state, replay records and twin workers have separate lifetimes.
let review=null,dual=null,liveFrames=[],archiveEvents=[],cameraTracking=null,deferredAction=null;
let mode='quiet',station=false,stationAz=0,stationTilt=0,stationZoom=1,siteLatitude=28;
let slowUntil=0,manualUntil=0,lastCut=0,unreadBase=0,railStamp='',returnTo=null;
const specimenFrames=specimen.frames.map(row=>Object.fromEntries(specimen.keys.map((k,i)=>[k,row[i]])));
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
 storageWrite(atlasKey,{mode,station,limit:$('bufferLimit').value,lat:siteLatitude,slow:$('autoSlow').checked,schools:$('schools').checked});
};
if(['900','3000','6000'].includes(displayOptions.limit))$('bufferLimit').value=displayOptions.limit;
$('autoSlow').checked=displayOptions.slow===true;
$('schools').checked=displayOptions.schools===true;
function cameraHold(){
 return {view:structuredClone(saveEnvelope().view),station,stationAz,stationTilt,stationZoom,target:[...target],autoOrbit,showPlanet,showTrails,paused};
}
function cameraReturn(hold){
 restoreView(hold.view);target=hold.target;station=hold.station;stationAz=hold.stationAz;stationTilt=hold.stationTilt;stationZoom=hold.stationZoom;
 autoOrbit=hold.autoOrbit;showPlanet=$('showPlanet').checked=hold.showPlanet;showTrails=$('trails').checked=hold.showTrails;
 paused=hold.paused;last=credit=0;rigReady=true;cameraTracking=null;orientationGoal=null;lastInteraction=performance.now();
 document.body.classList.toggle('ground',station);$('selectionBar').hidden=true;
}
function startFirstWorld(){
 // A named example for the first visit. New random worlds still start at year zero.
 const demo=generateWorld(2);demo.example=true;
 const warm={initial:demo,checkpoint:specimen.checkpoint};
 init(warm,false,()=>{paused=reduced;});
}
function resetObservations(request){
 liveFrames=[];archiveEvents=[];railStamp='';cameraTracking=null;slowUntil=0;manualUntil=0;deferredAction=null;
 $('selectionBar').hidden=true;$('rates').hidden=true;$('unread').hidden=true;
 if(request.checkpoint===undefined)unreadBase=0;
 else unreadBase=storageRead('observatory.read.'+worldId)?.serial??0;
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
 if(!$('panel').hidden&&$('civDetails').open&&d.newEvents?.length)markRead();
 const now=performance.now();
 if(station&&state.civilization.terminal)toggleStation(false);
 const hit=d.newEvents?.find(e=>['death','birth','terminal'].includes(e.kind)||e.eventId==='phase_地下避难'||e.eventId==='sky_change'&&e.text.includes('凌空。'));
 if(!hit)return;
 if($('autoSlow').checked)slowUntil=now+5200;
 if(mode==='film'&&now>manualUntil&&!reduced&&$('panel').hidden){
   if(hit.kind==='birth'&&!state.civilization.terminal)toggleStation(true);
   else focusOn(hit.kind==='terminal'?'orbit':'planet');
   lastCut=now;
 }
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
 const start=frames[0].t,end=frames.at(-1).t,span=Math.max(1e-9,end-start);
 const pct=Math.max(0,Math.min(1,(t-start)/span));
 $('scrub').disabled=frames.length<2;
 $('scrub').value=Math.round(pct*1000);$('track').style.width=(pct*100)+'%';
 $('scrub').setAttribute('aria-valuetext',yearsLabel(t)+' 年');
 setText('beginYear',yearsLabel(start)+' 年');setText('lastYear',yearsLabel(end)+' 年');
 setText('timelineNote',review?(review.demo?'种子 2 · ':'')+'回放中  '+yearsLabel(t)+' 年':'拖动回看  ·  观测时间轴');
 const marks=events.filter(e=>e.t>=start&&e.t<=end&&(['birth','death','era','terminal','astronomy'].includes(e.kind)||e.eventId?.startsWith('engineering_'))).slice(0,90);
 const stamp=start+'/'+Math.round(end*100)+'/'+marks.length;
 if(railStamp===stamp)return;railStamp=stamp;
 $('milestones').replaceChildren(...marks.map(e=>{const m=document.createElement('i');m.style.left=100*(e.t-start)/span+'%';m.title=yearsLabel(e.t)+' 年 · '+e.text;m.style.background=({death:'#ff8661',terminal:'#ff8661',astronomy:'#eecd8a',engineering:'#84c5fe',birth:'#9bede3',era:'#d0bdff'})[e.kind]||'#84c5fe';return m;}));
}
function controls(){
 for(const el of bodyButtons)pressing(el,!station&&cameraMode===el.dataset.body);
 pressing($('orbitNow'),!station&&cameraMode==='orbit');pressing($('followNow'),!station&&cameraMode==='planet');pressing($('landNow'),station);
 pressing($('trailNow'),showTrails);
 $('landNow').disabled=!!(review?.view||state)?.civilization.terminal;
 const v=review?reviewSpeed(review):effectiveSpeed();
 setText('speedText',(v<speed&&!review?'慢放 ':'')+v.toLocaleString('zh-CN',{maximumFractionDigits:2})+' 年/秒');
}
function updateConsole(){
 controls();drawRail(liveFrames,state.t,state.civilization.logs);
 if(mode==='science')plotHistory();
 if(!$('panel').hidden&&$('civDetails').open)renderArchiveData();
 const now=performance.now();
 if(mode==='film'&&!paused&&!reduced&&now>Math.max(lastCut+15500,manualUntil)&&$('panel').hidden){
  if(station)focusOn('orbit');else if(cameraMode==='orbit')focusOn('planet');else if(!state.civilization.terminal)toggleStation(true);else focusOn('orbit');
  lastCut=now;
 }
}
function userCamera(){if(mode==='film')manualUntil=performance.now()+30000;}
function toggleStation(on){
 if(on&&(review?.view||state)?.civilization.terminal)return;
 station=on;document.body.classList.toggle('ground',on);$('selectionBar').hidden=true;lastInteraction=performance.now();controls();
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
 if(mode==='film'&&next!=='film'&&returnTo){slowUntil=0;const oldPause=paused;cameraReturn(returnTo);paused=oldPause;returnTo=null;}
 if(mode!=='film'&&next==='film'){returnTo=cameraHold();lastCut=performance.now();manualUntil=0;if(!reduced&&state)focusOn('planet');}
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
function setLatitude(){siteLatitude=+$('latitude').value;setText('siteInfo','观测纬度 '+siteLatitude+'°。地表可拖动环视、缩放。太阳视直径按观赏比例放大，自转和地形为示意。');}
$('latitude').oninput=()=>{setLatitude();prefs();};setLatitude();
for(const key of ['autoSlow','schools','bufferLimit'])$(key).onchange=()=>{prefs();trimFrames();if(!$('autoSlow').checked)slowUntil=0;};
const paneBlocks=[...document.querySelector('.panel-content').children];
function switchPane(pane){
 const labels=['view','world','view','view','archive','advanced','world','world','advanced'];
 paneBlocks.forEach((block,i)=>block.hidden=labels[i]!==pane);
 document.querySelectorAll('#panelNav button').forEach(el=>pressing(el,el.dataset.pane===pane));
 $('civDetails').open=pane==='archive';
 if(pane==='archive'){refreshChronicle();renderArchiveData();markRead();}
 if(pane==='world'){$('savePanel').open=true;$('worldHistory').open=true;}
 document.querySelector('.panel-content').scrollTop=0;
}
document.querySelectorAll('#panelNav button').forEach(el=>el.onclick=()=>switchPane(el.dataset.pane));
$('seedTag').onclick=()=>setPanel(true,'world');$('archiveNow').onclick=$('openArchive').onclick;
$('mobileMore').onclick=toggleClean;
$('unread').onclick=()=>{const serial=unreadBase;setPanel(true,'archive');chronicleEvents().then(events=>{
 const list=events.filter(e=>e.id>serial);notify('上次阅读后新增 '+list.length+' 条记录，其中有 '+list.filter(e=>e.kind==='birth').length+' 次文明建立、'+list.filter(e=>e.eventId==='society_end').length+' 次文明终结、'+list.filter(e=>e.kind==='astronomy').length+' 次天象变化和 '+list.filter(e=>e.eventId?.startsWith('engineering_')).length+' 条工程记录。');
});};
$('speedButton').onclick=()=>{
 const box=$('rates');box.hidden=!box.hidden;
 if(box.hidden)return;
 const options=review?[5,15,30,60,120,240,600]:[1,10,50,170,500,1500,'自定义'];
 box.replaceChildren(...options.map(n=>{const button=document.createElement('button');button.textContent=typeof n==='number'?n+' 年/秒':n;
 pressing(button,n===(review?review.rate:speed));button.onclick=()=>{
  box.hidden=true;
  if(review){review.rate=n;controls();return;}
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
 let text=pending?'第 '+pending.owner+' 号文明在 '+pending.at.toFixed(1)+' 年参考 '+pending.count+' 段已观测的同类纪元，预计本次'+pending.era+'将在 '+pending.expected.toFixed(1)+' 年结束。':'尚无正在使用的历法预测。文明清醒时会记录纪元，积累同类观测后才能做出预估。';
 for(const p of (a.results||[]).slice(0,8))text+='\n第 '+p.owner+' 号文明 · '+p.era+'\n发布 '+p.at.toFixed(0)+' 年，预估 '+p.expected.toFixed(0)+' 年，观测 '+p.observed.toFixed(0)+' 年，偏差 '+p.error.toFixed(1)+' 年。'+(p.error>0?'转折晚于预估。':p.error<0?'转折早于预估。':'与预估相符。')+'依据为当时最近 '+p.count+' 次同类记录。';
 if(pending?.samples?.length)text+='\n当前参照的持续时间为 '+pending.samples.map(n=>n.toFixed(1)).join('、')+' 年。';
 setText('calendar',text);
 const titles={archive:'档案库',observatory:'天文台',reservoir:'蓄水库',calendar:'历法',probe:'探测器',refuge:'庇护网',power:'能源系统',watch:'观测阵列',orbit:'轨道平台',voyage:'远航工程'};
 const items=a.heritage||[];
 setText('heirlooms',(c.schools&&a.focus?'本代偏向'+a.focus+'，相关事件权重提高，符合条件的相应工程优先。':'沿用原有工程与事件权重。')+'\n'+(items.map(x=>'第 '+x.owner+' 号文明于 '+x.at.toFixed(1)+' 年留下'+(x.items.map(k=>titles[k]||k).join('、')||'聚落遗址')+'。'+(x.next?'\n第 '+x.next+' 号文明'+(x.rebuild?'由幸存者重建，保留部分知识'+(x.kept.length?'及'+x.kept.map(k=>titles[k]).join('、'):''):'独立出现，没有继承前代技术')+'。':'尚无后继文明。')).join('\n')||'尚无前代记录。'));
}
function paintArchive(){
 const key=$('kindFilter').value,term=$('civFilter').value.trim();
 const list=archiveEvents.filter(e=>{
  const matchKey=!key||(key==='major'?['birth','death','terminal'].includes(e.kind):key==='engineering'?e.eventId?.startsWith('engineering_'):e.kind===key);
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
  const frames=demo?specimenFrames:liveFrames;
  const events=demo?[...specimen.events].reverse():[...state.civilization.logs];
  const base=demo?{...specimen.checkpoint.physics,civilization:specimen.checkpoint.civilization,seed:2}:state;
  const start=demo?7.12:Math.max(frames[0].t,(captured??state.t)-(manual?0:.55));
  const end=demo?9.8:Math.min(frames.at(-1).t,(captured??state.t)+(manual?Infinity:.8));
  review={frames,events,base,liveSave:saveEnvelope(),hold:cameraHold(),demo,t:start,rate:demo?38:60,playing:!manual,end,initial:start,at:null};
  document.body.classList.add('reviewing');$('review').hidden=false;$('backLive').hidden=false;$('selectionBar').hidden=true;railStamp='';lastEventKey='';
  if(demo){toggleStation(false);cameraMode=$('camera').value='orbit';resetCamera();yaw=-1.17;pitch=.24;rigReady=false;showPlanet=true;autoOrbit=false;}
  $('analysisText').hidden=true;setText('reviewDetails','查看复盘');
  seekReview(start);renderReview();
  if(!demo)chronicleEvents().then(arr=>{if(review?.frames===frames){review.events=arr;review.at=null;seekReview(review.t);}});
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
function reviewSpeed(r){return r.demo&&r.t>7.91&&r.rate===38?215:r.rate;}
function stepReview(dt){
 if(!review.playing)return;
 const r=review,now=r.t;
 const drift=reviewSpeed(r);
 seekReview(Math.min(r.end,now+drift*dt/1000));
 if(r.t>=r.end-1e-8)r.playing=false;
}
function renderReview(){
 const r=review;if(!r?.view)return;
 const s=r.view,c=s.civilization,k=c.climate;
 updateReadings(s);drawRail(r.frames,s.t,r.events);controls();protectLabels();
 $('pause').innerHTML=r.playing?'<svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>':'<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';
 $('pause').ariaLabel=r.playing?'暂停回放':'播放回放';
 setText('runStatus',r.playing?'历史回放':'回放已暂停');
 const list=compactEvents(c.logs);fillEvents($('recentEvents'),list);
 setText('reviewTitle',r.demo?'巨日凌空 · 种子 2':'历史回放 · '+yearsLabel(s.t)+' 年');
 const share=fluxShares(k.planetDistances,c.rules.luminosity),max=Math.max(...share);
 const note=c.terminal?'行星历史已封存':c.eco.extinct?'群体已消亡':c.eco.collapsed?'协作体系瓦解，幸存者留在地下':c.eco.phase==='地下避难'&&!k.sky?'天象变化后，地表仍在承受高温或严寒':c.status;
 setText('reviewText',note+'\n恒星 '+names[share.indexOf(max)]+' 提供 '+(max*100).toFixed(1)+'% 的辐射  ·  生存余量 '+c.eco.health.toFixed(1));
 if(!$('analysisText').hidden){
  const segment=r.frames.filter(f=>f.t>=r.initial-1e-8&&f.t<=r.end+1e-8);
  const peak=segment.reduce((a,b)=>b.temperature>a.temperature?b:a,segment[0]||r.frames[r.at]),lastFrame=segment.at(-1)||peak;
  const distribution=fluxShares(peak.planetDistances,c.rules.luminosity),hottest=Math.max(...distribution);
  const ending=r.events.filter(e=>e.t>=r.initial&&e.t<=r.end&&(['death','birth','terminal'].includes(e.kind)||e.eventId==='sky_change'||e.eventId==='phase_地下避难'||e.eventId==='phase_休眠守望')).reverse();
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
 const held=review.hold;review=null;cameraReturn(held);
 document.body.classList.remove('reviewing');$('backLive').hidden=true;$('review').hidden=true;$('rates').hidden=true;
 railStamp=lastEventKey='';lastCut=performance.now();playbackUI();
}
$('caseStudy').onclick=$('playCase').onclick=()=>startReview(true);
$('reviewDetails').onclick=()=>{$('analysisText').hidden=!$('analysisText').hidden;setText('reviewDetails',$('analysisText').hidden?'查看复盘':'收起复盘');renderReview();};
$('backLive').onclick=endReview;
$('pause').onclick=()=>{
 if(!review){togglePause();return;}
 if(review.t>=review.end-1e-8)seekReview(review.initial);
 review.playing=!review.playing;renderReview();
};
$('scrub').oninput=e=>{
 const group=review?.frames||liveFrames;
 if(group.length<2)return;
 const t=group[0].t+(group.at(-1).t-group[0].t)*(+e.target.value/1000);
 if(!review){startReview(false,t,true);return;}
 review.playing=false;review.end=group.at(-1).t;
 if(!review.demo||t<review.initial)review.initial=group[0].t;seekReview(t);renderReview();
};
function plotHistory(){
 const plot=$('plot'),g=plot.getContext('2d'),width=plot.width,height=plot.height;
 const f=liveFrames.slice(-510);if(!f.length)return;
 const lo=f[0].t,hi=f.at(-1).t,span=Math.max(hi-lo,1e-6);
 const ceiling=Math.max(1,...f.map(x=>Math.log1p(x.flux))),min=Math.min(-50,...f.map(x=>x.temperature)),max=Math.max(70,...f.map(x=>x.temperature));
 const x=t=>width*(t-lo)/span;
 g.clearRect(0,0,width,height);g.fillStyle='#b6cbd51c';for(let y=10;y<height;y+=45)g.fillRect(0,y,width,2);
 g.fillStyle='#97bcd654';for(const e of state.civilization.logs)if(e.t>=lo&&['era','birth','death'].includes(e.kind))g.fillRect(x(e.t),0,2,height);
 for(const [col,fun]of [['#f6bc88',m=>Math.log1p(m.flux)/ceiling],['#89dfed',m=>(m.temperature-min)/(max-min)]]){
  g.strokeStyle=col;g.lineWidth=3;g.beginPath();for(const m of f)g.lineTo(x(m.t),height-12-fun(m)*(height-28));g.stroke();
 }
 const shares=fluxShares(f.at(-1).planetDistances,state.luminosity);
 setText('chartYear',yearsLabel(lo)+' — '+yearsLabel(hi)+' 年');
 setText('researchDetails','橙线  入射辐射（对数）   蓝线  地表温度\n'+shares.map((v,i)=>names[i]+'  '+(100*v).toFixed(1)+'%').join('      ')+'\n点击曲线可回看。竖线标记纪元与文明变化。');
 plot.onclick=e=>{const b=plot.getBoundingClientRect();startReview(false,lo+(e.clientX-b.left)/b.width*span,true);};
}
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
    const node={worker:new Worker(url),busy:true,article:$('pair').children[n]};
    obj.nodes.push(node);node.article.querySelector('div').textContent='演算准备中';
    const fail=err=>{if(dual!==obj)return;obj.paused=true;node.busy=false;obj.error=String(err);setText('deltaInfo','对照已停止 · '+err);};
    node.worker.onerror=e=>fail(e.message);
    node.worker.onmessage=({data:d})=>{
     if(dual!==obj)return;
     if(d.type==='error')return fail(d.message);
     node.busy=false;node.data=d.state;
     obj.trace[n].push(...d.samples);
     if(obj.trace[n].length>1700)obj.trace[n].splice(0,obj.trace[n].length-1700);
     if(d.state.reason)fail((n?'世界 B':'世界 A')+' · '+d.state.reason);
    };
    node.worker.postMessage({type:'init',scene:copy,center:true});
   }
  }catch(e){stopTwin();notify(e.message,true);}finally{URL.revokeObjectURL(url);}
 });
}
function stepTwin(now,elapsed){
 const d=dual;if(d.nodes.length!==2||d.nodes.some(n=>n.busy||!n.data))return;
 if(now-d.lastFrame<1000/Math.min(30,fps))return;
 const dt=d.lastFrame?Math.min(.1,(now-d.lastFrame)/1000):elapsed;d.lastFrame=now;
 const [a,b]=d.nodes.map(n=>n.data),extent=Math.max(2,...[...a.p,...b.p,...a.planet.p,...b.planet.p].map(Math.abs));
 const sn=Math.sin(d.angle),cs=Math.cos(d.angle),sp=Math.sin(d.pitch),cp=Math.cos(d.pitch);
 d.nodes.forEach((node,i)=>{
   const s=node.data,c=s.civilization,el=node.article.querySelector('canvas');
   const k=el.getBoundingClientRect(),W=Math.round(k.width*1.5),H=Math.round(k.height*1.5);
   if(el.width!==W||el.height!==H){el.width=W;el.height=H;}
   const g=el.getContext('2d');paintDeepSpace(g,W,H,d.angle,d.pitch);
   const scale=Math.min(W,H)*.34/extent,point=(v,j)=>[W/2+(cs*v[j]-sn*v[j+2])*scale,H/2-(cp*v[j+1]-sp*(sn*v[j]+cs*v[j+2]))*scale];
   for(let j=0;j<4;j++){
    if(j===3&&c.terminal)continue;
    const col=j===3?'113,221,242':colors[j];g.beginPath();
    for(const f of d.trace[i]){const p=j===3?f.planet:f.p;if(p)g.lineTo(...point(p,j===3?0:j*3));}
    const [x,y]=point(j===3?c.planet.p:s.p,j===3?0:j*3);g.lineTo(x,y);g.strokeStyle='rgba('+col+',.55)';g.lineWidth=1.5;g.stroke();
    if(j<3)paintCorona(g,{x,y},10,j,1);
    g.beginPath();g.arc(x,y,j===3?5:10,0,Math.PI*2);g.fillStyle='rgb('+col+')';g.fill();
    g.font='18px sans-serif';g.fillText(j===3?'三体星':names[j],x+14,y+4);
   }
   node.article.querySelector('div').textContent='第 '+yearsLabel(s.t)+' 年  ·  '+c.climate.era+'  ·  '+c.climate.temperature.toFixed(1)+' °C\n'+(c.alive?'第 '+c.number+' 号文明 · '+c.stageName+' · ':'')+c.status+(c.lastDeath?'  /  '+c.lastDeath.cause:'');
 });
 if(!d.error)setText('deltaInfo','行星间距 '+Math.hypot(...a.planet.p.map((v,i)=>v-b.planet.p[i])).toExponential(3)+' AU  ·  拖动同步旋转  ·  原世界已暂停');
 if(!d.paused&&!d.error){
   d.credit=playbackCredit(d.credit,dt,Math.min(3000,Math.max(400,speed)),a.h);
   const steps=Math.floor(d.credit);if(steps>0){d.credit-=steps;
   for(const node of d.nodes){node.busy=true;node.worker.postMessage({type:'advance',steps});}}
 }
}
function stopTwin(){
 if(!dual)return;dual.nodes.forEach(node=>node.worker.terminate());dual=null;last=credit=0;lastCut=performance.now();
 document.body.classList.remove('dual');$('compareView').hidden=true;
 modeButtons.forEach(el=>pressing(el,el.dataset.mode===mode));playbackUI();
}
$('quitCompare').onclick=stopTwin;
$('delta').onchange=()=>{stopTwin();startTwin();};
$('dualPause').onclick=()=>{if(dual&&!dual.error){dual.paused=!dual.paused;setText('dualPause',dual.paused?'继续':'暂停');}};
$('pair').onpointerdown=e=>{if(dual){dual.drag=[e.clientX,e.clientY];$('pair').setPointerCapture(e.pointerId);}};
$('pair').onpointermove=e=>{if(!dual?.drag)return;dual.angle+=(dual.drag[0]-e.clientX)*.008;dual.pitch=Math.min(1.5,Math.max(-1.5,dual.pitch+(e.clientY-dual.drag[1])*.008));dual.drag=[e.clientX,e.clientY];};
$('pair').onlostpointercapture=()=>{if(dual)dual.drag=null;};
startObservatory();
toggleStation(displayOptions.station===true);
if(['science','film'].includes(displayOptions.mode))setMode(displayOptions.mode);
