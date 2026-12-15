import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Gamepad2, LogIn, LogOut, Settings2, Shield, UserCheck } from "lucide-react";
import { LiquidSurface } from "@/components/glass/liquid-surface";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuthDialog } from "@/components/auth/auth-dialog";
import { AccountDialog } from "@/components/auth/password-dialog";
import { fetchPublicGames } from "@/lib/api/public";
import type { GameSummary } from "@/types/game";
import { useAuthStore } from "@/store/auth-store";
import { useThemeStore } from "@/store/theme-store";

export function AppShell() {
  const { user, siteConfig, openAuthDialog, logout, setPasswordDialogOpen } = useAuthStore();
  const { resetTheme } = useThemeStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [games, setGames] = useState<GameSummary[]>([]);

  const isGamePage = location.pathname.startsWith("/g/");
  const activeSlug = isGamePage ? location.pathname.split("/")[2] : "";

  useEffect(() => {
    if (!isGamePage) {
      resetTheme();
    }
  }, [isGamePage, resetTheme]);

  useEffect(() => {
    let cancelled = false;
    fetchPublicGames(user?.role === "admin")
      .then((res) => {
        if (!cancelled) setGames(res.games || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.role, location.pathname]);

  const activeGame = games.find((g) => g.slug === activeSlug);

  return (
    <div className="min-h-screen flex flex-col">
      {/* 顶部悬浮液态玻璃导航栏（全站仅保留克制的高光导航与引导点缀） */}
      <header className="sticky top-3 z-40 mx-auto w-full max-w-7xl px-3 sm:px-6">
        <LiquidSurface cornerRadius={22} displacementScale={16} blurAmount={0.1} elasticity={0.05}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-3">
              <Link
                to="/"
                className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 transition hover:bg-white/5"
              >
                <img src="/logo.svg" alt="QuestGlass" className="h-9 w-9 rounded-xl shadow-md" />
                <div className="leading-tight">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold tracking-tight text-white">QuestGlass</span>
                    <span
                      className="hidden rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-block"
                      style={{
                        borderColor: "color-mix(in srgb, var(--qg-primary) 42%, transparent)",
                        backgroundColor: "color-mix(in srgb, var(--qg-primary) 14%, transparent)",
                        color: "var(--qg-primary)",
                      }}
                    >
                      琉璃路书
                    </span>
                  </div>
                  <p className="hidden text-[11px] text-[var(--qg-muted)] md:block">
                    {siteConfig.siteTitle && siteConfig.siteTitle !== "QuestGlass · 琉璃路书"
                      ? siteConfig.siteTitle
                      : "多游戏任务路线、全收集与奖杯手札"}
                  </p>
                </div>
              </Link>

              {games.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 rounded-full border border-[var(--qg-border)] bg-white/8 px-3 text-xs text-slate-100 hover:bg-white/15"
                    >
                      <Gamepad2 className="h-3.5 w-3.5" style={{ color: "var(--qg-primary)" }} />
                      <span className="max-w-[140px] truncate">
                        {activeGame ? activeGame.title : "切换游戏"}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="start"
                    className="glass-panel w-64 text-slate-100"
                  >
                    <DropdownMenuLabel className="text-xs text-slate-400">选择游戏手册</DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-white/10" />
                    {games.map((g) => (
                      <DropdownMenuItem
                        key={g.id}
                        onClick={() => navigate(`/g/${g.slug}`)}
                        className="cursor-pointer justify-between focus:bg-white/10"
                      >
                        <span className="truncate font-medium">{g.title}</span>
                        {g.status !== "published" && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                            {g.status}
                          </span>
                        )}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            <div className="flex items-center gap-2">
              {user?.role === "admin" && (
                <Button
                  variant={location.pathname.startsWith("/admin") ? "default" : "ghost"}
                  size="sm"
                  onClick={() => navigate("/admin")}
                  className="h-8 gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 text-xs text-slate-100 hover:bg-white/15"
                >
                  <Shield className="h-3.5 w-3.5 text-amber-300" />
                  <span>管理后台</span>
                </Button>
              )}

              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-2 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20"
                    >
                      <UserCheck className="h-3.5 w-3.5 text-emerald-300" />
                      <span className="max-w-[110px] truncate">
                        {user.displayName || user.username}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="glass-panel w-52 text-slate-100"
                  >
                    <DropdownMenuLabel className="text-xs text-slate-400">
                      @{user.username} · {user.role === "admin" ? "管理员" : "玩家"}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-white/10" />
                    <DropdownMenuItem
                      onClick={() => setPasswordDialogOpen(true)}
                      className="cursor-pointer gap-2 focus:bg-white/10"
                    >
                      <Settings2 className="h-4 w-4" />
                      账号与修改密码
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        logout();
                        if (location.pathname.startsWith("/admin")) {
                          navigate("/");
                        }
                      }}
                      className="cursor-pointer gap-2 text-rose-300 focus:bg-rose-500/15 focus:text-rose-200"
                    >
                      <LogOut className="h-4 w-4" />
                      退出登录
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button
                  size="sm"
                  onClick={() => openAuthDialog("login")}
                  className="h-8 gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/25"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>登录 / 同步</span>
                </Button>
              )}
            </div>
          </div>
        </LiquidSurface>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-6 sm:px-6">
        <Outlet />
      </main>

      <AuthDialog />
      <AccountDialog />
    </div>
  );
}
