import type {
  AdminSiteSettings,
  GameBundle,
  GameMetaBundle,
  GameSummary,
  UserInfo,
} from "@/types/game";
import { alovaInstance } from "./client";
import { normalizeGameBundle } from "./public";

export type ResourceKind =
  | "chapters"
  | "areas"
  | "capabilities"
  | "categories"
  | "collectibles"
  | "tasks"
  | "trophies"
  | "eggs"
  | "guides";

export const fetchAdminSettings = () => alovaInstance.Get<AdminSiteSettings>("/admin/settings");

export const updateAdminSettings = (payload: AdminSiteSettings) =>
  alovaInstance.Put<AdminSiteSettings>("/admin/settings", payload);

export const fetchAdminUsers = () => alovaInstance.Get<{ users: UserInfo[] }>("/admin/users");

export const updateAdminUser = (
  id: string,
  payload: { role?: string; status?: string; displayName?: string }
) => alovaInstance.Patch<UserInfo>(`/admin/users/${encodeURIComponent(id)}`, payload);

export const fetchAdminGames = () => alovaInstance.Get<{ games: GameSummary[] }>("/admin/games");

export const createAdminGame = (payload: GameMetaBundle) =>
  alovaInstance.Post<GameSummary>("/admin/games", payload);

export const updateAdminGame = (id: string, payload: GameMetaBundle) =>
  alovaInstance.Put<GameSummary>(`/admin/games/${encodeURIComponent(id)}`, payload);

export const deleteAdminGame = (id: string) =>
  alovaInstance.Delete<{ message: string }>(`/admin/games/${encodeURIComponent(id)}`);

export const exportAdminGameBundle = (id: string) =>
  alovaInstance.Get<GameBundle>(`/admin/games/${encodeURIComponent(id)}/bundle`, {
    transform: (data: unknown) => normalizeGameBundle(data),
  });

export const importAdminGameBundle = (bundle: GameBundle, overwrite: boolean) =>
  alovaInstance.Post<{ game: GameSummary; message: string }>("/admin/games/import-bundle", {
    overwrite,
    bundle,
  });

export const syncAdminGameSeed = (id: string) =>
  alovaInstance.Post<{ game: GameSummary; message: string }>(
    `/admin/games/${encodeURIComponent(id)}/sync-seed`
  );

export const createGameResource = (gameId: string, resource: ResourceKind, payload: Record<string, unknown>) =>
  alovaInstance.Post<Record<string, unknown>>(
    `/admin/games/${encodeURIComponent(gameId)}/${resource}`,
    payload
  );

export const updateGameResource = (
  gameId: string,
  resource: ResourceKind,
  itemId: string,
  payload: Record<string, unknown>
) =>
  alovaInstance.Put<Record<string, unknown>>(
    `/admin/games/${encodeURIComponent(gameId)}/${resource}/${encodeURIComponent(itemId)}`,
    payload
  );

export const deleteGameResource = (gameId: string, resource: ResourceKind, itemId: string) =>
  alovaInstance.Delete<{ message: string }>(
    `/admin/games/${encodeURIComponent(gameId)}/${resource}/${encodeURIComponent(itemId)}`
  );
