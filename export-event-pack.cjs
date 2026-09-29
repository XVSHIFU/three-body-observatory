// Snapshot exporter only: never changes the running wallpaper or event sources.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {NARRATIVE_EVENTS:events}=require('./narrative-events');
const {STORY_NAMES:stages}=require('./narrative-engine');
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const out=path.join(__dirname,'exports','三体文明事件编辑包_'+stamp);fs.mkdirSync(out,{recursive:true});
const write=(name,text)=>fs.writeFileSync(path.join(out,name),text,'utf8');
const literaryIds=['great_pendulum_plan','great_pendulum_result','human_computer_plan','human_computer_result','forecast_horizon','chaotic_rollcall','sealed_names','rehydration_protocol','three_flying_watch','triple_sun_shade','civilization_number_stone','unreadable_ephemeris','deep_space_listener','broadcast_council','broadcast_council_result','voyage_manifest','voyage_inheritance','sophon_conjecture','sophon_review','thought_and_record'];
const titles=['大摆试验','大摆复核','人列计算','人列计算结果','预报可信期限','乱纪元避难','干仓封存名册','浸泡演练','三飞星守望','三日凌空遮蔽','文明编号碑','前代星表','深空监听','发信审议','发信审议结果','远航名册','航行中的传承','智子构想','智子评审','交流与记录'];
const names=Object.fromEntries(literaryIds.map((id,i)=>[id,titles[i]]));
const groups={water:'水源',astronomy:'天文',memory:'记忆与档案',exploration:'探索',shelter:'庇护',knowledge:'知识',society:'社会',culture:'文化',engineering:'工程'};
const projects={reservoir:'地下水库',observatory:'观测所',archive:'异地档案',calendar:'历法',probe:'高空探测'};
const facilities={refuge:'深层庇护网',power:'能源与循环系统',watch:'深空观测阵列',orbit:'轨道科研平台',voyage:'远航验证工程'};
const countTexts=list=>list.reduce((sum,e)=>sum+(e.outcomes||[e]).reduce((n,r)=>n+r.texts.length,0),0);
const literaryEvents=events.filter(e=>literaryIds.includes(e.id)),otherEvents=events.filter(e=>!literaryIds.includes(e.id));
const stats={knowledge:'知识',resources:'储备',cohesion:'协作',shelter:'庇护'};
const effects=x=>Object.entries(x||{}).map(([k,v])=>`${stats[k]||k} ${v>=0?'+':''}${v}`).join('；')||'无直接数值影响';
function conditions(e){
 const a=[e.sleepOnly?'仅脱水休眠中':'文明活动中，非脱水状态'];
 for(const [key,label,map]of [['minStage','最低阶段',stages],['maxStage','最高阶段',stages],['project','已有项目',projects],['notProject','尚无项目',projects],['facility','可用设施',facilities]])if(e[key]!==undefined)a.push(label+'：'+map[e[key]]+(key==='facility'?'（完好度至少 35%）':''));
 for(const [key,label]of [['minKnowledge','知识至少'],['minResources','储备至少']])if(e[key]!==undefined)a.push(label+' '+e[key]);
 for(const [key,label]of [['stable','恒纪元'],['chaotic','乱纪元'],['hot','地表温度至少 45℃'],['cold','地表温度不高于 0℃'],['away','观测确认行星随宿主恒星远离其余双星'],['hasPredecessor','已有前代文明'],['lowResource','储备不高于 40'],['lowCohesion','协作不高于 45']])if(e[key])a.push(label);
 if(e.sky)a.push('当前天象：'+e.sky.join(' / '));if(e.follow)a.push('储备至少 18，可启动后续任务');
 if(e.id==='shelter_neglect')a.push('庇护至少 35');if(e.id==='shelter_restore')a.push('庇护不高于 70');
 if(e.followOnly)a.push('仅由前置事件安排，不参与普通抽签');
 return a.join('；');
}
function render(list,title){
 let s=`# ${title}\n\n直接修改“文案”下的文字即可；保留事件 ID 和分支编号。每条文案是随机候选，不是连续段落。\n\n`;
 for(const e of list){
  s+=`## ${names[e.id]||groups[e.group]} · ${e.id}\n\n事件 ID：${e.id}\n\n类别：${groups[e.group]}\n\n触发条件：${conditions(e)}\n\n冷却：${e.cooldown} 叙事年；基础权重：${e.weight}；每轮仅一次：${e.once?'是':'否'}。${e.followOnly?'结果事件由任务队列触发，不使用普通抽签冷却。':''}\n\n`;
  if(e.follow)s+=`后续事件：${e.follow}（约数百至千余叙事年；休眠时等待）\n\n`;
  for(const [i,r]of (e.outcomes||[e]).entries()){
   s+=e.outcomes?`### 结果分支 ${i+1}\n\n分支基础权重：${r.weight}。\n\n`:'';
   s+=`数值影响：${effects(r.effects)}${r.addProject?'；建成 '+projects[r.addProject]:''}。\n\n文案：\n\n`;
   r.texts.forEach((text,j)=>s+=`${j+1}. ${text}\n\n`);
  }
  s+='修改备注：（可写希望增加的条件、删除理由或新的分支）\n\n';
 }
 return s;
}
write('01_原著元素事件_优先修改.md',render(events.filter(e=>literaryIds.includes(e.id)),`原著元素事件 · ${literaryEvents.length} 类 / ${countTexts(literaryEvents)} 条文案`));
write('02_通用文明事件.md',render(events.filter(e=>!literaryIds.includes(e.id)),`通用与扩充事件 · ${otherEvents.length} 类 / ${countTexts(otherEvents)} 条文案`));
write('events.json',JSON.stringify({format:'three-body-event-edit-pack/v1',exportedAt:new Date().toISOString(),literaryEventIds:literaryIds,events},null,2)+'\n');
write('03_系统文案与工程.md',`# 系统文案与工程\n\n这些文字由真实状态转换触发，不属于 ${events.length} 类随机事件。以下整理常改的文案；完整当前与历史版本文字见“源码快照”。修改模板时保留 {变量名}；这里的占位写法为编辑用，合并时转换为代码变量。\n\n## settlement · 第一文明建立\n\n第{文明编号}号文明开始建立地表聚落。休眠群体复苏，第一轮共同观测开始。\n\n## survivor_rebuild · 遗迹重建\n\n第{文明编号}号文明从第{前代编号}号文明的幸存群体中重建。{前代终结原因}留下的断层仍在，部分知识与观测设施获得继承。\n\n## society_end · 社会终结\n\n第{文明编号}号文明终结于{原因}，延续 {寿命} 叙事年。\n\n普通崩溃追加：协作体系瓦解，幸存群体退入庇护所；能否重建取决于后续环境与储备。\n\n物理终结追加：这颗行星的文明历史就此封存。\n\n## continuity_warning · 社会断代预警\n\n第{文明编号}号文明的社会延续能力正在衰退。长期环境压力使聚落联络与知识交接难以维持；幸存群体仍保有复苏能力。\n\n## continuity_recovery · 社会恢复\n\n第{文明编号}号文明恢复了聚落联络与知识交接，社会断代的风险暂时缓解。\n\n## phase_地下避难\n\n第{文明编号}号文明进入地下避难。{严寒或酷热}仍在持续，储备与庇护设施决定能够坚持多久。\n\n## phase_休眠守望\n\n第{文明编号}号文明转入休眠守望。地表建设暂停，封存设施维持最低限度的防护，复苏日期仍未确定。\n\n## phase_地表建设\n\n第{文明编号}号文明恢复地表活动。幸存者清点损失，修缮设施，继续未完成的历史。\n\n## biosphere_end · 群体消亡\n\n最后的生存群体失去复苏能力。行星与天体运动继续，但不会因温度回升而自动诞生新的智慧文明。\n\n## stage · 发展阶段\n\n名称：${stages.join(' → ')}\n\n格式：第{文明编号}号文明 · {阶段名称}。{候选文案}\n\n1. 新的协作与工艺逐渐形成规模。仍有一些聚落选择沿用旧办法。\n\n2. 几项长期尝试开始改变日常生活，新的时代名称逐渐获得认同。\n\n## regression · 发展倒退\n\n部分工艺与协作体系失去支撑，第{文明编号}号文明的发展退回{阶段名称}。旧档案仍可能为后来者留下机会。\n\n## sky_change · 天象变化\n\n出现：天象观测：{天象}。恒星视大小与辐射贡献达到观测阈值；地表状态仍由实际温度决定。\n\n结束：天象观测：凌空或飞星现象已结束，继续追踪辐射变化。\n\n## departed · 宿主恒星远离\n\n连续观测显示：恒星 {恒星名称} 正与其余双星远离，三体星仍与它保持引力束缚。新的绕行关系正在延续。\n\n## 工程公共模板\n\n开工：{工程名称}获准开工。预算分期投入，工程可能延期或失败；建成后也必须持续维护。\n\n暂停：{工程名称}因{原因}暂停施工，已完成部分保留，等待条件改善。\n\n恢复：{工程名称}恢复施工，工程团队重新核对延期后的计划。\n\n返工：{工程名称}发现关键部件不符合要求，部分工序返工，额外消耗储备。\n\n成功：{工程名称}正式运行。{工程作用}。此后每年仍需投入维护。\n\n失败：{工程名称}未通过最终验证，本轮工程结束；记录保留，至少五千叙事年后再评估重试。\n\n中止：{工程名称}随社会崩溃中止，建造档案被封存。\n\n## 工程运行报告\n\n`);
// Extract this literal from our own source, never from an uploaded edit pack.
const engineering=fs.readFileSync(path.join(__dirname,'late-engineering.js'),'utf8');
const reports=require('node:vm').runInNewContext('('+engineering.match(/const reports=(\{[\s\S]*?\});/)[1]+')');
fs.appendFileSync(path.join(out,'03_系统文案与工程.md'),Object.entries(reports).map(([id,texts])=>`### ${facilities[id]} · engineering_${id}_operation\n\n${texts.map((t,i)=>`${i+1}. ${t}\n`).join('\n')}\n`).join('\n'));
write('04_新增事件草稿.md',`# 新增事件草稿\n\n复制下面的模板，为每个想法写一份。不懂规则字段时，直接用中文描述即可。\n\n## 事件名称：\n\n建议事件 ID：（可留空，由合并时分配）\n\n灵感来自：（书名 / 章节 / 概念；改编或原创也可说明）\n\n什么时候发生：（文明阶段、恒/乱纪元、天象、是否脱水、已有设施等）\n\n文案候选：\n\n1. \n\n2. \n\n会改变什么：（知识 / 储备 / 协作 / 庇护，或只记日志）\n\n后续分支：（成功、失败、搁置、是否等待下一事件）\n\n重复频率：（每轮一次 / 偶尔 / 可重复）\n\n其他备注：\n`);
write('00_从这里开始.md',`# 三体文明事件编辑包\n\n本包导出当前项目的原创改编事件与文明文案，不是小说原文摘录。${events.length} 类随机事件，共 ${countTexts(events)} 条候选文案，其中原著元素专题为 ${literaryEvents.length} 类、${countTexts(literaryEvents)} 条。另含常用系统文案、全部 ${Object.values(reports).flat().length} 条工程运行报告及相关完整源码快照。\n\n## 最方便的修改方式\n\n打开“文案编辑稿.docx”，直接改文字或使用 Word 的修订、批注。也可以编辑 01、02、03 开头的 Markdown 文件（记事本也能打开）。两种格式选一种作为主要修改稿，避免出现互相冲突的版本；交回时告诉我采用哪份。\n\n重点改书中元素，先看 01 对应的章节。希望增加事件，填写 04 的模板即可，不必写代码。每条已有事件保留英文 ID，分支编号也尽量保留，便于定位。可以在修改备注中标记“删除”“改条件”“新增分支”。不要手动把“第 N 号文明”加到普通事件正文，程序会自动补上。\n\n修改后把 Word 或整个压缩包发回，我会核对条件与分支、合并到事件引擎并重新打包 HTML。当前壁纸的“导入世界 / 文明日志”不能导入这个编辑包；本包也不会自动修改你正在运行的世界。\n\n## 文件索引\n\n- 文案编辑稿.docx：01–04 的合订编辑版。\n- 01_原著元素事件_优先修改.md：大摆、人列计算、干仓、监听、远航、智子等。\n- 02_通用文明事件.md：水源、知识、文化、社会与工程等。\n- 03_系统文案与工程.md：文明建立、断代、重建、发展、天象与工程模板。\n- 04_新增事件草稿.md：用中文填写新增想法。\n- 05_规则字段说明.md：条件、数值、分支和兼容约束。\n- events.json：完整随机事件数据快照，熟悉 JSON 时可直接编辑。\n- 源码快照：导出时版本供核对，不需要修改。\n- manifest.json：来源校验值，供合并时识别基线。\n\n## 编写建议\n\n同一事件的候选文案应描述同一类事实，分支才代表不同结果。天象须有实际观测条件；监听不能无条件声称收到外星回信。智子等科幻构想可以写，但技术是否真的实现须另外设计条件。小说意象、原创发挥和实际模拟事实可以在备注中分别说明。没有规定每条必须多长，日志中以一到三句较容易阅读。\n\n本包不含你的世界存档、种子历史或浏览器记录。\n`);
write('05_规则字段说明.md',`# 规则字段说明\n\n无需修改这些技术字段也能改文案。以下为当前引擎实际支持的字段。\n\n## 阶段\n\n${stages.map((s,i)=>`${i}. ${s}`).join('\n')}\n\n## 事件字段\n\n- id：稳定且唯一的英文标识。改正文不用改 ID。\n- group：${Object.entries(groups).map(([k,v])=>`${k}（${v}）`).join('、')}。\n- texts：候选文案数组，每次抽取一条。同一事件尽量避免连续使用同一候选。\n- effects：knowledge 知识、resources 储备、cohesion 协作、shelter 庇护；结果限制在 0–100。\n- cooldown：同类事件的冷却时间，单位叙事年。\n- weight：基础抽签权重；不是概率百分数。近期出现过的题材会降权。\n- once：同一轮文明只触发一次。\n- minStage / maxStage：阶段上下界。\n- minKnowledge / minResources：知识、储备下限。\n- stable / chaotic：恒纪元 / 乱纪元。\n- hot / cold：地表至少 45℃ / 不高于 0℃。\n- sky：天象名称数组，例如 ["三飞星"]。\n- sleepOnly：仅在脱水休眠中触发；未设置时仅在活动状态触发。\n- away：实际观测确认宿主与另外双星远离、行星仍与宿主束缚。\n- hasPredecessor：文明编号至少为 2。\n- lowResource / lowCohesion：储备不高于 40 / 协作不高于 45。\n- project / notProject：已有 / 尚无项目。项目仅支持 ${Object.keys(projects).join('、')}。\n- facility：可用后期设施，完好度至少 35%；仅支持 ${Object.keys(facilities).join('、')}。\n- follow：后续事件 ID；需要同 group 且后续事件 followOnly=true。\n- followOnly：只能由前置事件任务触发。休眠时结果等待，文明终结时待办清除。\n- outcomes：结果分支数组，各含 weight、texts、effects，可选 addProject。建成项目分支还会受知识、储备、协作影响。\n\n## 通用触发机制\n\n调度周期为 50 叙事年。普通候选只在活动文明内按条件抽签，同组若有待办任务则不再抽新的普通事件。部分事件另有特殊限制，已写进其中文触发说明。文明阶段发展、断代和天象记录属于系统事件，不使用此事件池。\n\n## 修改兼容性\n\n编辑现有文案最容易兼容旧存档。删除或重命名事件 ID、删除结果分支、重排已有候选可能影响待办任务与历史随机状态，应在合并时处理迁移。当前存档校验每个文案下标最多 10（最多 11 条候选），历史事件键最多 100 个，项目名称有白名单；这不是创作上限，想扩充时写在草稿里，合并时再升级引擎与测试。不要静默绕过校验。\n\n没有 enabled=false 字段，也不以 weight=0 禁用事件。需要删除或禁用请明确写备注。新增条件若引擎尚不支持也可提出，由合并时实现。当前包是编辑交接格式，不是可直接装入壁纸的插件。\n`);
fs.mkdirSync(path.join(out,'源码快照'));
const sources=['narrative-events.js','narrative-engine.js','civilization.js','science-civilization.js','persistent-civilization.js','late-engineering.js','era-observer.js'];
const manifest={format:'three-body-event-edit-manifest/v1',exportedAt:new Date().toISOString(),eventCount:events.length,textCount:events.flatMap(e=>(e.outcomes||[e]).flatMap(r=>r.texts)).length,literaryEventIds:literaryIds,sources:{}};
for(const file of sources){const data=fs.readFileSync(path.join(__dirname,file));fs.writeFileSync(path.join(out,'源码快照',file),data);manifest.sources[file]=crypto.createHash('sha256').update(data).digest('hex');}
write('manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log(out);
