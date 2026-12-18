import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  BookOpen,
  Cloud,
  Compass,
  HardDrive,
  Search,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { GameMotifArt } from "@/components/game/game-motif-art";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { fetchPublicGames } from "@/lib/api/public";
import { fetchProgressOverview, type GameProgressOverviewItem } from "@/lib/api/progress";
import { loadGuestSnapshot } from "@/features/progress/guest-storage";
import type { GameSummary } from "@/types/game";
import { useAuthStore } from "@/store/auth-store";
import { resolveGameTheme } from "@/store/theme-store";

export function HomePage() {
  const navigate = useNavigate();
  const { user, siteConfig, openAuthDialog } = useAuthStore();
  const [games, setGames] = useState<GameSummary[]>([]);
  const [overviewMap, setOverviewMap] = useState<Record<string, GameProgressOverviewItem>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPublicGames(user?.role === "admin")
      .then((res) => {
        if (!cancelled) setGames(res.games || []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  useEffect(() => {
    if (!user) {
      setOverviewMap({});
      return;
    }
    let cancelled = false;
    fetchProgressOverview()
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, GameProgressOverviewItem> = {};
        for (const item of res.items || []) {
          map[item.gameSlug] = item;
        }
        setOverviewMap(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return games;
    return games.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.platforms.toLowerCase().includes(q)
    );
  }, [games, query]);

  return (
    <div className="space-y-5 pb-12">
      {/* 站点公告横幅 */}
      {siteConfig.siteNotice && (
        <div className="glass-card flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm text-sky-100">
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--qg-primary)]" />
          <span>{siteConfig.siteNotice}</span>
        </div>
      )}

      {/* 游戏选择大厅 */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-white">游戏书架</h1>
              <span className="rounded-full border border-[var(--qg-border)] bg-[var(--qg-raised)] px-2.5 py-0.5 font-mono text-xs text-[var(--qg-muted)]">
                共 {filtered.length} 款
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--qg-muted)]">
              <span>选择一款游戏进入游玩手册，追踪任务路线、收集与奖杯进度</span>
              <span className="hidden opacity-40 sm:inline">·</span>
              {user ? (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Cloud className="h-3.5 w-3.5" />
                  <span>云端存档已同步</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthDialog("login")}
                  className="inline-flex items-center gap-1 text-[var(--qg-primary)] transition hover:underline"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  <span>
                    {siteConfig.allowUserCustomInput
                      ? "本地临时保存 · 登录后同步云端与笔记"
                      : "本地临时保存 · 登录后同步云端进度"}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--qg-muted)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索游戏名称或平台..."
              className="glass-input h-9 rounded-full pr-8 pl-9 text-sm"
            />
            {query && (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-[var(--qg-muted)] transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="glass-card h-56 animate-pulse rounded-3xl p-6" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-400">
            没有匹配的游戏。{user?.role === "admin" ? "你可以前往管理后台新增或上架游戏。" : ""}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filtered.map((game) => {
              const cloud = overviewMap[game.slug];
              const guest = !user ? loadGuestSnapshot(game.slug) : null;
              const doneTasks = cloud
                ? cloud.tasksDone
                : Object.keys(guest?.progress?.checkedTasks || {}).length;
              const totalTasks = game.counts.tasks;
              const pct = totalTasks > 0 ? Math.min(100, Math.round((doneTasks / totalTasks) * 100)) : 0;

              const gameTheme = resolveGameTheme(game.themeConfig, game.slug);
              const primary = gameTheme.primaryColor;
              const secondary = gameTheme.secondaryColor;

              return (
                <article
                  key={game.id}
                  onClick={() => navigate(`/g/${game.slug}`)}
                  className="group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border transition duration-200 hover:-translate-y-0.5"
                  style={{
                    backgroundColor: gameTheme.panelColor,
                    borderColor: gameTheme.borderColor,
                    boxShadow: "0 18px 36px -22px rgba(0, 0, 0, 0.8)",
                  }}
                >
                  {/* 游戏专属视觉横幅区 */}
                  <div
                    className="relative overflow-hidden border-b px-6 pt-5 pb-4"
                    style={{
                      background: gameTheme.heroGradient,
                      borderColor: gameTheme.borderColor,
                    }}
                  >
                    <GameMotifArt
                      variant="card"
                      motif={gameTheme.motif}
                      primaryColor={primary}
                      secondaryColor={secondary}
                    />
                    <div className="relative z-10 flex items-start justify-between gap-3 pr-16">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-bold text-white">{game.title}</h3>
                          {game.status !== "published" && (
                            <Badge variant="outline" className="border-amber-400/40 text-amber-200">
                              {game.status}
                            </Badge>
                          )}
                        </div>
                        {game.subtitle && (
                          <p
                            className="mt-1 inline-block text-xs font-medium"
                            style={{ color: primary }}
                          >
                            {game.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                    {game.platforms && (
                      <span
                        className="relative z-10 mt-3 inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium text-slate-100"
                        style={{
                          borderColor: "rgba(255, 255, 255, 0.16)",
                          backgroundColor: "rgba(0, 0, 0, 0.28)",
                        }}
                      >
                        {game.platforms}
                      </span>
                    )}
                  </div>

                  {/* 卡片正文与进度 */}
                  <div className="relative z-10 flex flex-1 flex-col justify-between gap-5 p-6 pt-4">
                    <div className="space-y-3">
                      <p className="line-clamp-2 text-sm text-slate-300/85">
                        {game.description || "点击进入游玩手册，追踪任务与收集进度。"}
                      </p>

                      {/* 模块启用标签 */}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {game.modulesConfig.route && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] text-slate-200"
                            style={{
                              backgroundColor: gameTheme.raisedColor,
                              borderColor: gameTheme.borderColor,
                            }}
                          >
                            <Compass className="h-3 w-3" style={{ color: primary }} />
                            路线 {game.counts.chapters} 章
                          </span>
                        )}
                        {game.modulesConfig.tasks && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] text-slate-200"
                            style={{
                              backgroundColor: gameTheme.raisedColor,
                              borderColor: gameTheme.borderColor,
                            }}
                          >
                            <BookOpen className="h-3 w-3" style={{ color: primary }} />
                            任务 {game.counts.tasks}
                          </span>
                        )}
                        {game.modulesConfig.collections && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] text-slate-200"
                            style={{
                              backgroundColor: gameTheme.raisedColor,
                              borderColor: gameTheme.borderColor,
                            }}
                          >
                            收集 {game.counts.collectibles}
                          </span>
                        )}
                        {game.modulesConfig.trophies && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] text-slate-200"
                            style={{
                              backgroundColor: gameTheme.raisedColor,
                              borderColor: gameTheme.borderColor,
                            }}
                          >
                            <Award className="h-3 w-3" style={{ color: secondary }} />
                            奖杯 {game.counts.trophies}
                          </span>
                        )}
                        {game.modulesConfig.eggs && game.counts.eggs > 0 && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] text-slate-200"
                            style={{
                              backgroundColor: gameTheme.raisedColor,
                              borderColor: gameTheme.borderColor,
                            }}
                          >
                            彩蛋 {game.counts.eggs}
                          </span>
                        )}
                        {game.modulesConfig.gear && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] text-slate-200"
                            style={{
                              backgroundColor: gameTheme.raisedColor,
                              borderColor: gameTheme.borderColor,
                            }}
                          >
                            <Wrench className="h-3 w-3" style={{ color: secondary }} />
                            条件联动
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 底部进度条与操作 */}
                    <div
                      className="space-y-2 border-t pt-3.5"
                      style={{ borderColor: gameTheme.borderColor }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">
                          {cloud
                            ? `云端存档「${cloud.slotName}」`
                            : guest
                              ? "本地临时记录"
                              : "尚未开始记录"}
                        </span>
                        <span className="font-mono text-slate-200">
                          {doneTasks} / {totalTasks} 任务 ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/35">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 首页底部版本与备案信息栏 */}
      <footer className="border-t border-[var(--qg-border)] pt-5 text-xs text-[var(--qg-muted)]">
        <div className="flex flex-col items-center justify-between gap-2.5 text-center sm:flex-row sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:justify-start">
            <span>{siteConfig.footerText || siteConfig.siteTitle || "QuestGlass · 琉璃路书"}</span>
            {siteConfig.appVersion && (
              <>
                <span className="opacity-35">·</span>
                <span className="rounded-full border border-[var(--qg-border)] bg-[var(--qg-raised)] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  版本 {siteConfig.appVersion}
                </span>
              </>
            )}
          </div>

          {(siteConfig.icpNumber || siteConfig.policeNumber) && (
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-end">
              {siteConfig.icpNumber && (
                <a
                  href="https://beian.miit.gov.cn/"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition hover:text-slate-200 hover:underline"
                >
                  {siteConfig.icpNumber}
                </a>
              )}
              {siteConfig.policeNumber && (
                <a
                  href={`https://beian.mps.gov.cn/#/query/webSearch?code=${siteConfig.policeNumber.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition hover:text-slate-200 hover:underline"
                >
                  {siteConfig.policeNumber}
                </a>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
