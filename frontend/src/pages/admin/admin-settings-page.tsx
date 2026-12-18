import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { fetchAdminSettings, updateAdminSettings } from "@/lib/api/admin";
import { useAuthStore } from "@/store/auth-store";
import type { AdminSiteSettings, CaptchaProvider } from "@/types/game";

const CAPTCHA_OPTIONS: Array<{ value: CaptchaProvider; title: string; desc: string }> = [
  {
    value: "builtin",
    title: "内置图形验证码（推荐，零外部依赖）",
    desc: "本地生成一次性 4 位 SVG 验证码，适合内网或直连部署。",
  },
  {
    value: "turnstile",
    title: "Cloudflare Turnstile（外网无感验证）",
    desc: "需填写下方 Site Key 与 Secret Key；未填完整时自动回退为内置验证码。",
  },
  {
    value: "off",
    title: "关闭验证码（仅保留限流与登录锁定）",
    desc: "不弹窗校验，仅依靠 IP 滑动限流与连续输错锁定进行防护。",
  },
];

export function AdminSettingsPage() {
  const { refreshSiteConfig } = useAuthStore();
  const [form, setForm] = useState<AdminSiteSettings>({
    siteTitle: "QuestGlass · 琉璃路书",
    siteNotice: "",
    allowRegistration: true,
    allowUserCustomInput: false,
    captchaProvider: "builtin",
    turnstileSiteKey: "",
    turnstileSecretKey: "",
    turnstileSecretConfigured: false,
    icpNumber: "",
    policeNumber: "",
    footerText: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAdminSettings()
      .then((res) =>
        setForm({
          ...res,
          captchaProvider: res.captchaProvider || "builtin",
          turnstileSiteKey: res.turnstileSiteKey || "",
          turnstileSecretKey: "",
          icpNumber: res.icpNumber || "",
          policeNumber: res.policeNumber || "",
          footerText: res.footerText || "",
        })
      )
      .catch(() => toast.error("读取站点配置失败"));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateAdminSettings({
        ...form,
        turnstileSecretKey: form.turnstileSecretKey?.trim() || "",
      });
      setForm({
        ...updated,
        turnstileSecretKey: "",
      });
      await refreshSiteConfig();
      toast.success("站点设置已保存并立即生效");
    } catch {
      toast.error("保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-panel max-w-2xl space-y-5 rounded-3xl p-5 sm:p-6">
      <div>
        <h1 className="text-xl font-bold text-white">站点全局设置</h1>
        <p className="text-xs text-[var(--qg-muted)]">
          控制站点名称、大厅公告横幅、注册开关及防暴力破解 / 防恶意注册策略
        </p>
      </div>

      <div className="space-y-1.5">
        <Label>站点标题</Label>
        <Input
          value={form.siteTitle}
          onChange={(e) => setForm((f) => ({ ...f, siteTitle: e.target.value }))}
          className="glass-input"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label>大厅公告（留空则不显示横幅）</Label>
        <Textarea
          value={form.siteNotice}
          onChange={(e) => setForm((f) => ({ ...f, siteNotice: e.target.value }))}
          rows={3}
          placeholder="例如：本周已补充 GTA6 第三章藏宝图与读物位置..."
          className="glass-input"
        />
      </div>

      <label className="glass-subtle flex cursor-pointer items-center gap-2.5 rounded-2xl p-3.5 text-sm text-slate-200">
        <Checkbox
          checked={form.allowRegistration}
          onCheckedChange={(v) => setForm((f) => ({ ...f, allowRegistration: Boolean(v) }))}
        />
        <div>
          <div className="font-medium text-white">允许公开注册新玩家账号</div>
          <div className="text-xs text-[var(--qg-muted)]">
            关闭后，新访客仅可使用游客临时勾选或由管理员账号登录
          </div>
        </div>
      </label>

      <label className="glass-subtle flex cursor-pointer items-center gap-2.5 rounded-2xl p-3.5 text-sm text-slate-200">
        <Checkbox
          checked={Boolean(form.allowUserCustomInput)}
          onCheckedChange={(v) => setForm((f) => ({ ...f, allowUserCustomInput: Boolean(v) }))}
        />
        <div>
          <div className="font-medium text-white">允许玩家手动输入自定义内容</div>
          <div className="text-xs text-[var(--qg-muted)]">
            默认关闭（防止恶意文本写入）。开启后，前台将开放章节个人笔记、自定义玩家昵称与存档槽自定义命名
          </div>
        </div>
      </label>

      {/* 安全与防恶意注册配置 */}
      <div className="space-y-3 rounded-2xl border border-[var(--qg-border)] bg-black/20 p-4">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--qg-primary)]" />
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-white">安全防护与人机验证</h2>
            <p className="text-xs text-[var(--qg-muted)]">
              系统默认始终开启：同 IP 限流（10 分钟 5 次注册 / 5 分钟 15 次登录）、连续失败 3 次触发人机校验、连续失败 5 次锁定账号 15 分钟。
            </p>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <Label className="text-xs text-slate-300">人机验证方式</Label>
          <div className="grid gap-2">
            {CAPTCHA_OPTIONS.map((opt) => {
              const checked = (form.captchaProvider || "builtin") === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                    checked
                      ? "border-[var(--qg-primary)] bg-[color-mix(in_srgb,var(--qg-primary)_10%,transparent)]"
                      : "border-[var(--qg-border)] bg-black/20 hover:bg-white/5"
                  }`}
                >
                  <input
                    type="radio"
                    name="captchaProvider"
                    value={opt.value}
                    checked={checked}
                    onChange={() => setForm((f) => ({ ...f, captchaProvider: opt.value }))}
                    className="mt-1 accent-[var(--qg-primary)]"
                  />
                  <div>
                    <div className="text-xs font-semibold text-white">{opt.title}</div>
                    <div className="text-[11px] text-[var(--qg-muted)]">{opt.desc}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Cloudflare Turnstile 密钥配置（预留，可随时切换启用） */}
        <div className="grid gap-3 pt-1 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-300">Cloudflare Turnstile Site Key</Label>
            <Input
              value={form.turnstileSiteKey || ""}
              onChange={(e) => setForm((f) => ({ ...f, turnstileSiteKey: e.target.value }))}
              placeholder="0x4AAAAAAA..."
              className="glass-input font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-300">
              Turnstile Secret Key（{form.turnstileSecretConfigured ? "已配置" : "未配置"}）
            </Label>
            <Input
              type="password"
              value={form.turnstileSecretKey || ""}
              onChange={(e) => setForm((f) => ({ ...f, turnstileSecretKey: e.target.value }))}
              placeholder={form.turnstileSecretConfigured ? "留空则保留当前已存密钥" : "输入 Secret Key"}
              className="glass-input font-mono text-xs"
            />
          </div>
        </div>
      </div>

      {/* 首页页脚与备案信息 */}
      <div className="space-y-3 rounded-2xl border border-[var(--qg-border)] bg-black/20 p-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-white">页脚与备案信息</h2>
          <p className="text-xs text-[var(--qg-muted)]">
            配置展示在网站首页底部的备案号与版权/说明文案；版本号由系统自动读取当前发布版本。
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-300">ICP 备案号</Label>
            <Input
              value={form.icpNumber || ""}
              onChange={(e) => setForm((f) => ({ ...f, icpNumber: e.target.value }))}
              placeholder="例如：京ICP备2026000001号-1"
              className="glass-input text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-300">公安联网备案号（可选）</Label>
            <Input
              value={form.policeNumber || ""}
              onChange={(e) => setForm((f) => ({ ...f, policeNumber: e.target.value }))}
              placeholder="例如：京公网安备11010502000001号"
              className="glass-input text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-slate-300">页脚版权 / 补充说明（可选）</Label>
          <Input
            value={form.footerText || ""}
            onChange={(e) => setForm((f) => ({ ...f, footerText: e.target.value }))}
            placeholder="例如：© 2026 QuestGlass · 琉璃路书 · 个人非营利游戏攻略站"
            className="glass-input text-xs"
          />
        </div>
      </div>

      <Button type="submit" disabled={saving}>
        {saving ? "保存中..." : "保存设置"}
      </Button>
    </form>
  );
}
