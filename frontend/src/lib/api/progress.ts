import { alovaInstance } from "./client";

export interface GameProgressOverviewItem {
  gameSlug: string;
  slotId: string;
  slotName: string;
  tasksDone: number;
  tasksTotal: number;
  collectiblesDone: number;
  collectiblesTotal: number;
  trophiesDone: number;
  trophiesTotal: number;
  eggsDone: number;
  eggsTotal: number;
}

export interface SaveSlotDTO {
  id: string;
  gameId: string;
  gameSlug: string;
  slotName: string;
  isActive: boolean;
  revision: number;
  progress: Record<string, unknown>;
  notes: Record<string, string>;
  updatedAt: string;
}

export const fetchProgressOverview = () =>
  alovaInstance.Get<{ items: GameProgressOverviewItem[] }>("/progress/overview");

export const fetchGameSlots = (slug: string) =>
  alovaInstance.Get<{ slots: SaveSlotDTO[] }>(`/progress/${encodeURIComponent(slug)}/slots`);

export const createGameSlot = (
  slug: string,
  payload: {
    slotName: string;
    setActive: boolean;
    progress?: Record<string, unknown>;
    notes?: Record<string, string>;
  }
) => alovaInstance.Post<SaveSlotDTO>(`/progress/${encodeURIComponent(slug)}/slots`, payload);

export const updateGameSlotMeta = (
  slug: string,
  slotId: string,
  payload: { slotName?: string; isActive?: boolean }
) =>
  alovaInstance.Patch<SaveSlotDTO>(
    `/progress/${encodeURIComponent(slug)}/slots/${encodeURIComponent(slotId)}`,
    payload
  );

export const deleteGameSlot = (slug: string, slotId: string) =>
  alovaInstance.Delete<{ message: string }>(
    `/progress/${encodeURIComponent(slug)}/slots/${encodeURIComponent(slotId)}`
  );

export const saveGameSlotState = (
  slug: string,
  slotId: string,
  payload: {
    revision: number;
    progress: Record<string, unknown>;
    notes: Record<string, string>;
  }
) =>
  alovaInstance.Put<SaveSlotDTO>(
    `/progress/${encodeURIComponent(slug)}/slots/${encodeURIComponent(slotId)}/state`,
    payload
  );
