import { BarChart3, Clapperboard, MousePointerClick, Search } from "lucide-react";
import { PlatformLogo } from "@/components/agency/logo";
import type { EvService } from "@/lib/agency/evermont";

/** Le logo Evermont : deux sommets qui montent (le « mont », la croissance), en dégradé rouge. */
export function EvMark({ size = 38, id = "ev-mark" }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="2" y1="38" x2="38" y2="2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8F0719" />
          <stop offset="0.5" stopColor="#E11D2E" />
          <stop offset="1" stopColor="#FF6B5E" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="20" fill={`url(#${id})`} />
      <path d="M8.5 27.5 15.5 17l4 5.6L25 13l6.5 14.5" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="25" cy="13" r="2.4" fill="#fff" />
    </svg>
  );
}

export function EvLogo({ light = false, id }: { light?: boolean; id?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <EvMark id={id ?? (light ? "ev-mark-light" : "ev-mark")} />
      <span className={`ev-display text-[22px] font-extrabold leading-none tracking-[-0.05em] ${light ? "text-white" : "text-[#17090c]"}`}>
        evermont
        <span className="ev-serif ml-0.5 text-[23px] font-normal text-[#e11d2e]">growth</span>
      </span>
    </span>
  );
}

export function EvServiceIcon({ service, className = "h-6 w-6" }: { service: EvService; className?: string }) {
  if (service.logo) return <PlatformLogo id={service.logo} className={className} />;
  if (service.icon === "creative") return <Clapperboard className={className} />;
  if (service.icon === "cro") return <MousePointerClick className={className} />;
  if (service.icon === "google") return <Search className={className} />;
  return <BarChart3 className={className} />;
}

export function evDelay(ms: number) {
  return { ["--ev-delay" as string]: `${ms}ms` } as React.CSSProperties;
}

/** L'en-tête d'une page intérieure : petit fil d'Ariane, grand titre, accent en italique rouge. */
export function EvPageHead({ kicker, title, accent, text, children }: { kicker: string; title: string; accent?: string; text: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden pb-14 pt-[150px] md:pb-20 md:pt-[180px]">
      <div className="ev-dots absolute inset-0" />
      <div className="ev-glow -right-40 -top-20 h-[420px] w-[420px] bg-[#ffc2c7]" />
      <div className="ev-wrap relative">
        <p className="ev-kicker ev-in">{kicker}</p>
        <h1 className="ev-in mt-5 max-w-4xl text-[46px] font-extrabold leading-[0.98] md:text-[80px]" style={evDelay(80)}>
          {title} {accent ? <span className="ev-serif ev-grad-text font-normal">{accent}</span> : null}
        </h1>
        <p className="ev-in mt-6 max-w-2xl text-[18px] leading-relaxed text-[#6d5f62] md:text-[20px]" style={evDelay(160)}>
          {text}
        </p>
        {children}
      </div>
    </section>
  );
}
