import { create } from "zustand";
import type { SiteConfig, UserInfo } from "@/types/game";
import { getStoredToken, setStoredToken } from "@/lib/api/client";
import { fetchProfile, loginUser, registerUser } from "@/lib/api/auth";
import { fetchSiteConfig } from "@/lib/api/public";

type AuthDialogMode = "login" | "register";

interface AuthState {
  user: UserInfo | null;
  siteConfig: SiteConfig;
  initialized: boolean;
  authDialogOpen: boolean;
  authDialogMode: AuthDialogMode;
  passwordDialogOpen: boolean;
  bootstrap: () => Promise<void>;
  refreshSiteConfig: () => Promise<void>;
  login: (username: string, password: string) => Promise<UserInfo>;
  register: (username: string, password: string, displayName?: string) => Promise<void>;
  logout: () => void;
  setUser: (user: UserInfo | null) => void;
  openAuthDialog: (mode?: AuthDialogMode) => void;
  closeAuthDialog: () => void;
  setPasswordDialogOpen: (open: boolean) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  siteConfig: {
    siteTitle: "QuestGlass · 琉璃路书",
    siteNotice: "",
    allowRegistration: true,
  },
  initialized: false,
  authDialogOpen: false,
  authDialogMode: "login",
  passwordDialogOpen: false,

  async bootstrap() {
    await get().refreshSiteConfig();
    const token = getStoredToken();
    if (!token) {
      set({ user: null, initialized: true });
      return;
    }
    try {
      const user = await fetchProfile();
      set({ user, initialized: true });
    } catch {
      setStoredToken(null);
      set({ user: null, initialized: true });
    }
  },

  async refreshSiteConfig() {
    try {
      const cfg = await fetchSiteConfig();
      set({ siteConfig: cfg });
      if (cfg.siteTitle) {
        document.title = cfg.siteTitle;
      }
    } catch {
      // 保留默认站点配置
    }
  },

  async login(username, password) {
    const res = await loginUser({ username, password });
    setStoredToken(res.token);
    set({ user: res.user, authDialogOpen: false });
    return res.user;
  },

  async register(username, password, displayName) {
    await registerUser({ username, password, displayName });
    await get().login(username, password);
  },

  logout() {
    setStoredToken(null);
    set({ user: null });
  },

  setUser(user) {
    set({ user });
  },

  openAuthDialog(mode = "login") {
    set({ authDialogOpen: true, authDialogMode: mode });
  },

  closeAuthDialog() {
    set({ authDialogOpen: false });
  },

  setPasswordDialogOpen(open) {
    set({ passwordDialogOpen: open });
  },
}));
