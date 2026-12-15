import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

interface MousePos {
  x: number;
  y: number;
}

interface GlassContextValue {
  mousePos: MousePos;
  mouseOffset: MousePos;
  supportsLiquid: boolean;
}

const GlassContext = createContext<GlassContextValue>({
  mousePos: { x: 0, y: 0 },
  mouseOffset: { x: 0, y: 0 },
  supportsLiquid: false,
});

function detectLiquidSupport(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (reducedMotion) {
    return false;
  }
  const ua = navigator.userAgent || "";
  // jsdom、Firefox 与 Safari 对 SVG feDisplacementMap 折射支持有限，自动降级为高清毛玻璃
  if (/jsdom|firefox/i.test(ua)) {
    return false;
  }
  const isSafari = /safari/i.test(ua) && !/chrome|chromium|edg/i.test(ua);
  if (isSafari) {
    return false;
  }
  return true;
}

export function GlassProvider({ children }: { children: ReactNode }) {
  const [supportsLiquid, setSupportsLiquid] = useState(false);
  const [mousePos, setMousePos] = useState<MousePos>({ x: 0, y: 0 });
  const [mouseOffset, setMouseOffset] = useState<MousePos>({ x: 0, y: 0 });

  useEffect(() => {
    const supported = detectLiquidSupport();
    setSupportsLiquid(supported);
    if (!supported) {
      return;
    }

    let rafId = 0;
    let latestX = window.innerWidth / 2;
    let latestY = window.innerHeight / 2;

    const handleMove = (e: MouseEvent) => {
      latestX = e.clientX;
      latestY = e.clientY;
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        setMousePos({ x: latestX, y: latestY });
        setMouseOffset({
          x: ((latestX - w / 2) / w) * 100,
          y: ((latestY - h / 2) / h) * 100,
        });
      });
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", handleMove);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const value = useMemo(
    () => ({ mousePos, mouseOffset, supportsLiquid }),
    [mousePos, mouseOffset, supportsLiquid]
  );

  return <GlassContext.Provider value={value}>{children}</GlassContext.Provider>;
}

export function useGlassContext() {
  return useContext(GlassContext);
}
