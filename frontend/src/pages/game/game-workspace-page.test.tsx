import fs from "node:fs";
import path from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { GameBundle } from "@/types/game";
import { normalizeGameBundle } from "@/lib/api/public";
import * as publicApi from "@/lib/api/public";
import { GlassProvider } from "@/components/glass/glass-context";
import { GameWorkspacePage } from "./game-workspace-page";

const rawZelda = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../../../backend/internal/seed/data/zelda-oot.json"), "utf8")
) as Record<string, unknown>;

describe("GameWorkspacePage 渲染与空字段兜底", () => {
  it("当后端响应缺失 trophies/eggs 数组时应安全兜底并正常渲染时之笛手册", async () => {
    const partialPayload = { ...rawZelda };
    delete partialPayload.trophies;
    delete partialPayload.eggs;

    vi.spyOn(publicApi, "fetchGameBundle").mockImplementation(
      () =>
        Promise.resolve(
          normalizeGameBundle(partialPayload as Partial<GameBundle>)
        ) as unknown as ReturnType<typeof publicApi.fetchGameBundle>
    );

    render(
      <GlassProvider>
        <MemoryRouter initialEntries={["/g/zelda-oot"]}>
          <Routes>
            <Route path="/g/:slug" element={<GameWorkspacePage />} />
          </Routes>
        </MemoryRouter>
      </GlassProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("塞尔达传说：时之笛")).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "海拉鲁城邑与城堡" })).toBeInTheDocument();
    expect(screen.getByText("任务 3/161")).toBeInTheDocument();
  });
});
