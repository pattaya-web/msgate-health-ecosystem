"use client";

import { Address, anchor, ContactForm, Count, Logo, NAV, Photo, Shell, T, X, type AnyBankPage } from "@/components/bank-pages/kit";
import type { BankImageSlot } from "@/lib/bank-pages/types";

/**
 * Atlas : le cabinet établi. Hero photo plein écran sous un voile sombre,
 * barre de chiffres en verre, services en rangées alternées photo / texte,
 * frise du processus, témoignage, contact en deux panneaux.
 */
const CSS = `
.at { background: #fff; color: #0d1b2a; font-family: var(--bf-manrope), ui-sans-serif, system-ui, sans-serif; }
.at .wrap { margin-inline: auto; max-width: 1200px; padding-inline: 20px; }
@media (min-width: 768px) { .at .wrap { padding-inline: 32px; } }
.at a { color: inherit; text-decoration: none; }
.at .soft { color: #536273; }
.at .eyebrow { display: inline-flex; align-items: center; gap: 10px; font-size: 12px; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; color: var(--accent-deep); }
.at .eyebrow::before { content: ""; width: 26px; height: 2px; background: var(--accent); }
.at .eyebrow.light { color: rgba(255,255,255,.85); }
.at .btn { display: inline-flex; align-items: center; gap: 10px; border-radius: 8px; background: var(--accent); color: #fff; padding: 14px 22px; font-weight: 700; font-size: 14px; transition: background .25s, transform .25s, box-shadow .25s; box-shadow: 0 10px 30px -12px var(--accent); }
.at .btn:hover { background: var(--accent-deep); transform: translateY(-1px); }
.at .btn-outline { background: transparent; border: 1.5px solid rgba(255,255,255,.55); box-shadow: none; }
.at .btn-outline:hover { background: rgba(255,255,255,.1); }
.at .veil { background: linear-gradient(90deg, rgba(8,17,28,.86) 0%, rgba(8,17,28,.55) 48%, rgba(8,17,28,.15) 100%), linear-gradient(0deg, rgba(8,17,28,.7), transparent 45%); }
@media (max-width: 767px) { .at .veil { background: linear-gradient(0deg, rgba(8,17,28,.92) 10%, rgba(8,17,28,.55) 60%, rgba(8,17,28,.35)); } }
.at .glass { background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.18); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.at .img-hover { overflow: hidden; border-radius: 18px; }
.at .img-hover img { transition: transform 1.3s cubic-bezier(.2,.7,.2,1); }
.at .img-hover:hover img { transform: scale(1.04); }
.at .card { border-radius: 18px; border: 1px solid #e3e9ef; background: #fff; transition: transform .35s, box-shadow .35s, border-color .35s; }
.at .card:hover { transform: translateY(-4px); border-color: transparent; box-shadow: 0 24px 50px -28px rgba(13,27,42,.35); }
.at .field { width: 100%; border-radius: 10px; border: 1px solid #d5dee7; background: #fff; padding: 13px 14px; font: inherit; color: inherit; outline: none; transition: border-color .2s, box-shadow .2s; }
.at .field:focus { border-color: var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 15%, transparent); }
.at .tick { position: relative; padding-left: 30px; }
.at .tick::before { content: "✓"; position: absolute; left: 0; top: 1px; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 99px; font-size: 11px; font-weight: 800; background: var(--accent-wash); color: var(--accent-deep); }
`;

const ROW_PHOTOS: BankImageSlot[] = ["team", "workspace", "meeting", "city"];

export function AtlasTemplate({ page }: { page: AnyBankPage }) {
  return (
    <Shell page={page} className="at text-[15px]" css={CSS}>
      <section className="relative isolate flex min-h-[640px] flex-col overflow-hidden text-white md:min-h-[min(92svh,860px)]">
        <div className="absolute inset-0 -z-10">
          <Photo page={page} slot="hero" priority className="bank-zoom" />
          <div className="veil absolute inset-0" />
        </div>

        <header className="relative z-20">
          <div className="wrap flex h-20 items-center justify-between gap-6">
            <Logo page={page} invert className="text-[17px] font-extrabold text-white" />
            <nav className="hidden items-center gap-8 text-[14px] font-semibold text-white/85 md:flex">
              {NAV.map((item) => (
                <a key={item} href={anchor(item)} className="transition-colors hover:text-white">
                  {item}
                </a>
              ))}
            </nav>
            <a href="#contact" className="btn !px-4 !py-2.5 text-[13px]">
              <X k="cta" />
            </a>
          </div>
        </header>

        <div className="wrap relative flex flex-1 flex-col justify-end pb-10 pt-16 md:justify-center md:pb-36">
          <p className="eyebrow light bank-rise">
            <T path="tagline" value={page.tagline} />
          </p>
          <T path="heroTitle" value={page.heroTitle} as="h1" className="bank-rise mt-5 max-w-[17ch] text-[clamp(38px,6.2vw,80px)] font-extrabold leading-[1.02] tracking-[-0.035em]" />
          <div className="bank-rise" style={{ "--d": "150ms" } as React.CSSProperties}>
            <T path="heroSubtitle" value={page.heroSubtitle} as="p" multiline className="mt-6 max-w-[54ch] text-[17px] leading-[1.65] text-white/80" />
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#contact" className="btn">
                <X k="cta" /> <span aria-hidden>→</span>
              </a>
              <a href="#services" className="btn btn-outline">
                <X k="cta.secondary" />
              </a>
            </div>
          </div>
        </div>

        <div className="relative md:absolute md:inset-x-0 md:bottom-0">
          <div className="wrap pb-6 md:pb-8">
            <div className="glass bank-rise grid grid-cols-2 overflow-hidden rounded-2xl md:grid-cols-4" style={{ "--d": "300ms" } as React.CSSProperties}>
              {page.stats.map((stat, index) => (
                <div key={index} className={`px-5 py-4 md:px-7 md:py-5 ${index % 2 === 1 ? "border-l border-white/15" : ""} ${index >= 2 ? "border-t border-white/15 md:border-t-0" : ""} ${index === 2 ? "md:border-l" : ""}`}>
                  <Count path={`stats.${index}.value`} value={stat.value} className="block text-[24px] font-extrabold tracking-[-0.02em] md:text-[30px]" />
                  <T path={`stats.${index}.label`} value={stat.label} as="p" className="text-[12.5px] text-white/70" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-[#e3e9ef]">
        <div className="wrap flex flex-wrap items-center justify-center gap-x-12 gap-y-4 py-8 text-center md:justify-between">
          <span className="soft text-[12px] font-bold uppercase tracking-[0.18em]">
            <X k="results.eyebrow" />
          </span>
          {page.results.map((result, index) => (
            <T key={index} path={`results.${index}.brand`} value={result.brand} className="text-[16px] font-extrabold tracking-[-0.02em] text-[#0d1b2a]/45" />
          ))}
        </div>
      </section>

      <section id="services" className="wrap py-20 md:py-28">
        <div className="mx-auto max-w-[760px] text-center" data-reveal>
          <X k="services.eyebrow" as="p" className="eyebrow" />
          <X k="services.title" as="h2" className="mt-4 text-[clamp(30px,4.2vw,50px)] font-extrabold leading-[1.08] tracking-[-0.03em]" />
          <X k="services.intro" as="p" multiline className="soft mt-4 text-[16px] leading-[1.65]" />
        </div>
        <div className="mt-16 grid gap-16 md:gap-24">
          {page.services.map((service, index) => (
            <article key={index} className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
              <div data-reveal className={`img-hover aspect-[4/3] ${index % 2 === 1 ? "md:order-2" : ""}`}>
                <Photo page={page} slot={ROW_PHOTOS[index % ROW_PHOTOS.length]} />
              </div>
              <div data-reveal style={{ "--d": "120ms" } as React.CSSProperties}>
                <span className="text-[13px] font-extrabold" style={{ color: "var(--accent)" }}>
                  {String(index + 1).padStart(2, "0")} / {String(page.services.length).padStart(2, "0")}
                </span>
                <T path={`services.${index}.title`} value={service.title} as="h3" className="mt-3 text-[clamp(26px,3vw,38px)] font-extrabold tracking-[-0.03em]" />
                <T path={`services.${index}.body`} value={service.body} as="p" multiline className="soft mt-4 max-w-[46ch] text-[16px] leading-[1.7]" />
                <X k={`pillar.${index % 3}.title`} as="p" className="tick mt-6 text-[14.5px] font-semibold" />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="results" className="bg-[#f4f7fa]">
        <div className="wrap py-20 md:py-28">
          <div className="grid gap-6 md:grid-cols-2 md:items-end" data-reveal>
            <div>
              <X k="results.eyebrow" as="p" className="eyebrow" />
              <X k="results.title" as="h2" className="mt-4 text-[clamp(30px,4.2vw,50px)] font-extrabold leading-[1.08] tracking-[-0.03em]" />
            </div>
            <X k="results.intro" as="p" multiline className="soft text-[15.5px] leading-[1.65] md:max-w-[46ch] md:justify-self-end" />
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {page.results.map((result, index) => (
              <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className="card p-6">
                <T path={`results.${index}.brand`} value={result.brand} as="p" className="soft text-[12.5px] font-bold uppercase tracking-[0.12em]" />
                <Count path={`results.${index}.metric`} value={result.metric} className="mt-6 block text-[48px] font-extrabold leading-none tracking-[-0.04em]" />
                <div className="my-5 h-[3px] w-10 rounded-full" style={{ background: "var(--accent)" }} />
                <T path={`results.${index}.detail`} value={result.detail} as="p" className="text-[15px] font-bold" />
                <T path={`results.${index}.note`} value={result.note} as="p" className="soft mt-1 text-[13px]" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="wrap grid gap-12 py-20 md:grid-cols-[0.95fr_1.05fr] md:items-center md:gap-20 md:py-28">
        <div data-reveal className="relative">
          <div className="img-hover aspect-[4/5]">
            <Photo page={page} slot="portrait" />
          </div>
          <div className="absolute -bottom-6 -right-2 rounded-2xl bg-[#0d1b2a] px-6 py-5 text-white shadow-2xl md:-right-8">
            <Count path="stats.0.value" value={page.stats[0]?.value ?? ""} className="block text-[34px] font-extrabold leading-none" />
            <T path="stats.0.label" value={page.stats[0]?.label ?? ""} as="p" className="mt-1 text-[12.5px] text-white/65" />
          </div>
        </div>
        <div data-reveal style={{ "--d": "100ms" } as React.CSSProperties}>
          <X k="about.eyebrow" as="p" className="eyebrow" />
          <X k="about.title" as="h2" className="mt-4 text-[clamp(30px,4vw,48px)] font-extrabold leading-[1.08] tracking-[-0.03em]" />
          <X k="about.p1" as="p" multiline className="soft mt-6 text-[16px] leading-[1.75]" />
          <X k="about.p2" as="p" multiline className="soft mt-4 text-[16px] leading-[1.75]" />
          <ul className="mt-7 grid gap-3 text-[15px] font-semibold">
            {[0, 1, 2].map((index) => (
              <X key={index} k={`about.li.${index}`} as="li" className="tick" />
            ))}
          </ul>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="rounded-xl bg-[#f4f7fa] p-4">
                <X k={`value.${index}.title`} as="h3" className="text-[14.5px] font-extrabold" />
                <X k={`value.${index}.body`} as="p" multiline className="soft mt-1 text-[13px] leading-[1.55]" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#0d1b2a] text-white">
        <div className="wrap py-20 md:py-28">
          <div className="mx-auto max-w-[720px] text-center" data-reveal>
            <X k="process.eyebrow" as="p" className="eyebrow light" />
            <X k="process.title" as="h2" className="mt-4 text-[clamp(28px,3.8vw,46px)] font-extrabold leading-[1.1] tracking-[-0.03em]" />
          </div>
          <ol className="relative mt-16 grid gap-10 md:grid-cols-4 md:gap-6">
            <span aria-hidden className="absolute left-[11px] top-3 h-[calc(100%-24px)] w-px bg-white/15 md:left-0 md:right-0 md:top-[11px] md:h-px md:w-auto" />
            {[0, 1, 2, 3].map((index) => (
              <li key={index} data-reveal style={{ "--d": `${index * 100}ms` } as React.CSSProperties} className="relative pl-10 md:pl-0 md:pt-12">
                <span aria-hidden className="absolute left-0 top-0 grid h-[23px] w-[23px] place-items-center rounded-full border-4 border-[#0d1b2a]" style={{ background: "var(--accent)", boxShadow: "0 0 0 1px var(--accent)" }} />
                <X k={`step.${index}.n`} as="p" className="text-[13px] font-extrabold" />
                <X k={`step.${index}.title`} as="h3" className="mt-2 text-[21px] font-extrabold tracking-[-0.02em]" />
                <X k={`step.${index}.body`} as="p" multiline className="mt-2 text-[14.5px] leading-[1.65] text-white/65" />
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="wrap py-20 md:py-28">
        <figure data-reveal className="mx-auto grid max-w-[980px] items-center gap-8 rounded-[24px] bg-[#f4f7fa] p-7 md:grid-cols-[180px_1fr] md:gap-12 md:p-12">
          <div className="mx-auto h-[140px] w-[140px] overflow-hidden rounded-full md:h-[180px] md:w-[180px]">
            <Photo page={page} slot="team" />
          </div>
          <div>
            <div aria-hidden className="text-[18px] tracking-[3px]" style={{ color: "var(--accent)" }}>
              ★★★★★
            </div>
            <X k="quote.text" as="blockquote" multiline className="mt-4 text-[clamp(20px,2.4vw,28px)] font-semibold leading-[1.4] tracking-[-0.015em]" />
            <X k="quote.by" as="figcaption" className="soft mt-5 text-[14px] font-bold" />
          </div>
        </figure>
      </section>

      <section className="wrap pb-20 md:pb-28">
        <div className="flex flex-wrap items-end justify-between gap-4" data-reveal>
          <div>
            <X k="blog.eyebrow" as="p" className="eyebrow" />
            <X k="blog.title" as="h2" className="mt-4 text-[clamp(28px,3.6vw,44px)] font-extrabold leading-[1.1] tracking-[-0.03em]" />
          </div>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className="card overflow-hidden">
              <div className="aspect-[16/10] overflow-hidden">
                <Photo page={page} slot={(["city", "workspace", "meeting"] as BankImageSlot[])[index]} />
              </div>
              <div className="p-6">
                <p className="soft text-[11.5px] font-bold uppercase tracking-[0.14em]">
                  <T path="brandName" value={page.brandName} /> · <X k="blog.byline" />
                </p>
                <X k={`post.${index}.title`} as="h3" className="mt-3 text-[18px] font-extrabold leading-[1.3] tracking-[-0.015em]" />
                <X k={`post.${index}.body`} as="p" multiline className="soft mt-2 text-[14px] leading-[1.6]" />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="contact" className="wrap pb-20 md:pb-28">
        <div className="grid overflow-hidden rounded-[24px] shadow-[0_30px_80px_-40px_rgba(13,27,42,.45)] md:grid-cols-[0.9fr_1.1fr]">
          <div className="relative isolate overflow-hidden p-8 text-white md:p-12" style={{ background: "var(--accent-deep)" }}>
            <div aria-hidden className="absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full opacity-30" style={{ background: "var(--accent)" }} />
            <X k="contact.eyebrow" as="p" className="eyebrow light" />
            <X k="contact.title" as="h2" className="mt-4 text-[clamp(30px,3.8vw,44px)] font-extrabold leading-[1.08] tracking-[-0.03em]" />
            <X k="contact.intro" as="p" multiline className="mt-4 text-[15.5px] leading-[1.65] text-white/80" />
            <dl className="mt-10 grid gap-5 text-[15px]">
              <div>
                <X k="contact.phoneLabel" as="dt" className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/55" />
                <dd className="mt-1 font-bold">
                  <T path="phone" value={page.phone} />
                </dd>
              </div>
              <div>
                <X k="contact.emailLabel" as="dt" className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/55" />
                <dd className="mt-1 font-bold">
                  <T path="email" value={page.email} />
                </dd>
              </div>
              <div>
                <X k="contact.addressLabel" as="dt" className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/55" />
                <dd className="mt-1 leading-[1.6] text-white/85">
                  <Address page={page} />
                </dd>
              </div>
            </dl>
          </div>
          <div className="bg-white p-8 md:p-12">
            <X k="contact.formTitle" as="p" className="text-[22px] font-extrabold tracking-[-0.02em]" />
            <p className="soft mt-1 text-[14px]">
              <X k="contact.formIntro" /> <T path="email" value={page.email} />
            </p>
            <ContactForm page={page} className="mt-6" fieldClass="field" buttonClass="btn mt-2 w-full justify-center sm:w-fit" />
          </div>
        </div>
      </section>

      <footer className="bg-[#0d1b2a] text-white">
        <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo page={page} invert className="text-[17px] font-extrabold text-white" />
            <p className="mt-3 max-w-[36ch] text-[14px] leading-[1.6] text-white/60">
              <T path="heroSubtitle" value={page.heroSubtitle} />
            </p>
          </div>
          <nav className="grid content-start gap-2.5 text-[14px] text-white/75">
            {NAV.map((item) => (
              <a key={item} href={anchor(item)} className="w-fit hover:text-white">
                {item}
              </a>
            ))}
          </nav>
          <div className="text-[14px] leading-[1.7] text-white/75">
            <T path="email" value={page.email} />
            <br />
            <T path="phone" value={page.phone} />
            <br />
            <Address page={page} className="text-white/55" />
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="wrap flex flex-wrap justify-between gap-3 py-6 text-[12.5px] text-white/45">
            <span>
              © <T path="legalName" value={page.legalName} />
            </span>
            <span>
              <T path="brandName" value={page.brandName} /> · <T path="tagline" value={page.tagline} />
            </span>
          </div>
        </div>
      </footer>
    </Shell>
  );
}
