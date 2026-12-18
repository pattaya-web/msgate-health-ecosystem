import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, CreditCard, FileText, Lock, Phone, Plus, ShieldCheck, TrendingUp } from "lucide-react";
import { SgServiceIcon, sgDelay } from "@/components/agency/sage/brand";
import { PlatformLogo } from "@/components/agency/logo";
import { agencyBase } from "@/lib/agency/base";
import { SG_AUDIENCES, SG_COMMITMENTS, SG_HOME_FAQ, SG_PLANS, SG_SERVICES, SG_STAGES } from "@/lib/agency/sage";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";

/**
 * Accueil de SageResearch Growth : une structure à part d'Oakmont et d'Evermont.
 * Titre centré puis mosaïque de photos, frise « évolution » en quatre étapes,
 * B2B et B2C côte à côte, services en grille bento, prix sur fond clair.
 */
const img = (name: string) => `/agency/sage/${name}.webp`;
const site = AGENCY_SITES.sage;
const COMMIT_ICONS = [Lock, CreditCard, ShieldCheck, FileText];
/** Cases de la grille bento : les deux premiers services prennent plus de place. */
const BENTO = ["lg:col-span-2 lg:row-span-2", "lg:col-span-2", "", "", "lg:col-span-2", "lg:col-span-2"];

export default async function SageHome() {
  const base = await agencyBase("sage");
  const tel = telHref(site.phone);

  return (
    <>
      {/* Accueil : titre centré */}
      <section className="relative overflow-hidden pt-[140px] md:pt-[170px]">
        <div className="sg-dots absolute inset-0" />
        <div className="sg-glow left-1/2 top-0 h-[520px] w-[820px] -translate-x-1/2 bg-[#dccdff]" />
        <div className="sg-wrap relative text-center">
          <p className="sg-in mx-auto inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-[#5b21b6] shadow-[0_0_0_1px_#e2d6ff]">
            <TrendingUp className="h-4 w-4 text-[#7c3aed]" /> Digital marketing for B2B &amp; B2C companies
          </p>
          <h1 className="sg-in mx-auto mt-7 max-w-5xl text-[44px] font-extrabold leading-[0.98] sm:text-[60px] md:text-[78px] xl:text-[92px]" style={sgDelay(80)}>
            Research first. <span className="sg-serif sg-grad-text font-normal">Then growth</span> that keeps evolving.
          </h1>
          <p className="sg-in mx-auto mt-7 max-w-2xl text-[18px] leading-relaxed text-[#625a72] md:text-[20px]" style={sgDelay(160)}>
            SageResearch Growth helps companies find customers on Facebook, Instagram and Google. We study your market, launch the right campaigns and improve them every week,
            whether you sell to businesses or to consumers.
          </p>
          <div className="sg-in mt-9 flex flex-col justify-center gap-3 sm:flex-row" style={sgDelay(240)}>
            <Link href={`${base}/book`} className="sg-btn sg-btn-main !px-7 !py-[18px] !text-[17px]">
              Book a free strategy call <ArrowUpRight className="sg-arrow h-5 w-5" />
            </Link>
            <a href={tel} className="sg-btn sg-btn-line !px-7 !py-[18px] !text-[17px]">
              <Phone className="h-4 w-4" /> {site.phone}
            </a>
          </div>
          <ul className="sg-in mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3 text-[14.5px] font-semibold text-[#372f45]" style={sgDelay(320)}>
            {["Meta & Google specialists", "Your ad accounts stay yours", "Month to month, no lock-in"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-[#7c3aed]" strokeWidth={3} /> {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Mosaïque de photos */}
        <div className="sg-wrap relative mt-14 md:mt-20">
          <div className="grid gap-4 md:grid-cols-[1fr_1.35fr_1fr] md:gap-5">
            <div className="sg-in-clip sg-img relative hidden aspect-[3/4] md:block" style={sgDelay(200)}>
              <Image src={img("b2b")} alt="A B2B business owner on a strategy call" fill sizes="(min-width: 768px) 380px, 100vw" className="object-cover" />
            </div>
            <div className="sg-in-clip sg-img relative aspect-[4/5] md:aspect-[3/4]">
              <Image src={img("hero")} alt="A SageResearch strategist presenting a growth plan to her team" fill priority sizes="(min-width: 768px) 520px, 100vw" className="object-cover" />
              <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/90 p-4 text-left backdrop-blur-md">
                <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.12em] text-[#a39bb2]">
                  <span className="sg-live h-2 w-2 rounded-full bg-[#7c3aed]" /> This week&apos;s plan
                </p>
                <ul className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  {[
                    ["meta", "New audiences in test"],
                    ["googleads", "Search terms cleaned"],
                    ["googleanalytics", "Friday report sent"],
                  ].map(([logo, text]) => (
                    <li key={logo} className="flex items-center gap-2 text-[13px] font-semibold text-[#130b22]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f4efff]">
                        <PlatformLogo id={logo} className="h-3.5 w-3.5" />
                      </span>
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="sg-in-clip sg-img relative hidden aspect-[3/4] md:block" style={sgDelay(300)}>
              <Image src={img("b2c")} alt="A B2C founder packing customer orders" fill sizes="(min-width: 768px) 380px, 100vw" className="object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* Plateformes */}
      <section className="sg-wrap py-14">
        <div className="flex flex-col items-center gap-6 rounded-[28px] bg-[#f9f6ff] px-6 py-8 md:flex-row md:justify-between md:px-10">
          <p className="max-w-[260px] text-center text-[15px] font-bold leading-snug text-[#372f45] md:text-left">Campaigns we research, launch and manage on</p>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5">
            {[
              ["facebook", "Facebook"],
              ["instagram", "Instagram"],
              ["google", "Google Search"],
              ["youtube", "YouTube"],
              ["googleanalytics", "Analytics"],
            ].map(([id, label]) => (
              <span key={id} className="flex items-center gap-2.5 text-[15px] font-semibold text-[#625a72] transition hover:text-[#7c3aed]">
                <PlatformLogo id={id} className="h-6 w-6" /> {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Évolution en quatre étapes */}
      <section className="sg-wrap py-16 md:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="sg-kicker sg-reveal justify-center">How growth evolves</p>
          <h2 className="sg-reveal mt-5 text-[40px] font-extrabold leading-[1] md:text-[62px]" style={sgDelay(80)}>
            Four stages, <span className="sg-serif font-normal text-[#7c3aed]">one direction.</span>
          </h2>
          <p className="sg-reveal mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-[#625a72]" style={sgDelay(140)}>
            Every engagement follows the same path: understand the market, launch carefully, learn from real data and grow what works.
          </p>
        </div>
        <div className="relative mt-14">
          <span className="absolute left-0 right-0 top-[34px] hidden h-[2px] bg-gradient-to-r from-[#3b0f8a] via-[#8b5cf6] to-[#e2d6ff] lg:block" aria-hidden />
          <ol className="grid gap-6 lg:grid-cols-4">
            {SG_STAGES.map((stage, index) => (
              <li key={stage.title} className="sg-reveal relative" style={sgDelay(index * 110)}>
                <span className="sg-display relative z-10 flex h-[68px] w-[68px] items-center justify-center rounded-[22px] bg-white text-[20px] font-extrabold text-[#7c3aed] shadow-[0_0_0_2px_#7c3aed,0_18px_40px_-20px_rgba(109,40,217,0.6)]">
                  0{index + 1}
                </span>
                <div className="sg-card mt-6 overflow-hidden">
                  <div className="relative aspect-[16/10]">
                    <Image src={img(stage.image)} alt="" fill sizes="(min-width: 1024px) 300px, 100vw" className="object-cover" />
                  </div>
                  <div className="p-6">
                    <p className="text-[12.5px] font-bold uppercase tracking-[0.14em] text-[#a39bb2]">{stage.tag}</p>
                    <h3 className="mt-1.5 text-[26px] font-bold">{stage.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#625a72]">{stage.text}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* B2B et B2C */}
      <section className="relative overflow-hidden bg-[#130b22] py-20 text-white md:py-28">
        <div className="sg-glow -left-40 -top-40 h-[480px] w-[480px] bg-[#7c3aed]/50" />
        <div className="sg-glow -bottom-56 right-[-120px] h-[460px] w-[460px] bg-[#c084fc]/30" />
        <div className="sg-wrap relative">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="sg-kicker sg-reveal !text-[#c4b5fd]">Who we help</p>
              <h2 className="sg-reveal mt-5 max-w-2xl text-[40px] font-extrabold leading-[1] md:text-[60px]" style={sgDelay(80)}>
                Businesses or consumers, <span className="sg-serif font-normal text-[#c4b5fd]">we speak both.</span>
              </h2>
            </div>
            <p className="sg-reveal max-w-sm text-[15.5px] leading-relaxed text-white/60" style={sgDelay(140)}>
              The platforms are the same. The buyers, the offers and the way you measure success are not. Each plan starts from who you sell to.
            </p>
          </div>
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            {SG_AUDIENCES.map((item, index) => (
              <article key={item.id} className="sg-reveal overflow-hidden rounded-[28px] bg-white/[0.05] ring-1 ring-white/10" style={sgDelay(index * 120)}>
                <div className="relative aspect-[16/9]">
                  <Image src={img(item.image)} alt="" fill sizes="(min-width: 1024px) 620px, 100vw" className="object-cover" />
                  <span className="sg-grad-bg absolute left-5 top-5 rounded-full px-4 py-1.5 text-[14px] font-extrabold tracking-[0.08em]">{item.label}</span>
                </div>
                <div className="p-7 md:p-9">
                  <h3 className="text-[28px] font-bold md:text-[32px]">{item.title}</h3>
                  <p className="mt-3 text-[16px] leading-relaxed text-white/70">{item.text}</p>
                  <ul className="mt-6 space-y-3">
                    {item.points.map((point) => (
                      <li key={point} className="flex items-start gap-3 text-[15.5px] font-semibold">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7c3aed]">
                          <Check className="h-3 w-3" strokeWidth={3.5} />
                        </span>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Services en grille bento */}
      <section className="sg-wrap py-20 md:py-28">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="sg-kicker sg-reveal">What we do</p>
            <h2 className="sg-reveal mt-5 max-w-2xl text-[40px] font-extrabold leading-[1] md:text-[60px]" style={sgDelay(80)}>
              Everything growth needs, <span className="sg-serif font-normal text-[#7c3aed]">under one roof.</span>
            </h2>
          </div>
          <Link href={`${base}/services`} className="sg-btn sg-btn-ink sg-reveal self-start md:self-auto">
            All services <ArrowRight className="sg-arrow h-4 w-4" />
          </Link>
        </div>
        <div className="mt-12 grid auto-rows-auto gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SG_SERVICES.map((service, index) => (
            <Link
              key={service.id}
              href={`${base}/services#${service.id}`}
              className={`sg-card sg-card-hover sg-reveal group flex flex-col overflow-hidden ${BENTO[index] ?? ""}`}
              style={sgDelay(index * 70)}
            >
              {index === 0 ? (
                <div className="relative aspect-[16/10] lg:aspect-auto lg:flex-1">
                  <Image src={img(service.image)} alt="" fill sizes="(min-width: 1024px) 620px, 100vw" className="object-cover transition duration-700 group-hover:scale-[1.04]" />
                </div>
              ) : null}
              <div className="flex flex-1 flex-col p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4efff] text-[#7c3aed] transition group-hover:bg-[#7c3aed] group-hover:text-white">
                  <SgServiceIcon service={service} />
                </span>
                <h3 className="mt-5 text-[22px] font-bold">{service.title}</h3>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-[#625a72]">{service.lead}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[14.5px] font-bold text-[#7c3aed]">
                  Learn more <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Prix */}
      <section className="bg-[#f9f6ff] py-20 md:py-28">
        <div className="sg-wrap">
          <div className="mx-auto max-w-3xl text-center">
            <p className="sg-kicker sg-reveal justify-center">Simple pricing</p>
            <h2 className="sg-reveal mt-5 text-[40px] font-extrabold leading-[1] md:text-[60px]" style={sgDelay(80)}>
              A fixed monthly fee. <span className="sg-serif font-normal text-[#7c3aed]">Nothing hidden.</span>
            </h2>
            <p className="sg-reveal mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-[#625a72]" style={sgDelay(140)}>
              Ad spend is paid directly by you to Meta and Google. Our fee covers research, strategy, management, creative and reporting.
            </p>
          </div>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {SG_PLANS.map((plan, index) => (
              <div
                key={plan.name}
                className={`sg-reveal relative flex flex-col rounded-[26px] p-8 ${plan.featured ? "sg-grad-bg text-white shadow-[0_40px_80px_-40px_rgba(109,40,217,0.8)] lg:-translate-y-3" : "sg-card"}`}
                style={sgDelay(index * 90)}
              >
                {plan.featured ? <span className="absolute right-6 top-6 rounded-full bg-white px-3 py-1 text-[12px] font-bold text-[#5b21b6]">Most chosen</span> : null}
                <p className={`text-[15px] font-bold ${plan.featured ? "text-white/85" : "text-[#7c3aed]"}`}>{plan.name}</p>
                <p className="sg-display mt-3 text-[44px] font-extrabold leading-none">{plan.price}</p>
                <p className={`mt-1 text-[14px] ${plan.featured ? "text-white/70" : "text-[#625a72]"}`}>{plan.cadence}</p>
                <p className={`mt-4 text-[15px] leading-relaxed ${plan.featured ? "text-white/85" : "text-[#372f45]"}`}>{plan.text}</p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {plan.features.slice(0, 5).map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-[14.5px]">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? "text-white" : "text-[#7c3aed]"}`} strokeWidth={3} /> {feature}
                    </li>
                  ))}
                </ul>
                <Link href={`${base}/pricing`} className={`sg-btn mt-7 ${plan.featured ? "bg-white text-[#3b0f8a] hover:bg-[#f4efff]" : "sg-btn-ink"}`}>
                  See what&apos;s included <ArrowRight className="sg-arrow h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Engagements et appel */}
      <section className="sg-wrap py-20 md:py-28">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="sg-kicker sg-reveal">Our commitments</p>
            <h2 className="sg-reveal mt-5 text-[38px] font-extrabold leading-[1] md:text-[54px]" style={sgDelay(80)}>
              Clear rules, <span className="sg-serif font-normal text-[#7c3aed]">in writing.</span>
            </h2>
            <div className="mt-9 grid gap-6 sm:grid-cols-2">
              {SG_COMMITMENTS.map((item, index) => {
                const Icon = COMMIT_ICONS[index];
                return (
                  <div key={item.title} className="sg-reveal" style={sgDelay(index * 80)}>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f4efff] text-[#7c3aed]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-[19px] font-bold">{item.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-[#625a72]">{item.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="sg-reveal relative" style={sgDelay(120)}>
            <div className="sg-img sg-clip relative aspect-[4/5]">
              <Image src={img("call")} alt="A SageResearch account manager taking a client call" fill sizes="(min-width: 1024px) 480px, 100vw" className="object-cover" />
            </div>
            <div className="sg-float sg-card absolute -bottom-6 left-4 right-4 p-5 sm:left-8 sm:right-auto sm:w-[300px]">
              <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-[#a39bb2]">Talk to a strategist</p>
              <p className="mt-2 text-[16px] font-bold">30 minutes, free, no obligation.</p>
              <Link href={`${base}/book`} className="sg-btn sg-btn-main mt-4 w-full !py-3.5 !text-[15px]">
                Pick a time <ArrowUpRight className="sg-arrow h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="sg-wrap pb-12 pt-6">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <p className="sg-kicker sg-reveal justify-center">FAQ</p>
            <h2 className="sg-reveal mt-5 text-[38px] font-extrabold leading-[1] md:text-[54px]" style={sgDelay(80)}>
              Good <span className="sg-serif font-normal text-[#7c3aed]">questions.</span>
            </h2>
          </div>
          <div className="mt-10 space-y-3">
            {SG_HOME_FAQ.map((item, index) => (
              <details key={item.q} className="sg-faq sg-card sg-reveal px-6 py-5" style={sgDelay(index * 60)}>
                <summary className="flex items-center justify-between gap-4">
                  <span className="text-[17px] font-bold">{item.q}</span>
                  <span className="sg-faq-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f4efff] text-[#7c3aed]">
                    <Plus className="h-4 w-4" />
                  </span>
                </summary>
                <p className="sg-faq-body mt-3 pr-10 text-[15.5px] leading-relaxed text-[#625a72]">{item.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 text-center">
            <Link href={`${base}/faq`} className="inline-flex items-center gap-2 text-[15px] font-bold text-[#7c3aed]">
              <span className="sg-link">Read all questions</span> <ArrowRight className="h-4 w-4" />
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
