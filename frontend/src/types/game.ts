export type GameStatus = "draft" | "published" | "hidden";

export interface ThemeConfig {
  primaryColor?: string;
  secondaryColor?: string;
  bgColor?: string;
  panelColor?: string;
  raisedColor?: string;
  borderColor?: string;
  heroGradient?: string;
  motif?: "triforce" | "vice-sunset" | "default" | string;
  glowA?: string;
  glowB?: string;
  badgeSvg?: string;
  interactiveMapUrl?: string;
}

export interface ModulesConfig {
  route: boolean;
  tasks: boolean;
  collections: boolean;
  trophies: boolean;
  eggs: boolean;
  gear: boolean;
  guides: boolean;
}

export interface StateAxisOption {
  value: string;
  label: string;
}

export interface StateAxisConfig {
  key: string;
  label: string;
  unlockCapability?: string;
  defaultValue?: string;
  options?: StateAxisOption[];
}

export interface GameResourceCounts {
  chapters: number;
  tasks: number;
  collectibles: number;
  trophies: number;
  eggs: number;
}

export interface GameSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  platforms: string;
  coverUrl: string;
  status: GameStatus;
  sortOrder: number;
  themeConfig: ThemeConfig;
  modulesConfig: ModulesConfig;
  stateAxes: StateAxisConfig[];
  contentVersion: number;
  seedVersion?: number;
  hasBuiltInSeed?: boolean;
  builtInSeedVersion?: number;
  hasSeedUpdate?: boolean;
  counts: GameResourceCounts;
}

export interface ChapterCheckpoint {
  title: string;
  detail: string;
  sourceUrl?: string;
}

export interface ChapterItem {
  id?: string;
  key: string;
  title: string;
  subtitle?: string;
  summary?: string;
  kind?: "main" | "side" | string;
  sideAfterKey?: string;
  sideReq?: string;
  defer?: boolean;
  unlockNextOn?: string;
  mapAreaKey?: string;
  sourceUrl?: string;
  areaKeys?: string[];
  checkpoint?: ChapterCheckpoint | null;
  sortOrder?: number;
}

export interface AreaItem {
  id?: string;
  key: string;
  title: string;
  englishTitle?: string;
  summary?: string;
  firstChapterKey?: string;
  age?: string;
  req?: string;
  childReq?: string;
  adultReq?: string;
  revealReq?: string;
  sortOrder?: number;
}

export interface CapabilityItem {
  id?: string;
  key: string;
  name: string;
  firstChapterKey?: string;
  category?: string;
  sortOrder?: number;
}

export interface CategoryItem {
  id?: string;
  key: string;
  title: string;
  mode?: "point_check" | "manual_counter" | string;
  targetCount?: number;
  maxCount?: number;
  defaultVisible?: boolean;
  relevant?: boolean;
  parentCategoryKey?: string;
  linkedTrophyKey?: string;
  sortOrder?: number;
}

export interface CollectibleItem {
  id?: string;
  key: string;
  categoryKey: string;
  areaKey?: string;
  chapterKey?: string;
  title?: string;
  englishTitle?: string;
  typeLabel?: string;
  hint?: string;
  age?: string;
  period?: string;
  req?: string;
  childReq?: string;
  adultReq?: string;
  abilityKey?: string;
  isMissable?: boolean;
  sourceUrl?: string;
  sortOrder?: number;
}

export interface TaskPreCheckAlert {
  label: string;
  detail: string;
  points?: string[];
  category?: string;
  cueOnly?: boolean;
  chapterEnd?: boolean;
}

export interface TaskRulePayload {
  age?: string;
  period?: string;
  req?: string;
  childReq?: string;
  adultReq?: string;
  collectionKey?: string;
  gearKey?: string;
  grants?: string[];
  completionEvidence?: string;
  reviewKinds?: string[];
  preCheckAlert?: TaskPreCheckAlert;
  relatedTrophyKeys?: string[];
  // GTA6 扩展联动字段：结局影响、不可逆节点、必得奖杯与跨模块关联
  affectsEnding?: boolean;
  endingNote?: string;
  isIrreversible?: boolean;
  irreversibleNote?: string;
  autoGrantTrophyKeys?: string[];
  linkedEggKeys?: string[];
  linkedCollectibleKeys?: string[];
  strangerGroup?: "character" | "trophy-25" | string;
}

export interface TaskItem {
  id?: string;
  key: string;
  chapterKey: string;
  areaKey?: string;
  taskType?: "story" | "side" | "stranger" | "recommended" | "collect" | string;
  title: string;
  introduction?: string;
  hint?: string;
  sourceUrl?: string;
  isMissable?: boolean;
  rulePayload?: TaskRulePayload;
  sortOrder?: number;
}

export interface TrophyItem {
  id?: string;
  key: string;
  number?: number;
  title: string;
  groupKey?: string;
  groupLabel?: string;
  hint?: string;
  isHidden?: boolean;
  sourceUrl?: string;
  sortOrder?: number;
}

export interface ExternalLink {
  label: string;
  url: string;
}

export interface EggItem {
  id?: string;
  key: string;
  progressKey?: string;
  chapterKey?: string;
  title: string;
  region?: string;
  status?: "limited" | "revisit" | "unknown" | string;
  introduction?: string;
  reward?: string;
  deadline?: string;
  trigger?: string;
  deadlines?: string[];
  trophyKeys?: string[];
  sources?: ExternalLink[];
  sortOrder?: number;
}

export interface GuideItem {
  id?: string;
  key: string;
  section?: "tips" | "sources" | "roadmap" | "custom" | string;
  title: string;
  content?: string;
  links?: ExternalLink[];
  sortOrder?: number;
}

export interface MilestoneConfig {
  count: number;
  categoryKey: string;
  title: string;
  checkKey: string;
}

export interface GameMetaBundle {
  id?: string;
  slug: string;
  title: string;
  subtitle?: string;
  description?: string;
  platforms?: string;
  coverUrl?: string;
  status?: GameStatus;
  sortOrder?: number;
  themeConfig?: ThemeConfig;
  modulesConfig?: ModulesConfig;
  stateAxes?: StateAxisConfig[];
  ruleMeta?: {
    seedVersion?: number;
    engine?: string;
    legacyFormat?: string;
    defaultProgress?: Record<string, unknown>;
    legacyStageOrder?: string[];
    milestones?: MilestoneConfig[];
    trophyGroups?: Record<string, string>;
    eggStatusLabels?: Record<string, string>;
    platinumTrophyKey?: string;
    strangerTrophy?: {
      trophyKey: string;
      requiredCount: number;
      characterNotice?: string;
    };
    categoryGoalLinks?: Record<
      string,
      {
        categoryKey: string;
        targetCount: number;
        trophyKey?: string;
      }
    >;
    bundleTrophyRules?: Array<{
      trophyKey: string;
      taskKeys?: string[];
      collectibleKeys?: string[];
      eggKeys?: string[];
    }>;
  };
  contentVersion?: number;
}

export interface GameBundle {
  game: GameMetaBundle;
  chapters: ChapterItem[];
  areas: AreaItem[];
  capabilities: CapabilityItem[];
  categories: CategoryItem[];
  collectibles: CollectibleItem[];
  tasks: TaskItem[];
  trophies: TrophyItem[];
  eggs: EggItem[];
  guides: GuideItem[];
}

export type CaptchaProvider = "builtin" | "turnstile" | "off";

export interface SiteConfig {
  siteTitle: string;
  siteNotice: string;
  allowRegistration: boolean;
  allowUserCustomInput?: boolean;
  captchaProvider?: CaptchaProvider;
  turnstileSiteKey?: string;
  appVersion?: string;
  icpNumber?: string;
  policeNumber?: string;
  footerText?: string;
}

export interface AdminSiteSettings extends SiteConfig {
  turnstileSecretKey?: string;
  turnstileSecretConfigured?: boolean;
}

export interface UserInfo {
  id: string;
  username: string;
  displayName: string;
  role: "user" | "admin" | string;
  status: "active" | "disabled" | string;
  createdAt: string;
  updatedAt: string;
}
