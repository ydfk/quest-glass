interface GameMotifArtProps {
  motif: "triforce" | "vice-sunset" | "default";
  primaryColor: string;
  secondaryColor: string;
  variant?: "hero" | "card";
}

/**
 * 游戏专属视觉纹样层：
 * - triforce: 海拉鲁三角神力与林间翠金光晕
 * - vice-sunset: 罪恶城复古落日圆盘与迈阿密霓虹条纹
 * - default: 通用琉璃星盘罗盘底纹
 */
export function GameMotifArt({
  motif,
  primaryColor,
  secondaryColor,
  variant = "hero",
}: GameMotifArtProps) {
  const isHero = variant === "hero";

  if (motif === "triforce") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* 海拉鲁翡翠底光 */}
        <div
          className="absolute -top-16 -right-10 h-64 w-64 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${secondaryColor}44, transparent 70%)` }}
        />
        {/* 细斜线纹理 */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `repeating-linear-gradient(-35deg, transparent, transparent 22px, ${primaryColor}1c 22px, ${primaryColor}1c 23px)`,
          }}
        />
        {/* 三角神力徽记 */}
        <div
          className={`absolute flex items-center justify-center ${
            isHero ? "top-1/2 right-8 -translate-y-1/2 opacity-28 sm:opacity-38" : "top-3 right-4 opacity-55"
          }`}
        >
          <svg
            viewBox="0 0 120 104"
            className={isHero ? "h-36 w-36 sm:h-44 sm:w-44" : "h-20 w-20"}
            style={{
              color: primaryColor,
              filter: `drop-shadow(0 0 18px ${primaryColor}55)`,
            }}
          >
            <circle cx="60" cy="60" r="48" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" />
            <path
              fill="currentColor"
              d="M60 8 34 53h52ZM34 53 8 98h52ZM86 53 60 98h52Z"
            />
          </svg>
        </div>
      </div>
    );
  }

  if (motif === "vice-sunset") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* 罪恶城霓虹薄荷/珊瑚光晕 */}
        <div
          className="absolute -bottom-16 -left-10 h-56 w-56 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${secondaryColor}2e, transparent 72%)` }}
        />
        <div
          className="absolute -top-12 right-6 h-56 w-56 rounded-full blur-3xl"
          style={{ background: `radial-gradient(circle, ${primaryColor}40, transparent 72%)` }}
        />
        {/* 罪恶城标志性复古落日圆盘（原版 GTA6 手册核心视觉） */}
        <div
          className={`absolute overflow-hidden rounded-full ${
            isHero
              ? "top-1/2 right-8 h-36 w-36 -translate-y-1/2 opacity-40 sm:h-44 sm:w-44"
              : "top-2 right-5 h-20 w-20 opacity-65"
          }`}
          style={{
            background: "linear-gradient(180deg, #ffc49e 0%, #f5799f 82%)",
            boxShadow: `0 0 36px ${primaryColor}55`,
          }}
        >
          <div className="absolute inset-x-0 bottom-[14%] h-[3px] bg-[#2a1a35]/75" />
          <div className="absolute inset-x-0 bottom-[26%] h-[4px] bg-[#2a1a35]/70" />
          <div className="absolute inset-x-0 bottom-[40%] h-[5px] bg-[#2a1a35]/60" />
        </div>
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute -top-14 -right-10 h-52 w-52 rounded-full blur-3xl"
        style={{ background: `radial-gradient(circle, ${primaryColor}38, ${secondaryColor}1a, transparent 72%)` }}
      />
      <div
        className={`absolute flex items-center justify-center ${
          isHero ? "top-1/2 right-8 -translate-y-1/2 opacity-22" : "top-3 right-4 opacity-38"
        }`}
      >
        <svg
          viewBox="0 0 100 100"
          className={isHero ? "h-36 w-36" : "h-16 w-16"}
          style={{ color: primaryColor }}
        >
          <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
          <circle cx="50" cy="50" r="24" fill="none" stroke={secondaryColor} strokeOpacity="0.4" strokeDasharray="4 4" strokeWidth="1.2" />
          <path fill="currentColor" fillOpacity="0.7" d="M50 12 56 44 88 50 56 56 50 88 44 56 12 50 44 44Z" />
        </svg>
      </div>
    </div>
  );
}
