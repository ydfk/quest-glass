import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

// 将 F:\game 参考目录中的《塞尔达传说：时之笛》与《GTA 6》纯前端 JS 数据
// 无损转换为 QuestGlass 平台标准的 GameBundle JSON 种子包

const refRoot =
  process.argv[2] ||
  "C:\\Users\\liyuhang\\.gemini\\antigravity\\brain\\d2f66bd9-c88f-475b-aab1-6886a59fb5c4\\scratch\\ref-game";
const outDir =
  process.argv[3] || path.resolve("F:\\github-my\\game-guide\\backend\\internal\\seed\\data");

fs.mkdirSync(outDir, { recursive: true });

function runScriptInContext(filePaths, exportNames) {
  const code =
    filePaths.map((p) => fs.readFileSync(p, "utf8")).join("\n;\n") +
    `\n;globalThis.__exported = { ${exportNames.join(", ")} };`;
  const context = vm.createContext({ globalThis: {} });
  context.globalThis = context;
  vm.runInContext(code, context);
  return context.__exported;
}

function buildZeldaBundle() {
  const zeldaDataPath = path.join(refRoot, "The Legend of Zelda", "Ocarina of Time", "guide-data.js");
  const data = runScriptInContext(
    [zeldaDataPath],
    [
      "stages",
      "areas",
      "collectibles",
      "gear",
      "types",
      "collectionTasks",
      "taskCompletionEvidence",
      "collectionReviewTasks",
      "gearTasks",
      "stageGrants",
      "optionalConditions",
    ]
  );

  const taskKindMap = {
    主线: "story",
    推荐: "recommended",
    收集: "collect",
  };

  const chapters = data.stages.map((stage, index) => ({
    key: stage.id,
    title: stage.name,
    subtitle: stage.goal || "",
    summary: "",
    kind: stage.sideAfter ? "side" : "main",
    sideAfterKey: stage.sideAfter || "",
    sideReq: stage.sideReq || "",
    defer: Boolean(stage.defer),
    unlockNextOn: stage.unlockNextOn || "",
    mapAreaKey: stage.areas?.[0] || "",
    sourceUrl: "",
    areaKeys: stage.areas || [],
    checkpoint: null,
    sortOrder: index,
  }));

  const tasks = [];
  let taskSort = 0;
  for (const stage of data.stages) {
    const order = stage.taskOrder ?? stage.items.map((_, idx) => idx);
    for (const itemIndex of order) {
      const [rawKind, title, hint] = stage.items[itemIndex];
      const key = `${stage.id}-${itemIndex}`;
      const opt = data.optionalConditions[key] || {};
      const rulePayload = {};
      if (opt.age) rulePayload.age = opt.age;
      if (opt.period) rulePayload.period = opt.period;
      if (opt.req) rulePayload.req = opt.req;
      if (opt.childReq) rulePayload.childReq = opt.childReq;
      if (opt.adultReq) rulePayload.adultReq = opt.adultReq;
      if (data.collectionTasks[key]) rulePayload.collectionKey = data.collectionTasks[key];
      if (data.gearTasks[key]) rulePayload.gearKey = data.gearTasks[key];
      if (data.stageGrants[key]) rulePayload.grants = data.stageGrants[key];
      if (data.taskCompletionEvidence[key]) {
        rulePayload.completionEvidence = data.taskCompletionEvidence[key];
      }
      if (data.collectionReviewTasks[key]) {
        rulePayload.reviewKinds = data.collectionReviewTasks[key];
      }

      tasks.push({
        key,
        chapterKey: stage.id,
        areaKey: stage.taskAreas?.[itemIndex] || "",
        taskType: taskKindMap[rawKind] || "recommended",
        title,
        introduction: "",
        hint: hint || "",
        sourceUrl: "",
        isMissable: false,
        rulePayload,
        sortOrder: taskSort++,
      });
    }
  }

  const areas = data.areas.map((area, index) => ({
    key: area.id,
    title: area.name,
    englishTitle: "",
    summary: "",
    firstChapterKey: area.first || "",
    age: area.age || "",
    req: area.req || "",
    childReq: area.childReq || "",
    adultReq: area.adultReq || "",
    revealReq: area.revealReq || "",
    sortOrder: index,
  }));

  const capabilities = data.gear.map((item, index) => ({
    key: item.id,
    name: item.name,
    firstChapterKey: item.first || "",
    category: "condition",
    sortOrder: index,
  }));

  const categories = data.types.map(([key, title, max], index) => ({
    key,
    title,
    mode: "point_check",
    targetCount: max,
    maxCount: max,
    defaultVisible: key !== "thoughts",
    relevant: key !== "thoughts",
    parentCategoryKey: "",
    linkedTrophyKey: "",
    sortOrder: index,
  }));

  const collectibles = data.collectibles.map((entry, index) => ({
    key: entry.id,
    categoryKey: entry.kind,
    areaKey: entry.area || "",
    chapterKey: "",
    title: entry.title || "",
    englishTitle: "",
    typeLabel: "",
    hint: entry.hint || "",
    age: entry.age || "",
    period: entry.period || "",
    req: entry.req || "",
    childReq: entry.childReq || "",
    adultReq: entry.adultReq || "",
    abilityKey: entry.ability || "",
    isMissable: false,
    sourceUrl: "",
    sortOrder: index,
  }));

  const guides = [
    {
      key: "oot-tips-explore",
      section: "tips",
      title: "探索与迷宫要点",
      content: [
        "在迷宫里，结合地图楼层和房间实际高低差确认方向。锁定没见过的敌人时，可以听听娜薇的提示。",
        "打倒黄金骷髅蜘蛛后，还要拿到徽章。完成迷宫挑战后，也记得拾取完整心之容器。",
        "空瓶可以用来携带精灵等物品。已经装了东西时，要先腾出瓶子。",
        "白天和夜间限定项目带有时段标记。可以等到对应时段前往，学会太阳之歌后也可主动切换。",
        "大妖精泉在常规路线中的六次供奉依次为 25、50、100、200、300、500 卢比，以游戏报价为准。",
      ].join("\n"),
      links: [],
      sortOrder: 0,
    },
    {
      key: "oot-sources",
      section: "sources",
      title: "Switch 2 重制版攻略参考资料",
      content: "以下外部攻略可能直接显示剧情与后续区域；地名采用手册常用译名，位置参考重制版攻略。",
      links: [
        { label: "游民星空全章节图文路书（主参考）", url: "https://www.gamersky.com/tools/guide-map/roadbooks/54" },
        { label: "魂之神殿流程", url: "https://www.gamersky.com/handbook/202611/2241754_17.shtml" },
        { label: "最终迷宫流程", url: "https://www.gamersky.com/handbook/202611/2246490.shtml" },
        { label: "任天堂 ZELDA NOTES", url: "https://www.nintendo.com/us/mobile-apps/nintendo-switch-app/zelda-notes/" },
        { label: "Nintendo Life 主线攻略", url: "https://www.nintendolife.com/guides/zelda-ocarina-of-time-walkthrough-switch-2-remake" },
        { label: "ZSR 重制版变更记录", url: "https://www.zsr.gg/oot2026/general/remake-changes" },
        { label: "黄金骷髅蜘蛛", url: "https://www.gamersky.com/handbook/202611/2245487.shtml" },
        { label: "心之碎片", url: "https://www.gamersky.com/handbook/202611/2244348.shtml" },
        { label: "空瓶收集", url: "https://www.gamersky.com/handbook/202611/2242320.shtml" },
        { label: "大妖精之泉", url: "https://www.gamersky.com/handbook/202611/2244270.shtml" },
        { label: "乐曲列表", url: "https://www.gamersky.com/handbook/202611/2242247.shtml" },
        { label: "容量强化", url: "https://www.gamersky.com/handbook/202611/2242234.shtml" },
        { label: "魔法豆软土", url: "https://www.gamersky.com/handbook/202611/2242333.shtml" },
        { label: "支线任务", url: "https://www.gamersky.com/handbook/202611/2246517.shtml" },
        { label: "格鲁德修炼场", url: "https://www.gamersky.com/handbook/202611/2241754_18.shtml" },
        { label: "万魔殿", url: "https://www.gamersky.com/handbook/202611/2242491.shtml" },
        { label: "妖精思念位置", url: "https://www.nintenduo.com/juegos/the-legend-of-zelda-ocarina-of-time/mapa/en/fairy-thoughts/" },
        { label: "大魄位置", url: "https://questfern.com/oot/guides/big-poes/" },
        { label: "迷宫地图、指南针与钥匙", url: "https://zeldacentral.com/games/ocarina-of-time-remake/dungeon-items/" },
      ],
      sortOrder: 1,
    },
  ];

  return {
    game: {
      slug: "zelda-oot",
      title: "塞尔达传说：时之笛",
      subtitle: "海拉鲁旅程手册 · Switch 2 重制版",
      description: "支持少年/成年双时期切换、前置道具与乐曲条件实时联动解锁、防剧透渐进路线与全收集统计。",
      platforms: "Nintendo Switch 2",
      coverUrl: "",
      status: "published",
      sortOrder: 10,
      themeConfig: {
        primaryColor: "#e1c38a",
        secondaryColor: "#86c993",
        bgColor: "#101c1a",
        panelColor: "#172723",
        raisedColor: "#1e322c",
        borderColor: "#374b40",
        heroGradient: "linear-gradient(124deg, #12241f 0%, #1b342b 58%, #2a3c2f 100%)",
        motif: "triforce",
        glowA: "rgba(56, 156, 110, 0.24)",
        glowB: "rgba(225, 195, 138, 0.16)",
        badgeSvg:
          '<svg viewBox="0 0 100 87" fill="currentColor"><path d="M50 0 25 43.5H75Z M25 43.5 0 87H50Z M75 43.5 50 87H100Z"/></svg>',
        interactiveMapUrl: "",
      },
      modulesConfig: {
        route: true,
        tasks: true,
        collections: true,
        trophies: false,
        eggs: false,
        gear: true,
        guides: true,
      },
      stateAxes: [
        {
          key: "form",
          label: "攻略年龄",
          unlockCapability: "ageTravel",
          defaultValue: "c",
          options: [
            { value: "c", label: "少年" },
            { value: "a", label: "成年" },
          ],
        },
      ],
      ruleMeta: {
        engine: "zelda-oot",
        legacyFormat: "zelda-oot",
        defaultProgress: {
          currentChapter: "castle",
          passedChapters: ["forest"],
          checkedTasks: { "forest-0": true, "forest-1": true, "forest-2": true },
          checkedCollectibles: {},
          capabilities: { stick: true },
          visitedAreas: ["kokiri", "deku", "field", "town"],
          stateAxes: { form: "c" },
          preferences: {
            region: "town",
            showCollectionMarkers: true,
            showFairyThoughts: false,
          },
        },
        legacyStageOrder: [
          "forest",
          "castle",
          "ranch",
          "woods",
          "village",
          "mountain",
          "returntown",
          "zora",
          "time",
          "foresttemple",
          "fire",
          "ice",
          "water",
          "well",
          "shadow",
          "desert",
          "spirit",
          "cleanup",
          "final",
        ],
        milestones: [
          { count: 10, categoryKey: "skulls", title: "钱包容量 500 卢比", checkKey: "wallet" },
          { count: 20, categoryKey: "skulls", title: "响音石（声光探测）", checkKey: "equipment-echoGem" },
          { count: 30, categoryKey: "skulls", title: "钱包容量 1,000 卢比", checkKey: "upgrades-walletGiant" },
          { count: 40, categoryKey: "skulls", title: "20 个炸弹鼠", checkKey: "task:returntown-9" },
          { count: 50, categoryKey: "skulls", title: "心之碎片", checkKey: "hearts-22" },
          { count: 100, categoryKey: "skulls", title: "200 卢比（可重复领取）", checkKey: "" },
        ],
      },
    },
    chapters,
    areas,
    capabilities,
    categories,
    collectibles,
    tasks,
    trophies: [],
    eggs: [],
    guides,
  };
}

function buildGTA6Bundle() {
  const gtaDir = path.join(refRoot, "GTA6");
  const data = runScriptInContext(
    [path.join(gtaDir, "guide-missions.js"), path.join(gtaDir, "guide-data.js")],
    [
      "gtaSources",
      "gtaChapters",
      "missionRows",
      "missionHints",
      "missionAlerts",
      "gtaAreas",
      "collectionCategories",
      "defaultCategories",
      "trophyGroups",
      "gtaTrophies",
      "relatedTrophies",
      "gtaPoints",
      "collectionGoals",
      "easterEggAvailability",
      "gtaEasterEggs",
    ]
  );

  const chapters = data.gtaChapters.map((chapter, index) => ({
    key: chapter.id,
    title: chapter.title,
    subtitle: chapter.place || "",
    summary: chapter.summary || "",
    kind: "main",
    sideAfterKey: "",
    sideReq: "",
    defer: false,
    unlockNextOn: "",
    mapAreaKey: chapter.map || "",
    sourceUrl: chapter.source || "",
    areaKeys: chapter.map ? [chapter.map] : [],
    checkpoint: chapter.checkpoint
      ? {
          title: chapter.checkpoint[0],
          detail: chapter.checkpoint[1],
          sourceUrl: chapter.checkpoint[2] || "",
        }
      : null,
    sortOrder: index,
  }));

  const tasks = [];
  let taskSort = 0;
  for (const chapter of data.gtaChapters) {
    const rows = data.missionRows[chapter.id] || [];
    for (const [id, title, introduction, limited] of rows) {
      const hintPair = data.missionHints[id];
      const alert = data.missionAlerts[id];
      const trophyNums = data.relatedTrophies[id] || [];
      const rulePayload = {};
      if (alert) {
        rulePayload.preCheckAlert = alert;
      }
      if (trophyNums.length > 0) {
        rulePayload.relatedTrophyKeys = trophyNums.map((n) => `trophy-${n}`);
      }
      tasks.push({
        key: id,
        chapterKey: chapter.id,
        areaKey: chapter.map || "",
        taskType: id.startsWith("m") ? "story" : "side",
        title,
        introduction: introduction || "",
        hint: Array.isArray(hintPair) ? hintPair[0] : "",
        sourceUrl: Array.isArray(hintPair) ? hintPair[1] || "" : "",
        isMissable: Boolean(limited),
        rulePayload,
        sortOrder: taskSort++,
      });
    }
  }

  const areas = data.gtaAreas.map((area, index) => ({
    key: area.id,
    title: area.title,
    englishTitle: area.english || "",
    summary: area.summary || "",
    firstChapterKey: "",
    age: "",
    req: "",
    childReq: "",
    adultReq: "",
    revealReq: "",
    sortOrder: index,
  }));

  const linkedTrophyByCategory = {
    reading: "trophy-14",
    meditation: "trophy-28",
    exploration: "trophy-46",
  };

  const categories = Object.entries(data.collectionCategories).map(([key, cfg], index) => ({
    key,
    title: cfg.title,
    mode: "point_check",
    targetCount: 0,
    maxCount: 0,
    defaultVisible: Boolean(cfg.relevant),
    relevant: Boolean(cfg.relevant),
    parentCategoryKey: "",
    linkedTrophyKey: linkedTrophyByCategory[key] || "",
    sortOrder: index,
  }));

  // 追加 100% 完成度手动计数指标类别
  let goalSort = categories.length;
  for (const [key, title, target, total, parentCategory] of data.collectionGoals) {
    categories.push({
      key: `goal:${key}`,
      title,
      mode: "manual_counter",
      targetCount: target,
      maxCount: total,
      defaultVisible: true,
      relevant: true,
      parentCategoryKey: parentCategory,
      linkedTrophyKey: "trophy-14",
      sortOrder: goalSort++,
    });
  }

  const collectibles = data.gtaPoints.map((point, index) => ({
    key: point.id,
    categoryKey: point.category,
    areaKey: point.area || "",
    chapterKey: point.chapter || "",
    title: point.title,
    englishTitle: point.english || "",
    typeLabel: point.type || "",
    hint: point.hint || "",
    age: "",
    period: "",
    req: "",
    childReq: "",
    adultReq: "",
    abilityKey: "",
    isMissable: Boolean(point.limited),
    sourceUrl: point.source || "",
    sortOrder: index,
  }));

  const trophies = data.gtaTrophies.map((trophy, index) => ({
    key: trophy.id,
    number: Number(trophy.id.replace("trophy-", "")) || index + 1,
    title: trophy.title,
    groupKey: trophy.group,
    groupLabel: trophy.type,
    hint: trophy.hint || "",
    isHidden: Boolean(trophy.hidden),
    sourceUrl: trophy.source || "",
    sortOrder: index,
  }));

  const eggs = data.gtaEasterEggs.map((egg, index) => ({
    key: egg.id,
    progressKey: egg.progressId || egg.id,
    chapterKey: egg.chapter || "",
    title: egg.title,
    region: egg.region || "",
    status: egg.status || "unknown",
    introduction: egg.introduction || "",
    reward: egg.reward || "",
    deadline: egg.deadline || "",
    trigger: egg.trigger || "",
    deadlines: egg.deadlines || [],
    trophyKeys: (egg.trophies || []).map((n) => `trophy-${n}`),
    sources: (egg.sources || []).map(([url, label]) => ({ url, label })),
    sortOrder: index,
  }));

  const guides = [
    {
      key: "gta6-platinum-roadmap",
      section: "roadmap",
      title: "白金路线指引",
      content: [
        "1. 剧情途中：在前三章转场前留手动档，先读住处和旅馆的限时读物。沿路用手机扫描不同载具和地点。",
        "2. 推进支线：「咖啡小憩」后可带搭档做冥想和双人奖杯。跟进肯顿、安迪、比利、兰迪等任务线。",
        "3. 通关补完：打开游戏「进度 > 统计 > 100%完成度」逐项核对。读物与换书点合计 30 项，收藏卡 15 套，冥想 15 次，挑战 70 项。",
        "备注：个别读物的备用地点资料仍不一致，优先使用转场前的位置。首章阳台冥想可错过，后续另有教学，户外点仍可做。",
      ].join("\n"),
      links: [{ label: "100% 完成度攻略（英文）", url: data.gtaSources.completion }],
      sortOrder: 0,
    },
    {
      key: "gta6-sources",
      section: "sources",
      title: "攻略与资料来源",
      content:
        "部分读物和地点采用中文暂译，条目下保留原名供对照。当前为原样平移版本，后续可在管理员后台持续补充缺失点位与中后期提示。",
      links: [
        { label: "游戏官方网站", url: data.gtaSources.official },
        { label: "游民星空 GTA 6 攻略专区", url: data.gtaSources.chinese },
        { label: "中文图文流程", url: data.gtaSources.roadbook },
        { label: "游民星空中文互动地图", url: data.gtaSources.map },
        { label: "游民星空白金攻略", url: data.gtaSources.trophyChinese },
        { label: "简体中文奖杯名称", url: data.gtaSources.trophyNames },
        { label: "任务流程参考（英文）", url: data.gtaSources.walkthrough },
        { label: "100% 完成度与收集（英文）", url: data.gtaSources.completion },
        { label: "奖杯达成参考（英文）", url: data.gtaSources.trophies },
      ],
      sortOrder: 1,
    },
  ];

  return {
    game: {
      slug: "gta6",
      title: "侠盗猎车手 6（GTA VI）",
      subtitle: "雷奥奈达游玩手册",
      description: "收录序幕至终章主支线任务、易错过节点防漏提醒、55 项白金奖杯、限时彩蛋与 100% 完成度计数。",
      platforms: "PS5 / Xbox Series X|S",
      coverUrl: "",
      status: "published",
      sortOrder: 20,
      themeConfig: {
        primaryColor: "#ff9eb5",
        secondaryColor: "#8de4d2",
        bgColor: "#151121",
        panelColor: "#201a30",
        raisedColor: "#2a223d",
        borderColor: "#47395c",
        heroGradient: "linear-gradient(108deg, #281b39 12%, #402641 60%, #633b54 100%)",
        motif: "vice-sunset",
        glowA: "rgba(245, 121, 159, 0.25)",
        glowB: "rgba(141, 228, 210, 0.16)",
        badgeSvg: "",
        interactiveMapUrl: data.gtaSources.map,
      },
      modulesConfig: {
        route: true,
        tasks: true,
        collections: true,
        trophies: true,
        eggs: true,
        gear: false,
        guides: true,
      },
      stateAxes: [],
      ruleMeta: {
        engine: "standard",
        legacyFormat: "gta6",
        defaultProgress: {
          currentChapter: "prologue",
          passedChapters: [],
          checkedTasks: {},
          checkedCollectibles: {},
          checkedTrophies: {},
          checkedEggs: {},
          manualCounts: {},
          preferences: {
            visibleCategories: data.defaultCategories,
            showHiddenTrophies: false,
          },
        },
        trophyGroups: data.trophyGroups,
        eggStatusLabels: data.easterEggAvailability,
      },
    },
    chapters,
    areas,
    capabilities: [],
    categories,
    collectibles,
    tasks,
    trophies,
    eggs,
    guides,
  };
}

const zeldaBundle = buildZeldaBundle();
const gta6Bundle = buildGTA6Bundle();

fs.writeFileSync(path.join(outDir, "zelda-oot.json"), JSON.stringify(zeldaBundle, null, 2) + "\n", "utf8");
fs.writeFileSync(path.join(outDir, "gta6.json"), JSON.stringify(gta6Bundle, null, 2) + "\n", "utf8");

console.log(
  `已生成种子包：\n` +
    `- zelda-oot.json: ${zeldaBundle.chapters.length} 阶段, ${zeldaBundle.areas.length} 地区, ${zeldaBundle.tasks.length} 任务, ${zeldaBundle.collectibles.length} 收集, ${zeldaBundle.capabilities.length} 道具条件\n` +
    `- gta6.json: ${gta6Bundle.chapters.length} 章节, ${gta6Bundle.areas.length} 地区, ${gta6Bundle.tasks.length} 任务, ${gta6Bundle.collectibles.length} 点位, ${gta6Bundle.trophies.length} 奖杯, ${gta6Bundle.eggs.length} 彩蛋`
);
