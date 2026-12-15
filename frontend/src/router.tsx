import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";
import { AppShell } from "@/components/layout/app-shell";

const HomePage = lazy(() => import("@/pages/home/home-page").then((m) => ({ default: m.HomePage })));
const GameWorkspacePage = lazy(() =>
  import("@/pages/game/game-workspace-page").then((m) => ({ default: m.GameWorkspacePage }))
);
const AdminLayout = lazy(() =>
  import("@/pages/admin/admin-layout").then((m) => ({ default: m.AdminLayout }))
);
const AdminGamesPage = lazy(() =>
  import("@/pages/admin/admin-games-page").then((m) => ({ default: m.AdminGamesPage }))
);
const AdminGameEditorPage = lazy(() =>
  import("@/pages/admin/admin-game-editor-page").then((m) => ({ default: m.AdminGameEditorPage }))
);
const AdminUsersPage = lazy(() =>
  import("@/pages/admin/admin-users-page").then((m) => ({ default: m.AdminUsersPage }))
);
const AdminSettingsPage = lazy(() =>
  import("@/pages/admin/admin-settings-page").then((m) => ({ default: m.AdminSettingsPage }))
);

function withSuspense(node: React.ReactNode) {
  return (
    <Suspense
      fallback={
        <div className="glass-panel mx-auto mt-10 max-w-md rounded-3xl p-8 text-center text-sm text-slate-300">
          正在加载琉璃路书...
        </div>
      }
    >
      {node}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: withSuspense(<HomePage />) },
      { path: "g/:slug", element: withSuspense(<GameWorkspacePage />) },
      {
        path: "admin",
        element: withSuspense(<AdminLayout />),
        children: [
          { index: true, element: withSuspense(<AdminGamesPage />) },
          { path: "games/:id", element: withSuspense(<AdminGameEditorPage />) },
          { path: "users", element: withSuspense(<AdminUsersPage />) },
          { path: "settings", element: withSuspense(<AdminSettingsPage />) },
        ],
      },
    ],
  },
]);
