import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight, BarChart3, Check, Plus, ShieldCheck, Sparkles, Target, Zap } from "lucide-react";
import { CtaBand, delay, ServiceIcon } from "@/components/agency/blocks";
import { PlatformLogo } from "@/components/agency/logo";
import { agencyBase } from "@/lib/agency/base";
import { PLATFORM_LOGOS } from "@/lib/agency/logos";
import { FAQS, PILLARS, PROCESS, SERVICES } from "@/lib/agency/content";
import { agencySite } from "@/lib/agency/sites";

const MARQUEE = ["meta", "tiktok", "googleads", "shopify", "instagram", "facebook", "youtube", "google", "googleanalytics", "snapchat", "pinterest"];
const PILLAR_ICONS = [ShieldCheck, BarChart3, Sparkles, Target];

export default async function AgencyHome({ params }: { params: Promise<{ site: string }> }) {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) notFound();
  const base = await agencyBase(slug);
  const img = (name: string) => `/agency/${slug}/${name}.webp`;

  return (
    <>
      {/* Accueil */}
      <section className="relative overflow-hidden pb-16 pt-32 md:pb-24 md:pt-40">
        <div className="ag-grid-bg absolute inset-0" />
        <div className="ag-orb -right-40 -top-32 h-[520px] w-[520px] bg-[#ffb070]" />
        <div className="ag-orb -left-48 top-64 h-[380px] w-[380px] bg-[#ffd9c2]" style={{ animationDelay: "-7s" }} />
        <div className="ag-wrap relative">
          <div className="ag-reveal flex justify-center lg:justify-start">
            <span className="ag-pill">
              <span className="ag-grad-bg flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold text-white">New</span>
              Meta · TikTok · Google Ads for e-commerce
            </span>
          </div>
          <div className="mt-7 grid items-end gap-12 lg:grid-cols-[1.15fr_1fr]">
            <div className="text-center lg:text-left">
              <h1 className="ag-reveal text-[48px] font-bold leading-[0.95] sm:text-[64px] md:text-[88px] xl:text-[100px]" style={delay(80)}>
                We grow brands built to <span className="ag-grad-text">scale.</span>
              </h1>
              <p className="ag-reveal mx-auto mt-7 max-w-xl text-[18px] leading-relaxed text-[#5b6474] md:text-[21px] lg:mx-0" style={delay(160)}>
                {site.brand} {site.brandSuffix} is a US performance marketing agency. We run your Meta, TikTok and Google Ads, manage your ad spend and help your store
                turn traffic into profitable growth.
              </p>
              <div className="ag-reveal mt-9 flex flex-wrap justify-center gap-3 lg:justify-start" style={delay(240)}>
                <Link href={`${base}/book`} className="ag-btn ag-btn-primary !px-7 !py-[18px] !text-[17px]">
                  Book a free strategy call <ArrowUpRight className="ag-arrow h-5 w-5" />
                </Link>
                <Link href={`${base}/services`} className="ag-btn ag-btn-ghost !px-7 !py-[18px] !text-[17px]">
                  Our services
                </Link>
              </div>
              <div className="ag-reveal mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-[14.5px] text-[#5b6474] lg:justify-start" style={delay(320)}>
                {["You own every ad account", "Month-to-month", "Weekly reporting"].map((item) => (
                  <span key={item} className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#fff3ea]">
                      <Check className="h-3 w-3 text-[#ff5b1f]" strokeWidth={3} />
                    </span>
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {/* Visuel : photo + cartes flottantes */}
            <div className="ag-reveal relative mx-auto w-full max-w-[560px]" style={delay(200)}>
              <div className="relative aspect-[4/4.4] overflow-hidden rounded-[36px] shadow-[0_40px_90px_-40px_rgba(10,22,51,0.55)]">
                <Image src={img("hero")} alt="Our team reviewing ad performance" fill priority sizes="(min-width: 1024px) 560px, 92vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a1633]/50 via-transparent to-transparent" />
              </div>
              <div className="absolute -left-4 bottom-10 w-[250px] rounded-[22px] bg-white/90 p-4 shadow-[0_24px_60px_-24px_rgba(10,22,51,0.5)] ring-1 ring-white backdrop-blur-xl md:-left-12">
                <div className="flex items-center justify-between">
                  <p className="text-[12.5px] font-semibold text-[#5b6474]">Growth plan</p>
                  <span className="ag-blink flex items-center gap-1.5 text-[11.5px] font-semibold text-[#16a34a]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" /> Live
                  </span>
                </div>
                <svg viewBox="0 0 220 80" className="mt-2 h-[70px] w-full">
                  <defs>
                    <linearGradient id="ag-hero-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0" stopColor="#ff7a2a" stopOpacity="0.35" />
                      <stop offset="1" stopColor="#ff7a2a" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="ag-hero-line" x1="0" x2="1">
                      <stop offset="0" stopColor="#ff4d1c" />
                      <stop offset="1" stopColor="#ffc46b" />
                    </linearGradient>
                  </defs>
                  <path d="M0 70 C30 66 45 58 70 56 S110 44 130 36 S175 22 220 6 L220 80 L0 80 Z" fill="url(#ag-hero-fill)" />
                  <path className="ag-draw" d="M0 70 C30 66 45 58 70 56 S110 44 130 36 S175 22 220 6" stroke="url(#ag-hero-line)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                </svg>
                <p className="text-[12px] text-[#8a93a3]">Test → learn → scale, every week</p>
              </div>
              <div className="absolute -right-3 top-8 flex items-center gap-2 rounded-full bg-white/90 py-2 pl-2 pr-4 shadow-[0_20px_50px_-20px_rgba(10,22,51,0.5)] ring-1 ring-white backdrop-blur-xl md:-right-8">
                <span className="flex -space-x-2">
                  {["meta", "tiktok", "googleads"].map((id) => (
                    <span key={id} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0a1633] text-white ring-2 ring-white">
                      <PlatformLogo id={id} className="h-4 w-4" />
                    </span>
                  ))}
                </span>
                <span className="text-[13px] font-semibold">3 channels, 1 plan</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Plateformes */}
      <section className="border-y border-[#f1ece6] bg-[#fdfbf9] py-10">
        <p className="ag-wrap text-center text-[13px] font-semibold uppercase tracking-[0.16em] text-[#8a93a3]">Platforms we plan, run and optimize</p>
        <div className="ag-marquee mt-7 overflow-hidden">
          <div className="ag-marquee-track gap-14 pr-14">
            {[...MARQUEE, ...MARQUEE].map((id, index) => (
              <span key={`${id}-${index}`} className="flex shrink-0 items-center gap-3 text-[#9aa1ad] transition-colors hover:text-[#0b1220]" data-cursor>
                <PlatformLogo id={id} className="h-7 w-7" />
                <span className="ag-display text-[20px] font-semibold tracking-tight">{PLATFORM_LOGOS[id]?.name}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Services (bleu nuit) */}
      <section className="relative overflow-hidden bg-[#0a1633] py-24 text-white md:py-32">
        <div className="ag-grid-dark absolute inset-0" />
        <div className="ag-orb -right-40 top-10 h-[420px] w-[420px] bg-[#ff5b1f]/35" />
        <div className="ag-orb -left-40 bottom-0 h-[380px] w-[380px] bg-[#3b5bff]/25" style={{ animationDelay: "-4s" }} />
        <div className="ag-wrap relative">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="ag-eyebrow ag-reveal !text-[#ffa94d]">What we do</p>
              <h2 className="ag-reveal mt-4 max-w-2xl text-[40px] font-bold leading-[1.02] md:text-[64px]" style={delay(80)}>
                Every lever of <span className="ag-grad-text">paid growth.</span>
              </h2>
            </div>
            <Link href={`${base}/services`} className="ag-reveal ag-btn bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15" style={delay(120)}>
              All services <ArrowRight className="ag-arrow h-4 w-4" />
            </Link>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((service, index) => (
              <Link key={service.id} href={`${base}/services#${service.id}`} className="ag-card-dark ag-reveal group block p-7 md:p-8" style={delay(index * 70)}>
                <div className="relative flex items-start justify-between">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.07] text-white ring-1 ring-white/10 transition-all duration-500 group-hover:bg-[#ff5b1f] group-hover:ring-[#ff5b1f]">
                    <ServiceIcon service={service} className="h-6 w-6" />
                  </span>
                  <span className="text-[13px] font-semibold text-white/30">0{index + 1}</span>
                </div>
                <h3 className="relative mt-8 text-[25px] font-bold">{service.title}</h3>
                <p className="relative mt-3 text-[15.5px] leading-relaxed text-white/60">{service.short}</p>
                <span className="relative mt-6 inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[#ffa94d]">
                  Learn more <ArrowUpRight className="h-4 w-4 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Méthode */}
      <section className="ag-wrap py-24 md:py-32">
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <p className="ag-eyebrow ag-reveal">How we work</p>
            <h2 className="ag-reveal mt-4 text-[40px] font-bold leading-[1.02] md:text-[60px]" style={delay(80)}>
              A simple system for <span className="ag-grad-text">compounding growth.</span>
            </h2>
            <p className="ag-reveal mt-6 max-w-md text-[18px] leading-relaxed text-[#5b6474]" style={delay(160)}>
              No black box. Four clear stages, a written plan and weekly reporting, so you always know what we&apos;re doing and why.
            </p>
            <div className="ag-reveal relative mt-10 aspect-[4/3.2] overflow-hidden rounded-[32px]" style={delay(200)}>
              <Image src={img("team")} alt="Strategy session" fill sizes="(min-width: 1024px) 480px, 92vw" className="object-cover transition-transform duration-[1.6s] hover:scale-105" />
            </div>
          </div>
          <div className="space-y-4">
            {PROCESS.map((step, index) => (
              <div key={step.title} className="ag-card ag-reveal flex gap-6 p-7 md:p-9" style={delay(index * 90)}>
                <span className="ag-display ag-grad-text shrink-0 text-[56px] font-bold leading-none md:text-[72px]">0{index + 1}</span>
                <div className="pt-1">
                  <h3 className="text-[26px] font-bold md:text-[30px]">{step.title}</h3>
                  <p className="mt-3 text-[16.5px] leading-relaxed text-[#5b6474]">{step.text}</p>
                </div>
              </div>
            ))}
            <div className="ag-reveal ag-grad-bg flex items-center justify-between gap-6 rounded-[28px] p-7 text-white md:p-9" style={delay(380)}>
              <div>
                <p className="text-[24px] font-bold md:text-[28px]">Then we repeat.</p>
                <p className="mt-1 text-[16px] text-white/85">Each cycle makes the next one smarter.</p>
              </div>
              <Zap className="h-12 w-12 shrink-0 opacity-90" />
            </div>
          </div>
        </div>
      </section>

      {/* Pourquoi nous */}
      <section className="bg-[#fbf8f5] py-24 md:py-32">
        <div className="ag-wrap">
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <div className="ag-reveal relative">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[36px]">
                <Image src={img("strategy")} alt="Media buyer analysing campaigns" fill sizes="(min-width: 1024px) 560px, 92vw" className="object-cover" />
              </div>
              <div className="absolute -bottom-6 -right-2 max-w-[260px] rounded-[24px] bg-[#0a1633] p-6 text-white shadow-[0_30px_60px_-30px_rgba(10,22,51,0.7)] md:-right-8">
                <p className="ag-display text-[22px] font-bold leading-tight">
                  Your budget. <span className="ag-grad-text">Your accounts.</span>
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-white/65">Ad spend is billed by the platforms directly to you. We manage it, you keep full control.</p>
              </div>
            </div>
            <div>
              <p className="ag-eyebrow ag-reveal">Why {site.brand}</p>
              <h2 className="ag-reveal mt-4 text-[40px] font-bold leading-[1.02] md:text-[60px]" style={delay(80)}>
                A partner, not a <span className="ag-grad-text">black box.</span>
              </h2>
              <div className="mt-10 grid gap-4 sm:grid-cols-2">
                {PILLARS.map((pillar, index) => {
                  const Icon = PILLAR_ICONS[index % PILLAR_ICONS.length];
                  return (
                    <div key={pillar.title} className="ag-card ag-reveal p-6" style={delay(index * 80)}>
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fff3ea] text-[#ff5b1f]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="mt-5 text-[19px] font-bold">{pillar.title}</h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-[#5b6474]">{pillar.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Création */}
      <section className="ag-wrap py-24 md:py-32">
        <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <div className="ag-reveal relative min-h-[420px] overflow-hidden rounded-[36px]">
            <Image src={img("creator")} alt="UGC creative production" fill sizes="(min-width: 768px) 700px, 92vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a1633]/85 via-[#0a1633]/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-7 text-white md:p-10">
              <p className="ag-eyebrow !text-[#ffa94d]">Creative studio</p>
              <p className="ag-display mt-3 max-w-md text-[30px] font-bold leading-[1.05] md:text-[40px]">Ads that feel native, built to convert.</p>
            </div>
          </div>
          <div className="grid gap-4">
            <div className="ag-reveal relative min-h-[240px] overflow-hidden rounded-[36px]" style={delay(100)}>
              <Image src={img("ecommerce")} alt="E-commerce brand shoot" fill sizes="(min-width: 768px) 520px, 92vw" className="object-cover" />
            </div>
            <div className="ag-reveal rounded-[36px] bg-[#fff3ea] p-8" style={delay(180)}>
              <p className="ag-display text-[26px] font-bold leading-tight">UGC, statics and motion, every month.</p>
              <p className="mt-3 text-[15.5px] leading-relaxed text-[#5b6474]">Briefs, scripts, creators and editing handled for you, in the formats each platform rewards.</p>
              <Link href={`${base}/services#creative-studio`} className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#ff5b1f]">
                See the creative service <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="ag-wrap pb-6">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="ag-eyebrow ag-reveal">FAQ</p>
            <h2 className="ag-reveal mt-4 text-[40px] font-bold leading-[1.02] md:text-[56px]" style={delay(80)}>
              Questions, <span className="ag-grad-text">answered.</span>
            </h2>
            <Link href={`${base}/faq`} className="ag-reveal ag-btn ag-btn-ghost mt-8" style={delay(160)}>
              All questions <ArrowRight className="ag-arrow h-4 w-4" />
            </Link>
          </div>
          <div className="divide-y divide-[#ebe7e2] border-y border-[#ebe7e2]">
            {FAQS.slice(0, 5).map((item) => (
              <details key={item.q} className="ag-faq group py-6">
                <summary className="flex items-center justify-between gap-6 text-[19px] font-semibold md:text-[21px]">
                  {item.q}
                  <span className="ag-faq-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff3ea] text-[#ff5b1f]">
                    <Plus className="h-5 w-5" />
                  </span>
                </summary>
                <p className="ag-faq-body mt-4 max-w-2xl pr-12 text-[16.5px] leading-relaxed text-[#5b6474]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <CtaBand base={base} />
    </>
  );
}
