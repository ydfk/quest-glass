import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LockKeyhole, Sparkles, UserPlus } from "lucide-react";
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
import { useAuthStore } from "@/store/auth-store";

export function AuthDialog() {
  const {
    authDialogOpen,
    authDialogMode,
    siteConfig,
    openAuthDialog,
    closeAuthDialog,
    login,
    register,
  } = useAuthStore();

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRegister = authDialogMode === "register" && siteConfig.allowRegistration;

  useEffect(() => {
    if (!authDialogOpen) {
      setPassword("");
    }
  }, [authDialogOpen]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) {
      toast.error("请输入用户名和密码");
      return;
    }
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(username.trim(), password, displayName.trim() || undefined);
        toast.success("注册并登录成功，云端存档同步已开启");
      } else {
        const user = await login(username.trim(), password);
        toast.success(`欢迎回来，${user.displayName || user.username}`);
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "操作失败，请稍后重试";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={authDialogOpen} onOpenChange={(open) => !open && closeAuthDialog()}>
      <DialogContent className="glass-panel border-white/15 bg-slate-950/85 text-slate-100 sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2 text-xs font-medium text-sky-300">
            <Sparkles className="h-4 w-4" />
            <span>QuestGlass 云端手札</span>
          </div>
          <DialogTitle className="text-xl font-bold text-white">
            {isRegister ? "注册玩家账号" : "登录 QuestGlass"}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            {isRegister
              ? "创建账号后，即可跨设备云端同步进度、保存章节笔记并管理多周目存档槽。"
              : "登录后自动解锁云端多端同步、章节个人笔记及多周目存档管理。"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="auth-username" className="text-slate-200">
              用户名
            </Label>
            <Input
              id="auth-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="输入用户名（至少 2 个字符）"
              autoComplete="username"
              className="glass-input"
              required
            />
          </div>

          {isRegister && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-display" className="text-slate-200">
                玩家昵称（可选）
              </Label>
              <Input
                id="auth-display"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：海拉鲁旅人"
                className="glass-input"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-password" className="text-slate-200">
              密码
            </Label>
            <Input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少 6 位密码"
              autoComplete={isRegister ? "new-password" : "current-password"}
              className="glass-input"
              minLength={6}
              required
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-full font-semibold">
            {submitting ? "处理中..." : isRegister ? "注册并登录" : "登录"}
          </Button>
        </form>

        <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400">
          {siteConfig.allowRegistration ? (
            isRegister ? (
              <button
                type="button"
                onClick={() => openAuthDialog("login")}
                className="inline-flex items-center gap-1.5 text-sky-300 hover:text-sky-200"
              >
                <LockKeyhole className="h-3.5 w-3.5" />
                已有账号？返回登录
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthDialog("register")}
                className="inline-flex items-center gap-1.5 text-sky-300 hover:text-sky-200"
              >
                <UserPlus className="h-3.5 w-3.5" />
                还没有账号？立即注册
              </button>
            )
          ) : (
            <span>管理员已关闭公开注册，如需账号请联系管理员创建。</span>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
