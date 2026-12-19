import { useRef, useState } from "react";
import { toast } from "sonner";
import { Download, ExternalLink, Eye, EyeOff, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { GameBundle, GuideItem } from "@/types/game";
import type { GameNotesMap, GameProgressState } from "@/features/progress/types";
import { buildExportPackage, parseImportedProgress } from "@/features/progress/legacy-importer";
import { matchesQuery } from "@/features/rule-engine/guide-search";
import { GuideSearch } from "./guide-search";

interface GuidesSettingsViewProps {
  bundle: GameBundle;
  progress: GameProgressState;
  notes: GameNotesMap;
  onUpdatePreferences: (patch: Record<string, unknown>) => void;
  onReplaceAllState: (progress: GameProgressState, notes: GameNotesMap) => void;
  onResetProgress: () => void;
}

export function GuidesSettingsView({
  bundle,
  progress,
  notes,
  onUpdatePreferences,
  onReplaceAllState,
  onResetProgress,
}: GuidesSettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [revealedGuides, setRevealedGuides] = useState<Record<string, boolean>>({});
  const isOcarina = bundle.game.ruleMeta?.engine === "zelda-oot";
  const spoilerFree = progress.preferences.spoilerFree !== false;

  const [query, setQuery] = useState("");
  function isHidden(guide: GuideItem) {
    return (
      spoilerFree &&
      guide.section !== "sources" &&
      !revealedGuides[guide.key] &&
      (guide.key.includes("ending") || guide.key.includes("missable") || guide.title.includes("结局"))
    );
  }

  const guides = bundle.guides.filter((guide) => {
    if (matchesQuery(query, guide.title)) return true;
    if (isHidden(guide)) return false;
    return matchesQuery(query, guide.content, ...(guide.links || []).map((link) => link.label));
  });
  const tipGuides = guides.filter((g) => g.section !== "sources");
  const sourceGuides = guides.filter((g) => g.section === "sources");

  function handleExport() {
    const pkg = buildExportPackage(bundle.game.slug, progress, notes);
    const blob = new Blob([JSON.stringify(pkg, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const today = new Date().toISOString().slice(0, 10);
    a.download = `questglass-${bundle.game.slug}-${today}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = (await file.text()).replace(/^\uFEFF/, "");
      const parsed = parseImportedProgress(JSON.parse(text), bundle);
      if (!window.confirm("导入将覆盖当前存档中的勾选记录与笔记，确认继续？")) return;
      onReplaceAllState(parsed.progress, parsed.notes);
      toast.success(
        parsed.format === "questglass"
          ? "已成功导入 QuestGlass 进度备份"
          : "已无损迁移旧版单机手册进度 JSON"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "无法读取所选 JSON 文件");
    }
  }

  return (
    <div className="space-y-5">
      {/* 显示设置与进度备份 */}
      <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
        <h2 className="text-lg font-bold text-white">进度管理与显示偏好</h2>

        <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-200">
            <Checkbox
              checked={spoilerFree}
              onCheckedChange={(v) => onUpdatePreferences({ spoilerFree: Boolean(v) })}
              className="mt-0.5"
            />
            <div>
              <span className="font-medium text-white">开启防剧透模式（默认开启）</span>
              <p className="text-xs text-slate-400">
                自动隐藏尚未推进到的后续章节任务、收集、彩蛋与隐藏奖杯，并折叠结局分歧剧透说明；保留当前章防漏与不可逆警示。
              </p>
            </div>
          </label>
          {isOcarina && (
            <>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
                <Checkbox
                  checked={progress.preferences.showCollectionMarkers !== false}
                  onCheckedChange={(v) => onUpdatePreferences({ showCollectionMarkers: Boolean(v) })}
                />
                <span>在路线阶段导航显示当前可收集数量角标</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-200">
                <Checkbox
                  checked={progress.preferences.showFairyThoughts === true}
                  onCheckedChange={(v) => onUpdatePreferences({ showFairyThoughts: Boolean(v) })}
                />
                <span>显示「妖精思念」并计入全收集进度统计</span>
              </label>
            </>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs text-slate-300">
            支持导入导出标准 QuestGlass 备份，也原生兼容直接导入旧版单机 HTML 导出的{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono">ocarina_progress.json</code>{" "}
            与{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono">gta6_progress.json</code>。
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button size="sm" variant="secondary" onClick={handleExport} className="gap-1.5">
              <Download className="h-4 w-4" />
              导出进度 JSON
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              className="gap-1.5"
            >
              <Upload className="h-4 w-4" />
              导入 / 迁移旧版 JSON
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (window.confirm("确定将当前存档重置为初始进度吗？此操作无法撤销。")) {
                  onResetProgress();
                }
              }}
              className="gap-1.5 text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
            >
              <RotateCcw className="h-4 w-4" />
              重置当前存档
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </div>
        </div>
      </section>

      {/* 游玩技巧与指引 */}
      {bundle.guides.length > 0 && (
        <GuideSearch query={query} onChange={setQuery} placeholder="搜索技巧、攻略或参考资料" />
      )}
      {query && !guides.length && <p className="text-sm text-slate-400">没有匹配的攻略或资料。</p>}
      {tipGuides.map((guide) => {
        const hasSpoiler = isHidden(guide);
        return (
          <section key={guide.key} className="glass-panel space-y-2.5 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">{guide.title}</h3>
              {hasSpoiler && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] text-emerald-200">
                  <EyeOff className="h-3 w-3" />
                  含剧透已折叠
                </span>
              )}
            </div>
            {hasSpoiler ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-xs text-slate-300">
                <span>本篇包含后期章节或结局分歧剧透内容，防剧透模式下默认折叠。</span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setRevealedGuides((prev) => ({ ...prev, [guide.key]: true }))}
                  className="h-7 gap-1 rounded-full text-xs"
                >
                  <Eye className="h-3.5 w-3.5" />
                  展开阅读
                </Button>
              </div>
            ) : (
              <>
                {guide.content && (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
                    {guide.content}
                  </p>
                )}
                {guide.links && guide.links.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {guide.links.map((link, idx) => (
                      <a
                        key={idx}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs text-sky-300 hover:bg-white/15"
                      >
                        <span>{link.label}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        );
      })}

      {/* 参考攻略来源 */}
      {sourceGuides.map((guide) => (
        <section key={guide.key} className="glass-panel space-y-3 rounded-3xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-white">{guide.title}</h3>
          {guide.content && <p className="text-xs text-slate-400">{guide.content}</p>}
          {guide.links && guide.links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {guide.links.map((link, idx) => (
                <a
                  key={idx}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs text-sky-300 transition hover:bg-white/15"
                >
                  <span>{link.label}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
