import { Award, GitBranch } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { LinkedProgressItem } from "@/features/rule-engine/spoiler";

export function ImpactBadges({ impact }: Pick<LinkedProgressItem, "impact">) {
  return (
    <>
      {impact.affectsEnding && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-rose-200">
          <GitBranch className="size-3" />
          影响结局
        </span>
      )}
      {impact.affectsTrophy && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-400/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-200">
          <Award className="size-3" />
          关联奖杯
        </span>
      )}
    </>
  );
}

export function LinkedChecklist({
  items,
  onToggle,
}: {
  items: LinkedProgressItem[];
  onToggle: (item: LinkedProgressItem, checked: boolean) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-2.5">
      <span className="text-[11px] text-slate-300">关联条目</span>
      {items.map((item) => (
        <label
          key={item.key}
          title={item.hint || item.title}
          className={`inline-flex max-w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition ${
            item.checked
              ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
              : "border-white/15 bg-black/30 text-slate-200 hover:border-white/40"
          }`}
        >
          <Checkbox
            checked={item.checked}
            onCheckedChange={(v) => onToggle(item, Boolean(v))}
            className="size-3.5"
          />
          <LinkedBadges item={item} />
          <span className={item.checked ? "line-through opacity-75" : ""}>{item.title}</span>
        </label>
      ))}
    </div>
  );
}

export function LinkedBadges({ item }: { item: LinkedProgressItem }) {
  return (
    <>
      <ImpactBadges impact={item.impact} />
      <span className="shrink-0 text-[10px] text-slate-300">{item.typeLabel}</span>
    </>
  );
}
