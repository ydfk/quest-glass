import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Download, Edit3, FileUp, FolderEdit, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import {
  createAdminGame,
  deleteAdminGame,
  exportAdminGameBundle,
  fetchAdminGames,
  importAdminGameBundle,
  syncAdminGameSeed,
  updateAdminGame,
} from "@/lib/api/admin";
import type { GameBundle, GameMetaBundle, GameStatus, GameSummary, ModulesConfig } from "@/types/game";

const DEFAULT_MODULES: ModulesConfig = {
  route: true,
  tasks: true,
  collections: true,
  trophies: false,
  eggs: false,
  gear: false,
  guides: true,
};

const PRESET_THEMES = [
  {
    label: "海拉鲁翠金",
    primary: "#e1c38a",
    secondary: "#86c993",
    bgColor: "#101c1a",
    panelColor: "#172723",
    raisedColor: "#1e322c",
    borderColor: "#374b40",
    heroGradient: "linear-gradient(124deg, #12241f 0%, #1b342b 58%, #2a3c2f 100%)",
    motif: "triforce",
    glowA: "rgba(56, 156, 110, 0.24)",
    glowB: "rgba(225, 195, 138, 0.16)",
  },
  {
    label: "罪恶城霓虹",
    primary: "#ff9eb5",
    secondary: "#8de4d2",
    bgColor: "#151121",
    panelColor: "#201a30",
    raisedColor: "#2a223d",
    borderColor: "#47395c",
    heroGradient: "linear-gradient(108deg, #281b39 12%, #402641 60%, #633b54 100%)",
    motif: "vice-sunset",
    glowA: "rgba(245, 121, 159, 0.25)",
    glowB: "rgba(141, 228, 210, 0.16)",
  },
  {
    label: "星际琉璃蓝",
    primary: "#38bdf8",
    secondary: "#a855f7",
    bgColor: "#090f1d",
    panelColor: "#111a2e",
    raisedColor: "#18243d",
    borderColor: "rgba(148, 163, 184, 0.22)",
    heroGradient: "linear-gradient(125deg, #101b33 0%, #16223e 56%, #1d1e3b 100%)",
    motif: "default",
    glowA: "rgba(56, 189, 248, 0.22)",
    glowB: "rgba(168, 85, 247, 0.18)",
  },
  {
    label: "黄金法环琥珀",
    primary: "#eab364",
    secondary: "#d96b43",
    bgColor: "#16120c",
    panelColor: "#211b13",
    raisedColor: "#2b2319",
    borderColor: "#4f412e",
    heroGradient: "linear-gradient(124deg, #231b11 0%, #332515 58%, #47281a 100%)",
    motif: "default",
    glowA: "rgba(234, 179, 100, 0.22)",
    glowB: "rgba(217, 107, 67, 0.18)",
  },
];

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  published: { text: "已上架", cls: "bg-emerald-500/20 text-emerald-200" },
  draft: { text: "草稿", cls: "bg-amber-500/20 text-amber-200" },
  hidden: { text: "已隐藏", cls: "bg-slate-500/30 text-slate-300" },
};

// 剥离数据库内部 UUID 与运行期版本号，使导出的 JSON 与仓库内置种子格式保持一致，便于 AI 编辑或直接归档到 Git
function omitItemId<T extends { id?: string }>(item: T): Omit<T, "id"> {
  const { id: _id, ...rest } = item;
  return rest;
}

function stripBundleDbIds(bundle: GameBundle): GameBundle {
  const { id: _gameId, contentVersion: _cv, ...cleanGame } = bundle.game;
  return {
    game: cleanGame,
    chapters: (bundle.chapters || []).map(omitItemId),
    areas: (bundle.areas || []).map(omitItemId),
    capabilities: (bundle.capabilities || []).map(omitItemId),
    categories: (bundle.categories || []).map(omitItemId),
    collectibles: (bundle.collectibles || []).map(omitItemId),
    tasks: (bundle.tasks || []).map(omitItemId),
    trophies: (bundle.trophies || []).map(omitItemId),
    eggs: (bundle.eggs || []).map(omitItemId),
    guides: (bundle.guides || []).map(omitItemId),
  };
}

export function AdminGamesPage() {
  const navigate = useNavigate();
  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<GameMetaBundle>({
    slug: "",
    title: "",
    subtitle: "",
    description: "",
    platforms: "",
    status: "draft",
    sortOrder: 50,
    themeConfig: {
      primaryColor: "#38BDF8",
      secondaryColor: "#A855F7",
      glowA: "rgba(56, 189, 248, 0.28)",
      glowB: "rgba(168, 85, 247, 0.24)",
      interactiveMapUrl: "",
    },
    modulesConfig: { ...DEFAULT_MODULES },
  });

  const [importOpen, setImportOpen] = useState(false);
  const [importOverwrite, setImportOverwrite] = useState(true);
  const [importText, setImportText] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyGameId, setBusyGameId] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRef = useRef<GameSummary | null>(null);

  async function loadGames() {
    setLoading(true);
    try {
      const res = await fetchAdminGames();
      setGames(res.games || []);
    } catch {
      toast.error("加载游戏列表失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadGames();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm({
      slug: "",
      title: "",
      subtitle: "",
      description: "",
      platforms: "",
      status: "draft",
      sortOrder: (games.length + 1) * 10,
      themeConfig: {
        primaryColor: PRESET_THEMES[2].primary,
        secondaryColor: PRESET_THEMES[2].secondary,
        bgColor: PRESET_THEMES[2].bgColor,
        panelColor: PRESET_THEMES[2].panelColor,
        raisedColor: PRESET_THEMES[2].raisedColor,
        borderColor: PRESET_THEMES[2].borderColor,
        heroGradient: PRESET_THEMES[2].heroGradient,
        motif: PRESET_THEMES[2].motif,
        glowA: PRESET_THEMES[2].glowA,
        glowB: PRESET_THEMES[2].glowB,
      },
      modulesConfig: { ...DEFAULT_MODULES },
    });
    setEditOpen(true);
  }

  function openEdit(g: GameSummary) {
    setEditingId(g.id);
    setForm({
      slug: g.slug,
      title: g.title,
      subtitle: g.subtitle,
      description: g.description,
      platforms: g.platforms,
      status: g.status,
      sortOrder: g.sortOrder,
      themeConfig: { ...g.themeConfig },
      modulesConfig: { ...g.modulesConfig },
      stateAxes: g.stateAxes,
    });
    setEditOpen(true);
  }

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await updateAdminGame(editingId, form);
        toast.success("游戏配置已更新");
      } else {
        await createAdminGame(form);
        toast.success("新游戏已创建");
      }
      setEditOpen(false);
      await loadGames();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(g: GameSummary, nextStatus: GameStatus) {
    try {
      await updateAdminGame(g.id, {
        slug: g.slug,
        title: g.title,
        subtitle: g.subtitle,
        description: g.description,
        platforms: g.platforms,
        status: nextStatus,
        sortOrder: g.sortOrder,
        themeConfig: g.themeConfig,
        modulesConfig: g.modulesConfig,
        stateAxes: g.stateAxes,
      });
      toast.success(`《${g.title}》已切换为${STATUS_LABEL[nextStatus]?.text || nextStatus}`);
      await loadGames();
    } catch {
      toast.error("状态更新失败");
    }
  }

  async function handleExport(g: GameSummary) {
    try {
      const bundle = await exportAdminGameBundle(g.id);
      const cleanBundle = stripBundleDbIds(bundle);
      const blob = new Blob([JSON.stringify(cleanBundle, null, 2) + "\n"], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${g.slug}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`已导出纯净攻略包 ${g.slug}.json`);
    } catch {
      toast.error("导出攻略包失败");
    }
  }

  function triggerUploadForGame(g: GameSummary) {
    uploadTargetRef.current = g;
    if (uploadInputRef.current) {
      uploadInputRef.current.value = "";
      uploadInputRef.current.click();
    }
  }

  async function handleUploadFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const target = uploadTargetRef.current;
    e.target.value = "";
    if (!file || !target) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GameBundle;
      const incomingSlug = parsed?.game?.slug?.trim();
      if (!incomingSlug) {
        toast.error("JSON 缺少 game.slug 字段，请检查文件是否为有效的攻略包");
        return;
      }
      if (incomingSlug !== target.slug) {
        toast.error(`文件标识为 "${incomingSlug}"，与当前游戏 "${target.slug}" 不一致，已取消上传`);
        return;
      }
      const confirmed = window.confirm(
        `确定使用 ${file.name} 热更新《${target.title}》的线上攻略内容吗？\n\n现有玩家存档与勾选进度会完整保留，前台刷新即可看到最新文本。`
      );
      if (!confirmed) return;

      setBusyGameId(target.id);
      const res = await importAdminGameBundle(parsed, true);
      toast.success(res.message || `《${target.title}》已热更新`);
      await loadGames();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "上传失败，请确认 JSON 语法正确且符合攻略包格式");
    } finally {
      setBusyGameId(null);
      uploadTargetRef.current = null;
    }
  }

  async function handleSyncBuiltInSeed(g: GameSummary) {
    const actionText = g.hasSeedUpdate
      ? `将《${g.title}》同步至镜像内置包 v${g.builtInSeedVersion}`
      : `用镜像内置包恢复《${g.title}》`;
    const confirmed = window.confirm(
      `确定${actionText}吗？\n\n这会用当前镜像内置的攻略数据包覆盖线上后台修改，但所有玩家的云端存档与勾选进度都会完整保留。`
    );
    if (!confirmed) return;

    setBusyGameId(g.id);
    try {
      const res = await syncAdminGameSeed(g.id);
      toast.success(res.message || "已同步镜像内置攻略包");
      await loadGames();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "同步内置攻略包失败");
    } finally {
      setBusyGameId(null);
    }
  }

  async function handleDelete(g: GameSummary) {
    if (!window.confirm(`确定永久删除《${g.title}》及其所有章节、任务、收集与玩家进度吗？`)) {
      return;
    }
    try {
      await deleteAdminGame(g.id);
      toast.success("游戏已删除");
      await loadGames();
    } catch {
      toast.error("删除失败");
    }
  }

  async function handleImportBundle(e: React.FormEvent) {
    e.preventDefault();
    try {
      const parsed = JSON.parse(importText) as GameBundle;
      setSaving(true);
      const res = await importAdminGameBundle(parsed, importOverwrite);
      toast.success(res.message || "攻略包导入成功");
      setImportOpen(false);
      setImportText("");
      await loadGames();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "请检查 JSON 格式是否符合 GameBundle 规范");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <input
        ref={uploadInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleUploadFileChange(e)}
      />
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5 sm:p-6">
        <div>
          <h1 className="text-xl font-bold text-white">游戏与攻略配置</h1>
          <p className="text-xs text-slate-400">
            管理网站上架展示的游戏、开启的功能模块，以及进入可视化内容编辑器或导入 JSON 攻略包
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)} className="gap-1.5">
            <Upload className="h-4 w-4" />
            导入攻略 JSON 包
          </Button>
          <Button size="sm" onClick={openCreate} className="gap-1.5">
            <Plus className="h-4 w-4" />
            新建游戏
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="glass-panel h-48 animate-pulse rounded-3xl" />
      ) : (
        <div className="grid gap-4">
          {games.map((g) => {
            const st = STATUS_LABEL[g.status] || STATUS_LABEL.draft;
            return (
              <div
                key={g.id}
                className="glass-panel flex flex-col justify-between gap-4 rounded-3xl p-5 md:flex-row md:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">#{g.sortOrder}</span>
                    <h2 className="text-lg font-bold text-white">{g.title}</h2>
                    <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {g.slug}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${st.cls}`}>
                      {st.text}
                    </span>
                    {g.hasSeedUpdate && (
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                        镜像内置包有更新 (v{g.builtInSeedVersion})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    {g.subtitle} · {g.platforms || "全平台"} · 章节 {g.counts.chapters} / 任务 {g.counts.tasks} / 收集{" "}
                    {g.counts.collectibles} / 奖杯 {g.counts.trophies} / 彩蛋 {g.counts.eggs} · 内容版本 v
                    {g.contentVersion}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={g.status}
                    onChange={(e) => void handleQuickStatus(g, e.target.value as GameStatus)}
                    className="glass-input h-8 rounded-xl px-2.5 text-xs"
                  >
                    <option value="published">上架公开</option>
                    <option value="draft">草稿（仅管理员）</option>
                    <option value="hidden">隐藏下架</option>
                  </select>

                  <Button size="sm" onClick={() => navigate(`/admin/games/${g.id}`)} className="gap-1.5">
                    <FolderEdit className="h-3.5 w-3.5" />
                    内容编辑器
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => openEdit(g)} className="gap-1.5">
                    <Edit3 className="h-3.5 w-3.5" />
                    配置
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => triggerUploadForGame(g)}
                    disabled={busyGameId === g.id}
                    className="gap-1.5"
                    title="上传修改后的 JSON 文件直接热更新线上内容"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    {busyGameId === g.id ? "更新中..." : "上传 JSON"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleExport(g)}
                    className="gap-1"
                    title="导出纯净 JSON 包（无数据库 UUID，适合直接发给 AI 编辑）"
                  >
                    <Download className="h-3.5 w-3.5" />
                    导出
                  </Button>
                  {g.hasBuiltInSeed && (
                    <Button
                      size="sm"
                      variant={g.hasSeedUpdate ? "secondary" : "ghost"}
                      onClick={() => void handleSyncBuiltInSeed(g)}
                      disabled={busyGameId === g.id}
                      className={
                        g.hasSeedUpdate
                          ? "gap-1.5 border border-amber-400/40 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
                          : "gap-1 text-slate-300"
                      }
                      title="手动用镜像内置数据包覆盖同步（线上升级不再自动覆盖）"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {g.hasSeedUpdate ? `同步内置包 v${g.builtInSeedVersion}` : "恢复内置包"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleDelete(g)}
                    className="text-rose-300 hover:bg-rose-500/15"
                    title="删除游戏"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 新建 / 编辑游戏元数据与模块开关弹窗 */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="glass-panel max-h-[90vh] overflow-y-auto border-white/15 bg-slate-950/95 text-slate-100 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "编辑游戏配置" : "新建游戏"}</DialogTitle>
            <DialogDescription className="text-slate-400">
              配置游戏展示信息、专属液态玻璃主题色与前台开启的功能模块。
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveMeta} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>URL 标识 (slug)</Label>
                <Input
                  value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                  placeholder="如：elden-ring"
                  className="glass-input font-mono"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>排序权重（越小越靠前）</Label>
                <Input
                  type="number"
                  value={form.sortOrder ?? 0}
                  onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 0 }))}
                  className="glass-input"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>游戏名称</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="glass-input"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>副标题 / 手册名</Label>
                <Input
                  value={form.subtitle || ""}
                  onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                  className="glass-input"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>支持平台</Label>
                <Input
                  value={form.platforms || ""}
                  onChange={(e) => setForm((f) => ({ ...f, platforms: e.target.value }))}
                  placeholder="PS5 / PC / Switch 2"
                  className="glass-input"
                />
              </div>
              <div className="space-y-1.5">
                <Label>上架状态</Label>
                <select
                  value={form.status || "draft"}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as GameStatus }))}
                  className="glass-input h-9 w-full rounded-md px-3 text-sm"
                >
                  <option value="published">已上架公开</option>
                  <option value="draft">草稿（仅管理员可见）</option>
                  <option value="hidden">隐藏下架</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>简介说明</Label>
              <Textarea
                value={form.description || ""}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={2}
                className="glass-input"
              />
            </div>

            <div className="space-y-1.5">
              <Label>互动地图外链（可选）</Label>
              <Input
                value={form.themeConfig?.interactiveMapUrl || ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    themeConfig: { ...f.themeConfig, interactiveMapUrl: e.target.value },
                  }))
                }
                placeholder="https://..."
                className="glass-input"
              />
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <Label className="text-xs text-slate-300">主题色预设</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_THEMES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        themeConfig: {
                          ...f.themeConfig,
                          primaryColor: preset.primary,
                          secondaryColor: preset.secondary,
                          bgColor: preset.bgColor,
                          panelColor: preset.panelColor,
                          raisedColor: preset.raisedColor,
                          borderColor: preset.borderColor,
                          heroGradient: preset.heroGradient,
                          motif: preset.motif,
                          glowA: preset.glowA,
                          glowB: preset.glowB,
                        },
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs hover:bg-white/15"
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})` }}
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <Label className="text-xs text-slate-300">启用功能模块</Label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    ["route", "路线与章节"],
                    ["tasks", "全部任务检索"],
                    ["collections", "地区与收集"],
                    ["trophies", "奖杯与成就"],
                    ["eggs", "彩蛋任务"],
                    ["gear", "道具与条件"],
                    ["guides", "技巧与设置"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 text-xs">
                    <Checkbox
                      checked={Boolean(form.modulesConfig?.[key])}
                      onCheckedChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          modulesConfig: {
                            ...(f.modulesConfig || DEFAULT_MODULES),
                            [key]: Boolean(v),
                          },
                        }))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "保存中..." : "保存配置"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 一键 JSON 攻略包导入弹窗 */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="glass-panel border-white/15 bg-slate-950/95 text-slate-100 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>导入 GameBundle JSON 攻略包</DialogTitle>
            <DialogDescription className="text-slate-400">
              支持选择本地 JSON 文件或直接粘贴完整数据包，用于批量新增游戏或整体更新现有游戏。
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleImportBundle} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Input
                type="file"
                accept=".json,application/json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setImportText(await file.text());
                  }
                }}
                className="glass-input max-w-xs text-xs"
              />
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <Checkbox
                  checked={importOverwrite}
                  onCheckedChange={(v) => setImportOverwrite(Boolean(v))}
                />
                <span>同 slug 已存在时覆盖更新</span>
              </label>
            </div>

            <Textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={10}
              placeholder='{"game": {"slug": "...", "title": "..."}, "chapters": [...]}'
              className="glass-input font-mono text-xs"
              required
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setImportOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "导入中..." : "开始导入"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
