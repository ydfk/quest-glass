import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportAdminGameBundle, type ResourceKind } from "@/lib/api/admin";
import type { GameBundle } from "@/types/game";
import { ResourceEditorPanel } from "./resource-editor-panel";

const RESOURCE_TABS: Array<{ key: ResourceKind; label: string }> = [
  { key: "chapters", label: "章节阶段" },
  { key: "areas", label: "地图区域" },
  { key: "tasks", label: "任务清单" },
  { key: "categories", label: "收集分类/计数" },
  { key: "collectibles", label: "收集点位" },
  { key: "trophies", label: "奖杯成就" },
  { key: "eggs", label: "彩蛋任务" },
  { key: "capabilities", label: "道具条件" },
  { key: "guides", label: "技巧与资料" },
];

export function AdminGameEditorPage() {
  const { id = "" } = useParams();
  const [bundle, setBundle] = useState<GameBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeResource, setActiveResource] = useState<ResourceKind>("tasks");

  const loadBundle = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await exportAdminGameBundle(id);
      setBundle(data);
    } catch {
      toast.error("加载游戏攻略包失败");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadBundle();
  }, [loadBundle]);

  if (loading && !bundle) {
    return <div className="glass-panel h-64 animate-pulse rounded-3xl" />;
  }

  if (!bundle) {
    return (
      <div className="glass-panel rounded-3xl p-8 text-center text-slate-300">
        未找到该游戏数据
      </div>
    );
  }

  const items = (bundle[activeResource] || []) as unknown as Array<Record<string, unknown>>;

  return (
    <div className="space-y-4">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div className="space-y-1">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回游戏列表
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-white">{bundle.game.title} · 内容编辑器</h1>
            <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-xs text-slate-300">
              v{bundle.game.contentVersion}
            </span>
          </div>
        </div>

        <Button size="sm" variant="secondary" asChild>
          <Link to={`/g/${bundle.game.slug}`} className="gap-1.5">
            <span>在前台预览</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {RESOURCE_TABS.map((tab) => {
          const count = ((bundle[tab.key] || []) as unknown[]).length;
          const active = activeResource === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveResource(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-white text-slate-950"
                  : "bg-white/8 text-slate-300 hover:bg-white/15 hover:text-white"
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      <ResourceEditorPanel
        gameId={id}
        resource={activeResource}
        items={items}
        chapters={bundle.chapters || []}
        onRefresh={loadBundle}
      />
    </div>
  );
}
