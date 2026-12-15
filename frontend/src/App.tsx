import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { GlassProvider } from "@/components/glass/glass-context";
import { Toaster } from "@/components/ui/sonner";
import { useAuthStore } from "@/store/auth-store";
import { router } from "./router";

export default function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <GlassProvider>
      <RouterProvider router={router} />
      <Toaster richColors position="top-center" />
    </GlassProvider>
  );
}
