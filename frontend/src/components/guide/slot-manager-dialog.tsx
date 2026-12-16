import { useState } from "react";
import { Check, Edit3, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SaveSlotDTO } from "@/lib/api/progress";
import { useAuthStore } from "@/store/auth-store";

interface SlotManagerDialogProps {
  open: boolean;
  slots: SaveSlotDTO[];
  activeSlotId: string;
  onClose: () => void;
  onSwitch: (slotId: string) => Promise<void>;
  onCreate: (name: string) => Promise<void>;
  onRename: (slotId: string, name: string) => Promise<void>;
  onDelete: (slotId: string) => Promise<void>;
}

export function SlotManagerDialog({
  open,
  slots,
  activeSlotId,
  onClose,
  onSwitch,
  onCreate,
  onRename,
  onDelete,
}: SlotManagerDialogProps) {
  const { siteConfig } = useAuthStore();
  const allowCustomInput = Boolean(siteConfig.allowUserCustomInput);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const targetName = allowCustomInput ? newName.trim() : `存档 ${slots.length + 1}`;
    if (!targetName) return;
    await onCreate(targetName);
    setNewName("");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="glass-panel border-white/15 bg-slate-950/90 text-slate-100 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>多周目存档槽管理</DialogTitle>
          <DialogDescription className="text-slate-400">
            为不同周目或不同主机平台创建独立进度存档，随时切换互不干扰。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5">
          {slots.map((slot) => {
            const active = slot.id === activeSlotId;
            const isEditing = editingId === slot.id;
            return (
              <div
                key={slot.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                  active
                    ? "border-sky-400/50 bg-sky-400/10"
                    : "border-white/10 bg-white/5"
                }`}
              >
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="glass-input h-8 text-sm"
                      />
                      <Button
                        size="sm"
                        onClick={async () => {
                          await onRename(slot.id, editName);
                          setEditingId(null);
                        }}
                      >
                        保存
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-white">{slot.slotName}</span>
                        {active && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] text-emerald-300">
                            <Check className="h-3 w-3" />
                            当前使用
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">修订号 v{slot.revision}</p>
                    </>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-1">
                    {!active && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void onSwitch(slot.id)}
                        className="h-8 text-xs"
                      >
                        切换
                      </Button>
                    )}
                    {allowCustomInput && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-slate-300"
                        onClick={() => {
                          setEditingId(slot.id);
                          setEditName(slot.slotName);
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {slots.length > 1 && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-rose-300 hover:bg-rose-500/15"
                        onClick={() => void onDelete(slot.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleCreate} className="mt-2 flex gap-2 border-t border-white/10 pt-3">
          {allowCustomInput && (
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="新存档名称，例如：二周目白金 / 100% 速通"
              className="glass-input"
            />
          )}
          <Button type="submit" className={allowCustomInput ? "shrink-0 gap-1.5" : "w-full gap-1.5"}>
            <Plus className="h-4 w-4" />
            {allowCustomInput ? "新建存档" : `新建存档（存档 ${slots.length + 1}）`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
