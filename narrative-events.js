// Revised and expanded event catalog. Existing IDs and outcome/candidate slots preserved.
// Source: user editing pack; review metadata lives in audit.json, not in runtime fields.
const NARRATIVE_EVENTS = [
  {
    "id": "reservoir_plan",
    "group": "water",
    "texts": [
      "聚落决定合建地下水库。勘探队已经出发，工程能否完成仍取决于岩层和储备。",
      "新的储水计划获得支持。各聚落先交出一部分储备，等待勘探结果。",
      "新水库先从岩层取样与封堵试验开始。居民交出的储备已经记账，正式蓄水要等勘探结论。"
    ],
    "effects": {
      "resources": -6
    },
    "cooldown": 2500,
    "weight": 1,
    "notProject": "reservoir",
    "follow": "reservoir_result"
  },
  {
    "id": "reservoir_result",
    "group": "water",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 5,
        "texts": [
          "勘探找到适合封闭的岩层，地下水库正式启用。",
          "蓄水试验通过，新的水库接入了聚落管网。",
          "封堵与承压试验达到本期要求，地下水库接入公共储备；检修通道也一同登记。"
        ],
        "effects": {
          "shelter": 12,
          "resources": 5
        },
        "addProject": "reservoir"
      },
      {
        "weight": 2,
        "texts": [
          "岩层渗漏超过预估，水库工程被迫停下。工匠保存了试验记录。",
          "试掘洞室出现塌陷，工程撤回了人员；这次投入尚未换来水源。",
          "试掘记录显示裂隙无法可靠封闭，工程停止继续开挖，剩余材料转入保管。"
        ],
        "effects": {
          "resources": -7,
          "knowledge": 3
        }
      },
      {
        "weight": 2,
        "texts": [
          "水库只完成了较小的试验段。居民选择先使用它，再等待扩建的机会。",
          "工程改为分散的小型蓄水室，容量有限，却留下了一套可行的工艺。",
          "工程保留了少量可用储水间，却未形成完整的公共水库。下一次扩建必须重新评估岩层。"
        ],
        "effects": {
          "shelter": 4,
          "knowledge": 4
        }
      }
    ]
  },
  {
    "id": "observatory_plan",
    "group": "astronomy",
    "texts": [
      "几座聚落同意合建观测塔，开始交换各自的星图。",
      "一项长期测星计划获准实施，测量者正在寻找合适的台址。",
      "分散的测量者商定共同标尺，先比较星位记录，再决定如何修建联合观测设施。"
    ],
    "effects": {
      "resources": -5
    },
    "cooldown": 1600,
    "weight": 1,
    "notProject": "observatory",
    "follow": "observatory_result",
    "minKnowledge": 12
  },
  {
    "id": "observatory_result",
    "group": "astronomy",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 5,
        "texts": [
          "新观测塔完成了首次联合测量。不同聚落终于能直接核对彼此的记录。",
          "观测网络开始运转，孤立的星图被整理成连续的档案。",
          "共同标尺通过交叉复测，观测塔开始汇集各站数据，并为每份记录附上测量条件。"
        ],
        "effects": {
          "knowledge": 12,
          "cohesion": 3
        },
        "addProject": "observatory"
      },
      {
        "weight": 2,
        "texts": [
          "观测塔的标尺存在偏差，团队决定重做基准，而不是发布未经验证的结果。",
          "各站的测量无法对齐，计划暂缓；争论促使测量者重新检查仪器。",
          "不同台址的基准出现系统差异。团队暂不宣布观测网络建成，留下误差表等待复测。"
        ],
        "effects": {
          "knowledge": 3,
          "resources": -4,
          "cohesion": -3
        }
      }
    ]
  },
  {
    "id": "archive_plan",
    "group": "memory",
    "texts": [
      "保管者提议分散保存知识，第一批抄录工作已经开始。",
      "聚落决定修建异地档案室，以免一次灾难抹去全部记录。",
      "记录员把目录和正文分开复制，试着让一处仓室受损后，其他聚落仍能知道缺失了什么。"
    ],
    "effects": {
      "resources": -4
    },
    "cooldown": 1600,
    "weight": 1,
    "notProject": "archive",
    "follow": "archive_result",
    "minKnowledge": 18
  },
  {
    "id": "archive_result",
    "group": "memory",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 5,
        "texts": [
          "异地档案室封存了首批副本，旧知识有了第二处归宿。",
          "抄录者完成交叉校对，不同聚落各自保留了一份完整目录。",
          "分散存放的副本通过抽检，目录记明保管地点与校对规则，新的档案项目正式投入使用。"
        ],
        "effects": {
          "knowledge": 8,
          "shelter": 5
        },
        "addProject": "archive"
      },
      {
        "weight": 2,
        "texts": [
          "部分副本在转运中损毁。保管者重新安排路线，也开始检讨集中运输的风险。",
          "不同版本的档案发生冲突，整理工作陷入僵局，留下了尚待核实的目录。",
          "运输途中丢失了部分目录，副本之间又无法完全对应。档案项目暂未完成验收。"
        ],
        "effects": {
          "knowledge": 2,
          "resources": -3,
          "cohesion": -3
        }
      }
    ]
  },
  {
    "id": "calendar_plan",
    "group": "astronomy",
    "texts": [
      "持续观测为新历法带来希望，一组研究者开始检验自己的推算。",
      "观测所提出新的时间表，但坚持先进行长期核验。",
      "测量者把预报期限与核验方法一并提交：历法是否可用，要由接下来的实际观测决定。"
    ],
    "effects": {
      "resources": -4
    },
    "cooldown": 1600,
    "weight": 1,
    "project": "observatory",
    "notProject": "calendar",
    "minKnowledge": 25,
    "stable": true,
    "follow": "calendar_result"
  },
  {
    "id": "calendar_result",
    "group": "astronomy",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 4,
        "texts": [
          "新历法通过了这一轮检验，部分聚落开始试用，并保留独立观测。",
          "研究者公布了可用时段和误差范围。新历法获得试用许可，而不是永久的承诺。",
          "试用期内的星位与预报相符，新历法附带误差说明获准使用；超过核验时段仍须重新判断。"
        ],
        "effects": {
          "knowledge": 10,
          "cohesion": 4
        },
        "addProject": "calendar"
      },
      {
        "weight": 3,
        "texts": [
          "新历法没有通过复核。观测所公开了差异，推算工作重新开始。",
          "试用记录暴露了历法的偏差。各聚落暂时回到逐日观测。",
          "一次关键星位偏离预报，试用历法被撤回。失败记录没有从公共目录里删去。"
        ],
        "effects": {
          "knowledge": 4,
          "cohesion": -4
        }
      },
      {
        "weight": 2,
        "texts": [
          "研究团队对历法的可靠性仍有分歧，发布计划被推迟。",
          "历法讨论没有形成一致结论。两套方案被同时保留，等待更多记录。",
          "两套推算给出不同的可用时段，观测记录不足以排除其中任何一套，发布因而延期。"
        ],
        "effects": {
          "knowledge": 3,
          "resources": -3
        }
      }
    ]
  },
  {
    "id": "probe_plan",
    "group": "exploration",
    "texts": [
      "一项高空探测工程开始筹备，首批仪器进入试验。",
      "工程师申请将观测设备送上更高的天空，聚落批准了有限预算。",
      "高空探测提案先获得一批试验材料。团队需要证明仪器在离开地表后仍能工作，而非立即筹备远航。"
    ],
    "effects": {
      "resources": -10
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 4,
    "minKnowledge": 55,
    "notProject": "probe",
    "follow": "probe_result"
  },
  {
    "id": "probe_result",
    "group": "exploration",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 4,
        "texts": [
          "高空探测试验返回了可用记录，新的研究项目得到支持。",
          "探测仪器按计划工作，工程团队保存了完整的遥测记录。",
          "试验带回了可核验的高空记录，探测项目完成本期验收；成果并不等同于具备星际航行能力。"
        ],
        "effects": {
          "knowledge": 12
        },
        "addProject": "probe"
      },
      {
        "weight": 3,
        "texts": [
          "探测试验中断，工程团队没能收回仪器；故障调查保住了后续研究。",
          "第一次高空试验没有达到目标，项目组决定先改进控制系统。",
          "探测装置在试验中失效。团队整理故障顺序，暂停追加规模更大的任务。"
        ],
        "effects": {
          "resources": -6,
          "knowledge": 4
        }
      },
      {
        "weight": 1,
        "texts": [
          "探测任务只返回了片段数据，研究者正在逐项核验。",
          "仪器提前失去联络，少量有效记录仍引出了新的研究方向。",
          "少量数据通过复核，但任务链路并不完整。工程师将有效记录与无法确认的读数分开保存。"
        ],
        "effects": {
          "knowledge": 7,
          "cohesion": -2
        }
      }
    ]
  },
  {
    "id": "reservoir_service",
    "group": "water",
    "texts": [
      "地下水库完成例行检修，旧管道逐段换新。",
      "维护者修整了共用水库，并将储水记录交给下一代。",
      "检修队封闭了一段支管，其余储水区继续供给；材料消耗与恢复容量都进入本期维护账。"
    ],
    "effects": {
      "resources": -3,
      "shelter": 4
    },
    "cooldown": 1600,
    "weight": 1,
    "project": "reservoir"
  },
  {
    "id": "water_leak",
    "group": "water",
    "texts": [
      "水库出现缓慢渗漏，部分工程储备转用于抢修。",
      "供水记录暴露了一处隐蔽损失，维护队开始分段排查。",
      "储水量与取用账目出现差额，排查确认有水沿接缝流失，抢修挤占了其他工程的材料。"
    ],
    "effects": {
      "resources": -9,
      "shelter": -3
    },
    "cooldown": 1600,
    "weight": 0.6,
    "project": "reservoir"
  },
  {
    "id": "water_reuse",
    "group": "water",
    "texts": [
      "工匠改进了循环用水，新的工艺先在小范围试行。",
      "一组节水试验取得进展，其他聚落请求共享操作记录。",
      "重复使用的水先经过分级处理，试点减少了新水消耗；工匠同时记下不宜回用的部分。"
    ],
    "effects": {
      "knowledge": 4,
      "resources": 5
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "water_ration",
    "group": "water",
    "texts": [
      "储备下降，各聚落临时调整了供水额度。",
      "水源分配引起争论，协商者决定公开各地的储备记录。",
      "公共储备不足，临时配给把基础用水列为优先。被压缩份额的聚落要求公布调整依据。"
    ],
    "effects": {
      "resources": 3,
      "cohesion": -6
    },
    "cooldown": 1600,
    "weight": 1,
    "lowResource": true
  },
  {
    "id": "shade_build",
    "group": "shelter",
    "texts": [
      "居民扩建遮蔽通道，把更多日常活动移入岩层之下。",
      "聚落在高温期改建公共避荫空间，施工消耗了部分储备。",
      "新的隔热层先覆盖撤离通道，降低了短时高温暴露；维护者仍把干仓作为更坏天气下的退路。"
    ],
    "effects": {
      "resources": -5,
      "shelter": 7
    },
    "cooldown": 1600,
    "weight": 1,
    "hot": true
  },
  {
    "id": "cold_insulation",
    "group": "shelter",
    "texts": [
      "工匠重新密封地下居所，寒冷促成了新的保温办法。",
      "聚落将闲置材料用于保温，旧居所逐渐连成封闭通道。",
      "通道接缝被重新填实，减少了冷空气侵入。保温只能延缓失热，值守者继续检查可承受的活动时段。"
    ],
    "effects": {
      "resources": -4,
      "shelter": 6
    },
    "cooldown": 1600,
    "weight": 1,
    "cold": true
  },
  {
    "id": "shelter_drill",
    "group": "shelter",
    "texts": [
      "各聚落举行避难演练，新一代第一次走完祖辈留下的地下路线。",
      "干仓管理者清点了储位，并演练紧急封存程序。",
      "封仓演练发现两处拥堵，管理者调整分流标记，避免居民在真正撤离时挤在同一入口。"
    ],
    "effects": {
      "resources": -2,
      "shelter": 5
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "shelter_neglect",
    "group": "shelter",
    "texts": [
      "恒纪元中的建设需求挤占了避难预算，一批设施被推迟检修，维护者提出异议。",
      "一些聚落削减了干仓预算，把资源投入地表生活。",
      "部分储位因本期预算缩减未能检修。维护记录保留了这笔节省，也记下了随之增加的风险。"
    ],
    "effects": {
      "resources": 5,
      "shelter": -8
    },
    "cooldown": 3800,
    "weight": 1,
    "stable": true
  },
  {
    "id": "shelter_restore",
    "group": "shelter",
    "texts": [
      "议事机构重新拨款维护干仓，旧警报系统得到修复。",
      "居民清理了停用的避难通道，重新登记入口位置。",
      "检查发现的裂缝得到修补，储位重新开放；修复清单注明哪些区域仍不可用。"
    ],
    "effects": {
      "resources": -5,
      "shelter": 9
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "archive_found",
    "group": "memory",
    "texts": [
      "旧居所中发现一批没有登记的记录，抄录者开始辨认其中的符号。",
      "整理废弃库房时，人们找到了一组失去目录的星图。",
      "废弃居所的夹层里留有一组刻记。整理者先确认它们的排列关系，没有急于把残片拼成完整历史。"
    ],
    "effects": {
      "knowledge": 7
    },
    "cooldown": 4000,
    "weight": 1,
    "minStage": 1
  },
  {
    "id": "archive_damage",
    "group": "memory",
    "texts": [
      "一间档案室受潮，保管者抢救了能够辨认的部分。",
      "旧存储材料开始失效，修复团队只能优先保存最关键的记录。",
      "一批记录的表层剥落，修复者依据异地目录确认缺页，将无法辨认的部分明确标为空缺。"
    ],
    "effects": {
      "knowledge": -5,
      "resources": -3
    },
    "cooldown": 3600,
    "weight": 1,
    "project": "archive"
  },
  {
    "id": "archive_copy",
    "group": "memory",
    "texts": [
      "异地档案完成新一轮校对，两地的抄录错误得以纠正。",
      "保管者更新了副本目录，将遗漏的记录补入公共档案。",
      "两处副本互校时发现相同的旧误写。保管者查回原始记录，避免让复制次数变成真实性的证明。"
    ],
    "effects": {
      "knowledge": 4,
      "cohesion": 2
    },
    "cooldown": 1600,
    "weight": 1,
    "project": "archive"
  },
  {
    "id": "school",
    "group": "knowledge",
    "texts": [
      "一所面向多个聚落的学校开门，工艺和测量有了可以反复校验的共同教材，不再只靠个体经验与传承记忆。",
      "教师开始编写共同教材，也保留不同聚落的经验注释。",
      "共同教材增设了失败案例：学习者不仅要会重复工艺，还要知道哪些条件变化会使它失效。"
    ],
    "effects": {
      "knowledge": 7,
      "resources": -3
    },
    "cooldown": 1600,
    "weight": 1,
    "minKnowledge": 12
  },
  {
    "id": "measurement_error",
    "group": "knowledge",
    "texts": [
      "一项沿用已久的测量方法被发现存在偏差，旧记录开始重新校正。",
      "年轻测量者质疑了旧标尺，复核证实了其中一处误差。",
      "校准试验暴露出旧标尺的系统偏差。测量者重新标注受影响的记录，而没有抹去纠错经过。"
    ],
    "effects": {
      "knowledge": 6,
      "cohesion": -2
    },
    "cooldown": 1600,
    "weight": 1,
    "project": "observatory"
  },
  {
    "id": "research_failure",
    "group": "knowledge",
    "texts": [
      "一项受到期待的试验没能复现，研究团队公布了失败记录。",
      "反复试验仍未解决关键问题，项目被暂时搁置。",
      "试验换了一批操作者后无法重现，原先乐观的结论被降为待证，材料消耗则照实记入账目。"
    ],
    "effects": {
      "resources": -4,
      "knowledge": 2
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "unexpected_method",
    "group": "knowledge",
    "texts": [
      "工匠在一次失败试验中发现新的处理方法，小规模复核已经开始。",
      "一项来自边远聚落的工艺引起关注，研究者邀请其作者共同检验。",
      "一次未达目标的加工留下了意外有用的产物。工匠先重复小样，再讨论是否值得推广。"
    ],
    "effects": {
      "knowledge": 9,
      "resources": 2
    },
    "cooldown": 4300,
    "weight": 0.5
  },
  {
    "id": "knowledge_loss",
    "group": "knowledge",
    "texts": [
      "几处传授传统相继中断，文明开始意识到某些工艺已难以重现。",
      "旧工具仍能使用，但能够解释其制造过程的人越来越少。",
      "旧档案仍记着某项工艺的名称，关键步骤却已无人能够复现。接任者决定从残存工具重新试验。"
    ],
    "effects": {
      "knowledge": -8,
      "cohesion": -3
    },
    "cooldown": 5200,
    "weight": 1,
    "minStage": 2
  },
  {
    "id": "trade",
    "group": "society",
    "texts": [
      "聚落之间签订了新的物资互助协定。",
      "几条运输线路重新连通，彼此短缺的材料开始交换。",
      "互助运输先交换最紧缺的零件与原料。各聚落以共同验收减少争议，暂不扩大尚无把握的承诺。"
    ],
    "effects": {
      "resources": 8,
      "cohesion": 4
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "allocation_dispute",
    "group": "society",
    "texts": [
      "资源分配引发争议，几项共同工程被暂缓。",
      "部分聚落拒绝继续承担原有份额，协商陷入僵局。",
      "同一批材料同时被庇护维护与生产扩建申请占用。分配僵持使两项计划都比原先缓慢。"
    ],
    "effects": {
      "cohesion": -10,
      "resources": -3
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "mediation",
    "group": "society",
    "texts": [
      "长期争执中的聚落恢复谈判，先从共享维护记录开始合作。",
      "一项小范围互助协议打破僵局，公共工程得以重新筹备。",
      "争议双方同意先恢复一段共用通道的维护，把更大的分配问题留在谈判桌上继续讨论。"
    ],
    "effects": {
      "cohesion": 10,
      "resources": -2
    },
    "cooldown": 1600,
    "weight": 1,
    "lowCohesion": true
  },
  {
    "id": "institution_split",
    "group": "society",
    "texts": [
      "记录与工程机构各自调整了组织方式，旧协作关系需要重新建立。",
      "一部分聚落退出统一计划，选择独立保存自己的测量记录。",
      "几处聚落改用各自的工作规程，协作一度变慢；不同试法也留下了可供比较的新记录。"
    ],
    "effects": {
      "cohesion": -7,
      "knowledge": 3
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 2
  },
  {
    "id": "open_records",
    "group": "society",
    "texts": [
      "议事机构决定公开资源记录，新的监督办法开始试行。",
      "各地轮流派出记录员，核对共同工程的投入与消耗。",
      "公共账目第一次把未完成的工程和损耗单列出来，居民开始依据同一组数字讨论下一期投入。"
    ],
    "effects": {
      "cohesion": 7,
      "knowledge": 2
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "quiet_life",
    "group": "culture",
    "texts": [
      "恒纪元里，居民把一部分时间留给灾难以外的生活。脱水与复苏仍是公共训练的一部分。",
      "此刻的天候允许地表活动，人们开始记录居所、节庆，以及新一代的名字；记录并不承诺安宁会延续。",
      "在眼下适合活动的天候里，一场小型纪念聚会如期举行。散场前，居民仍核对了最近的避难入口。"
    ],
    "effects": {
      "cohesion": 4
    },
    "cooldown": 7000,
    "weight": 1,
    "stable": true
  },
  {
    "id": "old_shelter_museum",
    "group": "culture",
    "texts": [
      "一座停用的干仓改成了档案展室，入口仍保留旧时代的警示。",
      "居民修复了一处古老避难所，让后来者了解它曾经承担的使命。",
      "停用干仓的一角被整理为展室，旧储位原样保留；参观者在出口处看到现役避难设施的路线图。"
    ],
    "effects": {
      "resources": -3,
      "cohesion": 6
    },
    "cooldown": 1600,
    "weight": 1,
    "stable": true,
    "minStage": 2,
    "once": true
  },
  {
    "id": "first_waking_memory",
    "group": "culture",
    "texts": [
      "文明重新整理了首次复苏的记录，也发现其中一些细节已经无法核实。",
      "纪念活动引用了最早的观测记录，年轻记录员为它补上新的注释。",
      "最早的复苏记录被重新誊写，无法证实的细节以空白保留。纪念者没有用动人的故事填满它们。"
    ],
    "effects": {
      "knowledge": 2,
      "cohesion": 5
    },
    "cooldown": 9000,
    "weight": 1
  },
  {
    "id": "generations",
    "group": "culture",
    "texts": [
      "新的维护者接管了老一代留下的设施，交接清单比最初的设计图更厚。",
      "一批旧机构完成世代交接，有些惯例得到保留，有些被重新讨论。",
      "接任维护者逐项试用旧设备。能够说明原因的惯例被保留，只有名称而无验证的规程重新接受检查。"
    ],
    "effects": {
      "cohesion": 3,
      "resources": -2
    },
    "cooldown": 4800,
    "weight": 1,
    "minStage": 2
  },
  {
    "id": "departed_suns",
    "group": "astronomy",
    "texts": [
      "远方双星仍在观测记录中。新一代把它们视作星图坐标，旧档案却记着它们曾经的威胁。",
      "观测所再次测量远方双星的位置，并把新记录接在离开旧星群的档案之后。",
      "仍与行星相伴的宿主恒星正在远离旧双星。观测所继续追踪相对位置，尚不把新的格局称作永久稳定。"
    ],
    "effects": {
      "knowledge": 4
    },
    "cooldown": 5500,
    "weight": 1,
    "away": true,
    "project": "observatory"
  },
  {
    "id": "mother_star_debate",
    "group": "society",
    "texts": [
      "新的绕行关系引发分歧：有人希望减少避难开支，也有人要求先积累更多气候记录。远离旧双星并不等于安全已经得到保证。",
      "关于是否已告别乱纪元，议事机构没有达成一致；观测与干仓维护继续进行。",
      "两颗旧日太阳已在更远的位置，干仓预算却没有随之失去意义。争论转向需要多少连续记录才能改变防灾安排。"
    ],
    "effects": {
      "cohesion": -4,
      "knowledge": 3
    },
    "cooldown": 5500,
    "weight": 1,
    "away": true
  },
  {
    "id": "calendar_revision",
    "group": "astronomy",
    "texts": [
      "观测所修订了历法注释，保留了适用范围和仍待核验的部分。",
      "新的测量积累促成历法修订，旧版本作为历史记录保存下来。",
      "历法更新了误差栏和复核日期。旧表没有销毁，以便后来者看见它在何种条件下失去了可信度。"
    ],
    "effects": {
      "knowledge": 5
    },
    "cooldown": 3400,
    "weight": 1,
    "project": "calendar",
    "stable": true
  },
  {
    "id": "precision_tools",
    "group": "engineering",
    "texts": [
      "新的工具改善了部件的一致性，维护者开始减少对旧零件的依赖。",
      "工匠整理了制造误差，几项重要工艺获得了共同标准。",
      "工匠试行可互换的部件尺度，维护现场不必再为每件设备单独磨制所有替换件。"
    ],
    "effects": {
      "knowledge": 5,
      "resources": 5
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 2
  },
  {
    "id": "infrastructure_failure",
    "group": "engineering",
    "texts": [
      "一处老化设施停用，公共预算转向抢修。",
      "例行检查发现关键部件已超过使用期限，几项扩建计划被推迟。",
      "公共设施的一组连接件出现疲劳迹象，检修先于扩建获得材料，部分使用区域暂时关闭。"
    ],
    "effects": {
      "resources": -9,
      "shelter": -3
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 2
  },
  {
    "id": "resource_shortfall",
    "group": "engineering",
    "texts": [
      "材料勘探未达到预期，工程师被要求重新安排有限储备。",
      "新开采区的产出下降，共同工程开始寻找替代材料。",
      "一批原料未达到加工要求，账面储备与可用材料出现差距。工程计划按实际可用数量缩减。"
    ],
    "effects": {
      "resources": -10
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 1
  },
  {
    "id": "new_material",
    "group": "engineering",
    "texts": [
      "一组替代材料通过试用，原本紧缺的部件有了新的来源。",
      "工匠利用旧设施中的材料恢复生产，减少了本轮开采需求。",
      "闲置器具被拆解成可再用材料，一组替代件通过基础试验，为紧缺储备争取了余地。"
    ],
    "effects": {
      "resources": 10,
      "knowledge": 3
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "settlement_move",
    "group": "engineering",
    "texts": [
      "部分居民迁入更适合维护的居所，旧聚落保留少量值守。",
      "一处聚落开始分批迁移，把珍贵设备先送往新的公共设施。",
      "迁移先转运关键设备与封存目录。新旧居所短期并行，额外维护消耗引起了部分居民的不满。"
    ],
    "effects": {
      "resources": -5,
      "shelter": 5,
      "cohesion": -2
    },
    "cooldown": 1600,
    "weight": 1
  },
  {
    "id": "probe_review",
    "group": "exploration",
    "texts": [
      "探测工程完成资料复核，部分推断被撤回，可靠记录进入公共档案。",
      "研究者利用早期探测记录设计下一轮观测，先列出了尚无法回答的问题。",
      "探测记录完成误差复核，几段异常读数被标为仪器影响；下一轮任务据此调整了测量重点。"
    ],
    "effects": {
      "knowledge": 6,
      "resources": -3
    },
    "cooldown": 1600,
    "weight": 1,
    "project": "probe"
  },
  {
    "id": "orbital_proposal",
    "group": "exploration",
    "texts": [
      "建设轨道观测设施的提案进入讨论，支持者仍需证明资源能够负担。",
      "工程机构提交了长期空间观测计划，审查者要求先解决维护与补给。",
      "轨道观测提案补交了补给与撤回方案。审查只同意继续论证，没有宣布平台已经建成。"
    ],
    "effects": {
      "knowledge": 4,
      "resources": -4
    },
    "cooldown": 7000,
    "weight": 1,
    "project": "probe",
    "minStage": 5
  },
  {
    "id": "autonomous_archive",
    "group": "memory",
    "texts": [
      "供能设施支持的自动校验系统完成一轮档案检查，利用预存冗余修复了少量记录错误；文明仍处于休眠。",
      "自动维护装置把封存记录的可读性检查写入本地日志，等待复苏者读取；没有新的观测成果被补写进去。",
      "休眠期间，供能设施支撑的校验装置从冗余副本恢复一小段损坏记录，并把修复痕迹一并保存。"
    ],
    "effects": {
      "knowledge": 1,
      "shelter": -1
    },
    "cooldown": 5000,
    "weight": 1,
    "sleepOnly": true,
    "project": "archive",
    "minStage": 6,
    "facility": "power"
  },
  {
    "id": "dormant_shelter",
    "group": "shelter",
    "texts": [
      "封仓前布置的吸湿层继续消耗容量，隔绝少量渗入的潮气。仓内没有清醒的巡检者。",
      "外层密封材料缓慢老化，内层屏障仍在被动保护储位；封存设施并未因此恢复施工或人员活动。",
      "预先填装的缓冲与吸湿材料逐渐耗损，封仓的被动屏障仍在发挥作用；储位名册没有新的人员签记。"
    ],
    "effects": {
      "resources": -2,
      "shelter": 1
    },
    "cooldown": 4500,
    "weight": 1,
    "sleepOnly": true
  },
  {
    "id": "legacy_study",
    "group": "memory",
    "texts": [
      "新文明辨认出前代遗址中的储藏布局，少量旧知识重新进入生活。",
      "研究者从前代残存记录中整理出一份可用的工艺清单。",
      "前代遗址的一段储水结构仍能辨认，研究者只采用通过试验的部分，没有照搬整座旧城的布局。"
    ],
    "effects": {
      "knowledge": 8,
      "shelter": 4
    },
    "cooldown": 5000,
    "weight": 1,
    "hasPredecessor": true
  },
  {
    "id": "legacy_warning",
    "group": "culture",
    "texts": [
      "前代文明留下的警示被重新翻译，部分含义依然存在争议。",
      "居民在旧遗址旁设立记录点，提醒后来者不要把安宁当作理所当然。",
      "前代警示中有一行已经无法复原。译者把缺损保留下来，旁边附上本代的观测与避难说明。"
    ],
    "effects": {
      "cohesion": 4,
      "knowledge": 3
    },
    "cooldown": 6000,
    "weight": 1,
    "hasPredecessor": true
  },
  {
    "id": "great_pendulum_plan",
    "group": "astronomy",
    "texts": [
      "聚落决定建造大摆。支持者相信反复的摆动能够催眠反复无常的太阳神；测量者则要求把这种信念与实际天象分开记录。",
      "一座大摆开始架设。有人把恒纪元的希望寄托在它的摆动上，也有人坚持先检验：摆与天空之间究竟是否存在可复现的联系。",
      "大摆的支架还未完成，围绕它的解释已经分歧：是向太阳祈求秩序，还是测量自身能够认识多少秩序？两种说法都进入试验记录。"
    ],
    "effects": {
      "resources": -5
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 1,
    "maxStage": 4,
    "minKnowledge": 12,
    "minResources": 25,
    "once": true,
    "follow": "great_pendulum_result"
  },
  {
    "id": "great_pendulum_result",
    "group": "astronomy",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 3,
        "texts": [
          "大摆未能左右天象。经校准，它在本轮试验条件下可以辅助计时；建造者撤下预言的告示，保留了测量台。",
          "在本轮试验条件下，摆动可以重复，天空却没有服从同一张时间表。大摆被改作教学仪器，而不是恒纪元的保证。",
          "天空没有回应大摆的节律。试验者保留可重复的局部测量，把关于太阳的许诺改成等待检验的问题。"
        ],
        "effects": {
          "knowledge": 6,
          "cohesion": -2
        }
      },
      {
        "weight": 2,
        "texts": [
          "大摆的记录被温差与支架变形打乱。工匠开始分辨仪器误差和真正的天象变化。",
          "摆绳的损耗使两次试验无法比较。计划暂时停止，留下的材料被用于修理测量器具。",
          "悬挂结构的误差使记录难以比较。工匠拆检接头，先解决器具本身的问题，没有据此宣称掌握了太阳。"
        ],
        "effects": {
          "knowledge": 3,
          "resources": -3
        }
      }
    ]
  },
  {
    "id": "human_computer_plan",
    "group": "knowledge",
    "texts": [
      "广场被划分为传令与运算方阵。参与者用两种明暗信号表示逻辑状态，试着把天体推算拆成可以接力的步骤。",
      "观测者提出人列计算：让许多简单的判断连成一部庞大的计算装置。首批队列开始练习信号传递，距离稳定运行仍有差距。",
      "观测数据被拆成许多简单指令，运算队列从逻辑门开始训练。组织者把传递错误和轮换成本列入试算。"
    ],
    "effects": {
      "resources": -7,
      "cohesion": -2
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 2,
    "maxStage": 5,
    "minKnowledge": 25,
    "minResources": 30,
    "project": "observatory",
    "once": true,
    "follow": "human_computer_result"
  },
  {
    "id": "human_computer_result",
    "group": "knowledge",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 4,
        "texts": [
          "人列计算完成了一次短程推算。队列可以执行算法，但观测误差仍会限制预报的远期可信度。",
          "最后一排信号传回了结果。计算者留下操作规则，也明确标出了这次推算的适用时段。",
          "试算结果在限定时段内得到部分观测支持。队列保留误差范围，没有把一次吻合当作永远准确的天象预言。"
        ],
        "effects": {
          "knowledge": 10,
          "cohesion": 3
        }
      },
      {
        "weight": 3,
        "texts": [
          "一道信号在接力中被误读，整轮计算作废。队列重新加入复核环节，效率因此下降。",
          "不同方阵交出的结果无法吻合。组织者暂停推算，把失败定位到一次没有被发现的传令错误。",
          "某一传递节点把前一步状态保留过久，后续结果全部失效。记录者借这次失败重写了同步规程。"
        ],
        "effects": {
          "knowledge": 4,
          "resources": -5,
          "cohesion": -3
        }
      },
      {
        "weight": 2,
        "texts": [
          "轮换和补给消耗超过预期，人列计算只完成了小规模演示。算法档案仍被保存下来。",
          "计算队列被压缩到试验规模。文明获得了组织计算的办法，尚无能力长期负担整个方阵。",
          "队列证明了组织运算的可能，却消耗了过多轮换与补给。项目退回小型演示，保留算法而未扩建。"
        ],
        "effects": {
          "knowledge": 5,
          "resources": -3
        }
      }
    ]
  },
  {
    "id": "forecast_horizon",
    "group": "astronomy",
    "texts": [
      "两组几乎相同的初始测量，推导出了渐渐分离的远期星位。观测所开始为预报标注可信期限。",
      "新一轮预报不再把遥远的日期写成承诺。测量者把较可信的近期结果与分歧渐大的远期推算分别保存。",
      "新的预报只在误差尚可接受的时段内发布。超出期限的星位图保留多种可能，不再印成唯一的未来。"
    ],
    "effects": {
      "knowledge": 5
    },
    "cooldown": 7000,
    "weight": 1,
    "minStage": 3,
    "project": "observatory"
  },
  {
    "id": "chaotic_rollcall",
    "group": "shelter",
    "texts": [
      "乱纪元仍在延续。各干仓重新核对入口、储位和转移次序，尚能活动的居民轮流值守。",
      "地表聚落把撤离路线刻在公共石板上；每条路线的终点都是一处可以封闭的干仓。",
      "乱纪元的活动窗口里，管理者复核转移次序与封仓信号。演练不改变当前身体状态，真正撤离仍由环境判断决定。"
    ],
    "effects": {
      "resources": -3,
      "shelter": 5
    },
    "cooldown": 3000,
    "weight": 1,
    "chaotic": true
  },
  {
    "id": "sealed_names",
    "group": "memory",
    "texts": [
      "干仓封存目录保存着一列列名字。复苏日期一栏仍然空着，等待下一次适合生活的时段。",
      "封存档案里，仓位编号与各聚落的来处并列。沉睡中的文明只留下这些等待被重新读出的记录。",
      "封仓时留下的目录将名字、储位与待核实项目分别排列。没有人从休眠中起身续写，复苏栏仍然留白。"
    ],
    "effects": {},
    "cooldown": 7500,
    "weight": 1,
    "sleepOnly": true
  },
  {
    "id": "rehydration_protocol",
    "group": "water",
    "texts": [
      "恒纪元中的复苏流程演练改为分批排程。管理者检查水质、储量与名册，本次演练不代表新的大规模浸泡已经发生。",
      "聚落为下一次复苏预留水源，禁止将这部分储备计入日常配给；一场争论围绕预留份额展开。",
      "复苏用水被单列封存，名册与配水次序完成桌面核验。眼下的恒纪元用于准备，而不是宣布所有仓位已经浸泡。"
    ],
    "effects": {
      "resources": -3,
      "shelter": 4,
      "cohesion": -1
    },
    "cooldown": 5500,
    "weight": 1,
    "stable": true
  },
  {
    "id": "three_flying_watch",
    "group": "astronomy",
    "texts": [
      "三飞星出现在记录中。观测者持续追踪那三处光点，聚落把保温与干仓检查提到最前。",
      "天空中的三飞星使旧警示重新被传阅。值守者记录温度的变化，避免只凭星空外观判断何时封仓。",
      "三飞星让记录者翻开旧有的长寒警示。当前温度与变化速度仍被逐项测量，撤离不会只由三处光点的名称决定。"
    ],
    "effects": {
      "resources": -2,
      "shelter": 4
    },
    "cooldown": 4500,
    "weight": 1,
    "sky": [
      "三飞星"
    ]
  },
  {
    "id": "triple_sun_shade",
    "group": "shelter",
    "texts": [
      "三日凌空，高温中的露天作业转入遮蔽通道。工匠检查隔热层与供水；这些措施只能缓解局部暴露，不能保证挡住进一步恶化的灾变。",
      "三颗恒星同时呈现明亮的日面，聚落在高温中缩短露天活动时段，并准备撤入干仓。避荫措施不是继续留在地表的保证。",
      "高温与三日同时可见，居民把剩余的露天任务缩到最低。庇护检查争取的是有限余地，并未消除继续升温的危险。"
    ],
    "effects": {
      "resources": -4,
      "shelter": 5
    },
    "cooldown": 4500,
    "weight": 1,
    "sky": [
      "三日凌空"
    ],
    "hot": true
  },
  {
    "id": "civilization_number_stone",
    "group": "culture",
    "texts": [
      "居民为前代文明的编号留出一面石壁，没有把无法确认的兴亡年代补写成完整故事。",
      "新石碑刻下了本代文明的编号。碑脚仍保留前代遗址的标记，提醒建造者这里并非第一次有人仰望天空。",
      "新刻下的编号旁边留有前代记号。碑文只记能确认的继承关系，没有把本轮兴亡对应成旧故事里的固定次数。"
    ],
    "effects": {
      "cohesion": 5,
      "knowledge": 2
    },
    "cooldown": 1600,
    "weight": 1,
    "hasPredecessor": true,
    "once": true
  },
  {
    "id": "unreadable_ephemeris",
    "group": "memory",
    "texts": [
      "前代星表的数字尚能辨认，时间单位却已经失传。研究者用现有观测逐项寻找对应关系。",
      "一份古老历法把恒纪元画成整齐的格子；旁边后来补刻的文字，记录着它失效的那一天。",
      "旧星表同时使用了两套未知刻度。研究者把换算列为假设，直到新观测能够区分它们之前不据此安排封仓。"
    ],
    "effects": {
      "knowledge": 5,
      "resources": -2
    },
    "cooldown": 8000,
    "weight": 1,
    "hasPredecessor": true,
    "project": "observatory"
  },
  {
    "id": "deep_space_listener",
    "group": "exploration",
    "texts": [
      "监听岗位完成交接。接收记录里仍只有噪声与可解释的天体信号，值守者把空白结果同样归档。",
      "一道窄带信号引起关注，复核却将它追溯到本地设备。监听者修改排查程序，下一班继续守候。",
      "监听者将一段可疑重复信号留待异站复核。现有证据不足以确认外来文明，记录上仍写着“来源待查”。"
    ],
    "effects": {
      "knowledge": 3,
      "resources": -2
    },
    "cooldown": 7000,
    "weight": 1,
    "minStage": 6,
    "facility": "watch"
  },
  {
    "id": "broadcast_council",
    "group": "society",
    "texts": [
      "深空观测阵列的研究者提出主动发信。议事机构要求同时评估发射成本、可达范围和暴露位置的后果。",
      "一份面向未知接收者的信息草案进入审议。支持者希望寻找出路，反对者认为文明尚不了解宇宙中的邻居。",
      "主动发信提案必须先说明内容、功率与责任归属。议事机构没有仅凭一次会议，就认定未知接收者一定友善或敌对。"
    ],
    "effects": {
      "resources": -3,
      "cohesion": -3
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 6,
    "minKnowledge": 65,
    "minResources": 30,
    "facility": "watch",
    "once": true,
    "follow": "broadcast_council_result"
  },
  {
    "id": "broadcast_council_result",
    "group": "society",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 3,
        "texts": [
          "议事机构决定继续被动监听。主动发信草案封存，未来的维护者可以重新提出审议。",
          "主动发信未获批准。记录员保存了双方的理由，并没有把沉默解释为宇宙中没有其他文明。",
          "表决保留了继续监听的经费，主动发送暂不执行。沉默被记作一种选择，而不是关于宇宙全貌的结论。"
        ],
        "effects": {
          "cohesion": 3
        }
      },
      {
        "weight": 2,
        "texts": [
          "发信方案获准进行封闭测试，信号仍只在本地设备间传递。是否向深空发射，留待后续审查。",
          "审议转向信息本身：如何让陌生文明读懂计数与星图。团队先开展本地编码试验。",
          "编码方案进入隔离设备测试，发射端不接通深空链路。成果只说明信息在本地可以还原。"
        ],
        "effects": {
          "knowledge": 6,
          "resources": -4
        }
      },
      {
        "weight": 2,
        "texts": [
          "各聚落无法就发信风险达成一致。讨论暂停，分歧与方案一起进入公共档案。",
          "主动发信的支持者与反对者各自提交了报告，议事机构没有作出统一决定。",
          "关于是否发信的判断继续分裂。共同报告并列保留理由，未授权任何一方先行向深空发送。"
        ],
        "effects": {
          "cohesion": -4,
          "knowledge": 2
        }
      }
    ]
  },
  {
    "id": "voyage_manifest",
    "group": "society",
    "texts": [
      "远航验证工程开始讨论乘员名册：维护者、知识保管者与休眠者应如何分配有限的空间。名单仍是一份试案。",
      "一份迁徙名额方案引发争论。工程机构提醒各方，验证舱的容量还不是能够启航的承诺。",
      "验证舱名额方案先登记必要维护能力，再讨论休眠空间的分配。名单上的资格仍不能兑换尚不存在的启航席位。"
    ],
    "effects": {
      "cohesion": -4,
      "knowledge": 3
    },
    "cooldown": 10000,
    "weight": 1,
    "minStage": 8,
    "facility": "voyage"
  },
  {
    "id": "voyage_inheritance",
    "group": "exploration",
    "texts": [
      "远航团队在验证方案中划分维护、休眠与交接周期。试验重点是让后来者修复自己从未参与建造的设备，尚无飞船因此启航。",
      "验证舱档案加入了知识传承清单。工程师开始检验：若接任维护者缺少部分训练，能否从记录中恢复操作；这仍是地面或近地试验。",
      "交接试验刻意不让接任者询问原设计团队，只提供维护档案。暴露的知识缺口进入下一轮修订，而不是随船带向星海。"
    ],
    "effects": {
      "resources": -4,
      "knowledge": 5,
      "shelter": 2
    },
    "cooldown": 8500,
    "weight": 1,
    "minStage": 8,
    "facility": "voyage"
  },
  {
    "id": "sophon_conjecture",
    "group": "knowledge",
    "texts": [
      "一份名为“智子”的构想进入理论档案：设想把质子展开为可加工的二维结构，蚀刻计算电路后再收拢。对本轮文明而言，关键的微观维度操控仍未实现。",
      "研究者讨论把质子改造成计算装置的路线。评审将二维展开、电路加工与重新收拢逐项列为待验证环节，不把轨道设施的建成视为智子技术已经成熟。",
      "智子构想被画成一条尚未贯通的工程链：维度操控、二维加工、结构收拢与控制验证。当前设施只能支持讨论其中的前提。"
    ],
    "effects": {
      "resources": -4
    },
    "cooldown": 1600,
    "weight": 1,
    "minStage": 8,
    "minKnowledge": 85,
    "minResources": 40,
    "facility": "orbit",
    "once": true,
    "follow": "sophon_review"
  },
  {
    "id": "sophon_review",
    "group": "knowledge",
    "texts": [],
    "effects": {},
    "cooldown": 1600,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 4,
        "texts": [
          "本轮文明的智子评审没有找到可验证的微观展开方案。项目停留在理论档案，部分预算转回现有计算设备。",
          "理论组无法给出从假设到实验的步骤，本轮智子研究暂缓。评审明确记载：当前没有制造出这样的装置。",
          "评审区分了设想、可执行试验与已验证能力。智子仍停留在本轮文明的设想栏，未写入设备清单。"
        ],
        "effects": {
          "knowledge": 3,
          "resources": -2
        }
      },
      {
        "weight": 2,
        "texts": [
          "智子讨论促成一套信息与测量的思想实验。它拓宽了研究问题，但本轮文明尚未完成所需的微观工程验证。",
          "研究组整理了二维展开、计算电路加工与收拢控制所需的条件，逐项标出尚未解决的难题。这轮工作的成果是一份问题清单。",
          "研究者为智子路线绘制依赖关系，发现多个关键环节还没有实验依据。新增的是研究问题，而非一枚可用的智子。"
        ],
        "effects": {
          "knowledge": 5,
          "resources": -3
        }
      }
    ]
  },
  {
    "id": "thought_and_record",
    "group": "culture",
    "texts": [
      "交流时呈现出来的思维，并不包含每个参与者未曾掌握的事实。两组记录者都没有蓄意隐瞒，仍因观察位置不同留下了相互冲突的描述。",
      "思想能够在交流中直接呈现，知识却不会因此自动完整。学者为跨聚落协作统一术语，并把原始测量保留下来供复核。",
      "相互理解正在表达的思想，并不等于能够知道未被观察的事实。一次协作仍因证据不足而暂停，各方同意先补齐记录。"
    ],
    "effects": {
      "knowledge": 3,
      "cohesion": 2
    },
    "cooldown": 9000,
    "weight": 1,
    "minStage": 4
  },
  {
    "id": "dehydration_drill",
    "group": "shelter",
    "texts": [
      "乱纪元的活动窗口里，居民练习封存前的准备流程，逐项核对携带物与储位。演练没有改变全体居民的身体状态。",
      "一次撤离演练暴露了名册与仓位不符的问题。管理者先修正登记，再讨论实际脱水时的转移次序。"
    ],
    "effects": {
      "resources": -3,
      "shelter": 5
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 1,
    "chaotic": true,
    "minResources": 18
  },
  {
    "id": "dry_store_pest_barrier",
    "group": "shelter",
    "texts": [
      "干仓入口增设细密屏障，减少小型啮食动物侵入的机会。脱水后的身体仍可能受损，封存并不是无条件安全。",
      "检查发现外层防护有被啮咬的痕迹，储位尚未受侵。管理者更换屏障，并记录下一次复查的位置。"
    ],
    "effects": {
      "resources": -3,
      "shelter": 5
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 1
  },
  {
    "id": "revival_water_reserve",
    "group": "water",
    "texts": [
      "水库划出不计入日常开支的复苏储备。维护者同时注明可用水量与不可动用的最低余量，避免账目重复计算。",
      "复苏配水按储位重新估算，原先过于乐观的可供人数被调低。额外留出的水让一些日常用水申请不得不延期。"
    ],
    "effects": {
      "resources": -3,
      "shelter": 4,
      "cohesion": -1
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 1,
    "project": "reservoir"
  },
  {
    "id": "emergency_exit_markers",
    "group": "shelter",
    "texts": [
      "居民把通往干仓的路标放在低处，并为岔路补上触摸刻记。光线或视野变差时，撤离者仍有另一种辨路方式。",
      "一处旧路标指向已经封闭的入口，演练队及时改正了它。新的路线图把不可用通道也一并标明。"
    ],
    "effects": {
      "resources": -2,
      "shelter": 4
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 1
  },
  {
    "id": "seal_witness",
    "group": "memory",
    "texts": [
      "封仓前留下的封签仍横跨内层门缝，破损区尚未越过它。静止的记号替沉睡者保留着一道可在复苏后查验的证据。",
      "外层护板留下新的磨损，内层封存标记仍可辨认。仓里没有维护队活动，检查只能等到下一次复苏。"
    ],
    "effects": {},
    "cooldown": 8000,
    "weight": 0.8,
    "sleepOnly": true
  },
  {
    "id": "pendulum_memorial",
    "group": "culture",
    "texts": [
      "一座新的大摆纪念碑落成。碑文把向太阳祈求秩序的旧愿望，与后来反复测量、承认误差的尝试并列；它纪念探索，而不承诺恒纪元。",
      "聚落以大摆形制建立纪念设施，没有宣称本代曾靠它驯服太阳。摆下的文字提醒后来者：愿望不能代替对天空的检验。"
    ],
    "effects": {
      "resources": -4,
      "cohesion": 5,
      "knowledge": 2
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 4,
    "once": true
  },
  {
    "id": "light_signal_calibration",
    "group": "knowledge",
    "texts": [
      "运算队列重新划定明暗状态的判别界限，减少不同位置对同一信号的误读。组织者先降低速度，确认校准是否真正有效。",
      "一段信号在环境亮度变化时变得难以分辨。试验队调整遮光与同步规则，没有把传递失败归结为参与者故意隐瞒。"
    ],
    "effects": {
      "resources": -2,
      "knowledge": 5
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 2,
    "minKnowledge": 25,
    "project": "observatory"
  },
  {
    "id": "inherited_memory_check",
    "group": "knowledge",
    "texts": [
      "一段继承而来的工艺记忆缺少关键条件，照做并未得到相同结果。研究者把记忆当作线索，再用试验补齐可供学习的说明。",
      "不同个体保有的前代记忆并不完全一致。整理者将相符部分与各自独有的片段分开记录，没有把任何一份记忆当作无缺的历史。"
    ],
    "effects": {
      "knowledge": 5,
      "resources": -2
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 2
  },
  {
    "id": "archive_unit_key",
    "group": "memory",
    "texts": [
      "档案副本增存了一组标尺、计数示例和对应图形。保管者希望未来的读者即使忘记语言，也能先辨认记录使用的尺度。",
      "一份说明书只有单位名称，没有实际基准。修订者把可重建的量具图样附在旁边，降低下一轮译读的难度。"
    ],
    "effects": {
      "knowledge": 4,
      "resources": -2
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 2,
    "project": "archive"
  },
  {
    "id": "calendar_expiry_rules",
    "group": "astronomy",
    "texts": [
      "试用历法新增到期栏。超过已检验时段的表格不再继续当作确定日程，聚落需要依据新观测决定是否续用。",
      "一次讨论否决了把短期吻合写成永久通则的提议。历法仍保留多种远期可能，并列明触发重新测量的条件。"
    ],
    "effects": {
      "knowledge": 4,
      "cohesion": 1
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 3,
    "project": "calendar"
  },
  {
    "id": "triple_sun_water_guard",
    "group": "water",
    "texts": [
      "三日同时可见且气温升高，维护者关闭水库不必要的外露管段，优先保护复苏储备。局部防护无法保证水源在更强灾变中仍然完好。",
      "高温下的储水巡查发现外露接口升温过快，团队先隔离易损段。抢修争取了余地，没有改变天空中的三颗太阳。"
    ],
    "effects": {
      "resources": -4,
      "shelter": 5
    },
    "cooldown": 4500,
    "weight": 0.8,
    "minStage": 1,
    "project": "reservoir",
    "sky": [
      "三日凌空"
    ],
    "hot": true
  },
  {
    "id": "flying_star_heat_budget",
    "group": "shelter",
    "texts": [
      "三飞星在天空中可见，地表温度已降至冰点以下。居民减少不必要的通道开启，把有限材料优先用于撤离路径与干仓隔热。",
      "三处遥远光点与实测低温共同触发了保温审查。团队按当前损耗缩短地表任务，没有承诺凭储备可以熬过任意长度的寒冷。"
    ],
    "effects": {
      "resources": -3,
      "shelter": 5
    },
    "cooldown": 4500,
    "weight": 0.8,
    "minStage": 2,
    "sky": [
      "三飞星"
    ],
    "cold": true
  },
  {
    "id": "observatory_shutdown_order",
    "group": "astronomy",
    "texts": [
      "乱纪元里，观测所演练撤收关键器件与原始记录。团队同意在危险加重时放弃一段数据，也不让值守者无期限留在地表。",
      "撤离预案把可搬走的测量基准列为优先保全对象。留在原地的仪器记入可能损失清单，不再以“完整记录”为由延误封仓准备。"
    ],
    "effects": {
      "resources": -2,
      "shelter": 3,
      "knowledge": 1
    },
    "cooldown": 5000,
    "weight": 0.8,
    "project": "observatory",
    "chaotic": true
  },
  {
    "id": "survival_budget_dispute",
    "group": "society",
    "texts": [
      "储备偏低，议事机构要求每项公共投入说明对存续的作用。有人主张保留基础研究，有人要求先补干仓，双方都必须面对材料不足。",
      "有限资源在眼前防护与长期探索之间分配。削减哪一项都可能留下风险，会议因此延后了部分非紧急建设。"
    ],
    "effects": {
      "resources": 2,
      "cohesion": -5,
      "knowledge": 1
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 2,
    "lowResource": true
  },
  {
    "id": "public_emotion_debate",
    "group": "culture",
    "texts": [
      "恒纪元里的纪念活动引起争议。支持者认为共同记忆能维系协作，反对者要求把更多资源留给生存；讨论没有让两者自动达成一致。",
      "一份关于公共纪念的提案被要求说明用途。提案者坚持情感并非全无价值，却仍要回答封仓与储水预算能否承受。"
    ],
    "effects": {
      "cohesion": -2,
      "knowledge": 3
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 4,
    "stable": true
  },
  {
    "id": "listener_supply_route",
    "group": "exploration",
    "texts": [
      "监听岗位的零件补给晚于计划，值守者降低非必要设备的运行负担。接收记录仍需保存，缺少信号的时段也要如实注明。",
      "观测阵列把监听器材与基本消耗品分开核算。没有外来消息的班次同样要消耗物资，持续守候不能只靠一份任命。"
    ],
    "effects": {
      "resources": -3,
      "knowledge": 2
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 6,
    "facility": "watch"
  },
  {
    "id": "first_contact_protocol",
    "group": "society",
    "texts": [
      "议事机构制定来源未知信号的复核顺序：先排查本地干扰，再确认是否具有人为结构，最后才讨论回应。眼下尚未确认任何外来文明。",
      "首次接触预案把“能够解码”与“理解对方意图”分开列项。任何实际回应都需要另行授权，本轮工作只形成内部规程。"
    ],
    "effects": {
      "resources": -2,
      "knowledge": 4,
      "cohesion": 1
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 6,
    "facility": "watch"
  },
  {
    "id": "silent_sky_catalog",
    "group": "exploration",
    "texts": [
      "监听档案开始区分“未发现”“未覆盖”和“无法判断”。一片没有可靠信号的天空，并不能单独证明那里没有文明。",
      "团队为每次空白结果补上观测频段与设备状态。沉默首先说明这次测量的边界，尚不足以成为关于整个宇宙的判决。"
    ],
    "effects": {
      "knowledge": 4,
      "resources": -2
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 6,
    "facility": "watch"
  },
  {
    "id": "star_catalog_uncertainty",
    "group": "astronomy",
    "texts": [
      "星表把可能适合进一步研究的目标与已经确认的信息分栏保存。距离与光谱线索还不能证明那里存在可供迁徙的家园。",
      "一颗受关注的恒星得到更多测量，团队却撤回了过早的宜居描述。远航候选名单保留它，同时注明关键环境仍未知。"
    ],
    "effects": {
      "knowledge": 4,
      "resources": -2
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 6,
    "facility": "watch"
  },
  {
    "id": "voyage_spare_standard",
    "group": "engineering",
    "texts": [
      "远航验证舱统一了几组关键接口，减少不同系统互不兼容的备件。节省空间的收益仍需在后续运行试验中检验。",
      "工程师要求验证舱的易损件能够依图重制。一次替换失败暴露了说明书缺口，团队先补齐公差与材料要求。"
    ],
    "effects": {
      "resources": -3,
      "knowledge": 4,
      "shelter": 1
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 8,
    "facility": "voyage"
  },
  {
    "id": "voyage_memory_payload",
    "group": "memory",
    "texts": [
      "验证工程比较不同档案载荷：完整资料占用更多空间，精简手册又可能遗漏关键原理。试验舱先保存两种版本供交接测试。",
      "远航档案按生存操作、维修方法与基础知识分层。排序只是验证方案的一部分，尚无资料因此被送往另一颗恒星。"
    ],
    "effects": {
      "resources": -3,
      "knowledge": 4
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 8,
    "facility": "voyage"
  },
  {
    "id": "sophon_energy_audit",
    "group": "knowledge",
    "texts": [
      "理论评审把巨型加速设施、供能与微观维度操控列为智子路线的前提。现有轨道平台没有因此升级，预算表中多项条件仍为空白。",
      "智子讨论转向如何证明工程能够开始。团队发现，列出二维加工的设想远比提供可执行的展开控制容易；本轮只补充了风险与依赖清单。"
    ],
    "effects": {
      "resources": -3,
      "knowledge": 4
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 8,
    "minKnowledge": 85,
    "facility": "orbit"
  },
  {
    "id": "awakening_order_plan",
    "group": "society",
    "texts": [
      "管理者拟定下一次复苏的分批次序，要求把水源、维护岗位与储位状况一起计算。方案进入协商，尚未执行浸泡。",
      "各聚落提交未来复苏的优先名单。共同机构先核对配水依据，再讨论维护能力与公平原则之间的取舍。"
    ],
    "effects": {
      "resources": -3,
      "cohesion": -2
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 2,
    "minResources": 25,
    "once": true,
    "follow": "awakening_order_result"
  },
  {
    "id": "awakening_order_result",
    "group": "society",
    "texts": [],
    "effects": {},
    "cooldown": 5000,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 3,
        "texts": [
          "配水核算与名单复核形成了共同方案，优先保留维持基础设施所需的岗位。名册获准作为准备依据，并不代表复苏已经开始。",
          "复苏排程达成暂行共识，储位与供水条件写入同一清单。真正启用时仍须再次检查环境。"
        ],
        "effects": {
          "cohesion": 5,
          "shelter": 3
        }
      },
      {
        "weight": 2,
        "texts": [
          "方案改为按维修、水源与名册核验等岗位分批准备。被排在后面的聚落要求保留复议渠道，协议因而增加了监督条款。",
          "管理者先列保障复苏流程的必要岗位，再列其他批次。暂行次序提高了准备效率，也留下了新的公平争议。"
        ],
        "effects": {
          "shelter": 5,
          "cohesion": -3
        }
      },
      {
        "weight": 2,
        "texts": [
          "各方仍无法接受同一套优先次序。名册暂不定案，但配水上限与争议点被完整保存。",
          "复苏排程没有形成统一方案。协商转入下一轮，现有演练仅用于检查记录，不据此改变任何人的身体状态。"
        ],
        "effects": {
          "knowledge": 2,
          "cohesion": -4
        }
      }
    ]
  },
  {
    "id": "forecast_blind_plan",
    "group": "astronomy",
    "texts": [
      "观测所把一组新记录暂时封存，要求推算团队先提交预报，再打开记录核对。试验要检验能力，而不是事后解释。",
      "两组测量者约定独立提交短期预报，答案在比较前分别保管。预报期限和容许误差先写进试验规程。"
    ],
    "effects": {
      "resources": -3
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 3,
    "minResources": 25,
    "project": "observatory",
    "once": true,
    "follow": "forecast_blind_result"
  },
  {
    "id": "forecast_blind_result",
    "group": "astronomy",
    "texts": [],
    "effects": {},
    "cooldown": 5000,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 3,
        "texts": [
          "盲检中的部分短期预报落在预设误差内。团队确认这一轮局部有效，仍拒绝把结果延伸到尚未核验的远期。",
          "打开封存记录后，近期星位与提交的范围相符。报告只认可本次试验覆盖的条件，下一轮仍需复测。"
        ],
        "effects": {
          "knowledge": 6,
          "cohesion": 2
        }
      },
      {
        "weight": 2,
        "texts": [
          "盲检发现实际星位超出容许范围，团队撤回本轮方案。误差从观测、计算与假设三个方向重新排查。",
          "预报没有通过独立记录的检验。失败结果公开留档，避免后来者把这轮试验误当成已经解决的问题。"
        ],
        "effects": {
          "knowledge": 3,
          "cohesion": -2
        }
      },
      {
        "weight": 2,
        "texts": [
          "两组记录的校准差异大于预期，盲检暂时无法区分模型偏差与仪器误差。团队先保留结论空缺。",
          "部分数据在核对前已损坏，剩余样本不足以判断预报是否可靠。项目重新安排测量，而没有勉强宣布成功。"
        ],
        "effects": {
          "knowledge": 2,
          "resources": -2
        }
      }
    ]
  },
  {
    "id": "closed_habitat_plan",
    "group": "exploration",
    "texts": [
      "远航验证工程划出独立舱段，测试补给受限时的回收、故障排查与交接流程。外部安全保障仍然保留。",
      "一轮受控闭环试验获得批准，团队先写下停止条件与救援安排。项目旨在暴露不足，不是宣布已经能在星际独立生存。"
    ],
    "effects": {
      "resources": -5
    },
    "cooldown": 5000,
    "weight": 0.8,
    "minStage": 8,
    "minResources": 35,
    "facility": "voyage",
    "once": true,
    "follow": "closed_habitat_result"
  },
  {
    "id": "closed_habitat_result",
    "group": "exploration",
    "texts": [],
    "effects": {},
    "cooldown": 5000,
    "weight": 1,
    "followOnly": true,
    "outcomes": [
      {
        "weight": 3,
        "texts": [
          "验证舱完成了本期限定时长的回收与交接试验。报告同时注明依赖的外部保障，因此不能据此宣布可以启航。",
          "本轮受控闭环试验达到预设目标，维护记录形成可复用步骤。更长时段的独立生存能力仍未得到验证。"
        ],
        "effects": {
          "knowledge": 6,
          "shelter": 3
        }
      },
      {
        "weight": 2,
        "texts": [
          "回收系统的一处故障触发停止条件，外部保障接管试验。团队保存故障链，未把提前退出写成航行事故。",
          "验证舱未能维持要求的运行条件，试验按预案终止。额外材料用于修复与复测准备，没有发生真实远航。"
        ],
        "effects": {
          "knowledge": 3,
          "resources": -5
        }
      },
      {
        "weight": 2,
        "texts": [
          "回收指标通过了检查，交接流程却暴露出关键知识缺口。本期只接受部分成果，完整验收继续等待。",
          "试验完成了有限目标，但仍依赖比预计更多的外部维护。团队保留有效记录，缩小下一轮要验证的问题。"
        ],
        "effects": {
          "knowledge": 4,
          "resources": -2
        }
      }
    ]
  }
];
if(typeof module!=='undefined')module.exports={NARRATIVE_EVENTS};
