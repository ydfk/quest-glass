import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gta6Path = path.resolve(__dirname, "../backend/internal/seed/data/gta6.json");

const raw = fs.readFileSync(gta6Path, "utf8");
const bundle = JSON.parse(raw);

// 1. 升级 ruleMeta：版本号、默认防剧透、白金奖杯、陌生人统计与跨模块自动联动规则
const existingDefProgress = bundle.game.ruleMeta?.defaultProgress || {};
const existingDefPrefs = existingDefProgress.preferences || {};

bundle.game.ruleMeta = {
  ...bundle.game.ruleMeta,
  seedVersion: 3,
  defaultProgress: {
    ...existingDefProgress,
    preferences: {
      ...existingDefPrefs,
      spoilerFree: true,
      visibleCategories: [
        "reading",
        "meditation",
        "cards",
        "scanning",
        "exploration",
        "activities",
        "apparel",
        "weapon",
        "item"
      ],
      showHiddenTrophies: false
    }
  },
  platinumTrophyKey: "trophy-1",
  strangerTrophy: {
    trophyKey: "trophy-25",
    requiredCount: 8,
    characterNotice:
      "肯顿、比利、布雷特、泰龙、安迪与兰迪属于独立角色奖杯任务线，不计入「陌生人和怪胎」所需的 8 条任务线。"
  },
  categoryGoalLinks: {
    reading: {
      categoryKey: "goal:books",
      targetCount: 30
    },
    meditation: {
      categoryKey: "goal:meditations",
      targetCount: 15
    }
  },
  bundleTrophyRules: [
    {
      trophyKey: "trophy-46",
      taskKeys: ["s2-05"],
      collectibleKeys: ["p-bowling-watch", "p-bowling-gun", "p-bowling-safe"]
    },
    {
      trophyKey: "trophy-50",
      eggKeys: ["egg-ufo-road"]
    }
  ]
};

// 2. 全量主线与支线补充规则（含详细中文提示、易错过、结局影响、必得奖杯、联动彩蛋/收集）
const taskUpgrades = {
  // === 序幕 ===
  m001: {
    hint: "熟悉基本移动、对话与掩体教学。本作没有章节重玩与任务重选，进入自由探索后尽量养成手动轮换存档的习惯；作弊码会直接禁用奖杯与保存。",
    rulePayload: {
      completionEvidence: "完成序幕监狱开场并进入第 1 章兰托礁岛"
    }
  },

  // === 第 1 章：雷奥奈达礁岛群 ===
  m002: {
    hint: "开船沿着水道靠近目标区域，登岛前后可用望远镜侦察唐尼与营地；离开前顺手把地图上的可选目标做完。完成即可解锁剧情奖杯「仿若天堂」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-2"],
      relatedTrophyKeys: ["trophy-2"]
    }
  },
  m003: {
    hint: "第 1 章前段补给任务，按指引熟悉武器轮盘、车载互动与基础购物功能，之后可留意手机联系人和周边商店。"
  },
  m004: {
    hint: "注意控制通缉热度与现场痕迹；开始培养「专业（Professional）」犯罪侧写风格，非必要尽量避免伤害无辜路人。"
  },
  m005: {
    hint: "按流程前往工坊处理布莱恩的维修与开销事宜；途中遇到未登记过的载具可用手机顺手扫描，提前为「好货不少」积累进度。"
  },
  m006: {
    hint: "修好水槽交任务前，务必在屋外检查曼迪丢下的物品拾取「马西索雪茄（p-masiso）」；完成后回家和邻居雪莉对话可触发支线「拿到雪莉的朗姆酒」。"
  },
  m007: {
    hint: "追车与驾驶碰撞教学向任务，利用刹车与手刹过弯并注意车况，完成后可继续推进主线或先清理附近收集。"
  },
  "s1-01": {
    isMissable: true,
    hint: "【第 1 章易错过】完成「管道活」回家先找雪莉对话，再去酒行买朗姆酒交还给她；离开兰托礁岛进入第 2 章后将无法补做。",
    rulePayload: {
      linkedCollectibleKeys: []
    }
  },
  "s1-02": {
    isMissable: true,
    hint: "【第 1 章易错过】在雪莉相关支线窗口期完成代步车委托。若推进到章末「游客陷阱」转场，该支线会自动过期。"
  },
  m008: {
    hint: "按目标前往找阿诺德会合，留意开局礁岛群区域的载具种类与地标扫描，路过即可随时掏手机扫码。"
  },
  m009: {
    hint: "肯顿的早期沉船潜水教学任务。完成后留意他的后续来电与地图 KR 标记；收集齐 7 组沉船宝物并做完结尾委托可解锁「不是船的问题」（不计入「陌生人和怪胎」）。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-23"]
    }
  },
  m010: {
    hint: "完成家具布置后会出现多条可选准备支线（买花、杂货、理发、买项链与拿衣服）。想收集「托马斯项链」务必在接露西娅回家前到珠宝店定制！",
    rulePayload: {
      relatedTrophyKeys: ["trophy-20"]
    }
  },
  "s1-03": {
    hint: "「风水」后的可选杂货采购任务，建议在去监狱接露西娅前一起清掉，提升初期生活氛围。"
  },
  "s1-04": {
    hint: "去花店挑一束花带回家布置，是第 1 章「回家」前提升露西娅好感与关系度的温和选项。"
  },
  "s1-05": {
    hint: "【容易遗漏配饰】前往珠宝店为露西娅定制「托马斯项链（p-thomas-necklace）」；勾选下方联动收集或在本任务前办理，切勿直接开始「回家」。",
    rulePayload: {
      linkedCollectibleKeys: ["p-thomas-necklace"]
    }
  },
  "s1-06": {
    hint: "到理发店调整发型和胡须，解锁角色外观定制功能；同时商店消费会累计进「犒劳自己」（10 万美元）奖杯计数。"
  },
  "s1-07": {
    hint: "去取回露西娅的衣物并安置在衣柜，之后可随时为双主角切换穿搭。"
  },
  "s1-08": {
    hint: "在礁岛群西侧海域尝试挑战更大的鱼获，并留意卡尔的短信前往紫色钓鱼点挑战以推进奖杯「上钩了」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-20"]
    }
  },
  m011: {
    hint: "接露西娅出狱回家。出发前先确认「托马斯项链」及家中的可选准备是否办妥；接回露西娅后两人正式开启同居与共同行动阶段。"
  },
  m012: {
    hint: "帮唐尼处理烂摊子，注意战斗中善用掩体与战斗专注（Combat Focus），为后续狙击与高星突围打好基础。"
  },
  m013: {
    hint: "解锁「元交（OnlyRaw）」/ 社交与相关黑市资金互动系统，按提示熟悉手机应用流程。"
  },
  m014: {
    hint: "回家留宿后，清晨起床多留意露西娅的阳台对话邀请，可触发第 1 章限定事件「与露西娅一起冥想（s1-09）」。",
    rulePayload: {
      preCheckAlert: {
        label: "留意清晨阳台冥想邀约",
        detail: "完成本任务留宿后，清晨在阳台留意露西娅的对话可体验「与露西娅一起冥想」。该阳台教学会在第 1 章转场后关闭（户外 17+ 冥想点仍可在后续完成拿奖杯，但会影响全完成统计）。",
        points: ["s1-09"],
        cueOnly: true
      }
    }
  },
  "s1-09": {
    isMissable: true,
    hint: "【第 1 章易错过】完成「如梦方醒」同居后清晨起床在阳台触发，漏掉会少 1 次剧情向冥想记录；但户外紫色标记点依然足够达成「积极心态」奖杯。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-28"]
    }
  },
  "s1-10": {
    isMissable: true,
    hint: "【第 1 章易错过】在杰森仍活动于兰托礁岛期间取回丢失货物；转入第 2 章后礁岛群部分早期委托将锁定。"
  },
  m015: {
    hint: "了解现金流转与元交存款步骤，记得区分个人零花与共同目标资金。"
  },
  m016: {
    hint: "【结局核心支柱】游戏第一次明确引导「家庭储蓄（Family Savings）」机制。存入家庭账户的钱不可取出！追求真/完美结局要求最终存满 $2,000,000（200 万美元），建议日常富裕资金分批存入。",
    rulePayload: {
      affectsEnding: true,
      endingNote: "家庭储蓄总额 ≥ $2,000,000 是达成真结局（两年后保释团聚）的四大必要条件之一；资金存入后无法提取。"
    }
  },
  m017: {
    hint: "【容易遗漏配饰】上船游玩期间，在游艇中层靠近下层楼梯处与一对情侣交谈，即可拿取「露西娅的太阳镜（p-lucia-yacht-glasses）」，下船后无法重领。",
    rulePayload: {
      linkedCollectibleKeys: ["p-lucia-yacht-glasses"]
    }
  },
  "s1-11": {
    hint: "礁岛群的收尾杂活支线，按地图指示协助处理工坊与船坞事宜，可赚取早期起步资金。"
  },
  m018: {
    hint: "注意海面与沿岸巡逻视野，顺利完成接头或运输即可进入下一个合作阶段。"
  },
  m019: {
    hint: "围绕新住处与共同生活展开的剧情节点，过程中多与露西娅互动有助于拉高两人关系度。"
  },
  "s1-12": {
    isMissable: true,
    hint: "【第 1 章易错过 · 关联服饰】收到卡尔短信后先去「锈锚」酒吧触发任务，最后选择「送卡尔回家」，随后即可回锈锚解锁购买锈锚短袖衫与帽子。",
    rulePayload: {
      linkedCollectibleKeys: ["p-rusty-shirt", "p-rusty-hat"]
    }
  },
  m020: {
    hint: "【前驱预警】前往布莱恩码头途中留意手机卡尔发来的短信，若要完成「铃铛敲起来！」与解锁锈锚限定服装，务必先拐去锈锚酒吧处理；本任务之后唐尼也不再收购部分早期赃物。"
  },
  m021: {
    hint: "【双道具易错过】离开唐尼拖车前千万别直接开车走：进浴室架子拿「唐尼的飞行员太阳镜」，打开他汽车后备箱拿「唐尼的 .38 左轮手枪」（联动限时彩蛋）。",
    rulePayload: {
      linkedCollectibleKeys: ["p-donnie-glasses", "p-donnie-revolver"],
      linkedEggKeys: ["egg-donnie-trunk"]
    }
  },
  "s1-13": {
    isMissable: true,
    hint: "【第 1 章易错过】唐尼线结尾可处理的丢失货物，建议在触发「游客陷阱」转场前清掉。"
  },
  m022: {
    hint: "章末前过渡任务，检查手中未消费的赃物或礁岛群尚未扫过的地点。"
  },
  m023: {
    hint: "【第 1 章硬截止转场点】接马蒂亚的这单前务必手动另存一份独立存档！检查杰森家 5 本限时读物是否读完、雪莉与卡尔支线及唐尼后备箱手枪是否全清，转场后无法原路回兰托礁岛屋内。",
    rulePayload: {
      preCheckAlert: {
        label: "第 1 章硬截止转场检查",
        detail: "进入「游客陷阱」将立刻结束第 1 章并锁定杰森住处内部。请确认杰森家 5 本读物已读完，并额外保留一份手动存档。",
        points: ["p-ashes", "p-lethal-design", "p-orca", "p-off-hook", "p-body-copy"],
        chapterEnd: true
      }
    }
  },
  m024: {
    hint: "【容易遗漏配饰】潜伏撤离环节呼叫安迪前来接应，全程保持潜行不被发现靠近她的车旁，即可取得「安迪夹克（p-andi-jacket）」。",
    rulePayload: {
      linkedCollectibleKeys: ["p-andi-jacket"]
    }
  },
  m025: {
    hint: "第 1 章真正收尾逃亡段落，脱离包围并按流程抵达新区域，正式转入第 2 章盖尔霍恩港。"
  },

  // === 第 2 章：盖尔霍恩港 ===
  m026: {
    hint: "第 2 章开篇剧情，追查包中线索并安定落脚点。完成「包中何物？」后可核对剧情奖杯「失乐园」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-3"],
      relatedTrophyKeys: ["trophy-3"]
    }
  },
  m027: {
    hint: "高速追逐与拦截救护车桥段，注意预判路口车流与护送车辆走位，尽量不撞伤无关路人以维持专业侧写评分。"
  },
  m028: {
    hint: "院内潜入与伪装任务，先观察巡逻路线再拾取或使用关键道具，被发现会立刻拉响警报进入高强度交火。"
  },
  m029: {
    hint: "处理汽车旅馆住宿与资金问题。平时回到星光汽车旅馆后，记得抽空把接待处和餐厅的两本第 2 章限时读物读掉。"
  },
  m030: {
    hint: "初入盖尔霍恩港建立据点，可顺手在周边街道扫描从未见过的基础载具型号，逐步往 100/200 台推进。"
  },
  m031: {
    hint: "露西娅单独外出的社交与侦察任务，留意对话细节并遵守交通/潜行提示即可轻松过关。"
  },
  "s2-01": {
    hint: "前往本地枪械店选购趁手枪械与弹药扩充，消费额会直接计入 10 万美元购物奖杯「犒劳自己」。"
  },
  m032: {
    hint: "完成任务后解锁「摩西」与飞车兄弟黑市收车网络，可将街上无追踪器/符合条件的车送给摩西登记。提前在支持登记的车库放好 10 辆车可冲刺「随时待命」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-55"]
    }
  },
  m033: {
    hint: "按剧情需要更换合适着装与伪装，注意任务要求的风格标签。"
  },
  m034: {
    hint: "试装与出街检验，确保满足露西娅和行动场合的要求后再推进下一步。"
  },
  m035: {
    hint: "药物与补给渠道相关任务，任务途中敌人掩体较多，建议备齐防弹衣和血包。"
  },
  m036: {
    hint: "完成后解锁手机里的地产应用，可花费约 16 万美元购齐全部 8 处可购车库，拿取奖杯「小盒子」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-54"]
    }
  },
  m037: {
    hint: "替人讨回/补齐欠缴房费的冲突任务，尽量精准打击目标人物，避免在旅馆周边引起全城警力围堵。"
  },
  m038: {
    hint: "按线人路线截停并审问/交涉“邓”相关目标，备好高机动跑车以便追击与快速甩脱通缉。"
  },
  m039: {
    hint: "第 2 章中段核心团伙行动，与搭档配合潜入或强攻后迅速撤离。完成后必定解锁剧情奖杯「信任」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-8"],
      relatedTrophyKeys: ["trophy-8"]
    }
  },
  m040: {
    hint: "【重要机制解锁】自此可在自由漫游时用方向键右键随时切换杰森与露西娅，并呼叫另一方同行！即日起可去做双人奖杯「亡命同行」「购物疗法」「积极心态」与泥地俱乐部（比利） / 布雷特传奇狩猎线。",
    rulePayload: {
      affectsEnding: true,
      endingNote: "「咖啡小憩」起解锁随时呼叫搭档同行与双人互动。注意持续通过约会、对话、送礼和双人活动将「杰森与露西娅关系」升至满级，否则终章前会直接触发分手坏结局分支。",
      relatedTrophyKeys: ["trophy-24", "trophy-29", "trophy-33", "trophy-34"]
    }
  },
  "s2-02": {
    hint: "盖尔霍恩港外围土路与越野/走私小差事，趁着地形开阔也可在附近刷「眩炮特技」跳跃点。"
  },
  "s2-03": {
    hint: "摩托车机动抢劫支线，骑行途中按近战键可顺便练习摩托车侧踢，累计命中 10 次可拿下「全中」奖杯。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-51"]
    }
  },
  "s2-04": {
    hint: "袭击艾弗里当铺获取资金与赃物，撤离后可通过地下渠道洗白或清算带标记钞票推进「抽个小成」。"
  },
  "s2-05": {
    hint: "【一击必拿奖杯联动】进入王牌保龄球馆后务必搜齐 3 样物品再脱离通缉：① 手表（p-bowling-watch）、② 独特霰弹枪变体（p-bowling-gun）、③ 保险箱财物（p-bowling-safe）。四项全勾会自动同步解锁「去打保龄吧」！漏拿可等据点重开后再补。",
    rulePayload: {
      linkedCollectibleKeys: ["p-bowling-watch", "p-bowling-gun", "p-bowling-safe"],
      relatedTrophyKeys: ["trophy-46"]
    }
  },
  "s2-06": {
    hint: "帮本地关系人处理扣押车辆，注意避开正门岗哨或驾驶拖车快速撤离。"
  },
  m041: {
    hint: "【章节推进门槛】需要凑齐 $15,000 迁居罪恶城的资金（注意不要全存进不可取出的家庭账户里！）。可配合摩西收车、抢劫当铺和街头赛事轻松赚够。"
  },
  m042: {
    hint: "筹备妥当后的一段私密/关系升温剧情，对维持主角默契度很有帮助。"
  },
  m043: {
    hint: "【第 2 章转场点】退房前往罪恶城前，务必先读完星光汽车旅馆接待处的「帮我也帮你（p-starlet-help）」和餐厅的「王巫师（p-starlet-wizard）」，并在退房前手动留存独立存档！",
    rulePayload: {
      preCheckAlert: {
        label: "第 2 章退房前检查",
        detail: "先读星光汽车旅馆接待处与餐厅的两本限时读物；退房前往罪恶城前单独存一份手动档。",
        points: ["p-starlet-help", "p-starlet-wizard"],
        chapterEnd: true
      }
    }
  },

  // === 第 3 章：罪恶城 ===
  m044: {
    hint: "初抵罪恶城并安顿海湾公寓，全城大量商店、收藏卡与街机馆开放。完成后自动解锁剧情奖杯「奶*、屁股、毒资」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-4"],
      relatedTrophyKeys: ["trophy-4"]
    }
  },
  m045: {
    hint: "熟悉罪恶城本地地下关系与分工任务，开始留意海湾公寓浴缸旁和电视前的两本第 3 章限时读物。"
  },
  m046: {
    hint: "与赫德再度碰面展开城区新行动，任务交火节奏较快，提前备满护甲与狙击步枪。"
  },
  m047: {
    hint: "【有限时彩蛋】按流程处理不明古董委托：首次交出雕像取得豪华手表；深入追查并搜查后续现场可额外拿下现金、珠宝与稀有「32 年式哈斯勒」古董跑车。",
    rulePayload: {
      linkedEggKeys: ["egg-antique-statue"]
    }
  },
  m048: {
    hint: "围绕亲友关系的对话与掩护任务，开车护送阶段注意保持车速平稳不要甩开目标车辆。"
  },
  "s3-01": {
    hint: "罪恶城街头获取高性能座驾的小任务，接手后顺手扫一眼载具图鉴。"
  },
  m049: {
    hint: "认识街区音乐人泰龙并完成初次协助，此后泰龙会在罪恶城地图陆续开放委托，做完尾声可拿「甩一甩！」奖杯（不计入「陌生人和怪胎」）。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-27"]
    }
  },
  m050: {
    hint: "注意控制环境噪音与视角死角，顺利靠近目标后再快速制服。"
  },
  m051: {
    hint: "为洛瑞娜筹集首笔汇款，任务路线经过罪恶城核心大道，可利用小巷摆脱警车追捕。"
  },
  m052: {
    hint: "车辆改装与街头掩护差事，体验高阶载具性能调校。"
  },
  m053: {
    hint: "第二次向洛瑞娜汇款，注意途中可能出现截胡敌对势力，务必提前切换连发霰弹枪或步枪应对。"
  },
  m054: {
    hint: "【有限时武器改款】潜入或行动经过「蒙提的拍摄室」现场时，离开前务必搜走桌柜/器材旁的「蒙提的 1922 手枪改款（egg-monty-pistol）」，错过任务后不再进入该内景。",
    rulePayload: {
      linkedEggKeys: ["egg-monty-pistol"]
    }
  },
  m055: {
    hint: "陪同波比完成夜间或高调场所护卫，建议把专业侧写保持在稳定区间，尽量少波及场内无辜观众。"
  },
  m056: {
    hint: "完成亚斯马尼的珠宝差事后解锁高阶潜行工具！随后可在自由漫游珠宝店等目标走纯潜行路线不惊动监控与警报，拿下「神出鬼没」奖杯。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-39"]
    }
  },
  m057: {
    hint: "与新合作人打照面的任务，照着场内站位和对话提示操作即可，无需过早拔枪。"
  },
  m058: {
    hint: "突袭与抓捕现行任务，开场先清理高台视线，再利用战斗专注点射持重火力的敌人。"
  },
  m059: {
    hint: "横跨罪恶城的高速追逐战，熟悉市区高速匝道与桥梁捷径，少走弯路即可在时限内拦截成功。"
  },
  m060: {
    hint: "【解锁限时隐藏奖杯触发】完成「能力评估」后，单人切换露西娅回到序幕小哈瓦那贷款店完成游戏内行动并步行脱离通缉，可取得隐藏奖杯「大概运气不好吧」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-49"]
    }
  },
  m061: {
    hint: "【解锁双奖杯前置】获得钥匙克隆器！完成后可去兰迪处接「16 辆车愿望清单」（奖杯「供需关系」），也可去罪恶城南边展厅驾驶蓝色女妖跑车撞碎玻璃冲出，顺手解锁「罪过罪过」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-26", "trophy-45"]
    }
  },
  "s3-02": {
    isMissable: true,
    hint: "【第 3 章易错过 · 计入陌生人】帮亚戈完成「撞车逃逸（Hit 'n' Run）」线竞速任务；务必在推向章末主线前解决，同时他也是计入「陌生人和怪胎」的 8 位陌生人之一。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-25"]
    }
  },
  m062: {
    hint: "对无疆国家银行进行外围踩点与安保侦查，注意不要过早招惹门口保安。"
  },
  m063: {
    hint: "【有限时武器改款】行动经过安保专家吉尔的工作区/练习房时，记得打开「吉尔的练习保险箱（egg-gil-safe）」拿走卡林加 .50 手枪改款与 $1,500！",
    rulePayload: {
      linkedEggKeys: ["egg-gil-safe"]
    }
  },
  m064: {
    hint: "抢劫大案前的正式战术筹备会，确认双主角的装备配置与撤离载具安排。"
  },
  m065: {
    hint: "高速飙车测试与夺车桥段，多利用直线氮气与压弯走内线，保持车身稳定避免翻车。"
  },
  m066: {
    hint: "收回「公司财产」并破坏对方安保设备，面对多人围堵时优先引爆现场油桶或掩护道具。"
  },
  m067: {
    hint: "取得行动最后所需的一块情报/设备拼图，途中留意小地图隐藏侧门。"
  },
  m068: {
    hint: "骇入或潜入金库/机房开启门禁，破译阶段注意避开巡逻无人机和摄像头扫描区间。"
  },
  m069: {
    hint: "多波次据点清理任务，推荐提前换上大容量弹匣卡宾枪，并注意清理狙击点。"
  },
  m070: {
    hint: "前往南雷奥奈达地产相关目标区域谈判或施压，准备正式打响第 3 章章末劫案。"
  },
  "s3-03": {
    isMissable: true,
    hint: "【第 3 章易错过】按约定去接上雪娜并完成她的支线；开始第 3 章章末任务「犯罪集团」后，该支线会过期。"
  },
  m071: {
    hint: "夜间爆破与静默渗透作业，安放炸药后按指定撤离点快速转移以免吃满冲击波伤害。"
  },
  m072: {
    hint: "砖家楼大厦攻防战，善用楼梯间卡视角逐层推进，留意补给箱内的护甲补充。"
  },
  m073: {
    hint: "【第 3 章硬截止转场点】开打前先回海湾公寓读完浴缸旁「公元前的激情」和电视前「灌木丛里的两个混蛋」，另检查凡妮莎笔记本电脑隐藏车库（egg-vanessa-garage）、雪娜与亚戈是否完成并手动存档！通关必定解锁「洗劫银行」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-9"],
      relatedTrophyKeys: ["trophy-9"],
      linkedEggKeys: ["egg-vanessa-garage"]
    }
  },

  // === 第 4 章：罪恶城与周边 ===
  m074: {
    hint: "进入第 4 章大洋海滩奢华据点，视野极为开阔；附近海景屋顶酒吧可点一杯苹果马天尼直接解锁隐藏奖杯「序幕拉开……」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-44"]
    }
  },
  m075: {
    hint: "适应大洋海滩新局面与社交圈层的流程任务。完成「恍若隔世」后自动解锁剧情奖杯「罪恶城，宝贝！」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-5"],
      relatedTrophyKeys: ["trophy-5"]
    }
  },
  m076: {
    hint: "泳池派对搜集情报任务，多听场边关键 NPC 对话，无需过分惹事即可顺利推动剧情。"
  },
  "s4-01": {
    hint: "参加艾迪·阿科斯塔的派对体验名流支线与音乐现场，可顺便留意海滩周边未扫过的豪车。"
  },
  m077: {
    hint: "窃取或伪装使用公务车执行渗透任务，行驶时尽量遵守规则避免中途换来不必要的星级。"
  },
  m078: {
    hint: "与律师碰头处理法律与洗钱棘手问题，本阶段建议把多余利润继续稳步存入家庭储蓄向 $2,000,000 靠近。"
  },
  m079: {
    hint: "参加龙虎主题高端聚会，做好突发交火准备，提前给主战步枪装好消音器与全息瞄具。"
  },
  m080: {
    hint: "压抑且节奏紧凑的多重危机处理任务，注意分配时间照顾两条行动线上的目标。"
  },
  "s4-02": {
    hint: "【强烈推荐】和搭档正式约会！持续完成双人约会与正面互动有助于将关系度稳定拉满，保护真结局条件不受破坏。"
  },
  m081: {
    hint: "拍照取证与突发冲突混合任务，先按镜头指示拍到清晰关键画面再处理现场敌人。"
  },
  "s4-03": {
    hint: "高难度驾驶与避障支线，开场建议挑一辆操控稳重、加速快的跑车上路。"
  },
  m082: {
    hint: "健身房力量训练相关剧情。记得以后持续带杰森与露西娅一起练力量，双方满级即可解锁奖杯「个人最佳」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-47"]
    }
  },
  m083: {
    hint: "清理多件棘手行李与隐藏货物，搜索车辆与货舱时留意交互高亮提示。"
  },
  m084: {
    hint: "围绕奢侈品与表面假象展开的侦察交易任务，注意敌方埋伏在交易点二楼走廊。"
  },
  m085: {
    hint: "大额资金注入与账面运作剧情，注意看管好运钞或交接载具不要半路翻车。"
  },
  m086: {
    hint: "深入表演场地摸排与掩护，注意后台通道的守卫巡逻间隔。"
  },
  m087: {
    hint: "清理幕后脏活的硬仗任务，敌方火力凶猛，多利用投掷物压制高台与掩体后目标。"
  },
  m088: {
    hint: "照看并护送任务，注意行车安全与途中突然窜出的拦截摩托，优先保护车内人员状态。"
  },
  m089: {
    hint: "搜集并核查本章幕后势力的关键证据，留意场景中可交互的文档与终端高亮提示。"
  },
  m090: {
    hint: "正面威慑与硬汉对决任务，注意近战反击与闪避节奏，速战速决后迅速离场。"
  },
  m091: {
    hint: "第 4 章重大家庭与关系转折节点，打起精神应对连环变故。完成任务后自动解锁剧情奖杯「家事」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-10"],
      relatedTrophyKeys: ["trophy-10"]
    }
  },
  m092: {
    hint: "轰动全城的焦点大事件，突围阶段警力密集，切记走高速桥下或隧道消星。完成后必定解锁剧情奖杯「D调陨落」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-11"],
      relatedTrophyKeys: ["trophy-11"]
    }
  },
  m093: {
    hint: "全神贯注进行近距离潜伏盯梢，保持雷达距离不要过近惊动目标，也不要丢掉视野。"
  },
  m094: {
    hint: "拦截并更改秘密配送路线，利用空旷公路段提前封路截停货运车。"
  },
  m095: {
    hint: "双主角与队友协作渗透与爆破节点，合理分工狙击手与近战突入位置。"
  },
  m096: {
    hint: "豪华酒店/全包餐场所内的高风险行动，进场前备好消音手枪减少早期交战噪音。"
  },
  m097: {
    hint: "【有限时武器彩蛋】在罪恶城国际机场停机坪或机库区域作战时，离场前务必拿取隐藏机枪「弗朗西斯科的 LMG 6（egg-airport-lmg）」！通关后必定解锁剧情奖杯「劫肌」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-12"],
      relatedTrophyKeys: ["trophy-12"],
      linkedEggKeys: ["egg-airport-lmg"]
    }
  },
  m098: {
    hint: "清算过往恩怨的高烈度交锋，保持高护甲库存并在战斗专注回满后快速推进。"
  },
  "s4-04": {
    hint: "【双奖杯关联支线】完成「钱就在这里……」后全城银行金库活动正式解锁！可同步推进「极限取款」（5 家，100% 需 8 家）与「经典的闪电突击」，同时也能贡献「抽个小成」的 25 万标记钞票洗白与四星突围「亡命同行」。",
    rulePayload: {
      relatedTrophyKeys: ["trophy-40", "trophy-41", "trophy-33", "trophy-52"]
    }
  },
  m099: {
    hint: "【第 4 章转场前检查】开始「撞南墙」前请另存一份手动档！确认第 4 章尚未参加的邀约、约会或未拿齐的第 4 章读物「远程打击（p-remote-strike）」是否处理妥当。"
  },
  m100: {
    hint: "第 4 章大结局过渡点，失去依仗后重新集结准备最终反扑。完成后必定解锁剧情奖杯「世界之巅」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-6"],
      relatedTrophyKeys: ["trophy-6"]
    }
  },

  // === 第 5 章：故事终章 ===
  m101: {
    hint: "终章开篇寻找反击突破口，多检查安全屋储备，确认护甲、弹药、家庭存款和关系度进度。"
  },
  m102: {
    hint: "强硬出击夺回主动权，敌方狙击手与装甲车较多，记得携带火箭筒或穿甲步枪。"
  },
  m103: {
    hint: "打包撤离重要物资与伙伴，行进速度比贪枪更重要，及时换乘完好载具。"
  },
  m104: {
    hint: "全城风声鹤唳下的关键接头行动，尽量避开正门卡点走屋顶或水路接近。"
  },
  m105: {
    hint: "【第 5 章大型战役】突袭与突破核心势力，注意留出充足的血包应对最终阶段连战。完成后自动解锁剧情奖杯「白色风暴」。",
    rulePayload: {
      autoGrantTrophyKeys: ["trophy-13"],
      relatedTrophyKeys: ["trophy-13"]
    }
  },
  m106: {
    hint: "追查亚伯线并收拢终局前的最后拼图；顶楼住处若出现第 5 章读物「灯光、摄像、平权行动（p-penthouse-reading）」记得及时读掉。"
  },
  m107: {
    hint: "【最后自由整备 · 影响真结局四大指标】进入「未竟之事」确认画面前务必单独手动存档！此时是最后一次自由补齐真结局前置的机会：① 家庭储蓄 ≥ $2,000,000（不可反悔取出）；② 杰森与露西娅关系度满级；③ 犯罪侧写维持「专业」；④ 清点当前限期支线。",
    rulePayload: {
      affectsEnding: true,
      endingNote: "真结局最后补救点：存款必须 ≥ $2,000,000、两人关系满级且犯罪侧写保持专业。确认进入终局前请先保存独立手动档。",
      preCheckAlert: {
        label: "终章四大结局条件与存档核对",
        detail: "进入「未竟之事」确认门前先另存独立手动档！若冲击真/完美结局，请先核对：① 家庭储蓄已满 $2,000,000；② 杰森与露西娅关系已满（若过低会提前分手）；③ 犯罪侧写保持「专业」；④ 读完顶层公寓读物「灯光、摄像、平权行动」。",
        points: ["p-penthouse-reading"],
        chapterEnd: true
      }
    }
  },
  m108: {
    hint: "【重大结局分歧点 #1】面对门德斯的抉择将决定终章形态：\n• 射杀门德斯（大桥路线）→ 迈向完美/良好结局；\n• 宽恕/接受门德斯条件（屋顶等待约 1 分钟即可触发交易线）→ 迈向普通/分道扬镳结局。\n强烈建议在触发点前留手动档以便日后体验其他分支。",
    rulePayload: {
      affectsEnding: true,
      endingNote: "关键分歧：射杀门德斯进入大桥终章（可通往完美/良好/双亡）；等约 1 分钟选择宽恕与交易则走屋顶普通结局分支。",
      preCheckAlert: {
        label: "「保护性拘留」重大结局分歧预警",
        detail: "本任务对门德斯的处置（射杀 vs 等待约 1 分钟接受条件）会直接锁定最终章路线。建议先确认前置手动存档已妥善保存。",
        points: [],
        cueOnly: true
      }
    }
  },
  m109: {
    hint: "【最终结局分支 #2】大桥最终对决抉择：\n• 选「Swim for It（跳海游走）」并按提示行动且切勿拔枪：\n  - 若家庭存款 ≥ $2,000,000 + 关系满级 + 专业侧写 → 【完美真结局：两年后 200 万保释出狱团聚】！\n  - 若存款不足 $2,000,000 → 【良好结局：杰森服刑、露西娅探监】。\n• 选「绝不投降（Hardline 强冲路障）」→ 【悲剧/双亡结局】。\n通关字幕后会自动回溯至终章前继续自由 100% 探索并解锁「得会见好就收」。",
    rulePayload: {
      affectsEnding: true,
      endingNote: "最终分支：大桥路线选「跳海游走」且不拔枪，配合 $2,000,000 存款 + 满关系 + 专业侧写可解锁完美真结局；存款不足则进探监结局；拒绝投降强冲路障触发双亡结局。",
      autoGrantTrophyKeys: ["trophy-7"],
      relatedTrophyKeys: ["trophy-7", "trophy-14"]
    }
  }
};

for (const task of bundle.tasks) {
  const up = taskUpgrades[task.key];
  if (!up) continue;
  if (typeof up.isMissable === "boolean") {
    task.isMissable = up.isMissable;
  }
  if (up.hint) {
    task.hint = up.hint;
  }
  if (up.rulePayload) {
    task.rulePayload = {
      ...(task.rulePayload || {}),
      ...up.rulePayload
    };
  }
}

// 3. 新增角色专属陌生人线（6 条独立奖杯线）+「陌生人和怪胎」8 条任务线（全量任务不与旧 key 冲突）
const existingTaskKeys = new Set(bundle.tasks.map((t) => t.key));

const newStrangerTasks = [
  // 6 条独立角色奖杯线（不计入 trophy-25）
  {
    key: "stranger-kenton",
    chapterKey: "c1",
    areaKey: "keys",
    taskType: "stranger",
    title: "角色线｜肯顿：7 组沉船宝物与尾声委托",
    introduction: "独立角色奖杯「不是船的问题」（不计入「陌生人和怪胎」8 条需求）。",
    hint: "完成第 1 章主线「岛屿之梦（m009）」后留意肯顿来电，前往水下打捞并交齐 7 组沉船宝物，最后回他的店完成末尾委托即可跳杯。可在「收集进度」的「肯顿的潜水寻宝套组」同步核对件数。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "character",
      autoGrantTrophyKeys: ["trophy-23"],
      relatedTrophyKeys: ["trophy-23"]
    },
    sortOrder: 201
  },
  {
    key: "stranger-billy",
    chapterKey: "c2",
    areaKey: "gellhorn",
    taskType: "stranger",
    title: "角色线｜比利：泥地俱乐部（Mud Club）车队尾声",
    introduction: "独立角色奖杯「独行骑手」（不计入「陌生人和怪胎」8 条需求）。",
    hint: "第 2 章主线「咖啡小憩（m040）」后前往泥地俱乐部见比利，沿地图上标记的比利系列委托全部做完即可拿杯。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "character",
      autoGrantTrophyKeys: ["trophy-24"],
      relatedTrophyKeys: ["trophy-24"]
    },
    sortOrder: 202
  },
  {
    key: "stranger-bret",
    chapterKey: "c2",
    areaKey: "kalaga",
    taskType: "stranger",
    title: "角色线｜布雷特·沃格尔：传奇动物狩猎线",
    introduction: "独立角色奖杯「公平竞争」（不计入「陌生人和怪胎」8 条需求）。",
    hint: "第 2 章「咖啡小憩（m040）」后使用杰森接取布雷特·沃格尔的狩猎线索，依次追踪并完成独特传奇动物委托后解锁奖杯。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "character",
      autoGrantTrophyKeys: ["trophy-29"],
      relatedTrophyKeys: ["trophy-29"]
    },
    sortOrder: 203
  },
  {
    key: "stranger-tyrone",
    chapterKey: "c3",
    areaKey: "vice",
    taskType: "stranger",
    title: "角色线｜泰龙：街区音乐事业结尾任务",
    introduction: "独立角色奖杯「甩一甩！」（不计入「陌生人和怪胎」8 条需求）。",
    hint: "第 3 章「泰龙（m049）」解锁其支线后，持续在罪恶城地图接取他的后续委托直到尾声完结。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "character",
      autoGrantTrophyKeys: ["trophy-27"],
      relatedTrophyKeys: ["trophy-27"]
    },
    sortOrder: 204
  },
  {
    key: "stranger-andy",
    chapterKey: "c3",
    areaKey: "vice",
    taskType: "stranger",
    title: "角色线｜安迪：贝尔维尔重返正途线",
    introduction: "独立角色奖杯「重返正途」（不计入「陌生人和怪胎」8 条需求）。",
    hint: "第 3 章期间切换露西娅接听安迪来电，前往贝尔维尔开启系列委托并做完全部任务即解锁奖杯。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "character",
      autoGrantTrophyKeys: ["trophy-22"],
      relatedTrophyKeys: ["trophy-22"]
    },
    sortOrder: 205
  },
  {
    key: "stranger-randy",
    chapterKey: "c3",
    areaKey: "vice",
    taskType: "stranger",
    title: "角色线｜兰迪：16 辆车愿望清单与结尾差事",
    introduction: "独立角色奖杯「供需关系」（不计入「陌生人和怪胎」8 条需求）。",
    hint: "第 3 章完成「克隆钥匙，赚点票子（m061）」后接兰迪的 16 辆载具愿望清单，集齐交付并完成随后跳出的最后委托即可跳杯。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "character",
      autoGrantTrophyKeys: ["trophy-26"],
      relatedTrophyKeys: ["trophy-26"]
    },
    sortOrder: 206
  },

  // 计入奖杯 trophy-25「陌生人和怪胎」的 8 条陌生人任务线
  {
    key: "stranger-kirk",
    chapterKey: "c2",
    areaKey: "grassrivers",
    taskType: "stranger",
    title: "陌生人线 1/8｜柯克与臭猿（多段追踪）",
    introduction: "计入「陌生人和怪胎」奖杯，与「柯克与臭猿」彩蛋自动双向同步。",
    hint: "整条任务线需跟踪完成多段线索：首段奖 $1,000，末段完成可获「红树林先生莱尔德 350 镇静步枪」。勾选本项会自动同步彩蛋「柯克与臭猿」，并在达 8 条后自动点亮「陌生人和怪胎」。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "trophy-25",
      linkedEggKeys: ["egg-skunk-ape"],
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 211
  },
  {
    key: "stranger-kyle",
    chapterKey: "c2",
    areaKey: "gellhorn",
    taskType: "stranger",
    title: "陌生人线 2/8｜凯尔（雷奥奈达奇遇线）",
    introduction: "已核实的「陌生人和怪胎」计杯完整陌生人任务线之一。",
    hint: "在自由漫游阶段留意地图紫色陌生人图标触发凯尔多阶段奇遇，全部完结方才计入 8 条陌生人统计。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "trophy-25",
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 212
  },
  {
    key: "stranger-tourists",
    chapterKey: "c2",
    areaKey: "gellhorn",
    taskType: "stranger",
    title: "陌生人线 3/8｜盖尔霍恩港失踪游客调查",
    introduction: "计入「陌生人和怪胎」奖杯，与「失踪游客」彩蛋自动双向同步。",
    hint: "完整跟进并做完整条盖尔霍恩港失踪游客系列事件即可累计 1 条陌生人进度，同时自动同步对应的彩蛋标记。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "trophy-25",
      linkedEggKeys: ["egg-missing-tourists"],
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 213
  },
  {
    key: "stranger-yago",
    chapterKey: "c3",
    areaKey: "vice",
    taskType: "stranger",
    title: "陌生人线 4/8｜亚戈：撞车逃逸（Hit 'n' Run）完整线",
    introduction: "已核实的「陌生人和怪胎」计杯任务线，含第 3 章限时节点。",
    hint: "【第 3 章易错过提醒】与「与亚戈竞速（s3-02）」紧密相关，建议在第 3 章推向终段前就近清空亚戈全段街头竞速与追逐任务，免得卡在最终 8 条计数里。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: true,
    rulePayload: {
      strangerGroup: "trophy-25",
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 214
  },
  {
    key: "stranger-leonida-5",
    chapterKey: "c3",
    areaKey: "vice",
    taskType: "stranger",
    title: "陌生人线 5/8｜罪恶城紫色问号陌生人任务线（槽位 #5）",
    introduction: "开放世界自由触发紫色陌生人图标事件，用于凑齐 8 条「陌生人和怪胎」进度。",
    hint: "雷奥奈达各区分布超过 8 条独立紫色陌生人多段任务（具体多段完结后主机奖杯计数会 +1）。此处用开放世界槽位追踪你完成的主线外第 5 条完整紫色陌生人线。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "trophy-25",
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 215
  },
  {
    key: "stranger-leonida-6",
    chapterKey: "c4",
    areaKey: "leonard",
    taskType: "stranger",
    title: "陌生人线 6/8｜雷奥奈达中北部紫色陌生人任务线（槽位 #6）",
    introduction: "开放世界自由触发紫色陌生人图标事件，用于凑齐 8 条「陌生人和怪胎」进度。",
    hint: "推进至第 4 章或通关后，在地图紫色陌生人事件中任意完整收尾第 6 条任务线即可勾选（所有阶段全部完结才会记 1 条，建议对照主机奖杯进度条确认）。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "trophy-25",
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 216
  },
  {
    key: "stranger-leonida-7",
    chapterKey: "c4",
    areaKey: "ambrosia",
    taskType: "stranger",
    title: "陌生人线 7/8｜安布罗西亚/内陆紫色陌生人任务线（槽位 #7）",
    introduction: "开放世界自由触发紫色陌生人图标事件，用于凑齐 8 条「陌生人和怪胎」进度。",
    hint: "完成游戏内任意第 7 条完整紫色陌生人多段支线后勾选。注意不要把肯顿、比利、布雷特、泰龙、安迪、兰迪这 6 位角色个人杯线算进来。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "trophy-25",
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 217
  },
  {
    key: "stranger-leonida-8",
    chapterKey: "c5",
    areaKey: "kelly",
    taskType: "stranger",
    title: "陌生人线 8/8｜全境收尾紫色陌生人任务线（槽位 #8）",
    introduction: "完成满 8 条陌生人任务线，系统自动同步解锁「陌生人和怪胎（trophy-25）」。",
    hint: "通关前后补齐第 8 条完整紫色陌生人线并勾选后，系统将自动点亮「陌生人和怪胎」奖杯，无需手动去奖杯页再点一次。",
    sourceUrl: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/",
    isMissable: false,
    rulePayload: {
      strangerGroup: "trophy-25",
      relatedTrophyKeys: ["trophy-25"]
    },
    sortOrder: 218
  }
];

for (const st of newStrangerTasks) {
  if (!existingTaskKeys.has(st.key)) {
    bundle.tasks.push(st);
  }
}

// 4. 补齐彩蛋章节归属与关联奖杯
const eggPatch = {
  "egg-skunk-ape": { chapterKey: "c2" },
  "egg-missing-tourists": { chapterKey: "c2" },
  "egg-ufo-road": { chapterKey: "c2", trophyKeys: ["trophy-50"] },
  "egg-alien-bunker": { chapterKey: "c2" },
  "egg-vice-portal": { chapterKey: "c3" },
  "egg-lighthouse": { chapterKey: "c3" },
  "egg-beach-rooftop": { chapterKey: "c3" },
  "egg-arthur-hat": { chapterKey: "c2" }
};

for (const egg of bundle.eggs) {
  const ep = eggPatch[egg.key];
  if (!ep) continue;
  if (ep.chapterKey && !egg.chapterKey) {
    egg.chapterKey = ep.chapterKey;
  }
  if (ep.trophyKeys) {
    egg.trophyKeys = ep.trophyKeys;
  }
}

// 4.1 明确全部收集品默认可见分类与直观的物品类型标签（读物/换书点/配饰/服饰/武器变体/特殊道具/冥想/奖杯收集）
for (const cat of bundle.categories) {
  if (["apparel", "weapon", "item"].includes(cat.key)) {
    cat.defaultVisible = true;
  }
}

const collectibleTypeLabelOverrides = {
  "p-masiso": "任务道具（雪茄）",
  "p-thomas-necklace": "限定配饰（项链）",
  "p-lucia-yacht-glasses": "限定配饰（太阳镜）",
  "p-donnie-glasses": "限定配饰（太阳镜）",
  "p-donnie-revolver": "武器变体（左轮手枪）",
  "p-andi-jacket": "限定服饰（夹克）",
  "p-rusty-shirt": "限定服饰（短袖衫）",
  "p-rusty-hat": "限定服饰（帽子）",
  "p-bowling-watch": "奖杯物品（手表）",
  "p-bowling-gun": "武器变体（霰弹枪）",
  "p-bowling-safe": "奖杯物品（保险箱）"
};

for (const col of bundle.collectibles) {
  if (collectibleTypeLabelOverrides[col.key]) {
    col.typeLabel = collectibleTypeLabelOverrides[col.key];
  } else if (col.typeLabel === "读物") {
    col.typeLabel = "杂志/书籍读物";
  } else if (col.typeLabel === "换书点") {
    col.typeLabel = "共享书箱（换书点）";
  } else if (col.typeLabel === "冥想") {
    col.typeLabel = "户外冥想地点";
  }
}

// 4.2 标注全部不可逆任务节点（章末转场、限定场景锁定与结局不可逆分歧）
const irreversibleNodes = {
  m011: {
    note: "开始本任务会结束「回家」前的筹备窗口，若想拿限定配饰「托马斯项链」需先去珠宝店办理。",
    alertPoints: ["p-thomas-necklace"]
  },
  m020: {
    note: "推进途中会触发卡尔限时短信窗口；完成后早期部分赃物收购渠道关闭。",
    alertPoints: ["s1-12"]
  },
  m021: {
    note: "离开唐尼拖车后该区域限定物品无法再补拿：请先拿浴室太阳镜与汽车后备箱 .38 左轮手枪。",
    alertPoints: ["p-donnie-glasses", "p-donnie-revolver"]
  },
  m023: {
    note: "第 1 章不可逆转场：完成后将永久离开兰托礁岛旧住处，杰森家 5 本读物、雪莉支线与清晨阳台冥想将全部锁定，请务必提前手动存档！",
    alertPoints: ["p-ashes", "p-lethal-design", "p-orca", "p-off-hook", "p-body-copy", "s1-01", "s1-02", "s1-09"]
  },
  m043: {
    note: "第 2 章不可逆转场：退房离开星光汽车旅馆后，接待处与餐厅的 2 本限定读物将锁定，请先读完并另存手动档。",
    alertPoints: ["p-starlet-help", "p-starlet-wizard"]
  },
  m047: {
    note: "本任务关联古董交易限时彩蛋，错过当次交互分支将无法拿到后续稀有奖励。",
    alertLabel: "古董交易限时彩蛋核对",
    alertDetail: "首次交出雕像拿手表后，继续追查后续并搜查现场可额外获得现金、珠宝与 32 年式哈斯勒。",
    alertPoints: ["egg-antique-statue"]
  },
  m054: {
    note: "本任务内景不可重返：离开蒙提拍摄室前务必拾取「蒙提的 1922 手枪改款」。",
    alertLabel: "离开拍摄室前拿武器改款",
    alertDetail: "离开蒙提拍摄室后无法重进该任务内景，请先确认已拿到「蒙提的 1922 手枪改款」。",
    alertPoints: ["egg-monty-pistol"]
  },
  m063: {
    note: "本任务内景不可重返：经过吉尔练习区时务必开启练习保险箱拿手枪改款与现金。",
    alertLabel: "离开前开吉尔练习保险箱",
    alertDetail: "在吉尔的工作/练习区域离场前打开练习保险箱，取得卡林加 .50 手枪改款与 $1,500。",
    alertPoints: ["egg-gil-safe"]
  },
  m073: {
    note: "第 3 章不可逆转场：开始后海湾公寓 2 本读物、凡妮莎笔记本车库彩蛋以及亚戈/雪娜限时支线将锁定，务必提前手动存档！",
    alertPoints: ["p-bayside-passion", "p-bayside-bush", "egg-vanessa-garage", "s3-02", "s3-03"]
  },
  m097: {
    note: "本任务机场作战场景不可重玩：离场前务必拾取隐藏机枪「弗朗西斯科的 LMG 6」。",
    alertLabel: "机场离场前拾取隐藏机枪",
    alertDetail: "任务结束后无法重玩本作任务，撤离机场前请先拿到隐藏武器「弗朗西斯科的 LMG 6」。",
    alertPoints: ["egg-airport-lmg"]
  },
  m099: {
    note: "第 4 章不可逆转场：进入后即将迈向故事终章，请先手动留档并核对第 4 章读物与限时邀约。",
    alertPoints: ["p-remote-strike"]
  },
  m107: {
    note: "终局不可逆入口：确认推进前务必单独手动存档！这是通关前最后一次自由整备与补齐结局条件的窗口。",
    alertPoints: ["p-penthouse-reading"]
  },
  m108: {
    note: "不可逆重大抉择节点（#1）：任务中的关键处置选择会直接决定终章路线，推进前请确认已留手动档。"
  },
  m109: {
    note: "不可逆最终抉择节点（#2）：任务中的最终抉择将决定本作结局分支；通关字幕后可回溯自由探索。"
  }
};

for (const task of bundle.tasks) {
  const ir = irreversibleNodes[task.key];
  if (!ir) continue;
  const rule = { ...(task.rulePayload || {}) };
  rule.isIrreversible = true;
  rule.irreversibleNote = ir.note;
  if (ir.alertPoints && ir.alertPoints.length > 0) {
    if (rule.preCheckAlert) {
      const merged = [...new Set([...(rule.preCheckAlert.points || []), ...ir.alertPoints])];
      rule.preCheckAlert = {
        ...rule.preCheckAlert,
        points: merged
      };
    } else if (ir.alertLabel) {
      rule.preCheckAlert = {
        label: ir.alertLabel,
        detail: ir.alertDetail || ir.note,
        points: ir.alertPoints
      };
    }
  }
  task.rulePayload = rule;
}

// 5. 扩充 4 篇深度中文攻略指南（含白金路线、全结局条件、易错过清单、资料来源）
bundle.guides = [
  {
    key: "gta6-platinum-roadmap",
    section: "roadmap",
    title: "白金与 100% 路线总览（零重玩防遗漏建议）",
    content: [
      "核心守则：GTA 6 全篇包含序幕 + 5 个主线章节，【没有任务重选】也【没有章节选择】，且【启用任何作弊码都会直接禁用奖杯/成就并停用保存】。共 55 项奖杯，无难度限制、无线上模式奖杯。",
      "第一阶段（第 1~3 章主线）：每章开始与结束都保留一份手动独立存档！前三章转场都会永久锁定当章住处与旅馆内的限时读物，务必在出现章末预警前先读完；顺路用手机「AI 爽窥」扫码街边载具和地标，随时把富余资金投入「家庭储蓄」。",
      "第二阶段（自由漫游与角色线）：第 2 章「咖啡小憩」后可随时切人并呼叫搭档同行，优先跟进肯顿（沉船）、比利（泥地俱乐部）、布雷特（传奇狩猎）、泰龙、安迪、兰迪 6 条独立角色线，以及亚戈/柯克/凯尔/失踪游客等 8 条紫色陌生人线。",
      "第三阶段（第 5 章终局抉择）：到达「未竟之事」确认前先留手动档，检查 $2,000,000 存款、关系满级与「专业」犯罪侧写，顺利体验完美真结局后字幕回溯即可自由漫游。",
      "第四阶段（通关后 100% 收尾）：打开「进度 > 统计 > 100%完成度」查缺补漏——核心硬指标包括 100 项可选差事、39 处帮派据点、22 次银行抢劫（含 8 家金库）、15/18 套收藏卡、30/34 本读物换书点、15/18 次冥想、100/108 地点扫描、200/277 载具扫描、100/255 动物研究（望远镜研究勿击杀）、300/397 特技点与 70/80 挑战。"
    ].join("\n\n"),
    links: [
      {
        label: "游民星空白金攻略",
        url: "https://www.gamersky.com/handbook/202611/2249945.shtml"
      },
      {
        label: "100% 完成度攻略（英文）",
        url: "https://www.powerpyx.com/gta-6-100-completion-checklist-guide/"
      }
    ],
    sortOrder: 0
  },
  {
    key: "gta6-endings-guide",
    section: "tips",
    title: "全结局分歧与真/完美结局达成指南",
    content: [
      "GTA 6 的终章由 4 项长期累计或关键节点决定，建议从第 1 章起就有意识维持：",
      "1. 家庭储蓄（Family Savings）≥ $2,000,000：第 1 章「为将来存钱」起开放存入，资金一旦存入即不可取出！必须凑满 200 万美元才能在结局中完成保释。",
      "2. 杰森与露西娅关系满级：第 2 章「咖啡小憩」后经常切换/呼叫搭档约会（如 s4-02 来约会！）、送礼、共同冥想并保持互动；关系过低会在终章前直接走向分手坏线。",
      "3. 犯罪侧写保持「专业（Professional）」：尽量避免杀害无辜路人、优先潜行或按任务指示宽恕次要目标，保持冷静专业的行动评分。",
      "4. 第 5 章「保护性拘留（m108）」与「路的尽头（m109）」关键抉择：\n  • 【完美结局 / 真结局（两年后保释团聚）】：在 m108 射杀门德斯走大桥路线 → 在 m109 选「Swim for It（跳海游走）」并按提示脱身且不要拔枪 + 满足家庭存款 ≥ $2,000,000 + 关系满级 + 专业侧写。\n  • 【良好结局（存款不足探监）】：「保护性拘留」与「路的尽头」同上选跳海路线，但家庭存款未满 $2,000,000，杰森将持续服刑、露西娅定期探监。\n  • 【普通 / 分道扬镳结局】：在 m108 门德斯提示处等待约 1 分钟选择宽恕/接受其交易条件（走顶楼屋顶路线），最终各自隐匿或面对余波。\n  • 【悲剧 / 双亡结局（邦妮与克莱德）】：「路的尽头」大桥上选择「绝不投降（Hardline 强冲路障）」。",
      "提示：通关字幕结束后系统会自动回溯到终章前，也可直接在「未竟之事」手动存档重开体验不同分支。"
    ].join("\n\n"),
    links: [
      {
        label: "游民星空 GTA 6 攻略专区",
        url: "https://www.gamersky.com/z/gta6/handbook/"
      },
      {
        label: "全任务流程与结局参考（英文）",
        url: "https://www.powerpyx.com/gta-6-full-walkthrough-all-missions"
      }
    ],
    sortOrder: 1
  },
  {
    key: "gta6-missables-guide",
    section: "tips",
    title: "全章节易错过事项与防锁死存档清单",
    content: [
      "由于本作不存在章节重选，以下硬性截止节点强烈建议对照本路书预设的「防漏弹窗」提前手动存档：",
      "【第 1 章 · 硬锁节点】\n• 杰森家 5 本读物（荣光余烬、致命设计、虎鲸、脱钩、身体文案）：必须在「游客陷阱（m023）」前全部读完。\n• 雪莉邻居支线（s1-01 朗姆酒、s1-02 代步车）与「与露西娅一起冥想（s1-09，m014 清晨阳台触发）」：仅第 1 章可做。\n• 配饰与改款：「风水」后记得给露西娅买「托马斯项链」再接她回家；「自在一日（m017）」游艇中层拿太阳镜；「沼泽困境（m020）」开船前留意卡尔短信接「铃铛敲起来！」送其回家以解锁锈锚服饰；「消失的老唐（m021）」离场前务必拿浴室太阳镜与汽车后备箱「唐尼的 .38 左轮手枪」。",
      "【第 2 章 · 硬锁节点】\n• 退房任务「退房（m043）」前先读星光汽车旅馆接待处「帮我也帮你」和餐厅「王巫师」。\n• 支线「洗劫王牌保龄球（s2-05）」内记得拿手表、霰弹枪改款与保险箱物品（漏拿可等据点重新开放再补）。",
      "【第 3 章 · 硬锁节点】\n• 进入章末「犯罪集团（m073）」前：读完海湾公寓浴缸旁「公元前的激情」与电视前「灌木丛里的两个混蛋」；破解凡妮莎公寓电脑密码 Muffins-Queen-15 取得车库码 92665 开出隐藏粉色跑车；完成「与亚戈竞速（s3-02）」（计入陌生人 8 线）与「接上雪娜（s3-03）」。\n• 限时装备与任务奖励：「来路不明（m047）」追踪古董交易拿豪华手表与 32 年式哈斯勒；「聚光灯下（m054）」拿蒙提 1922 手枪；「安保专家（m063）」打开吉尔练习保险箱。",
      "【第 4~5 章 · 硬锁节点】\n• 第 4 章「罪恶城国际机场行动（m097）」离场前拾取「弗朗西斯科的 LMG 6」；进入「撞南墙（m099）」前读取「远程打击」。\n• 第 5 章「未竟之事（m107）」前务必保留独立存档并读取「灯光、摄像、平权行动」。"
    ].join("\n\n"),
    links: [
      {
        label: "游民星空第 1 章易错过整理",
        url: "https://www.gamersky.com/handbook/202611/2252348.shtml"
      }
    ],
    sortOrder: 2
  },
  {
    key: "gta6-sources",
    section: "sources",
    title: "攻略来源、中文对照与联动说明",
    content:
      "本指南依据游民星空中文专区、PSRay 简体中文奖杯译名及 PowerPyx 主线/白金/100% 完成度攻略整理校验。站点已开启跨模块自动联动：勾选主线/角色线会自动同步对应奖杯；勾选「洗劫王牌保龄球」及 3 件馆内物品会自动达成「去打保龄吧」；勾选「柯克与臭猿」「失踪游客」「飞碟」等彩蛋会自动同步陌生人线与隐藏奖杯，读物与冥想收集也会实时汇总进 100% 完成度计数。",
    links: [
      {
        label: "游戏官方网站",
        url: "https://www.rockstargames.com/VI"
      },
      {
        label: "游民星空 GTA 6 攻略专区",
        url: "https://www.gamersky.com/z/gta6/handbook/"
      },
      {
        label: "中文图文流程",
        url: "https://www.gamersky.com/tools/guide-map/roadbooks/55"
      },
      {
        label: "游民星空中文互动地图",
        url: "https://www.gamersky.com/tools/map/gta6/"
      },
      {
        label: "游民星空白金攻略",
        url: "https://www.gamersky.com/handbook/202611/2249945.shtml"
      },
      {
        label: "简体中文奖杯名称",
        url: "https://psray.net/trophies/42972?lang=zh-Hans"
      },
      {
        label: "任务流程参考（英文）",
        url: "https://www.powerpyx.com/gta-6-full-walkthrough-all-missions"
      },
      {
        label: "100% 完成度与收集（英文）",
        url: "https://www.powerpyx.com/gta-6-100-completion-checklist-guide/"
      },
      {
        label: "奖杯达成参考（英文）",
        url: "https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/"
      }
    ],
    sortOrder: 3
  }
];

fs.writeFileSync(gta6Path, JSON.stringify(bundle, null, 2) + "\n", "utf8");
console.log(
  `Upgraded gta6.json cleanly: tasks=${bundle.tasks.length}, collectibles=${bundle.collectibles.length}, trophies=${bundle.trophies.length}, eggs=${bundle.eggs.length}, guides=${bundle.guides.length}`
);
