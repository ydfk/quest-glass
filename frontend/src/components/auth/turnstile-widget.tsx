import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

interface TurnstileAPI {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: "dark" | "light" | "auto";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileAPI;
  }
}

let turnstileScriptPromise: Promise<TurnstileAPI | null> | null = null;

function loadTurnstileScript(): Promise<TurnstileAPI | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(window.turnstile || null), { once: true });
      existing.addEventListener(
        "error",
        () => {
          existing.remove();
          turnstileScriptPromise = null;
          resolve(null);
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.turnstile || null);
    script.onerror = () => {
      script.remove();
      turnstileScriptPromise = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return turnstileScriptPromise;
}

interface TurnstileWidgetProps {
  siteKey: string;
  resetKey: number;
  onToken: (token: string) => void;
}

export function TurnstileWidget({ siteKey, resetKey, onToken }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    loadTurnstileScript().then((api) => {
      if (cancelled || !containerRef.current || !siteKey) return;
      if (!api) {
        setStatus("error");
        return;
      }
      if (widgetIdRef.current) {
        api.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      setStatus("ready");
      widgetIdRef.current = api.render(containerRef.current, {
        sitekey: siteKey,
        theme: "dark",
        callback: (token) => {
          setStatus("ready");
          onTokenRef.current(token);
        },
        "expired-callback": () => onTokenRef.current(""),
        "error-callback": () => {
          setStatus("error");
          onTokenRef.current("");
        },
      });
    });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, reloadNonce]);

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
      onTokenRef.current("");
    }
  }, [resetKey]);

  return (
    <div className="rounded-2xl border border-[var(--qg-border)] bg-black/25 p-2.5">
      {status === "loading" && (
        <div className="py-3 text-center text-xs text-[var(--qg-muted)]">
          正在加载 Cloudflare 人机验证...
        </div>
      )}
      {status === "error" && (
        <div className="flex items-center justify-between gap-2 px-1 py-2 text-xs text-amber-200">
          <span>人机验证组件加载失败，请检查网络连接</span>
          <button
            type="button"
            onClick={() => {
              onTokenRef.current("");
              setReloadNonce((n) => n + 1);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 transition hover:bg-amber-400/25"
          >
            <RefreshCw className="h-3 w-3" />
            <span>重新加载</span>
          </button>
        </div>
      )}
      <div ref={containerRef} className={status === "error" ? "hidden" : "min-h-[65px]"} />
    </div>
  );
}
