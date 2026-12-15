import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useGlassContext } from "./glass-context";

interface LiquidSurfaceProps {
  children: ReactNode;
  className?: string;
  cornerRadius?: number;
  displacementScale?: number;
  blurAmount?: number;
  saturation?: number;
  aberrationIntensity?: number;
  elasticity?: number;
  padding?: string;
  inline?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}

/**
 * 为当前容器宽高生成平滑边缘折射位移贴图（R=X偏移, B=Y偏移），
 * 仅在边缘环带产生光学弯折，中心区域保持文字清晰可读。
 */
function buildRoundedDisplacementMap(width: number, height: number, cornerRadius: number): string {
  if (typeof document === "undefined" || width < 8 || height < 8) return "";
  const w = Math.min(180, Math.max(48, Math.round(width / 3)));
  const h = Math.min(120, Math.max(32, Math.round(height / 3)));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(w, h);
  const data = img.data;
  const rNorm = Math.min(0.45, cornerRadius / Math.min(width, height));

  for (let y = 0; y < h; y++) {
    const ny = y / (h - 1) - 0.5;
    for (let x = 0; x < w; x++) {
      const nx = x / (w - 1) - 0.5;
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      const qx = ax - (0.5 - rNorm);
      const qy = ay - (0.5 - rNorm);
      const edgeDist =
        Math.min(Math.max(qx, qy), 0) +
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) -
        rNorm;

      // 仅在距离边缘约 18% 宽度内产生平滑折射
      const band = Math.max(0, 1 - Math.abs(edgeDist) / 0.16);
      const strength = band * band * (3 - 2 * band);
      const len = Math.hypot(nx, ny) || 1;
      const dx = (nx / len) * strength * 0.45;
      const dy = (ny / len) * strength * 0.45;

      const idx = (y * w + x) * 4;
      data[idx] = Math.round((0.5 + dx) * 255);
      data[idx + 1] = 128;
      data[idx + 2] = Math.round((0.5 + dy) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/**
 * 布局安全的液态玻璃表面组件：
 * - 严格使用单一流式定位容器（block w-full 或 inline-flex w-fit），绝不引入 translate(-50%,-50%) 或 top:50% 偏移；
 * - 所有滤镜、折射、动态棱边高光均以 position: absolute; inset: 0 严格叠放在容器内部；
 * - 在不支持 SVG 位移折射的浏览器或测试环境下自动保持双层高清毛玻璃与流动高光描边。
 */
export function LiquidSurface({
  children,
  className,
  cornerRadius = 24,
  displacementScale = 28,
  blurAmount = 0.18,
  saturation = 150,
  aberrationIntensity = 1.4,
  elasticity = 0.08,
  padding = "0px",
  inline = false,
  onClick,
  style,
}: LiquidSurfaceProps) {
  const filterId = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const { mousePos, mouseOffset, supportsLiquid } = useGlassContext();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dispMapUrl, setDispMapUrl] = useState("");
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setSize((prev) =>
        Math.abs(prev.width - rect.width) > 4 || Math.abs(prev.height - rect.height) > 4
          ? { width: rect.width, height: rect.height }
          : prev
      );
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!supportsLiquid || size.width <= 0 || size.height <= 0) {
      setDispMapUrl("");
      return;
    }
    setDispMapUrl(buildRoundedDisplacementMap(size.width, size.height, cornerRadius));
  }, [supportsLiquid, size.width, size.height, cornerRadius]);

  // 轻微的鼠标磁吸弹性微位移（仅对交互按钮或窄胶囊生效，且偏移极克制）
  let elasticStyle: CSSProperties | undefined;
  if (supportsLiquid && elasticity > 0 && containerRef.current && (mousePos.x || mousePos.y)) {
    const rect = containerRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = mousePos.x - cx;
    const dy = mousePos.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 240 && inline) {
      const factor = (1 - dist / 240) * elasticity * 0.08;
      elasticStyle = {
        transform: `translate3d(${(dx * factor).toFixed(2)}px, ${(dy * factor).toFixed(2)}px, 0)`,
      };
    }
  }

  const blurPx = Math.round(12 + blurAmount * 36);
  const angle = 135 + mouseOffset.x * 0.9;
  const edgeStopA = Math.max(12, 32 + mouseOffset.y * 0.25);
  const edgeStopB = Math.min(88, 68 + mouseOffset.y * 0.35);

  const Tag = onClick ? "button" : "div";

  return (
    <div
      ref={containerRef}
      style={{
        borderRadius: `${cornerRadius}px`,
        ...elasticStyle,
        ...style,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "relative overflow-hidden transition-transform duration-200 ease-out",
        inline ? "inline-flex w-fit" : "block w-full",
        onClick && "active:scale-[0.98]",
        className
      )}
    >
      {/* 仅在支持液态滤镜且位移贴图就绪时挂载 SVG 滤镜 */}
      {supportsLiquid && dispMapUrl && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute h-0 w-0 overflow-hidden"
        >
          <defs>
            <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
              <feImage
                href={dispMapUrl}
                x="0"
                y="0"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                result="DISP_MAP"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="DISP_MAP"
                scale={displacementScale}
                xChannelSelector="R"
                yChannelSelector="B"
                result="DISP_RED"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="DISP_MAP"
                scale={Math.max(4, displacementScale - aberrationIntensity * 3)}
                xChannelSelector="R"
                yChannelSelector="B"
                result="DISP_BLUE"
              />
              <feBlend in="DISP_RED" in2="DISP_BLUE" mode="normal" />
            </filter>
          </defs>
        </svg>
      )}

      {/* 底层半透玻璃基座与背景折射模糊 */}
      <span
        aria-hidden="true"
        style={{
          borderRadius: `${cornerRadius}px`,
          backdropFilter: `blur(${blurPx}px) saturate(${saturation}%)`,
          WebkitBackdropFilter: `blur(${blurPx}px) saturate(${saturation}%)`,
          filter: supportsLiquid && dispMapUrl ? `url(#${filterId})` : undefined,
        }}
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.09] via-slate-900/55 to-slate-950/75"
      />

      {/* 流动光学高光棱边（strict inset-0 mask-composite，不再塌缩成竖线） */}
      <span
        aria-hidden="true"
        style={{
          borderRadius: `${cornerRadius}px`,
          padding: "1px",
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
          background: `linear-gradient(${angle}deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.12) ${edgeStopA}%, rgba(255,255,255,0.38) ${edgeStopB}%, rgba(255,255,255,0.14) 100%)`,
        }}
        className="pointer-events-none absolute inset-0"
      />

      {/* 顶部微高光与交互按压柔光 */}
      <span
        aria-hidden="true"
        style={{ borderRadius: `${cornerRadius}px` }}
        className={cn(
          "pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.18),transparent_60%)] transition-opacity duration-200",
          onClick && hovered ? "opacity-100" : "opacity-65"
        )}
      />

      {/* 实际内容承载层 */}
      <Tag
        type={onClick ? "button" : undefined}
        onClick={onClick}
        style={{ padding }}
        className={cn(
          "relative z-10 w-full text-left",
          onClick && "cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        )}
      >
        {children}
      </Tag>
    </div>
  );
}
