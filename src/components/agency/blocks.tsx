import Link from "next/link";
import { ArrowUpRight, Clapperboard, LineChart, Rocket, Search, Wallet } from "lucide-react";
import { PlatformLogo } from "@/components/agency/logo";
import type { Service } from "@/lib/agency/content";

export function ServiceIcon({ service, className = "h-6 w-6" }: { service: Service; className?: string }) {
  if (service.logo) return <PlatformLogo id={service.logo} className={className} />;
  if (service.icon === "spend") return <Wallet className={className} />;
  if (service.icon === "scale") return <Rocket className={className} />;
  if (service.icon === "creative") return <Clapperboard className={className} />;
  if (service.icon === "google") return <Search className={className} />;
  return <LineChart className={className} />;
}

/** L'en-tête d'une page intérieure : grand titre, halo orange, quadrillage. */
export function PageHero({ eyebrow, title, accent, text }: { eyebrow: string; title: string; accent?: string; text: string }) {
  return (
    <section className="relative overflow-hidden pb-14 pt-36 md:pb-20 md:pt-44">
      <div className="ag-grid-bg absolute inset-0" />
      <div className="ag-orb -right-32 -top-24 h-[380px] w-[380px] bg-[#ffb070]" />
      <div className="ag-orb -left-40 top-40 h-[300px] w-[300px] bg-[#ffd9c2]" style={{ animationDelay: "-5s" }} />
      <div className="ag-wrap relative">
        <p className="ag-eyebrow ag-reveal">{eyebrow}</p>
        <h1 className="ag-reveal mt-5 max-w-4xl text-[44px] font-bold leading-[0.98] md:text-[80px]" style={{ ["--ag-delay" as string]: "80ms" }}>
          {title} {accent ? <span className="ag-grad-text">{accent}</span> : null}
        </h1>
        <p className="ag-reveal mt-6 max-w-2xl text-[18px] leading-relaxed text-[#5b6474] md:text-[20px]" style={{ ["--ag-delay" as string]: "160ms" }}>
          {text}
        </p>
      </div>
    </section>
  );
}

/** La bande d'appel à l'action, dégradé orange sur bleu nuit. */
export function CtaBand({ base }: { base: string }) {
  return (
    <section className="ag-wrap py-20 md:py-28">
      <div className="ag-reveal relative overflow-hidden rounded-[36px] bg-[#0a1633] px-6 py-16 text-center text-white md:px-16 md:py-24">
        <div className="ag-grid-dark absolute inset-0" />
        <div className="ag-orb left-1/2 top-[-160px] h-[360px] w-[620px] -translate-x-1/2 bg-[#ff5b1f]/55" />
        <div className="relative">
          <p className="ag-eyebrow !text-[#ffa94d]">Free 30-minute strategy call</p>
          <h2 className="mx-auto mt-5 max-w-3xl text-[38px] font-bold leading-[1.02] md:text-[64px]">
            Ready to <span className="ag-grad-text">grow</span> without guessing?
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-white/65">
            Tell us where your brand is today. We&apos;ll show you where the growth is hiding and what we would do first.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href={`${base}/book`} className="ag-btn ag-btn-primary">
              Book your call <ArrowUpRight className="ag-arrow h-4 w-4" />
            </Link>
            <Link href={`${base}/services`} className="ag-btn bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15">
              Explore services
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function delay(ms: number) {
  return { ["--ag-delay" as string]: `${ms}ms` } as React.CSSProperties;
}
