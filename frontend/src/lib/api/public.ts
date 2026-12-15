import type { GameBundle, GameSummary, ModulesConfig, SiteConfig } from "@/types/game";
import { alovaInstance } from "./client";

const DEFAULT_MODULES: ModulesConfig = {
  route: true,
  tasks: true,
  collections: false,
  trophies: false,
  eggs: false,
  gear: false,
  guides: true,
};

export function normalizeGameBundle(raw: unknown): GameBundle {
  const safe = (raw && typeof raw === "object" ? raw : {}) as Partial<GameBundle>;
  const game = safe.game || { slug: "", title: "" };
  return {
    game: {
      ...game,
      themeConfig: { ...game.themeConfig },
      modulesConfig: { ...DEFAULT_MODULES, ...game.modulesConfig },
      stateAxes: Array.isArray(game.stateAxes) ? game.stateAxes : [],
      ruleMeta: game.ruleMeta && typeof game.ruleMeta === "object" ? game.ruleMeta : {},
    },
    chapters: Array.isArray(safe.chapters) ? safe.chapters : [],
    areas: Array.isArray(safe.areas) ? safe.areas : [],
    capabilities: Array.isArray(safe.capabilities) ? safe.capabilities : [],
    categories: Array.isArray(safe.categories) ? safe.categories : [],
    collectibles: Array.isArray(safe.collectibles) ? safe.collectibles : [],
    tasks: Array.isArray(safe.tasks) ? safe.tasks : [],
    trophies: Array.isArray(safe.trophies) ? safe.trophies : [],
    eggs: Array.isArray(safe.eggs) ? safe.eggs : [],
    guides: Array.isArray(safe.guides) ? safe.guides : [],
  };
}

export const fetchSiteConfig = () => alovaInstance.Get<SiteConfig>("/public/site-config");

export const fetchPublicGames = (includeDrafts = false) =>
  alovaInstance.Get<{ games: GameSummary[] }>("/public/games", {
    params: includeDrafts ? { includeDrafts: true } : undefined,
  });

export const fetchGameBundle = (slug: string) =>
  alovaInstance.Get<GameBundle>(`/public/games/${encodeURIComponent(slug)}/bundle`, {
    transform: (data: unknown) => normalizeGameBundle(data),
  });
