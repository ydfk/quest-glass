import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/client";
import { changePassword, updateProfile } from "@/lib/api/auth";
import { useAuthStore } from "@/store/auth-store";

export function AccountDialog() {
  const { user, siteConfig, passwordDialogOpen, setPasswordDialogOpen, setUser } = useAuthStore();
  const allowCustomInput = Boolean(siteConfig.allowUserCustomInput);
  const [displayName, setDisplayName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (passwordDialogOpen && user) {
      setDisplayName(user.displayName || user.username);
      setCurrentPassword("");
      setNewPassword("");
    }
  }, [passwordDialogOpen, user]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingProfile(true);
    try {
      const updated = await updateProfile(displayName.trim());
      setUser(updated);
      toast.success("昵称已更新");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "更新失败");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("新密码至少需要 6 个字符");
      return;
    }
    setSavingPwd(true);
    try {
      await changePassword(currentPassword, newPassword);
      toast.success("密码已修改，下次登录请使用新密码");
      setCurrentPassword("");
      setNewPassword("");
      setPasswordDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "密码修改失败");
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
      <DialogContent className="glass-panel border-white/15 bg-slate-950/90 text-slate-100 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>账号与安全设置</DialogTitle>
          <DialogDescription className="text-slate-400">
            {allowCustomInput
              ? "修改显示昵称或更新登录密码。默认管理员首次登录后建议立即改密。"
              : "更新登录密码。默认管理员首次登录后建议立即改密。"}
          </DialogDescription>
        </DialogHeader>

        {allowCustomInput && (
          <form onSubmit={handleSaveProfile} className="space-y-3 border-b border-white/10 pb-4">
            <div className="space-y-1.5">
              <Label htmlFor="acc-display">玩家昵称</Label>
              <div className="flex gap-2">
                <Input
                  id="acc-display"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="glass-input"
                  required
                />
                <Button type="submit" variant="secondary" disabled={savingProfile}>
                  {savingProfile ? "保存中" : "保存昵称"}
                </Button>
              </div>
            </div>
          </form>
        )}

        <form onSubmit={handleChangePassword} className="space-y-3 pt-1">
          <div className="space-y-1.5">
            <Label htmlFor="acc-cur-pwd">当前密码</Label>
            <Input
              id="acc-cur-pwd"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="glass-input"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-new-pwd">新密码</Label>
            <Input
              id="acc-new-pwd"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="glass-input"
              minLength={6}
              required
            />
          </div>
          <Button type="submit" disabled={savingPwd} className="w-full">
            {savingPwd ? "提交中..." : "更新密码"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
