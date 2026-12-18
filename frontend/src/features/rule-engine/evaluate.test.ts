import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { GameBundle } from "@/types/game";
import { createDefaultProgress } from "@/features/progress/types";
import {
  applyCollectibleToggle,
  applyCollectibleToggleWithSync,
  applyEggToggleWithSync,
  applyTaskToggle,
  applyTaskToggleWithSync,
  applyTrophyToggleWithSync,
  createRuleEvaluator,
} from "./evaluate";
import {
  getCollectibleTypeMeta,
  getSpoilerContext,
  getTaskLinkedItems,
  resolveLinkedProgressItem,
} from "./spoiler";

const zeldaBundle = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../../../backend/internal/seed/data/zelda-oot.json"), "utf8")
) as GameBundle;

describe("塞尔达传说：时之笛条件规则引擎", () => {
  it("初始进度应隐藏未到达阶段并正确计算区域可收集条目", () => {
    const progress = createDefaultProgress(zeldaBundle);
    const ev = createRuleEvaluator(zeldaBundle, progress);

    expect(ev.isOcarina).toBe(true);
    expect(ev.chapterReached("forest")).toBe(true);
    expect(ev.chapterReached("castle")).toBe(true);
    expect(ev.chapterReached("fire")).toBe(false);

    const townArea = zeldaBundle.areas.find((a) => a.key === "town")!;
    const townStats = ev.areaProgress(townArea);
    expect(townStats.total).toBeGreaterThan(0);
    expect(townStats.ready.some((e) => e.key === "skulls-6")).toBe(true);
  });

  it("勾选任务与能力应联动更新时期、道具条件与区域可收集数", () => {
    let progress = createDefaultProgress(zeldaBundle);
    const time5Task = zeldaBundle.tasks.find((t) => t.key === "time-5")!;
    expect(time5Task).toBeDefined();

    progress = applyTaskToggle(zeldaBundle, progress, time5Task, true);
    expect(progress.stateAxes.form).toBe("a");

    const evAdult = createRuleEvaluator(zeldaBundle, progress);
    expect(evAdult.known("adultStart")).toBe(true);
    expect(evAdult.known("timeSong")).toBe(true);

    const bottleEntry = zeldaBundle.collectibles.find((c) => c.key === "bottles-1")!;
    progress = applyCollectibleToggle(zeldaBundle, progress, bottleEntry, true);
    const evWithBottle = createRuleEvaluator(zeldaBundle, progress);
    expect(evWithBottle.known("bottle")).toBe(true);
    expect(evWithBottle.gearImplied("bottle")).toBe(true);
  });

  it("黄金骷髅蜘蛛与大魄数量阈值条件 skull10/poe10 应正确求值", () => {
    const progress = createDefaultProgress(zeldaBundle);
    for (let i = 1; i <= 10; i++) {
      progress.checkedCollectibles[`skulls-${i}`] = true;
    }
    const ev = createRuleEvaluator(zeldaBundle, progress);
    expect(ev.collectedCount("skulls")).toBe(10);
    expect(ev.reqOK("skull10")).toBe(true);
    expect(ev.reqOK("skull20")).toBe(false);
  });
});

const gtaBundle = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../../../backend/internal/seed/data/gta6.json"), "utf8")
) as GameBundle;

describe("GTA6 跨模块统一联动", () => {
  it("勾选主线任务自动点亮必得奖杯，取消后回退", () => {
    let progress = createDefaultProgress(gtaBundle);
    const m002 = gtaBundle.tasks.find((t) => t.key === "m002")!;
    const res = applyTaskToggleWithSync(gtaBundle, progress, m002, true);
    progress = res.nextState;
    expect(progress.checkedTrophies["trophy-2"]).toBe(true);
    expect(res.summary.unlockedTrophyTitles.length).toBe(1);

    progress = applyTaskToggleWithSync(gtaBundle, progress, m002, false).nextState;
    expect(progress.checkedTrophies["trophy-2"]).toBeUndefined();
  });

  it("勾选任务联动限时彩蛋与对应收集物", () => {
    const m021 = gtaBundle.tasks.find((t) => t.key === "m021")!;
    const next = applyTaskToggleWithSync(gtaBundle, createDefaultProgress(gtaBundle), m021, true).nextState;
    expect(next.checkedCollectibles["p-donnie-revolver"]).toBe(true);
    expect(next.checkedCollectibles["p-donnie-glasses"]).toBe(true);
    expect(next.checkedEggs["p-donnie-revolver"]).toBe(true);
  });

  it("保龄球馆支线与 3 件物品齐全后自动解锁「去打保龄吧」", () => {
    let progress = createDefaultProgress(gtaBundle);
    const task = gtaBundle.tasks.find((t) => t.key === "s2-05")!;
    progress = applyTaskToggleWithSync(gtaBundle, progress, task, true).nextState;
    expect(progress.checkedTrophies["trophy-46"]).toBe(true);

    const watch = gtaBundle.collectibles.find((c) => c.key === "p-bowling-watch")!;
    progress = applyCollectibleToggleWithSync(gtaBundle, progress, watch, false).nextState;
    expect(progress.checkedTrophies["trophy-46"]).toBeUndefined();
  });

  it("彩蛋与陌生人线双向同步，8 条陌生人线自动解锁「陌生人和怪胎」", () => {
    let progress = createDefaultProgress(gtaBundle);
    progress = applyEggToggleWithSync(gtaBundle, progress, "egg-skunk-ape", true).nextState;
    expect(progress.checkedTasks["stranger-kirk"]).toBe(true);

    const strangers = gtaBundle.tasks.filter((t) => t.rulePayload?.strangerGroup === "trophy-25");
    expect(strangers.length).toBe(8);
    for (const t of strangers) {
      progress = applyTaskToggleWithSync(gtaBundle, progress, t, true).nextState;
    }
    expect(progress.checkedTrophies["trophy-25"]).toBe(true);
    expect(progress.checkedEggs["egg-missing-tourists"]).toBe(true);

    // 角色线不计入陌生人奖杯
    const characters = gtaBundle.tasks.filter((t) => t.rulePayload?.strangerGroup === "character");
    expect(characters.length).toBe(6);
  });

  it("手动勾选奖杯反向同步唯一必得任务", () => {
    const next = applyTrophyToggleWithSync(gtaBundle, createDefaultProgress(gtaBundle), "trophy-9", true).nextState;
    expect(next.checkedTasks["m073"]).toBe(true);
  });

  it("勾选读物自动累加 100% 读物计数且不覆盖更高的手动值", () => {
    let progress = createDefaultProgress(gtaBundle);
    const book = gtaBundle.collectibles.find((c) => c.key === "p-ashes")!;
    progress = applyCollectibleToggleWithSync(gtaBundle, progress, book, true).nextState;
    expect(progress.manualCounts["books"]).toBe(1);

    progress = { ...progress, manualCounts: { ...progress.manualCounts, books: 20 } };
    const book2 = gtaBundle.collectibles.find((c) => c.key === "p-orca")!;
    progress = applyCollectibleToggleWithSync(gtaBundle, progress, book2, true).nextState;
    expect(progress.manualCounts["books"]).toBe(21);
  });

  it("默认开启防剧透模式并在完成当前章主线后自动解锁下一章", () => {
    let progress = createDefaultProgress(gtaBundle);
    expect(progress.preferences.spoilerFree).toBe(true);

    const ctx0 = getSpoilerContext(gtaBundle, progress);
    expect(ctx0.enabled).toBe(true);
    expect(ctx0.isChapterSpoilerLocked("prologue")).toBe(false);
    expect(ctx0.isChapterSpoilerLocked("c1")).toBe(true);
    expect(ctx0.isChapterSpoilerLocked("c5")).toBe(true);

    // 勾选序幕全部主线后自动解锁第 1 章
    const m001 = gtaBundle.tasks.find((t) => t.key === "m001")!;
    progress = applyTaskToggleWithSync(gtaBundle, progress, m001, true).nextState;
    const ctx1 = getSpoilerContext(gtaBundle, progress);
    expect(ctx1.isChapterSpoilerLocked("c1")).toBe(false);
    expect(ctx1.isChapterSpoilerLocked("c2")).toBe(true);

    // 关闭防剧透后全部章节可见
    const ctxOff = getSpoilerContext(gtaBundle, {
      ...progress,
      preferences: { ...progress.preferences, spoilerFree: false },
    });
    expect(ctxOff.isChapterSpoilerLocked("c5")).toBe(false);
  });

  it("收集品应有明确类型标记，关联条目可统一解析且不可逆节点元数据完整", () => {
    const progress = createDefaultProgress(gtaBundle);
    const cigar = gtaBundle.collectibles.find((c) => c.key === "p-masiso")!;
    expect(getCollectibleTypeMeta(gtaBundle, cigar).label).toContain("道具");

    const m006 = gtaBundle.tasks.find((t) => t.key === "m006")!;
    const linked = getTaskLinkedItems(gtaBundle, progress, m006);
    expect(linked.some((i) => i.key === "p-masiso" && i.kind === "collectible")).toBe(true);

    const resolved = resolveLinkedProgressItem(gtaBundle, progress, "p-masiso");
    expect(resolved?.title).toBe("马西索雪茄");
    expect(resolved?.checked).toBe(false);

    // 不可逆转场节点检查
    const m023 = gtaBundle.tasks.find((t) => t.key === "m023")!;
    expect(m023.rulePayload?.isIrreversible).toBe(true);
    expect(m023.rulePayload?.irreversibleNote).toBeTruthy();
    const m108 = gtaBundle.tasks.find((t) => t.key === "m108")!;
    expect(m108.rulePayload?.isIrreversible).toBe(true);
  });

  it("当 progress 尚未水合（空对象或缺少 checkedTasks）时，taskDone 与任务联动不会崩溃", () => {
    const emptyProgress = {} as unknown as ReturnType<typeof createDefaultProgress>;
    const ev = createRuleEvaluator(gtaBundle, emptyProgress);
    const m001 = gtaBundle.tasks.find((t) => t.key === "m001")!;
    expect(ev.taskDone(m001)).toBe(false);
    expect(ev.taskVisible(m001)).toBe(true);

    const toggled = applyTaskToggleWithSync(gtaBundle, emptyProgress, m001, true);
    expect(toggled.nextState.checkedTasks.m001).toBe(true);
  });
});
