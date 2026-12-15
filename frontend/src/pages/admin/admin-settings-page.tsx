import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { fetchAdminSettings, updateAdminSettings } from "@/lib/api/admin";
import { useAuthStore } from "@/store/auth-store";
import type { SiteConfig } from "@/types/game";

export function AdminSettingsPage() {
  const { refreshSiteConfig } = useAuthStore();
  const [form, setForm] = useState<SiteConfig>({
    siteTitle: "QuestGlass · 琉璃路书",
    siteNotice: "",
    allowRegistration: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAdminSettings()
      .then((res) => setForm(res))
      .catch(() => toast.error("读取站点配置失败"));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateAdminSettings(form);
      setForm(updated);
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
        <p className="text-xs text-slate-400">控制站点名称、大厅公告横幅与是否允许访客公开注册</p>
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
          <div className="text-xs text-slate-400">
            关闭后，新访客仅可使用游客临时勾选或由管理员账号登录
          </div>
        </div>
      </label>

      <Button type="submit" disabled={saving}>
        {saving ? "保存中..." : "保存设置"}
      </Button>
    </form>
  );
}
