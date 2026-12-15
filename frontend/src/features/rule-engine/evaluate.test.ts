import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { GameBundle } from "@/types/game";
import { createDefaultProgress } from "@/features/progress/types";
import { applyCollectibleToggle, applyTaskToggle, createRuleEvaluator } from "./evaluate";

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
