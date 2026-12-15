import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { GameBundle } from "@/types/game";
import { buildExportPackage, parseImportedProgress } from "./legacy-importer";

const zeldaBundle = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../../../backend/internal/seed/data/zelda-oot.json"), "utf8")
) as GameBundle;

const gtaBundle = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../../../backend/internal/seed/data/gta6.json"), "utf8")
) as GameBundle;

describe("旧版进度 JSON 无损兼容导入器", () => {
  it("应正确迁移旧版 v5 塞尔达 ocarina_progress.json", () => {
    const legacyZelda = {
      version: 5,
      checked: { "forest-0": true, "time-5": true },
      passed: ["forest", "castle", "time"],
      currentStage: "foresttemple",
      region: "sacred",
      visited: ["kokiri", "sacred"],
      form: "a",
      collected: { "skulls-1": true, "bottles-4": true },
      gear: { hook: true, ageTravel: true },
      revealed: { din: true },
      notes: { foresttemple: "记得用弓箭打画框" },
      showCollectionMarkers: true,
      showFairyThoughts: true,
    };

    const parsed = parseImportedProgress(legacyZelda, zeldaBundle);
    expect(parsed.format).toBe("legacy-ocarina");
    expect(parsed.progress.currentChapter).toBe("foresttemple");
    expect(parsed.progress.stateAxes.form).toBe("a");
    expect(parsed.progress.checkedCollectibles["bottles-4"]).toBe(true);
    expect(parsed.progress.capabilities.hook).toBe(true);
    expect(parsed.progress.preferences.showFairyThoughts).toBe(true);
    expect(parsed.notes.foresttemple).toBe("记得用弓箭打画框");
  });

  it("应正确迁移旧版 GTA6 gta6_progress.json 并还原到任务/收集/奖杯/彩蛋", () => {
    const legacyGTA = {
      version: 1,
      chapter: "c3",
      checked: {
        m001: true,
        "s1-01": true,
        "p-ashes": true,
        "p-donnie-revolver": true,
        "egg-vanessa-garage": true,
        "trophy-2": true,
      },
      notes: { c3: "海湾公寓读物已读" },
      counts: { stunts: 42, challenges: 15 },
      visibleCategories: ["reading", "meditation"],
    };

    const parsed = parseImportedProgress(legacyGTA, gtaBundle);
    expect(parsed.format).toBe("legacy-gta6");
    expect(parsed.progress.currentChapter).toBe("c3");
    expect(parsed.progress.checkedTasks["m001"]).toBe(true);
    expect(parsed.progress.checkedTasks["s1-01"]).toBe(true);
    expect(parsed.progress.checkedCollectibles["p-ashes"]).toBe(true);
    expect(parsed.progress.checkedCollectibles["p-donnie-revolver"]).toBe(true);
    expect(parsed.progress.checkedEggs["p-donnie-revolver"]).toBe(true);
    expect(parsed.progress.checkedEggs["egg-vanessa-garage"]).toBe(true);
    expect(parsed.progress.checkedTrophies["trophy-2"]).toBe(true);
    expect(parsed.progress.manualCounts.stunts).toBe(42);
    expect(parsed.notes.c3).toBe("海湾公寓读物已读");

    // 验证标准包导出后再导入幂等
    const exported = buildExportPackage("gta6", parsed.progress, parsed.notes);
    const reimported = parseImportedProgress(exported, gtaBundle);
    expect(reimported.format).toBe("questglass");
    expect(reimported.progress.checkedTasks).toEqual(parsed.progress.checkedTasks);
    expect(reimported.notes).toEqual(parsed.notes);
  });
});
