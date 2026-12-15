import { create } from "zustand";
import type { ThemeConfig } from "@/types/game";

export interface ResolvedGameTheme {
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
  bgColorBottom: string;
  panelColor: string;
  raisedColor: string;
  borderColor: string;
  accentFg: string;
  mutedColor: string;
  heroGradient: string;
  motif: "triforce" | "vice-sunset" | "default";
  glowA: string;
  glowB: string;
  scrollbarThumb: string;
  scrollbarThumbHover: string;
  badgeSvg?: string;
  interactiveMapUrl?: string;
}

export const DEFAULT_GAME_THEME: ResolvedGameTheme = {
  primaryColor: "#38bdf8",
  secondaryColor: "#a855f7",
  bgColor: "#090f1d",
  bgColorBottom: "#060a14",
  panelColor: "#111a2e",
  raisedColor: "#18243d",
  borderColor: "rgba(148, 163, 184, 0.22)",
  accentFg: "#07111f",
  mutedColor: "#94a3b8",
  heroGradient: "linear-gradient(125deg, #101b33 0%, #16223e 56%, #1d1e3b 100%)",
  motif: "default",
  glowA: "rgba(20, 184, 166, 0.18)",
  glowB: "rgba(168, 85, 247, 0.16)",
  scrollbarThumb: "rgba(148, 163, 184, 0.24)",
  scrollbarThumbHover: "rgba(56, 189, 248, 0.55)",
};

export const BUILTIN_THEME_PRESETS: Record<string, ResolvedGameTheme> = {
  // 海拉鲁林间翠金（还原原版塞尔达攻略手册质感）
  "zelda-oot": {
    primaryColor: "#e1c38a",
    secondaryColor: "#86c993",
    bgColor: "#101c1a",
    bgColorBottom: "#0a1311",
    panelColor: "#172723",
    raisedColor: "#1e322c",
    borderColor: "#374b40",
    accentFg: "#101c1a",
    mutedColor: "#a7bab0",
    heroGradient: "linear-gradient(124deg, #12241f 0%, #1b342b 58%, #2a3c2f 100%)",
    motif: "triforce",
    glowA: "rgba(56, 156, 110, 0.24)",
    glowB: "rgba(225, 195, 138, 0.16)",
    scrollbarThumb: "rgba(134, 201, 147, 0.26)",
    scrollbarThumbHover: "rgba(225, 195, 138, 0.58)",
  },
  // 罪恶城暮色霓虹（还原原版 GTA 6 手册落日紫红质感）
  gta6: {
    primaryColor: "#ff9eb5",
    secondaryColor: "#8de4d2",
    bgColor: "#151121",
    bgColorBottom: "#0e0b18",
    panelColor: "#201a30",
    raisedColor: "#2a223d",
    borderColor: "#47395c",
    accentFg: "#26142c",
    mutedColor: "#c4b6d1",
    heroGradient: "linear-gradient(108deg, #281b39 12%, #402641 60%, #633b54 100%)",
    motif: "vice-sunset",
    glowA: "rgba(245, 121, 159, 0.25)",
    glowB: "rgba(141, 228, 210, 0.16)",
    scrollbarThumb: "rgba(196, 182, 209, 0.26)",
    scrollbarThumbHover: "rgba(255, 158, 181, 0.58)",
  },
};

function normalizeMotif(motif?: string, fallback: ResolvedGameTheme["motif"] = "default"): ResolvedGameTheme["motif"] {
  if (motif === "triforce" || motif === "vice-sunset" || motif === "default") {
    return motif;
  }
  return fallback;
}

/**
 * 解析游戏专属视觉色板：
 * 1. 若为内置经典游戏且旧库记录尚无 bgColor/motif，自动升级为完整原生主题色板；
 * 2. 若为管理后台新建的自定义游戏且未显式配置面板底色，自动基于主副色用 color-mix 推导整套同色系暗色面板。
 */
export function resolveGameTheme(theme?: ThemeConfig | null, slug?: string): ResolvedGameTheme {
  const builtin = slug ? BUILTIN_THEME_PRESETS[slug] : undefined;
  const hasExplicitRichPalette = Boolean(theme?.bgColor && theme?.panelColor && theme?.motif);

  if (builtin && !hasExplicitRichPalette) {
    return {
      ...builtin,
      badgeSvg: theme?.badgeSvg || builtin.badgeSvg,
      interactiveMapUrl: theme?.interactiveMapUrl || builtin.interactiveMapUrl,
    };
  }

  const base = builtin || DEFAULT_GAME_THEME;
  const primaryColor = theme?.primaryColor || base.primaryColor;
  const secondaryColor = theme?.secondaryColor || base.secondaryColor;

  const hasCustomAccents = !builtin && Boolean(theme?.primaryColor || theme?.secondaryColor);
  const bgColor =
    theme?.bgColor ||
    (hasCustomAccents ? `color-mix(in srgb, ${primaryColor} 7%, #090e1a)` : base.bgColor);
  const bgColorBottom = hasCustomAccents
    ? `color-mix(in srgb, ${secondaryColor} 5%, #060911)`
    : base.bgColorBottom;
  const panelColor =
    theme?.panelColor ||
    (hasCustomAccents ? `color-mix(in srgb, ${primaryColor} 10%, #101829)` : base.panelColor);
  const raisedColor =
    theme?.raisedColor ||
    (hasCustomAccents ? `color-mix(in srgb, ${primaryColor} 14%, #162138)` : base.raisedColor);
  const borderColor =
    theme?.borderColor ||
    (hasCustomAccents ? `color-mix(in srgb, ${primaryColor} 28%, rgba(255,255,255,0.12))` : base.borderColor);
  const heroGradient =
    theme?.heroGradient ||
    (hasCustomAccents
      ? `linear-gradient(120deg, color-mix(in srgb, ${primaryColor} 18%, #101829) 0%, color-mix(in srgb, ${secondaryColor} 22%, #131b2e) 100%)`
      : base.heroGradient);

  return {
    primaryColor,
    secondaryColor,
    bgColor,
    bgColorBottom,
    panelColor,
    raisedColor,
    borderColor,
    accentFg: base.accentFg,
    mutedColor: base.mutedColor,
    heroGradient,
    motif: normalizeMotif(theme?.motif, base.motif),
    glowA: theme?.glowA || base.glowA,
    glowB: theme?.glowB || base.glowB,
    scrollbarThumb: base.scrollbarThumb,
    scrollbarThumbHover: base.scrollbarThumbHover,
    badgeSvg: theme?.badgeSvg,
    interactiveMapUrl: theme?.interactiveMapUrl,
  };
}

interface ThemeState {
  current: ResolvedGameTheme;
  applyGameTheme: (theme?: ThemeConfig | null, slug?: string) => void;
  resetTheme: () => void;
}

function writeCssVars(resolved: ResolvedGameTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement.style;
  root.setProperty("--qg-primary", resolved.primaryColor);
  root.setProperty("--qg-secondary", resolved.secondaryColor);
  root.setProperty("--qg-bg", resolved.bgColor);
  root.setProperty("--qg-bg-bottom", resolved.bgColorBottom);
  root.setProperty("--qg-panel", resolved.panelColor);
  root.setProperty("--qg-raised", resolved.raisedColor);
  root.setProperty("--qg-border", resolved.borderColor);
  root.setProperty("--qg-accent-fg", resolved.accentFg);
  root.setProperty("--qg-muted", resolved.mutedColor);
  root.setProperty("--qg-glow-a", resolved.glowA);
  root.setProperty("--qg-glow-b", resolved.glowB);
  root.setProperty("--qg-hero-bg", resolved.heroGradient);
  root.setProperty("--qg-scrollbar-thumb", resolved.scrollbarThumb);
  root.setProperty("--qg-scrollbar-thumb-hover", resolved.scrollbarThumbHover);
}

export const useThemeStore = create<ThemeState>((set) => ({
  current: DEFAULT_GAME_THEME,
  applyGameTheme(theme, slug) {
    const resolved = resolveGameTheme(theme, slug);
    writeCssVars(resolved);
    set({ current: resolved });
  },
  resetTheme() {
    writeCssVars(DEFAULT_GAME_THEME);
    set({ current: DEFAULT_GAME_THEME });
  },
}));
