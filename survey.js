// Each stop addresses an actual recorded sample. Only the viewpoint and
// playback speed change here. All three histories use the normal review clock.
const ageFrames=ages.frames.map(row=>Object.fromEntries(ages.keys.map((k,i)=>[k,row[i]])));
const ageStops=ageFrames.filter((f,i)=>!i||f.stage!==ageFrames[i-1].stage);
const surveys=[
 {name:'文明演进',seed:15,place:0,stops:ageStops.map(f=>[f.t,readFrame(f,ages.base,[]).civilization.stageName]),
  notes:['低矮的棚屋与第一批穹顶','阶梯粮仓与门廊','城墙外立起瞭望塔','观测盘架上高台','层叠的档案塔','冷却塔与输运管线','玻璃研究厅与天线','高塔上架起观测环','悬桥连接双环阵列']},
 {name:'浅海消退',seed:2,place:1,stops:[[7.12,'浅海环城'],[7.32,'潮线后退'],[7.35,'蒸汽升起'],[7.4,'盐滩露出'],[7.48,'浅海干涸']]},
 {name:'风雪长眠',seed:8,place:0,stops:[[4.35,'寒潮前夕'],[4.6132,'封仓长眠'],[7,'风雪加剧'],[27.4,'深寒积雪'],[32.2,'风雪渐息'],[32.3846,'聚落苏醒']]},
 {name:'热灾与旧址',seed:2,place:0,stops:[[7.12,'城邦运转'],[7.48,'热风卷沙'],[7.6,'地表焦裂'],[7.6388,'酷热凌空'],[7.73,'街区坍塌'],[7.7886,'文明终结'],[8.6,'旧城冷却'],[9.64,'沙土掩埋']]},
 {name:'冰原消融',seed:2,place:3,stops:[[7.12,'冰脊环城'],[7.35,'融水汇集'],[7.4,'冰脊退缩'],[7.48,'岩层裸露']]}
];
function startSurvey(){
 const hold=cameraHold();hold.fromReview=true;
 review={liveSave:saveEnvelope(),hold};
 document.body.classList.add('reviewing','surveying');
 $('review').hidden=$('backLive').hidden=$('surveyPanel').hidden=false;
 $('research').hidden=$('selectionBar').hidden=true;
 filmShot='';manualUntil=0;
 openSurvey(0);$('pause').focus({preventScroll:true});
}
function openSurvey(index){
 const survey=surveys[index],{seed,place,stops}=survey;
 const source=seed===15?ages:seed===8?winter:specimen;
 const all=seed===15?ageFrames:seed===8?winterFrames:specimenFrames;
 const initial=stops[0][0],end=stops.at(-1)[0];
 const frames=all.filter(f=>f.t>=initial&&f.t<=end);
 const base=source.base||{...specimen.checkpoint.physics,civilization:specimen.checkpoint.civilization,seed};
 const {hold,liveSave}=review;
 review={hold,liveSave,survey,demo:seed,frames,base,events:[...source.events].reverse(),initial,end,at:null,playing:false};
 railStamp=lastEventKey='';
 $('surveyList').selectedIndex=index;
 setText('surveySeed','种子 '+seed);
 $('surveySteps').replaceChildren(...stops.map(([t,name],i)=>{
  const button=document.createElement('button');
  button.ariaLabel=button.title=yearsLabel(t)+' 年 · '+name;
  button.onclick=()=>surveyJump(i);return button;
 }));
 seekReview(initial);
 const region=stationTerrain.places[place];setRegion(region.lat,region.lon);
 toggleStation(true);pointAtSite('city1',false,!!bodyRenderer?.available&&!terrainFailed);
 renderReview();
}
function surveyIndex(r){
 return r.survey.stops.findLastIndex(([t])=>t<=r.t+1e-9);
}
function surveySpeed(r){
 if(r.rate)return r.rate;
 const {stops}=r.survey,i=Math.min(stops.length-2,surveyIndex(r));
 return Math.max(1,Math.round((stops[i+1][0]-stops[i][0])*1000/3));
}
function surveyJump(index){
 const stop=review?.survey?.stops[index];if(!stop)return;
 jumpReview(stop[0]);canvasDirty=true;
}
function renderSurvey(r){
 const i=surveyIndex(r),{stops,notes}=r.survey;
 if(r.stop!==i){
  r.stop=i;
  setText('surveyName',stops[i][1]);setText('surveyCount',(i+1)+' / '+stops.length);
  $('surveyPrev').disabled=!i;$('surveyNext').disabled=i===stops.length-1;
  [...$('surveySteps').children].forEach((el,j)=>{
   el.classList.toggle('past',j<i);
   if(j===i)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
  });
 }
 const f=r.frames[r.at];
 setText('surveyNote',yearsLabel(f.t)+' 年  ·  '+(notes&&bodyRenderer?.available&&!terrainFailed?notes[i]:f.temperature.toFixed(1)+' °C  ·  '+f.phase));
}
for(const item of surveys)$('surveyList').add(new Option(item.name));
$('surveyList').onchange=e=>openSurvey(e.target.selectedIndex);
$('surveyPrev').onclick=()=>surveyJump(review.stop-1);
$('surveyNext').onclick=()=>surveyJump(review.stop+1);
$('openSurvey').onclick=$('playSurvey').onclick=()=>startReview('survey');
