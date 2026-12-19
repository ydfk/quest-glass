import fs from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GlassProvider } from "@/components/glass/glass-context";
import * as guestStorage from "@/features/progress/guest-storage";
import { createDefaultProgress } from "@/features/progress/types";
import { getLinkedImpact } from "@/features/rule-engine/linked-impact";
import * as publicApi from "@/lib/api/public";
import type { GameBundle } from "@/types/game";
import { GameWorkspacePage } from "./game-workspace-page";

const bundle = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../../../../backend/internal/seed/data/gta6.json"),
    "utf8"
  )
) as GameBundle;

async function openChapter(currentChapter = "c1", spoilerFree = false) {
  const progress = createDefaultProgress(bundle);
  progress.currentChapter = currentChapter;
  progress.preferences.spoilerFree = spoilerFree;
  vi.spyOn(guestStorage, "loadGuestSnapshot").mockReturnValue({ progress, updatedAt: "" });
  vi.spyOn(guestStorage, "saveGuestSnapshot").mockImplementation(() => {});
  vi.spyOn(publicApi, "fetchGameBundle").mockImplementation(
    () => Promise.resolve(bundle) as unknown as ReturnType<typeof publicApi.fetchGameBundle>
  );
  render(
    <GlassProvider>
      <MemoryRouter initialEntries={["/g/gta6"]}>
        <Routes>
          <Route path="/g/:slug" element={<GameWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    </GlassProvider>
  );
  await screen.findByRole("heading", {
    name: bundle.chapters.find((c) => c.key === currentChapter)!.title,
  });
}

function clickButton(name: RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function search(query: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: query } });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("攻略页交互", () => {
  it("切换章节、主题和搜索后从第一页开始，勾选进度不重置页码", async () => {
    await openChapter();
    clickButton(/下一页/);
    expect(screen.getByRole("button", { name: "第 2 页" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("checkbox", { name: /^风水/ }));
    expect(screen.getByText("风水")).toBeInTheDocument();
    clickButton(/支线与陌生人/);
    clickButton(/主线流程/);
    expect(screen.getByText("垂钓")).toBeInTheDocument();
    clickButton(/下一页/);
    clickButton(/第 2 章/);
    expect(screen.getByRole("button", { name: "第 1 页" })).toHaveAttribute("aria-current", "page");
    clickButton(/本章收集/);
    clickButton(/第 1 章/);
    expect(screen.getByRole("button", { name: /主线流程/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    clickButton(/下一页/);
    search("马西索雪茄");
    expect(screen.getByText("管道活")).toBeInTheDocument();
    clickButton(/清空搜索/);
    expect(screen.getByText("垂钓")).toBeInTheDocument();
  });

  it("普通收集不强制确认，章末漏项提醒，提前勾完后直接通过不可逆节点", async () => {
    await openChapter();
    fireEvent.click(screen.getByRole("checkbox", { name: /^管道活/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    clickButton(/第 3 页/);
    const task = screen.getByRole("checkbox", { name: /^游客陷阱/ });
    fireEvent.click(task);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(task).not.toBeChecked();
    const keys = bundle.tasks.find((t) => t.key === "m023")!.rulePayload!.preCheckAlert!.points!;
    for (const key of keys) {
      const entry = [...bundle.collectibles, ...bundle.tasks].find((item) => item.key === key)!;
      fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(entry.title!) }));
    }
    fireEvent.click(task);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(task).toBeChecked();
  });

  it("可直接检索点位、叠加类别，切换手动计数后恢复默认筛选", async () => {
    await openChapter("c1", true);
    clickButton(/^收集进度$/);
    search("ashes of glory");
    expect(screen.getByText("荣光余烬")).toBeInTheDocument();
    clickButton(/冥想地点/);
    expect(screen.queryByText("荣光余烬")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /冥想地点/ })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    clickButton(/清除筛选/);
    search("平权行动");
    expect(screen.queryByText("灯光、摄像、平权行动")).not.toBeInTheDocument();
    clickButton(/100% 手动计数/);
    search("火烈鸟");
    expect(screen.getAllByRole("spinbutton")).toHaveLength(1);
    clickButton(/^收集点位$/);
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByLabelText("筛选类别")).toHaveValue("all");
  });

  it("区分普通关联、奖杯条目、结局条件和共用进度的彩蛋", () => {
    expect(getLinkedImpact(bundle, "p-thomas-necklace")).toEqual({
      affectsEnding: false,
      affectsTrophy: false,
    });
    expect(getLinkedImpact(bundle, "p-penthouse-reading")).toEqual({
      affectsEnding: true,
      affectsTrophy: true,
    });
    for (const key of ["s1-09", "egg-skunk-ape", "p-bowling-watch"]) {
      expect(getLinkedImpact(bundle, key).affectsTrophy).toBe(true);
    }
    expect(getLinkedImpact(bundle, "p-donnie-revolver")).toEqual(
      getLinkedImpact(bundle, "egg-donnie-trunk")
    );
  });
});
