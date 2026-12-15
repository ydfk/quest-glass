import { Link, NavLink, Navigate, Outlet } from "react-router-dom";
import { ArrowLeft, Gamepad2, Settings, Users } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";

export function AdminLayout() {
  const { user, initialized } = useAuthStore();

  if (!initialized) {
    return <div className="glass-panel h-48 animate-pulse rounded-3xl" />;
  }

  if (!user || user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  const navItems = [
    { to: "/admin", end: true, label: "游戏与攻略管理", icon: Gamepad2 },
    { to: "/admin/users", end: false, label: "用户权限", icon: Users },
    { to: "/admin/settings", end: false, label: "站点设置", icon: Settings },
  ];

  return (
    <div className="space-y-5 pb-12">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/15"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回大厅
          </Link>

          <nav className="flex flex-wrap gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      isActive
                        ? "bg-white text-slate-950"
                        : "bg-white/5 text-slate-300 hover:bg-white/12 hover:text-white"
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <span className="text-xs text-slate-400">管理员控制台 · @{user.username}</span>
      </div>

      <Outlet />
    </div>
  );
}
