import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Edit3, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import {
  createGameResource,
  deleteGameResource,
  updateGameResource,
  type ResourceKind,
} from "@/lib/api/admin";
import type { ChapterItem } from "@/types/game";

interface FieldDef {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "checkbox" | "select" | "json";
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
  placeholder?: string;
}

const RESOURCE_FIELDS: Record<ResourceKind, FieldDef[]> = {
  chapters: [
    { name: "key", label: "标识 key", type: "text", required: true, placeholder: "如 c1 / forest" },
    { name: "title", label: "标题", type: "text", required: true },
    { name: "subtitle", label: "副标题 / 地点", type: "text" },
    { name: "kind", label: "类型", type: "select", options: [{ value: "main", label: "主线阶段" }, { value: "side", label: "支线回访" }] },
    { name: "summary", label: "章节简介", type: "textarea" },
    { name: "mapAreaKey", label: "关联地区 key", type: "text" },
    { name: "sideAfterKey", label: "支线前置阶段 key", type: "text" },
    { name: "sideReq", label: "支线解锁条件表达式", type: "text" },
    { name: "sourceUrl", label: "攻略来源 URL", type: "text" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  areas: [
    { name: "key", label: "标识 key", type: "text", required: true },
    { name: "title", label: "地区名称", type: "text", required: true },
    { name: "englishTitle", label: "英文原名", type: "text" },
    { name: "summary", label: "地区说明", type: "textarea" },
    { name: "firstChapterKey", label: "首次解锁阶段 key", type: "text" },
    { name: "age", label: "时期限制 (c/a/e)", type: "text" },
    { name: "req", label: "通用前置条件", type: "text" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  tasks: [
    { name: "key", label: "任务编号 key", type: "text", required: true, placeholder: "如 m001 / s1-01" },
    { name: "chapterKey", label: "所属章节 key", type: "text", required: true },
    { name: "areaKey", label: "所属地区 key", type: "text" },
    {
      name: "taskType",
      label: "任务类型",
      type: "select",
      options: [
        { value: "story", label: "主线" },
        { value: "side", label: "支线" },
        { value: "stranger", label: "陌生人/角色线" },
        { value: "recommended", label: "推荐" },
        { value: "collect", label: "收集" },
      ],
    },
    { name: "title", label: "任务名称", type: "text", required: true },
    { name: "introduction", label: "任务简介", type: "textarea" },
    { name: "hint", label: "攻略提示", type: "textarea" },
    { name: "sourceUrl", label: "出处链接", type: "text" },
    { name: "isMissable", label: "易错过任务", type: "checkbox" },
    { name: "rulePayload", label: "规则扩展 JSON", type: "json" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  categories: [
    { name: "key", label: "分类 key", type: "text", required: true },
    { name: "title", label: "分类名称", type: "text", required: true },
    {
      name: "mode",
      label: "统计模式",
      type: "select",
      options: [
        { value: "point_check", label: "点位逐项勾选" },
        { value: "manual_counter", label: "100% 手动计数" },
      ],
    },
    { name: "targetCount", label: "100% 所需目标数", type: "number" },
    { name: "maxCount", label: "全收集总数上限", type: "number" },
    { name: "defaultVisible", label: "默认显示", type: "checkbox" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  collectibles: [
    { name: "key", label: "点位 key", type: "text", required: true },
    { name: "categoryKey", label: "所属分类 key", type: "text", required: true },
    { name: "areaKey", label: "所属地区 key", type: "text" },
    { name: "chapterKey", label: "所属章节 key", type: "text" },
    { name: "title", label: "点位名称", type: "text" },
    { name: "englishTitle", label: "英文原名", type: "text" },
    {
      name: "typeLabel",
      label: "物品类型标签",
      type: "text",
      placeholder: "如：杂志/书籍读物、武器变体、限定配饰",
    },
    { name: "hint", label: "位置与获取说明", type: "textarea" },
    { name: "age", label: "时期 (c/a/e)", type: "text" },
    { name: "period", label: "时段 (d/n/dawn)", type: "text" },
    { name: "req", label: "前置条件", type: "text" },
    { name: "isMissable", label: "易错过", type: "checkbox" },
    { name: "sourceUrl", label: "出处链接", type: "text" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  trophies: [
    { name: "key", label: "奖杯 key", type: "text", required: true },
    { name: "number", label: "序号", type: "number" },
    { name: "title", label: "奖杯名称", type: "text", required: true },
    { name: "groupKey", label: "分组 key", type: "text" },
    { name: "groupLabel", label: "分组显示名", type: "text" },
    { name: "hint", label: "达成攻略", type: "textarea" },
    { name: "isHidden", label: "隐藏奖杯", type: "checkbox" },
    { name: "sourceUrl", label: "出处链接", type: "text" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  eggs: [
    { name: "key", label: "彩蛋 key", type: "text", required: true },
    { name: "progressKey", label: "存档进度 key（可选，默认同 key）", type: "text" },
    { name: "chapterKey", label: "所属章节 key", type: "text" },
    { name: "title", label: "彩蛋标题", type: "text", required: true },
    { name: "region", label: "触发区域", type: "text" },
    {
      name: "status",
      label: "获取时机",
      type: "select",
      options: [
        { value: "limited", label: "会错过" },
        { value: "revisit", label: "通关后可做" },
        { value: "unknown", label: "截止未证实" },
      ],
    },
    { name: "introduction", label: "简介", type: "textarea" },
    { name: "reward", label: "奖励", type: "textarea" },
    { name: "deadline", label: "截止条件", type: "textarea" },
    { name: "trigger", label: "触发与解法", type: "textarea" },
    { name: "trophyKeys", label: "关联奖杯 key 数组 JSON", type: "json" },
    { name: "sources", label: "出处链接数组 JSON", type: "json" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  capabilities: [
    { name: "key", label: "条件 key", type: "text", required: true },
    { name: "name", label: "显示名称", type: "text", required: true },
    { name: "firstChapterKey", label: "首次登场阶段 key", type: "text" },
    { name: "category", label: "分类", type: "text" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
  guides: [
    { name: "key", label: "指南 key", type: "text", required: true },
    {
      name: "section",
      label: "区块类型",
      type: "select",
      options: [
        { value: "tips", label: "游玩技巧" },
        { value: "roadmap", label: "白金路线" },
        { value: "sources", label: "攻略来源" },
        { value: "custom", label: "自定义说明" },
      ],
    },
    { name: "title", label: "标题", type: "text", required: true },
    { name: "content", label: "正文内容", type: "textarea" },
    { name: "links", label: "外链数组 JSON", type: "json" },
    { name: "sortOrder", label: "排序", type: "number" },
  ],
};

const JSON_ARRAY_FIELDS = new Set(["links", "trophyKeys", "sources"]);
const CHAPTER_FILTERABLE_RESOURCES = new Set<ResourceKind>(["tasks", "collectibles", "eggs"]);

function parseRulePayloadSafe(raw: string | undefined): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

interface ResourceEditorPanelProps {
  gameId: string;
  resource: ResourceKind;
  items: Array<Record<string, unknown>>;
  chapters?: ChapterItem[];
  onRefresh: () => Promise<void>;
}

export function ResourceEditorPanel({
  gameId,
  resource,
  items,
  chapters = [],
  onRefresh,
}: ResourceEditorPanelProps) {
  const [query, setQuery] = useState("");
  const [chapterFilter, setChapterFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Record<string, unknown>>({});
  const [jsonBuffers, setJsonBuffers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const fields = RESOURCE_FIELDS[resource];
  const supportsChapterFilter = CHAPTER_FILTERABLE_RESOURCES.has(resource) && chapters.length > 0;

  useEffect(() => {
    setChapterFilter("all");
  }, [resource]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (supportsChapterFilter && chapterFilter !== "all") {
        if (String(item.chapterKey || "") !== chapterFilter) return false;
      }
      if (!q) return true;
      const hay = `${item.key || ""} ${item.title || ""} ${item.name || ""} ${item.typeLabel || ""} ${item.hint || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, query, chapterFilter, supportsChapterFilter]);

  function openCreate() {
    setEditingItemId(null);
    const initial: Record<string, unknown> = { sortOrder: items.length };
    if (supportsChapterFilter && chapterFilter !== "all") {
      initial.chapterKey = chapterFilter;
    }
    const buffers: Record<string, string> = {};
    for (const f of fields) {
      if (f.type === "select" && f.options?.[0]) initial[f.name] = f.options[0].value;
      if (f.type === "checkbox") initial[f.name] = false;
      if (f.type === "json") buffers[f.name] = JSON_ARRAY_FIELDS.has(f.name) ? "[]" : "{}";
    }
    setFormState(initial);
    setJsonBuffers(buffers);
    setDialogOpen(true);
  }

  function openEdit(item: Record<string, unknown>) {
    setEditingItemId(String(item.id || ""));
    const next = { ...item };
    const buffers: Record<string, string> = {};
    for (const f of fields) {
      if (f.type === "json") {
        buffers[f.name] = JSON.stringify(
          item[f.name] ?? (JSON_ARRAY_FIELDS.has(f.name) ? [] : {}),
          null,
          2
        );
      }
    }
    setFormState(next);
    setJsonBuffers(buffers);
    setDialogOpen(true);
  }

  function updateTaskRuleField(key: string, value: unknown) {
    setJsonBuffers((prev) => {
      const parsed = parseRulePayloadSafe(prev.rulePayload) || {};
      const next = { ...parsed };
      if (value === false || value === "" || value === undefined || value === null) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return {
        ...prev,
        rulePayload: JSON.stringify(next, null, 2),
      };
    });
  }

  const parsedTaskRule = resource === "tasks" ? parseRulePayloadSafe(jsonBuffers.rulePayload) : null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const payload: Record<string, unknown> = { ...formState };
    for (const f of fields) {
      if (f.type === "json") {
        try {
          payload[f.name] = JSON.parse(jsonBuffers[f.name] || "{}");
        } catch {
          toast.error(`${f.label} 不是合法的 JSON 格式`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      if (editingItemId) {
        await updateGameResource(gameId, resource, editingItemId, payload);
        toast.success("条目已更新");
      } else {
        await createGameResource(gameId, resource, payload);
        toast.success("条目已新增");
      }
      setDialogOpen(false);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: Record<string, unknown>) {
    const id = String(item.id || "");
    if (!id) return;
    if (!window.confirm(`确认删除「${String(item.title || item.name || item.key)}」吗？`)) return;
    try {
      await deleteGameResource(gameId, resource, id);
      toast.success("已删除");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "删除失败");
    }
  }

  return (
    <div className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索 key、标题、类型或提示内容..."
            className="glass-input pl-9"
          />
        </div>
        {supportsChapterFilter && (
          <select
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
            className="glass-input h-9 max-w-[220px] rounded-xl px-3 text-xs"
            aria-label="按章节筛选"
          >
            <option value="all">全部章节</option>
            {chapters.map((ch) => (
              <option key={ch.key} value={ch.key}>
                {ch.title} ({ch.key})
              </option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-400">共 {filtered.length} 项</span>
          <Button size="sm" onClick={openCreate} className="gap-1.5">
            <Plus className="h-4 w-4" />
            新增条目
          </Button>
        </div>
      </div>

      <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
        {filtered.map((item) => {
          const title = String(item.title || item.name || item.key || "-");
          const sub = String(item.hint || item.subtitle || item.summary || item.reward || "");
          return (
            <div
              key={String(item.id || item.key)}
              className="glass-card flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-sky-200">
                    {String(item.key)}
                  </span>
                  <span className="truncate text-sm font-medium text-white">{title}</span>
                  {Boolean(item.chapterKey) && (
                    <span className="text-[11px] text-slate-400">章:{String(item.chapterKey)}</span>
                  )}
                  {Boolean(item.areaKey) && (
                    <span className="text-[11px] text-slate-400">区:{String(item.areaKey)}</span>
                  )}
                  {Boolean(item.typeLabel) && (
                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-200">
                      {String(item.typeLabel)}
                    </span>
                  )}
                  {item.isMissable === true && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                      易错过
                    </span>
                  )}
                  {Boolean((item.rulePayload as Record<string, unknown> | undefined)?.isIrreversible) && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200">
                      不可逆
                    </span>
                  )}
                  {Boolean((item.rulePayload as Record<string, unknown> | undefined)?.affectsEnding) && (
                    <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] text-fuchsia-200">
                      影响结局
                    </span>
                  )}
                </div>
                {sub && <p className="truncate text-xs text-slate-400">{sub}</p>}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(item)}>
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-rose-300 hover:bg-rose-500/15"
                  onClick={() => void handleDelete(item)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="glass-panel max-h-[88vh] overflow-y-auto border-white/15 bg-slate-950/95 text-slate-100 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingItemId ? "编辑条目" : "新增条目"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-3">
            {fields.map((f) => {
              if (f.type === "checkbox") {
                return (
                  <label key={f.name} className="flex cursor-pointer items-center gap-2 pt-1 text-sm">
                    <Checkbox
                      checked={Boolean(formState[f.name])}
                      onCheckedChange={(v) => setFormState((s) => ({ ...s, [f.name]: Boolean(v) }))}
                    />
                    <span>{f.label}</span>
                  </label>
                );
              }
              if (f.type === "select") {
                return (
                  <div key={f.name} className="space-y-1">
                    <Label>{f.label}</Label>
                    <select
                      value={String(formState[f.name] || f.options?.[0]?.value || "")}
                      onChange={(e) => setFormState((s) => ({ ...s, [f.name]: e.target.value }))}
                      className="glass-input h-9 w-full rounded-md px-3 text-sm"
                    >
                      {(f.options || []).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }
              if (f.type === "textarea") {
                return (
                  <div key={f.name} className="space-y-1">
                    <Label>{f.label}</Label>
                    <Textarea
                      value={String(formState[f.name] || "")}
                      onChange={(e) => setFormState((s) => ({ ...s, [f.name]: e.target.value }))}
                      rows={3}
                      className="glass-input text-xs"
                    />
                  </div>
                );
              }
              if (f.type === "json") {
                return (
                  <div key={f.name} className="space-y-2">
                    {resource === "tasks" && f.name === "rulePayload" && (
                      <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                        <p className="text-xs font-semibold text-slate-200">
                          快捷标记（与下方规则 JSON 自动同步）
                        </p>
                        {parsedTaskRule ? (
                          <div className="space-y-2.5">
                            <label className="flex cursor-pointer items-center gap-2 text-xs text-rose-200">
                              <Checkbox
                                checked={Boolean(parsedTaskRule.isIrreversible)}
                                onCheckedChange={(v) => updateTaskRuleField("isIrreversible", Boolean(v))}
                              />
                              <span>不可逆节点（进入/推进后无法回头或封锁前置内容）</span>
                            </label>
                            {Boolean(parsedTaskRule.isIrreversible) && (
                              <Input
                                value={String(parsedTaskRule.irreversibleNote || "")}
                                onChange={(e) => updateTaskRuleField("irreversibleNote", e.target.value)}
                                placeholder="不可逆警示语（如：推进后将封锁前序收集或支线）"
                                className="glass-input text-xs"
                              />
                            )}

                            <label className="flex cursor-pointer items-center gap-2 text-xs text-fuchsia-200">
                              <Checkbox
                                checked={Boolean(parsedTaskRule.affectsEnding)}
                                onCheckedChange={(v) => updateTaskRuleField("affectsEnding", Boolean(v))}
                              />
                              <span>影响结局分歧</span>
                            </label>
                            {Boolean(parsedTaskRule.affectsEnding) && (
                              <Input
                                value={String(parsedTaskRule.endingNote || "")}
                                onChange={(e) => updateTaskRuleField("endingNote", e.target.value)}
                                placeholder="结局影响说明（如：此处的抉择决定最终结局走向）"
                                className="glass-input text-xs"
                              />
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-amber-300">
                            当前规则 JSON 语法暂未闭合，请修正下方 JSON 后即可使用快捷标记。
                          </p>
                        )}
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label>{f.label}</Label>
                      <Textarea
                        value={jsonBuffers[f.name] || ""}
                        onChange={(e) =>
                          setJsonBuffers((b) => ({ ...b, [f.name]: e.target.value }))
                        }
                        rows={4}
                        className="glass-input font-mono text-xs"
                      />
                    </div>
                  </div>
                );
              }
              return (
                <div key={f.name} className="space-y-1">
                  <Label>{f.label}</Label>
                  <Input
                    type={f.type === "number" ? "number" : "text"}
                    value={String(formState[f.name] ?? "")}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        [f.name]: f.type === "number" ? Number(e.target.value) || 0 : e.target.value,
                      }))
                    }
                    placeholder={f.placeholder}
                    required={f.required}
                    className="glass-input text-xs"
                  />
                </div>
              );
            })}

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "保存中..." : "保存"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
