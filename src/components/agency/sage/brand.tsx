import { BarChart3, Clapperboard, MousePointerClick, Search } from "lucide-react";
import { PlatformLogo } from "@/components/agency/logo";
import type { SgService } from "@/lib/agency/sage";

/** Le logo SageResearch : trois barres qui montent dans un carré arrondi (l’évolution, la croissance), en dégradé violet. */
export function SgMark({ size = 38, id = "sg-mark" }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="2" y1="38" x2="38" y2="2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B0F8A" />
          <stop offset="0.5" stopColor="#7C3AED" />
          <stop offset="1" stopColor="#C084FC" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${id})`} />
      <rect x="9" y="22" width="5" height="9" rx="2.5" fill="#fff" fillOpacity="0.55" />
      <rect x="17.5" y="16" width="5" height="15" rx="2.5" fill="#fff" fillOpacity="0.8" />
      <rect x="26" y="9" width="5" height="22" rx="2.5" fill="#fff" />
    </svg>
  );
}

export function SgLogo({ light = false, id }: { light?: boolean; id?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <SgMark id={id ?? (light ? "sg-mark-light" : "sg-mark")} />
      <span className={`sg-display text-[22px] font-extrabold leading-none tracking-[-0.05em] ${light ? "text-white" : "text-[#130b22]"}`}>
        sage<span className={light ? "text-[#c4b5fd]" : "text-[#7c3aed]"}>research</span>
        <span className="sg-serif ml-1 text-[22px] font-normal text-[#8b5cf6]">growth</span>
      </span>
    </span>
  );
}

export function SgServiceIcon({ service, className = "h-6 w-6" }: { service: SgService; className?: string }) {
  if (service.logo) return <PlatformLogo id={service.logo} className={className} />;
  if (service.icon === "creative") return <Clapperboard className={className} />;
  if (service.icon === "cro") return <MousePointerClick className={className} />;
  if (service.icon === "google") return <Search className={className} />;
  return <BarChart3 className={className} />;
}

export function sgDelay(ms: number) {
  return { ["--sg-delay" as string]: `${ms}ms` } as React.CSSProperties;
}

/** L'en-tête d'une page intérieure : petit fil d'Ariane, grand titre, accent en italique rouge. */
export function SgPageHead({ kicker, title, accent, text, children }: { kicker: string; title: string; accent?: string; text: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden pb-14 pt-[150px] md:pb-20 md:pt-[180px]">
      <div className="sg-dots absolute inset-0" />
      <div className="sg-glow -right-40 -top-20 h-[420px] w-[420px] bg-[#dccdff]" />
      <div className="sg-wrap relative">
        <p className="sg-kicker sg-in">{kicker}</p>
        <h1 className="sg-in mt-5 max-w-4xl text-[46px] font-extrabold leading-[0.98] md:text-[80px]" style={sgDelay(80)}>
          {title} {accent ? <span className="sg-serif sg-grad-text font-normal">{accent}</span> : null}
        </h1>
        <p className="sg-in mt-6 max-w-2xl text-[18px] leading-relaxed text-[#625a72] md:text-[20px]" style={sgDelay(160)}>
          {text}
        </p>
        {children}
      </div>
    </section>
  );
}
