import { CloudUpload, CopyPlus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface GuestMergeDialogProps {
  open: boolean;
  gameTitle: string;
  onResolve: (action: "merge" | "new-slot" | "discard") => Promise<void>;
  onClose: () => void;
}

export function GuestMergeDialog({
  open,
  gameTitle,
  onResolve,
  onClose,
}: GuestMergeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="glass-panel border-white/15 bg-slate-950/90 text-slate-100 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>检测到本地游客进度</DialogTitle>
          <DialogDescription className="text-slate-400">
            你在未登录时已在《{gameTitle}》中勾选了进度记录。希望如何处理这份本地数据？
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-2.5">
          <Button
            onClick={() => void onResolve("merge")}
            className="w-full justify-start gap-2.5"
          >
            <CloudUpload className="h-4 w-4" />
            合并到当前云端激活存档
          </Button>
          <Button
            variant="secondary"
            onClick={() => void onResolve("new-slot")}
            className="w-full justify-start gap-2.5 bg-white/10 text-slate-100 hover:bg-white/15"
          >
            <CopyPlus className="h-4 w-4" />
            另存为独立的新云端存档槽
          </Button>
          <Button
            variant="ghost"
            onClick={() => void onResolve("discard")}
            className="w-full justify-start gap-2.5 text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
          >
            <Trash2 className="h-4 w-4" />
            忽略并清除本地临时记录
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
