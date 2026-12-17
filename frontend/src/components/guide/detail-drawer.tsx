import { useEffect, useState } from "react";
import { ExternalLink, Eye } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { GameBundle } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import {
  resolveLinkedProgressItem,
  type LinkedProgressItem,
} from "@/features/rule-engine/spoiler";

export interface GuideDetailData {
  title: string;
  subtitle?: string;
  text?: string;
  spoilerText?: string;
  spoilerLabel?: string;
  fields?: Array<{ label: string; value: string }>;
  links?: Array<{ label: string; url: string }>;
  check?: {
    checked: boolean;
    label: string;
    onToggle: (checked: boolean) => void;
  };
  liveCheck?: {
    kind: "trophy" | "egg" | "collectible" | "task";
    key: string;
    label: string;
  };
  linkedKeys?: string[];
  linkedTitle?: string;
}

interface GuideDetailDialogProps {
  detail: GuideDetailData | null;
  bundle?: GameBundle | null;
  progress?: GameProgressState;
  spoilerFree?: boolean;
  onToggleLinkedItem?: (item: LinkedProgressItem, checked: boolean) => void;
  onToggleTrophy?: (trophyKey: string, checked: boolean) => void;
  onClose: () => void;
}

export function GuideDetailDialog({
  detail,
  bundle,
  progress,
  spoilerFree = true,
  onToggleLinkedItem,
  onToggleTrophy,
  onClose,
}: GuideDetailDialogProps) {
  const [revealedSpoiler, setRevealedSpoiler] = useState(false);

  useEffect(() => {
    setRevealedSpoiler(false);
  }, [detail?.title, detail?.subtitle]);

  const linkedItems: LinkedProgressItem[] =
    detail?.linkedKeys && bundle && progress
      ? detail.linkedKeys
          .map((k) => resolveLinkedProgressItem(bundle, progress, k))
          .filter((item): item is LinkedProgressItem => Boolean(item))
      : [];

  let liveChecked = false;
  let handleLiveToggle: ((checked: boolean) => void) | null = null;
  if (detail?.liveCheck && bundle && progress) {
    const { kind, key } = detail.liveCheck;
    if (kind === "trophy" && onToggleTrophy) {
      liveChecked = progress.checkedTrophies[key] === true;
      handleLiveToggle = (v) => onToggleTrophy(key, v);
    } else if (onToggleLinkedItem) {
      const resolved = resolveLinkedProgressItem(bundle, progress, key);
      if (resolved) {
        liveChecked = resolved.checked;
        handleLiveToggle = (v) => onToggleLinkedItem(resolved, v);
      }
    }
  }

  return (
    <Dialog open={Boolean(detail)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="glass-panel max-h-[85vh] overflow-y-auto border-white/15 bg-slate-950/92 text-slate-100 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl text-white">{detail?.title}</DialogTitle>
          {detail?.subtitle && (
            <DialogDescription className="text-slate-400">{detail.subtitle}</DialogDescription>
          )}
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {detail?.text && (
            <p className="whitespace-pre-line leading-relaxed text-slate-200">{detail.text}</p>
          )}

          {detail?.spoilerText && (
            <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 p-3.5 text-xs">
              {!spoilerFree || revealedSpoiler ? (
                <p className="whitespace-pre-line leading-relaxed text-rose-100">
                  <span className="font-semibold text-rose-200">
                    {detail.spoilerLabel || "剧情 / 结局详情"}：
                  </span>
                  {detail.spoilerText}
                </p>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-rose-200">
                    {detail.spoilerLabel || "含剧情 / 结局剧透说明，防剧透模式已默认遮蔽"}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRevealedSpoiler(true)}
                    className="h-7 shrink-0 gap-1 rounded-full text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    点击展开
                  </Button>
                </div>
              )}
            </div>
          )}

          {detail?.fields && detail.fields.length > 0 && (
            <dl className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4">
              {detail.fields.map((f, i) => (
                <div key={i} className="space-y-0.5">
                  <dt className="text-xs font-semibold text-slate-400">{f.label}</dt>
                  <dd className="leading-relaxed text-slate-100">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {linkedItems.length > 0 && onToggleLinkedItem && (
            <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <div className="text-xs font-semibold text-amber-200">
                {detail?.linkedTitle || "关联条目（可直接在此勾选同步）"}
              </div>
              <div className="space-y-2">
                {linkedItems.map((item) => (
                  <label
                    key={`${item.kind}-${item.key}`}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 transition ${
                      item.checked
                        ? "border-emerald-400/25 bg-emerald-500/10 opacity-80"
                        : "border-white/10 bg-black/25 hover:border-white/25"
                    }`}
                  >
                    <Checkbox
                      checked={item.checked}
                      onCheckedChange={(v) => onToggleLinkedItem(item, Boolean(v))}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${item.badgeClass}`}
                        >
                          {item.typeLabel}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            item.checked ? "line-through text-slate-400" : "text-white"
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>
                      {item.hint && (
                        <p className="text-[11px] leading-relaxed text-slate-300">{item.hint}</p>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {detail?.liveCheck && handleLiveToggle ? (
            <label className="glass-subtle flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white">
              <Checkbox
                checked={liveChecked}
                onCheckedChange={(v) => handleLiveToggle?.(Boolean(v))}
              />
              <span>{detail.liveCheck.label}</span>
            </label>
          ) : (
            detail?.check && (
              <label className="glass-subtle flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white">
                <Checkbox
                  checked={detail.check.checked}
                  onCheckedChange={(v) => detail.check?.onToggle(Boolean(v))}
                />
                <span>{detail.check.label}</span>
              </label>
            )
          )}

          {detail?.links && detail.links.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {detail.links.map((link, idx) => (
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
