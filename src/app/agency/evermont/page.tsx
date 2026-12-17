import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, CreditCard, FileText, Lock, Plus, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { evDelay } from "@/components/agency/evermont/brand";
import { EvServiceTabs } from "@/components/agency/evermont/ui";
import { PlatformLogo } from "@/components/agency/logo";
import { agencyBase } from "@/lib/agency/base";
import { EV_AUDIENCES, EV_COMMITMENTS, EV_HOME_FAQ, EV_PLANS, EV_SERVICES, EV_STEPS } from "@/lib/agency/evermont";

const img = (name: string) => `/agency/evermont/${name}.webp`;
const PLATFORMS = ["meta", "facebook", "instagram", "tiktok", "googleads", "youtube", "shopify", "googleanalytics"];
const MARQUEE = ["Meta Ads", "TikTok Ads", "Google Shopping", "UGC creative", "Performance Max", "Landing pages", "Spark Ads", "Weekly reporting"];
const COMMIT_ICONS = [Lock, CreditCard, ShieldCheck, FileText];

export default async function EvermontHome() {
  const base = await agencyBase("evermont");

  return (
    <>
      {/* Accueil */}
      <section className="relative overflow-hidden pb-16 pt-[150px] md:pb-24 md:pt-[170px]">
        <div className="ev-dots absolute inset-0" />
        <div className="ev-glow -right-40 top-10 h-[520px] w-[520px] bg-[#ffc2c7]" />
        <div className="ev-wrap relative grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <p className="ev-in inline-flex items-center gap-2 rounded-full bg-[#fff2f2] px-3.5 py-2 text-[13px] font-bold text-[#9b0a1d]">
              <BadgeCheck className="h-4 w-4 text-[#e11d2e]" /> US paid media agency for e-commerce
            </p>
            <h1 className="ev-in mt-6 text-[46px] font-extrabold leading-[0.96] sm:text-[62px] md:text-[78px] xl:text-[88px]" style={evDelay(80)}>
              Ads that help your store <span className="ev-serif ev-grad-text font-normal">grow on purpose.</span>
            </h1>
            <p className="ev-in mt-7 max-w-xl text-[18px] leading-relaxed text-[#6d5f62] md:text-[20px]" style={evDelay(160)}>
              Evermont Growth plans, launches and manages Meta, TikTok and Google Ads for e-commerce brands, with fresh creative every month and a written report every week.
            </p>
            <div className="ev-in mt-9 flex flex-col gap-3 sm:flex-row" style={evDelay(240)}>
              <Link href={`${base}/book`} className="ev-btn ev-btn-red !px-7 !py-[18px] !text-[17px]">
                Get a free growth audit <ArrowUpRight className="ev-arrow h-5 w-5" />
              </Link>
              <Link href={`${base}/pricing`} className="ev-btn ev-btn-line !px-7 !py-[18px] !text-[17px]">
                See pricing
              </Link>
            </div>
            <ul className="ev-in mt-9 flex flex-wrap gap-x-6 gap-y-3 text-[14.5px] font-semibold text-[#3d3033]" style={evDelay(320)}>
              {["Your ad accounts stay yours", "Month to month, no lock-in", "Plans from $1,490 / month"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-[#e11d2e]" strokeWidth={3} /> {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-[520px]">
            <div className="ev-in-clip relative aspect-[4/5] overflow-hidden rounded-[28px]">
              <Image src={img("hero")} alt="Evermont Growth strategists reviewing a client account" fill priority sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
            </div>
            <div className="ev-float ev-card absolute -left-4 bottom-8 w-[250px] p-4 sm:-left-12 sm:w-[270px]" style={{ animationDelay: "-2s" }}>
              <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.12em] text-[#a8999b]">
                <span className="ev-live h-2 w-2 rounded-full bg-[#e11d2e]" /> This week&apos;s plan
              </p>
              <ul className="mt-3 space-y-2.5">
                {[
                  ["meta", "6 new hooks in testing"],
                  ["tiktok", "Spark Ads on 3 creators"],
                  ["googleads", "Shopping feed cleaned"],
                ].map(([logo, text]) => (
                  <li key={logo} className="flex items-center gap-2.5 text-[13.5px] font-semibold">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fff2f2] text-[#17090c]">
                      <PlatformLogo id={logo} className="h-4 w-4" />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="absolute -top-6 right-2 h-[104px] w-[104px] sm:-right-8 sm:h-[118px] sm:w-[118px]">
              <svg viewBox="0 0 120 120" className="ev-spin absolute inset-0 h-full w-full" aria-hidden>
                <defs>
                  <path id="ev-ring" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0" />
                </defs>
                <circle cx="60" cy="60" r="59" fill="#fff" />
                <text fontSize="11" fontWeight="700" letterSpacing="2.2" fill="#17090c">
                  <textPath href="#ev-ring" textLength="282">META · TIKTOK · GOOGLE · CREATIVE ·</textPath>
                </text>
              </svg>
              <span className="ev-grad-bg absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white">
                <ArrowUpRight className="h-6 w-6" />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Plateformes */}
      <section className="border-y border-[#f1e4e5] bg-white py-10">
        <div className="ev-wrap flex flex-col items-center gap-7 lg:flex-row lg:justify-between">
          <p className="max-w-[220px] text-center text-[14px] font-bold leading-snug text-[#6d5f62] lg:text-left">Campaigns we plan, launch and manage on</p>
          <div className="grid grid-cols-4 gap-x-10 gap-y-6 sm:grid-cols-8">
            {PLATFORMS.map((id) => (
              <span key={id} className="flex items-center justify-center text-[#b9acae] transition duration-300 hover:-translate-y-1 hover:text-[#e11d2e]" title={id}>
                <PlatformLogo id={id} className="h-7 w-7 md:h-8 md:w-8" />
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Manifeste */}
      <section className="ev-wrap py-20 md:py-28">
        <p className="ev-kicker ev-reveal">Why Evermont</p>
        <p className="ev-reveal mt-6 max-w-5xl text-[30px] font-bold leading-[1.15] tracking-[-0.035em] md:text-[48px]" style={evDelay(80)}>
          A small senior team that treats your ad budget like its own: <span className="ev-serif font-normal text-[#e11d2e]">careful testing,</span> honest numbers and{" "}
          <span className="ev-serif font-normal text-[#e11d2e]">no long contracts.</span>
        </p>
        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {[
            { icon: UserRound, title: "One dedicated strategist", text: "A senior person who knows your products, your margins and your goals, from the first call onward." },
            { icon: Sparkles, title: "New creative every month", text: "Fresh hooks, angles and formats tested every week, so your account never runs out of ideas." },
            { icon: FileText, title: "A report every Friday", text: "Spend, revenue, what we learned and what we change next, written in plain English." },
          ].map((item, index) => (
            <div key={item.title} className="ev-card ev-card-hover ev-reveal p-7" style={evDelay(index * 90)}>
              <span className="ev-grad-bg flex h-12 w-12 items-center justify-center rounded-2xl text-white">
                <item.icon className="h-6 w-6" />
              </span>
              <h3 className="mt-6 text-[22px] font-bold">{item.title}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-[#6d5f62]">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Services */}
      <section className="bg-[#fff6f6] py-20 md:py-28">
        <div className="ev-wrap">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="ev-kicker ev-reveal">What we do</p>
              <h2 className="ev-reveal mt-5 max-w-2xl text-[40px] font-extrabold leading-[1] md:text-[60px]" style={evDelay(80)}>
                Six services, <span className="ev-serif font-normal text-[#e11d2e]">one growth plan.</span>
              </h2>
            </div>
            <Link href={`${base}/services`} className="ev-btn ev-btn-ink ev-reveal self-start md:self-auto">
              All services <ArrowRight className="ev-arrow h-4 w-4" />
            </Link>
          </div>
          <div className="ev-reveal mt-12" style={evDelay(120)}>
            <EvServiceTabs services={EV_SERVICES} base={base} />
          </div>
        </div>
      </section>

      {/* Bande rouge */}
      <section className="ev-grad-bg overflow-hidden py-7 text-white" aria-hidden>
        <div className="ev-marquee">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center">
              {MARQUEE.map((word) => (
                <span key={`${copy}-${word}`} className="flex items-center whitespace-nowrap px-6 text-[30px] md:text-[44px]">
                  <span className="ev-serif">{word}</span>
                  <span className="ml-12 text-[22px] text-white/60">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Méthode */}
      <section className="ev-wrap py-20 md:py-28">
        <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <p className="ev-kicker ev-reveal">How we work</p>
            <h2 className="ev-reveal mt-5 text-[40px] font-extrabold leading-[1] md:text-[60px]" style={evDelay(80)}>
              From first call to <span className="ev-serif font-normal text-[#e11d2e]">first tests</span> in about a week.
            </h2>
            <div className="ev-img ev-clip relative mt-10 hidden aspect-[16/10] lg:block">
              <Image src={img("desk")} alt="Weekly report and campaign plan on a desk" fill sizes="600px" className="object-cover" />
            </div>
          </div>
          <ol className="relative">
            <span className="absolute bottom-6 left-[27px] top-6 w-[2px] bg-gradient-to-b from-[#e11d2e] via-[#ffb3b9] to-transparent" aria-hidden />
            {EV_STEPS.map((step, index) => (
              <li key={step.title} className="ev-reveal relative flex gap-6 pb-12 last:pb-0" style={evDelay(index * 100)}>
                <span className="ev-display relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-[18px] font-extrabold text-[#e11d2e] shadow-[0_0_0_2px_#e11d2e]">
                  0{index + 1}
                </span>
                <div className="pt-2">
                  <h3 className="text-[24px] font-bold md:text-[28px]">{step.title}</h3>
                  <p className="mt-2 text-[16px] leading-relaxed text-[#6d5f62]">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pour qui */}
      <section className="ev-wrap pb-20 md:pb-28">
        <p className="ev-kicker ev-reveal">Who we help</p>
        <h2 className="ev-reveal mt-5 max-w-3xl text-[40px] font-extrabold leading-[1] md:text-[60px]" style={evDelay(80)}>
          Built for brands that sell <span className="ev-serif font-normal text-[#e11d2e]">real products online.</span>
        </h2>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {EV_AUDIENCES.map((item, index) => (
            <article key={item.title} className="ev-reveal group" style={evDelay(index * 100)}>
              <div className="ev-img relative aspect-[4/5]">
                <Image src={img(item.image)} alt="" fill sizes="(min-width: 768px) 400px, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#17090c]/85 via-[#17090c]/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                  <p className="text-[13px] font-bold text-[#ff8a80]">0{index + 1}</p>
                  <h3 className="mt-1 text-[26px] font-bold">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/80">{item.text}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Prix */}
      <section className="relative overflow-hidden bg-[#17090c] py-20 text-white md:py-28">
        <div className="ev-glow -left-40 -top-40 h-[480px] w-[480px] bg-[#e11d2e]/45" />
        <div className="ev-glow -bottom-56 right-[-100px] h-[460px] w-[460px] bg-[#ff6b5e]/25" />
        <div className="ev-wrap relative">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="ev-kicker ev-reveal !text-[#ff8a80]">Simple pricing</p>
              <h2 className="ev-reveal mt-5 max-w-2xl text-[40px] font-extrabold leading-[1] md:text-[60px]" style={evDelay(80)}>
                A fixed monthly fee. <span className="ev-serif font-normal text-[#ff8a80]">Nothing hidden.</span>
              </h2>
            </div>
            <p className="ev-reveal max-w-sm text-[15.5px] leading-relaxed text-white/60" style={evDelay(140)}>
              Ad spend is paid directly by you to the platforms. Our fee covers strategy, management, creative and reporting.
            </p>
          </div>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {EV_PLANS.map((plan, index) => (
              <div
                key={plan.name}
                className={`ev-reveal relative flex flex-col rounded-[24px] p-7 ${plan.featured ? "bg-white text-[#17090c]" : "bg-white/[0.05] ring-1 ring-white/10"}`}
                style={evDelay(index * 90)}
              >
                {plan.featured ? <span className="ev-grad-bg absolute right-6 top-6 rounded-full px-3 py-1 text-[12px] font-bold text-white">Most chosen</span> : null}
                <p className={`text-[15px] font-bold ${plan.featured ? "text-[#e11d2e]" : "text-[#ff8a80]"}`}>{plan.name}</p>
                <p className="ev-display mt-3 text-[44px] font-extrabold leading-none">{plan.price}</p>
                <p className={`mt-1 text-[14px] ${plan.featured ? "text-[#6d5f62]" : "text-white/55"}`}>{plan.cadence}</p>
                <p className={`mt-4 text-[15px] leading-relaxed ${plan.featured ? "text-[#3d3033]" : "text-white/70"}`}>{plan.text}</p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {plan.features.slice(0, 4).map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-[14.5px]">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? "text-[#e11d2e]" : "text-[#ff8a80]"}`} strokeWidth={3} /> {feature}
                    </li>
                  ))}
                </ul>
                <Link href={`${base}/pricing`} className={`ev-btn mt-7 ${plan.featured ? "ev-btn-red" : "bg-white/10 text-white hover:bg-white/15"}`}>
                  See what&apos;s included <ArrowRight className="ev-arrow h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Engagements */}
      <section className="ev-wrap py-20 md:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div className="ev-img ev-clip relative aspect-[4/3]">
            <Image src={img("call")} alt="An Evermont account manager on a client call" fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
          </div>
          <div>
            <p className="ev-kicker ev-reveal">Our commitments</p>
            <h2 className="ev-reveal mt-5 text-[38px] font-extrabold leading-[1] md:text-[54px]" style={evDelay(80)}>
              Clear rules, <span className="ev-serif font-normal text-[#e11d2e]">in writing.</span>
            </h2>
            <div className="mt-9 grid gap-6 sm:grid-cols-2">
              {EV_COMMITMENTS.map((item, index) => {
                const Icon = COMMIT_ICONS[index];
                return (
                  <div key={item.title} className="ev-reveal" style={evDelay(index * 80)}>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fff2f2] text-[#e11d2e]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-[19px] font-bold">{item.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-[#6d5f62]">{item.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="ev-wrap pb-12">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="ev-kicker ev-reveal">FAQ</p>
            <h2 className="ev-reveal mt-5 text-[38px] font-extrabold leading-[1] md:text-[54px]" style={evDelay(80)}>
              Good <span className="ev-serif font-normal text-[#e11d2e]">questions.</span>
            </h2>
            <p className="ev-reveal mt-5 max-w-sm text-[16px] leading-relaxed text-[#6d5f62]" style={evDelay(140)}>
              Billing, contracts, data, results: everything is answered before you sign anything.
            </p>
            <Link href={`${base}/faq`} className="ev-reveal mt-7 inline-flex items-center gap-2 text-[15px] font-bold text-[#e11d2e]" style={evDelay(200)}>
              <span className="ev-link">Read all questions</span> <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {EV_HOME_FAQ.map((item, index) => (
              <details key={item.q} className="ev-faq ev-card ev-reveal px-6 py-5" style={evDelay(index * 60)}>
                <summary className="flex items-center justify-between gap-4">
                  <span className="text-[17px] font-bold">{item.q}</span>
                  <span className="ev-faq-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fff2f2] text-[#e11d2e]">
                    <Plus className="h-4 w-4" />
                  </span>
                </summary>
                <p className="ev-faq-body mt-3 pr-10 text-[15.5px] leading-relaxed text-[#6d5f62]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
