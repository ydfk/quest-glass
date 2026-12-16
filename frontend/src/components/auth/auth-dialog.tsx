import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { LockKeyhole, RefreshCw, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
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
import { TurnstileWidget } from "@/components/auth/turnstile-widget";
import { fetchAuthCaptcha, type AuthChallengePayload, type CaptchaChallenge } from "@/lib/api/auth";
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

  const [loginRequiresCaptcha, setLoginRequiresCaptcha] = useState(false);
  const [captchaChallenge, setCaptchaChallenge] = useState<CaptchaChallenge | null>(null);
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [captchaCode, setCaptchaCode] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const isRegister = authDialogMode === "register" && siteConfig.allowRegistration;
  const allowCustomInput = Boolean(siteConfig.allowUserCustomInput);
  const provider = siteConfig.captchaProvider || "builtin";
  const showCaptcha = provider !== "off" && (isRegister || loginRequiresCaptcha);

  const loadBuiltinCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      const challenge = await fetchAuthCaptcha();
      setCaptchaChallenge(challenge);
      setCaptchaCode("");
    } catch {
      setCaptchaChallenge(null);
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authDialogOpen) {
      setPassword("");
      setCaptchaCode("");
      setTurnstileToken("");
      setLoginRequiresCaptcha(false);
      return;
    }
    if (showCaptcha && provider === "builtin") {
      void loadBuiltinCaptcha();
    }
  }, [authDialogOpen, isRegister, showCaptcha, provider, loadBuiltinCaptcha]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) {
      toast.error("请输入用户名和密码");
      return;
    }

    const challenge: AuthChallengePayload = {};
    if (showCaptcha) {
      if (provider === "turnstile" && siteConfig.turnstileSiteKey) {
        if (!turnstileToken) {
          toast.error("请先完成人机验证");
          return;
        }
        challenge.turnstileToken = turnstileToken;
      } else if (provider === "builtin") {
        if (!captchaChallenge?.id || !captchaCode.trim()) {
          toast.error("请输入图片中的验证码");
          return;
        }
        challenge.captchaId = captchaChallenge.id;
        challenge.captchaCode = captchaCode.trim();
      }
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(
          username.trim(),
          password,
          allowCustomInput ? displayName.trim() || undefined : undefined,
          challenge
        );
        toast.success("注册并登录成功，云端存档同步已开启");
      } else {
        const user = await login(username.trim(), password, challenge);
        toast.success(`欢迎回来，${user.displayName || user.username}`);
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "操作失败，请稍后重试";
      toast.error(msg);

      const triggeredCaptcha =
        !isRegister &&
        provider !== "off" &&
        (msg.includes("人机验证") || msg.includes("验证码"));
      if (triggeredCaptcha) {
        setLoginRequiresCaptcha(true);
      }

      if (showCaptcha || triggeredCaptcha) {
        if (provider === "turnstile") {
          setTurnstileResetKey((k) => k + 1);
        } else if (provider === "builtin") {
          void loadBuiltinCaptcha();
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={authDialogOpen} onOpenChange={(open) => !open && closeAuthDialog()}>
      <DialogContent className="glass-panel text-slate-100 sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2 text-xs font-medium text-[var(--qg-primary)]">
            <Sparkles className="h-4 w-4" />
            <span>QuestGlass 云端手札</span>
          </div>
          <DialogTitle className="text-xl font-bold text-white">
            {isRegister ? "注册玩家账号" : "登录 QuestGlass"}
          </DialogTitle>
          <DialogDescription className="text-[var(--qg-muted)]">
            {isRegister
              ? allowCustomInput
                ? "创建账号后，即可跨设备云端同步进度、保存章节笔记并管理多周目存档槽。"
                : "创建账号后，即可跨设备云端同步进度并管理多周目存档槽。"
              : allowCustomInput
                ? "登录后自动解锁云端多端同步、章节个人笔记及多周目存档管理。"
                : "登录后自动解锁云端多端进度同步及多周目存档管理。"}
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
              placeholder={isRegister ? "3~32 位字母、数字、下划线或短横线" : "输入用户名"}
              autoComplete="username"
              className="glass-input"
              minLength={isRegister ? 3 : 1}
              maxLength={32}
              required
            />
          </div>

          {isRegister && allowCustomInput && (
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

          {showCaptcha && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="auth-captcha" className="flex items-center gap-1.5 text-slate-200">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--qg-primary)]" />
                  <span>人机验证</span>
                </Label>
                {provider === "builtin" && (
                  <button
                    type="button"
                    onClick={() => void loadBuiltinCaptcha()}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--qg-muted)] transition hover:text-white"
                  >
                    <RefreshCw className={`h-3 w-3 ${captchaLoading ? "animate-spin" : ""}`} />
                    <span>换一张</span>
                  </button>
                )}
              </div>

              {provider === "turnstile" && siteConfig.turnstileSiteKey ? (
                <TurnstileWidget
                  siteKey={siteConfig.turnstileSiteKey}
                  resetKey={turnstileResetKey}
                  onToken={setTurnstileToken}
                />
              ) : (
                <div className="flex items-center gap-2.5">
                  <Input
                    id="auth-captcha"
                    value={captchaCode}
                    onChange={(e) => setCaptchaCode(e.target.value.toUpperCase())}
                    placeholder="输入右侧 4 位字符"
                    maxLength={8}
                    className="glass-input font-mono uppercase tracking-widest"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => void loadBuiltinCaptcha()}
                    title="点击刷新验证码"
                    className="h-11 w-36 shrink-0 overflow-hidden rounded-xl border border-[var(--qg-border)] bg-black/30 transition hover:opacity-90"
                  >
                    {captchaChallenge?.imageDataUrl ? (
                      <img
                        src={captchaChallenge.imageDataUrl}
                        alt="图形验证码"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-[var(--qg-muted)]">
                        {captchaLoading ? "加载中..." : "点击加载"}
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          <Button type="submit" disabled={submitting} className="w-full font-semibold">
            {submitting ? "处理中..." : isRegister ? "注册并登录" : "登录"}
          </Button>
        </form>

        <div className="mt-2 flex items-center justify-between border-t border-[var(--qg-border)] pt-3 text-xs text-[var(--qg-muted)]">
          {siteConfig.allowRegistration ? (
            isRegister ? (
              <button
                type="button"
                onClick={() => {
                  setLoginRequiresCaptcha(false);
                  openAuthDialog("login");
                }}
                className="inline-flex items-center gap-1.5 text-[var(--qg-primary)] hover:underline"
              >
                <LockKeyhole className="h-3.5 w-3.5" />
                已有账号？返回登录
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthDialog("register")}
                className="inline-flex items-center gap-1.5 text-[var(--qg-primary)] hover:underline"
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
