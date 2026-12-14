// Fictional engineering economy, deterministic on a separate 50-story-year clock.
const LATE_PROJECTS=[
 {id:'refuge',name:'分布式深层庇护网',stage:4,knowledge:35,work:2200,cost:32,upkeep:3,benefit:'降低极端气候损伤；提高崩溃后的知识留存'},
 {id:'power',name:'地下能源与循环系统',stage:5,knowledge:45,work:3200,cost:42,upkeep:4,benefit:'补充储备，降低休眠消耗'},
 {id:'watch',name:'深空联合观测阵列',stage:6,knowledge:60,work:4200,cost:48,upkeep:5,benefit:'改善避难准备，积累持续观测成果'},
 {id:'orbit',name:'轨道科研平台',stage:7,knowledge:72,requires:'power',work:6500,cost:65,upkeep:7,benefit:'支持空间实验与远航验证；需持续补给'},
 {id:'voyage',name:'远航技术验证工程',stage:8,knowledge:85,requires:'orbit',work:9500,cost:80,upkeep:8,benefit:'持续验证闭环生存与航行技术，形成后续研究成果'}
];
const engineeringFavored=typeof module!=='undefined'?require('./observations.js').preferredGroup:preferredGroup;
class LateEngineering{
 constructor(seed,t){this.version=1;this.rng=(seed^0x73ad249f)>>>0;this.nextTick=Math.floor((t+1e-10)/.05)+1;this.job=null;this.facilities={};this.retry={};this.discoveries=0;this.nextReport=t*1000+5000;}
 random(){this.rng=(this.rng+0x6D2B79F5)>>>0;let n=this.rng;n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61);return((n^(n>>>14))>>>0)/4294967296;}
 capacity(id){return (this.facilities[id]?.condition||0)/100;}
 benefits(){return {protection:1-.35*this.capacity('refuge')-.15*this.capacity('watch'),dormancy:1-.6*this.capacity('power'),production:6*this.capacity('power'),inheritance:.65+.2*this.capacity('refuge')};}
 emit(c,t,text,id){c.emit(t,(c.alive?`第${c.number}号文明：`:'遗留设施：')+text,'civilization',{eventId:'engineering_'+id});}
 advance(c,t){
  const until=Math.floor((t+1e-10)/.05);while(this.nextTick<=until){const at=this.nextTick++*.05,year=at*1000,stats=c.narrative.stats,sleep=c.climate.bodyState==='脱水';
   // Existing infrastructure ages even during collapse; extinction ends maintenance.
   for(const p of LATE_PROJECTS){const f=this.facilities[p.id];if(!f)continue;const affordable=!c.eco.extinct&&stats.resources>15;
    if(affordable){stats.resources=Math.max(0,stats.resources-p.upkeep*.05);f.condition=Math.min(100,f.condition+.18);}else f.condition=Math.max(0,f.condition-.65);
    const impaired=f.condition<(f.impaired?50:35);if(impaired!==f.impaired){f.impaired=impaired;this.emit(c,at,`${p.name}${impaired?'因维护不足转入低效运行，原有保障正在减弱。':'完成修复，重新承担原有任务。'}`,p.id+(impaired?'_degraded':'_repaired'));}
   }
   if(c.eco.extinct||!c.alive)continue;
   const job=this.job;
   if(job){const p=LATE_PROJECTS.find(p=>p.id===job.id),blocked=sleep?'休眠':stats.resources<(job.blocked==='储备不足'?30:20)?'储备不足':stats.cohesion<(job.blocked==='协作中断'?30:20)?'协作中断':p.requires&&this.capacity(p.requires)<(job.blocked==='前置设施失效'?.5:.35)?'前置设施失效':'';
    if(blocked){if(job.blocked!==blocked){job.blocked=blocked;this.emit(c,at,`${p.name}因${blocked}暂停施工，已完成部分保留，等待条件改善。`,p.id+'_paused');}}else{
    if(job.blocked){this.emit(c,at,`${p.name}恢复施工，工程团队重新核对延期后的计划。`,p.id+'_resumed');job.blocked='';}
    const work=50*(.55+stats.knowledge/200)*(.65+stats.cohesion/285);job.progress+=work;stats.resources=Math.max(0,stats.resources+p.cost/job.required*(-work));
    if(this.random()<.004){job.progress=Math.max(0,job.progress-150);stats.resources=Math.max(0,stats.resources-3);this.emit(c,at,`${p.name}发现关键部件不符合要求，部分工序返工，额外消耗储备。`,p.id+'_setback');}
    if(job.progress>=job.required){const failed=this.random()<.06+.14*(1-stats.cohesion/100);this.job=null;
     if(failed){this.retry[p.id]=year+5000;stats.knowledge=Math.min(100,stats.knowledge+2);this.emit(c,at,`${p.name}未通过最终验证，本轮工程结束；记录保留，至少五千叙事年后再评估重试。`,p.id+'_failed');}
     else{this.facilities[p.id]={condition:100,impaired:false,built:year};stats.knowledge=Math.min(100,stats.knowledge+4);this.emit(c,at,`${p.name}正式运行。${p.benefit}。此后每年仍需投入维护。`,p.id+'_complete');}
    }else if(Math.floor(job.progress/job.required*4)>job.milestone){job.milestone=Math.floor(job.progress/job.required*4);this.emit(c,at,`${p.name}完成约 ${job.milestone*25}% 的建造任务，剩余工作继续消耗材料与协作时间。`,p.id+'_progress');}
   }}else if(!sleep&&stats.resources>=45&&stats.cohesion>=25&&this.random()<.025){
    const choices=LATE_PROJECTS.filter(p=>!this.facilities[p.id]&&c.story.stage>=p.stage&&stats.knowledge>=p.knowledge&&year>=(this.retry[p.id]||0)&&(!p.requires||this.capacity(p.requires)>=.35));
    if(choices.length){const preferred=c.schools?choices.filter(x=>engineeringFavored(c.preference,x.id)):[];
    const pool=preferred.length?preferred:choices;
    const p=pool[Math.floor(this.random()*pool.length)];this.job={id:p.id,progress:0,required:p.work*(.85+.3*this.random()),milestone:0,blocked:''};stats.resources-=5;this.emit(c,at,`${p.name}获准开工。${preferred.length?c.preference+"倾向使这项工程获得优先权。":""}预算分期投入，工程可能延期或失败；建成后也必须持续维护。`,p.id+'_start');}
   }
   if(year>=this.nextReport){this.nextReport=year+4000+Math.floor(this.random()*6000);const choices=LATE_PROJECTS.filter(p=>this.capacity(p.id)>=.35);
    if(choices.length&&!sleep&&stats.resources>=10){const p=choices[Math.floor(this.random()*choices.length)];stats.resources-=2;this.discoveries++;stats.knowledge=Math.min(100,stats.knowledge+1);
     const reports={
  "refuge": [
    "跨地区避难演练完成，新发现的薄弱环节进入整改清单。",
    "深层庇护网完成换班与物资轮换，独立干仓保持可用。",
    "深层庇护网完成封仓流程复核；新增标记只说明本期检查通过，不保证设施能够抵御所有灾变。"
  ],
  "power": [
    "循环系统完成长期运行检验，回收能力继续补充公共储备。",
    "地下能源设施更换老化设备，本轮检修消耗了额外材料。",
    "能源系统核对备用负荷与检修顺序，将需要人工介入的步骤留给清醒的维护班次。"
  ],
  "watch": [
    "观测阵列完成新一轮交叉测量，更新了可验证的短期预测；远期演化仍有不确定性。",
    "观测阵列公开了一次预报偏差，研究者据此修正观测方法。",
    "观测阵列为新增星表附上误差与覆盖范围；来源未知的信号仍未被登记为外星联系。"
  ],
  "orbit": [
    "轨道科研平台完成材料暴露实验，补给费用列入下一期预算。",
    "轨道平台完成一次设备轮换，研究资料送回地表档案。",
    "轨道平台完成远程设备校验，留下返修清单；平台运行并不等同于已经掌握微观维度工程。"
  ],
  "voyage": [
    "远航验证舱完成新一轮闭环生存试验，团队记录了仍需解决的故障。",
    "远航工程更新了航行与维修方案；距离真正的星际迁徙仍有工程难题。",
    "远航验证工程完成一次跨班组操作交接，补充了故障说明；本轮成果仍属于受控验证，尚无星际启航。"
  ]
};
     this.emit(c,at,reports[p.id][Math.floor(this.random()*reports[p.id].length)],p.id+'_operation');}
   }
  }
 }
 collapse(c,t){if(this.job){const p=LATE_PROJECTS.find(p=>p.id===this.job.id);this.emit(c,t,`${p.name}随社会崩溃中止，建造档案被封存。`,p.id+'_abandoned');this.job=null;}for(const f of Object.values(this.facilities))f.condition*=.6;}
 snapshot(){return structuredClone({version:this.version,rng:this.rng,nextTick:this.nextTick,job:this.job,facilities:this.facilities,retry:this.retry,discoveries:this.discoveries,nextReport:this.nextReport});}
 static restore(s,t){const num=x=>Number.isFinite(x)&&x>=0,known=id=>LATE_PROJECTS.some(p=>p.id===id),obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(!s||s.version!==1||!Number.isInteger(s.rng)||s.rng<0||s.rng>0xffffffff||!Number.isSafeInteger(s.nextTick)||s.nextTick<1||s.nextTick!==Math.floor((t+1e-10)/.05)+1||!Number.isSafeInteger(s.discoveries)||s.discoveries<0||!num(s.nextReport)||!obj(s.facilities)||Object.entries(s.facilities).some(([id,f])=>!known(id)||!f||!num(f.condition)||f.condition>100||typeof f.impaired!=='boolean'||!num(f.built)||f.built>t*1000+1e-6)||!obj(s.retry)||Object.entries(s.retry).some(([id,n])=>!known(id)||!num(n)))throw Error('后期工程存档无效。');
  if(s.job!==null&&(!s.job||!known(s.job.id)||s.facilities[s.job.id]||!num(s.job.progress)||!num(s.job.required)||s.job.required<=0||s.job.progress>=s.job.required||!Number.isInteger(s.job.milestone)||s.job.milestone<0||s.job.milestone>3||!['','休眠','储备不足','协作中断','前置设施失效'].includes(s.job.blocked)))throw Error('工程进度存档无效。');
  const e=Object.create(LateEngineering.prototype);Object.assign(e,structuredClone(s));return e;
 }
}
if(typeof module!=='undefined')module.exports={LateEngineering,LATE_PROJECTS};
