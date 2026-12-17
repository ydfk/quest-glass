import { AlertTriangle, Ban, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { LinkedProgressItem } from "@/features/rule-engine/spoiler";

export interface PendingMissionAlert {
  taskKey: string;
  taskTitle: string;
  label: string;
  detail: string;
  pointKeys: string[];
  isIrreversible?: boolean;
  irreversibleNote?: string;
}

interface MissionAlertDialogProps {
  alert: PendingMissionAlert | null;
  items: LinkedProgressItem[];
  onToggleItem: (item: LinkedProgressItem, checked: boolean) => void;
  onCheckAllAndConfirm?: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export function MissionAlertDialog({
  alert,
  items,
  onToggleItem,
  onCheckAllAndConfirm,
  onCancel,
  onConfirm,
}: MissionAlertDialogProps) {
  const uncheckedItems = items.filter((item) => !item.checked);

  return (
    <Dialog open={Boolean(alert)} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="glass-panel max-h-[85vh] overflow-y-auto border-amber-400/30 bg-slate-950/92 text-slate-100 sm:max-w-lg">
        <DialogHeader>
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            <span>防漏核对提醒</span>
            {alert?.isIrreversible && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-200">
                <Ban className="h-3 w-3" />
                不可逆节点
              </span>
            )}
          </div>
          <DialogTitle className="text-lg text-white">{alert?.label}</DialogTitle>
          <DialogDescription className="text-slate-300">{alert?.detail}</DialogDescription>
        </DialogHeader>

        {alert?.isIrreversible && alert.irreversibleNote && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/12 px-3 py-2.5 text-xs leading-relaxed text-rose-100">
            <span className="font-semibold text-rose-200">不可逆警示：</span>
            {alert.irreversibleNote}
          </div>
        )}

        {items.length > 0 && (
          <div className="space-y-2.5 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-100">
                {uncheckedItems.length > 0
                  ? `关联防漏条目（还剩 ${uncheckedItems.length}/${items.length} 项未勾，可直接在此勾选）`
                  : `全部 ${items.length} 项关联条目已核对勾选`}
              </span>
              {uncheckedItems.length === 0 && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
            </div>

            <div className="space-y-2">
              {items.map((item) => (
                <label
                  key={`${item.kind}-${item.key}`}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                    item.checked
                      ? "border-emerald-400/25 bg-emerald-500/10 opacity-80"
                      : "border-white/10 bg-black/30 hover:border-amber-300/35"
                  }`}
                >
                  <Checkbox
                    checked={item.checked}
                    onCheckedChange={(v) => onToggleItem(item, Boolean(v))}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${item.badgeClass}`}
                      >
                        {item.typeLabel}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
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

        <DialogFooter className="flex-wrap gap-2 sm:justify-end">
          <Button variant="secondary" onClick={onCancel}>
            返回核对
          </Button>
          {uncheckedItems.length > 0 && onCheckAllAndConfirm && (
            <Button
              variant="secondary"
              onClick={onCheckAllAndConfirm}
              className="border border-emerald-400/35 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30"
            >
              全勾以上并完成任务
            </Button>
          )}
          <Button onClick={onConfirm}>
            {uncheckedItems.length > 0 ? "仍要确认勾选任务" : "确认勾选任务"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
