import { PLATFORM_LOGOS } from "@/lib/agency/logos";

/**
 * Le logo : un « O » ouvert dont la flèche monte (croissance), en dégradé
 * orange, puis le nom. `light` pour les fonds bleu nuit.
 */
export function LogoMark({ size = 36, id = "ag-logo" }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="4" y1="36" x2="36" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF4D1C" />
          <stop offset="0.55" stopColor="#FF8A33" />
          <stop offset="1" stopColor="#FFC46B" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${id})`} />
      <path d="M27.5 13.6A10 10 0 1 0 30 20" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M17 23l5.2-5.2 3 3L31 15" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26.6 14.6H31v4.4" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ brand, suffix, light = false }: { brand: string; suffix: string; light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark id={light ? "ag-logo-light" : "ag-logo"} />
      <span className={`ag-display text-[21px] font-bold leading-none tracking-[-0.04em] ${light ? "text-white" : "text-[#0b1220]"}`}>
        {brand}
        <span className={light ? "font-medium text-white/60" : "font-medium text-[#5b6474]"}> {suffix}</span>
      </span>
    </span>
  );
}

/** Un logo de plateforme (Meta, TikTok…) en tracé SVG. */
export function PlatformLogo({ id, className = "h-7 w-7", color }: { id: string; className?: string; color?: string }) {
  const logo = PLATFORM_LOGOS[id];
  if (!logo) return null;
  return (
    <svg viewBox="0 0 24 24" className={className} fill={color ?? "currentColor"} role="img" aria-label={logo.name}>
      <path d={logo.path} />
    </svg>
  );
}
