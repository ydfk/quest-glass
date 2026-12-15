import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fetchAdminUsers, updateAdminUser } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import type { UserInfo } from "@/types/game";
import { useAuthStore } from "@/store/auth-store";

export function AdminUsersPage() {
  const { user: currentUser } = useAuthStore();
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await fetchAdminUsers();
      setUsers(res.users || []);
    } catch {
      toast.error("读取用户列表失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  async function handlePatch(u: UserInfo, patch: { role?: string; status?: string }) {
    try {
      await updateAdminUser(u.id, patch);
      toast.success(`已更新 @${u.username}`);
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "更新失败");
    }
  }

  return (
    <div className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
      <div>
        <h1 className="text-xl font-bold text-white">用户与角色管理</h1>
        <p className="text-xs text-slate-400">可授予或收回管理员权限，或禁用异常账号</p>
      </div>

      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl bg-white/5" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2.5 pr-4">用户名</th>
                <th className="py-2.5 pr-4">昵称</th>
                <th className="py-2.5 pr-4">角色</th>
                <th className="py-2.5 pr-4">状态</th>
                <th className="py-2.5">注册时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-mono text-white">@{u.username}</td>
                    <td className="py-3 pr-4 text-slate-200">{u.displayName}</td>
                    <td className="py-3 pr-4">
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => void handlePatch(u, { role: e.target.value })}
                        className="glass-input h-8 rounded-lg px-2 text-xs disabled:opacity-50"
                      >
                        <option value="user">普通玩家</option>
                        <option value="admin">管理员</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={u.status}
                        disabled={isSelf}
                        onChange={(e) => void handlePatch(u, { status: e.target.value })}
                        className="glass-input h-8 rounded-lg px-2 text-xs disabled:opacity-50"
                      >
                        <option value="active">正常</option>
                        <option value="disabled">已禁用</option>
                      </select>
                    </td>
                    <td className="py-3 font-mono text-slate-400">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
