import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface PendingMissionAlert {
  taskKey: string;
  taskTitle: string;
  label: string;
  detail: string;
  missingTitles: string[];
}

interface MissionAlertDialogProps {
  alert: PendingMissionAlert | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function MissionAlertDialog({ alert, onCancel, onConfirm }: MissionAlertDialogProps) {
  return (
    <Dialog open={Boolean(alert)} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="glass-panel border-amber-400/30 bg-slate-950/90 text-slate-100 sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            <span>防漏核对提醒</span>
          </div>
          <DialogTitle className="text-lg text-white">{alert?.label}</DialogTitle>
          <DialogDescription className="text-slate-300">{alert?.detail}</DialogDescription>
        </DialogHeader>

        {alert && alert.missingTitles.length > 0 && (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-xs text-amber-100">
            <span className="font-semibold">尚未勾选的关联条目：</span>
            {alert.missingTitles.join("、")}
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-end">
          <Button variant="secondary" onClick={onCancel}>
            返回核对
          </Button>
          <Button onClick={onConfirm}>确认勾选</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
