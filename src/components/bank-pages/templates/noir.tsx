"use client";

import { Address, anchor, ContactForm, Count, Logo, NAV, Photo, Shell, T, X, type AnyBankPage } from "@/components/bank-pages/kit";

/**
 * Noir : sombre et premium. Halos à la couleur du thème, cartes en verre
 * dépoli, titres en dégradé, bandeau défilant, grain photo par-dessus tout.
 */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='.55'/></svg>\")";

const CSS = `
.nr { background: #060709; color: #f4f6f8; font-family: var(--bf-grotesk), ui-sans-serif, system-ui, sans-serif; position: relative; }
.nr::after { content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 60; opacity: .07; background-image: ${GRAIN}; mix-blend-mode: overlay; }
.nr .wrap { margin-inline: auto; max-width: 1200px; padding-inline: 20px; }
@media (min-width: 768px) { .nr .wrap { padding-inline: 32px; } }
.nr a { color: inherit; text-decoration: none; }
.nr .soft { color: rgba(244,246,248,.62); }
.nr .faint { color: rgba(244,246,248,.4); }
.nr .glass { background: linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.02)); border: 1px solid rgba(255,255,255,.09); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
.nr .glow { position: absolute; border-radius: 999px; filter: blur(90px); pointer-events: none; background: var(--accent); }
.nr .grad { background: linear-gradient(180deg, #fff 30%, rgba(255,255,255,.55)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.nr .grad-accent { background: linear-gradient(120deg, color-mix(in srgb, var(--accent) 55%, white), var(--accent)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.nr .btn { position: relative; display: inline-flex; align-items: center; gap: 10px; border-radius: 999px; padding: 13px 22px; font-size: 14px; font-weight: 600; background: var(--accent); color: #fff; box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 60%, white) inset, 0 10px 40px -8px color-mix(in srgb, var(--accent) 80%, transparent); transition: transform .25s, box-shadow .25s; }
.nr .btn:hover { transform: translateY(-1px); box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 60%, white) inset, 0 14px 60px -6px var(--accent); }
.nr .ghost { display: inline-flex; align-items: center; gap: 10px; border-radius: 999px; padding: 13px 22px; font-size: 14px; font-weight: 500; border: 1px solid rgba(255,255,255,.16); transition: background .25s, border-color .25s; }
.nr .ghost:hover { background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.3); }
.nr .card { transition: transform .35s cubic-bezier(.2,.7,.2,1), border-color .35s, box-shadow .35s; }
.nr .card:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--accent) 55%, transparent); box-shadow: 0 20px 60px -30px var(--accent); }
@keyframes nr-pulse { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 70%, transparent); } 50% { box-shadow: 0 0 0 6px transparent; } }
.nr .dot { width: 7px; height: 7px; border-radius: 99px; background: var(--accent); animation: nr-pulse 2s infinite; }
.nr .frame { position: relative; border-radius: 28px; padding: 1px; background: linear-gradient(160deg, color-mix(in srgb, var(--accent) 70%, white), rgba(255,255,255,.06) 40%, rgba(255,255,255,.02)); }
.nr .frame > div { border-radius: 27px; overflow: hidden; }
.nr .field { width: 100%; border-radius: 14px; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.04); padding: 13px 15px; font: inherit; color: #fff; outline: none; transition: border-color .2s, background .2s; }
.nr .field:focus { border-color: var(--accent); background: rgba(255,255,255,.07); }
.nr .field::placeholder { color: rgba(255,255,255,.38); }
.nr select.field option { color: #111; }
.nr .line { background: linear-gradient(180deg, var(--accent), transparent); }
.nr .mask-x { -webkit-mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent); mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent); }
`;

export function NoirTemplate({ page }: { page: AnyBankPage }) {
  const ticker = [...page.services.map((service) => service.title), ...page.stats.map((stat) => `${stat.value} ${stat.label}`)];
  return (
    <Shell page={page} className="nr text-[15px]" css={CSS}>
      <header className="sticky top-3 z-50 px-3 md:top-5">
        <div className="glass mx-auto flex h-14 max-w-[880px] items-center justify-between rounded-full pl-5 pr-2">
          <Logo page={page} invert className="text-[15px]" />
          <nav className="hidden items-center gap-1 text-[13px] md:flex">
            {NAV.map((item) => (
              <a key={item} href={anchor(item)} className="soft rounded-full px-3.5 py-2 transition-colors hover:bg-white/5 hover:text-white">
                {item}
              </a>
            ))}
          </nav>
          <a href="#contact" className="btn !px-4 !py-2.5 text-[13px]">
            <X k="cta" />
          </a>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div aria-hidden className="glow left-1/2 top-[-180px] h-[520px] w-[820px] -translate-x-1/2 opacity-40" />
        <div aria-hidden className="glow right-[-200px] top-[260px] h-[360px] w-[360px] opacity-20" />
        <div className="wrap relative pb-16 pt-20 text-center md:pt-28">
          <p className="bank-rise glass mx-auto inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium">
            <span className="dot" />
            <T path="brandName" value={page.brandName} />
            <span className="faint">·</span>
            <T path="tagline" value={page.tagline} className="soft" />
          </p>
          <T
            path="heroTitle"
            value={page.heroTitle}
            as="h1"
            className="grad bank-rise mx-auto mt-8 max-w-[15ch] text-[clamp(42px,7.4vw,96px)] font-semibold leading-[0.98] tracking-[-0.045em]"
          />
          <div className="bank-rise" style={{ "--d": "150ms" } as React.CSSProperties}>
            <T path="heroSubtitle" value={page.heroSubtitle} as="p" multiline className="soft mx-auto mt-7 max-w-[58ch] text-[17px] leading-[1.65]" />
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <a href="#contact" className="btn">
                <X k="cta" /> <span aria-hidden>↗</span>
              </a>
              <a href="#results" className="ghost">
                <X k="cta.secondary" />
              </a>
            </div>
          </div>
          <div className="bank-rise frame mx-auto mt-16 max-w-[1080px] md:mt-20" style={{ "--d": "300ms" } as React.CSSProperties}>
            <div className="relative aspect-[4/3] md:aspect-[16/8]">
              <Photo page={page} slot="hero" priority className="bank-zoom" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#060709] via-transparent to-transparent opacity-80" />
              <div className="absolute inset-x-0 bottom-0 hidden grid-cols-4 gap-px p-3 text-left sm:grid md:p-4">
                {page.stats.map((stat, index) => (
                  <div key={index} className="glass rounded-2xl px-4 py-3">
                    <Count path={`stats.${index}.value`} value={stat.value} className="block text-[22px] font-semibold tracking-tight md:text-[26px]" />
                    <T path={`stats.${index}.label`} value={stat.label} as="p" className="soft text-[11px] md:text-[12px]" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-left sm:hidden">
            {page.stats.map((stat, index) => (
              <div key={index} className="glass rounded-2xl px-4 py-3">
                <Count path={`stats.${index}.value`} value={stat.value} className="block text-[22px] font-semibold tracking-tight" />
                <T path={`stats.${index}.label`} value={stat.label} as="p" className="soft text-[11px]" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mask-x overflow-hidden border-y border-white/[.07] py-5">
        <div className="bank-marquee gap-10 pr-10 text-[clamp(20px,2.6vw,30px)] font-medium tracking-tight" style={{ "--speed": "42s" } as React.CSSProperties}>
          {[0, 1].map((copy) => (
            <div key={copy} aria-hidden={copy === 1} className="flex shrink-0 items-center gap-10">
              {ticker.map((item, index) => (
                <span key={index} className="flex items-center gap-10 whitespace-nowrap">
                  <span className={index % 2 ? "faint" : ""}>{item}</span>
                  <span style={{ color: "var(--accent)" }}>✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section id="services" className="wrap py-24 md:py-32">
        <div className="mx-auto max-w-[720px] text-center" data-reveal>
          <X k="services.eyebrow" as="p" className="text-[12px] font-semibold uppercase tracking-[0.24em]" />
          <X k="services.title" as="h2" className="grad mt-4 text-[clamp(32px,4.6vw,56px)] font-semibold leading-[1.04] tracking-[-0.035em]" />
          <X k="services.intro" as="p" multiline className="soft mt-5 text-[16px] leading-[1.65]" />
        </div>
        <div className="mt-14 grid gap-4 md:grid-cols-2">
          {page.services.map((service, index) => (
            <article key={index} data-reveal style={{ "--d": `${(index % 2) * 100}ms` } as React.CSSProperties} className="glass card relative overflow-hidden rounded-[24px] p-7 md:p-9">
              <div aria-hidden className="glow -right-24 -top-24 h-48 w-48 opacity-[.18]" />
              <span className="grad-accent text-[13px] font-semibold">{String(index + 1).padStart(2, "0")}</span>
              <T path={`services.${index}.title`} value={service.title} as="h3" className="mt-6 text-[26px] font-semibold tracking-[-0.02em]" />
              <T path={`services.${index}.body`} value={service.body} as="p" multiline className="soft mt-3 max-w-[46ch] text-[15px] leading-[1.65]" />
            </article>
          ))}
        </div>
      </section>

      <section id="results" className="relative overflow-hidden border-y border-white/[.07]">
        <div aria-hidden className="glow left-[-160px] top-1/2 h-[420px] w-[420px] -translate-y-1/2 opacity-[.16]" />
        <div className="wrap relative py-24 md:py-32">
          <div className="grid gap-6 md:grid-cols-2 md:items-end" data-reveal>
            <div>
              <X k="results.eyebrow" as="p" className="text-[12px] font-semibold uppercase tracking-[0.24em]" />
              <X k="results.title" as="h2" className="grad mt-4 text-[clamp(32px,4.6vw,56px)] font-semibold leading-[1.04] tracking-[-0.035em]" />
            </div>
            <X k="results.intro" as="p" multiline className="soft text-[15px] leading-[1.65] md:justify-self-end md:max-w-[44ch]" />
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-[24px] border border-white/[.08] bg-white/[.08] sm:grid-cols-2 lg:grid-cols-4">
            {page.results.map((result, index) => (
              <article key={index} data-reveal style={{ "--d": `${index * 90}ms` } as React.CSSProperties} className="bg-[#0a0c0f] p-7">
                <T path={`results.${index}.brand`} value={result.brand} as="p" className="faint text-[12px] uppercase tracking-[0.16em]" />
                <Count path={`results.${index}.metric`} value={result.metric} className="grad-accent mt-6 block text-[52px] font-semibold leading-none tracking-[-0.04em]" />
                <T path={`results.${index}.detail`} value={result.detail} as="p" className="mt-4 text-[15px] font-medium" />
                <T path={`results.${index}.note`} value={result.note} as="p" className="faint mt-1 text-[13px]" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="wrap grid items-center gap-14 py-24 md:grid-cols-2 md:gap-20 md:py-32">
        <div data-reveal>
          <X k="about.eyebrow" as="p" className="text-[12px] font-semibold uppercase tracking-[0.24em]" />
          <X k="about.title" as="h2" className="grad mt-4 text-[clamp(32px,4.2vw,52px)] font-semibold leading-[1.05] tracking-[-0.035em]" />
          <X k="about.p1" as="p" multiline className="soft mt-7 text-[16px] leading-[1.7]" />
          <X k="about.p2" as="p" multiline className="soft mt-4 text-[16px] leading-[1.7]" />
          <ul className="mt-8 grid gap-3">
            {[0, 1, 2].map((index) => (
              <li key={index} className="flex gap-3 text-[15px]">
                <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--accent)" }} />
                <X k={`about.li.${index}`} />
              </li>
            ))}
          </ul>
        </div>
        <div data-reveal style={{ "--d": "120ms" } as React.CSSProperties} className="relative">
          <div aria-hidden className="glow inset-10 opacity-25" />
          <div className="frame relative">
            <div className="aspect-[4/5]">
              <Photo page={page} slot="team" />
            </div>
          </div>
          <div className="glass absolute -bottom-6 left-4 right-4 rounded-2xl p-4 sm:left-auto sm:right-[-12px] sm:w-[280px]">
            <X k="value.0.title" as="p" className="text-[14px] font-semibold" />
            <X k="value.0.body" as="p" multiline className="soft mt-1 text-[12.5px] leading-[1.55]" />
          </div>
        </div>
      </section>

      <section className="wrap pb-24 pt-10 md:pb-32">
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className="glass card rounded-[20px] p-6">
              <X k={`value.${index}.title`} as="h3" className="text-[16px] font-semibold" />
              <X k={`value.${index}.body`} as="p" multiline className="soft mt-2 text-[14px] leading-[1.6]" />
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-white/[.07]">
        <div className="wrap grid gap-14 py-24 md:grid-cols-[0.9fr_1.1fr] md:py-32">
          <div data-reveal className="md:sticky md:top-28 md:self-start">
            <X k="process.eyebrow" as="p" className="text-[12px] font-semibold uppercase tracking-[0.24em]" />
            <X k="process.title" as="h2" className="grad mt-4 text-[clamp(30px,4vw,48px)] font-semibold leading-[1.06] tracking-[-0.035em]" />
            <div className="frame mt-10 hidden md:block">
              <div className="aspect-[4/3]">
                <Photo page={page} slot="workspace" />
              </div>
            </div>
          </div>
          <ol className="relative grid gap-10 pl-8">
            <span aria-hidden className="line absolute bottom-0 left-[7px] top-2 w-px" />
            {[0, 1, 2, 3].map((index) => (
              <li key={index} data-reveal style={{ "--d": `${index * 90}ms` } as React.CSSProperties} className="relative">
                <span aria-hidden className="absolute -left-8 top-1.5 h-[15px] w-[15px] rounded-full border-2 border-[#060709]" style={{ background: "var(--accent)", boxShadow: "0 0 18px var(--accent)" }} />
                <X k={`step.${index}.n`} as="p" className="faint text-[12px] font-semibold tracking-[0.2em]" />
                <X k={`step.${index}.title`} as="h3" className="mt-2 text-[24px] font-semibold tracking-[-0.02em]" />
                <X k={`step.${index}.body`} as="p" multiline className="soft mt-2 max-w-[48ch] text-[15px] leading-[1.65]" />
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="relative overflow-hidden border-y border-white/[.07]">
        <div aria-hidden className="glow left-1/2 top-1/2 h-[300px] w-[700px] -translate-x-1/2 -translate-y-1/2 opacity-[.14]" />
        <figure className="wrap relative py-24 text-center md:py-32" data-reveal>
          <X k="quote.text" as="blockquote" multiline className="mx-auto max-w-[30ch] text-[clamp(24px,3.4vw,42px)] font-medium leading-[1.25] tracking-[-0.025em]" />
          <figcaption className="mt-8 flex items-center justify-center gap-3 text-[13px]">
            <span className="h-9 w-9 overflow-hidden rounded-full">
              <Photo page={page} slot="portrait" />
            </span>
            <X k="quote.by" className="soft" />
          </figcaption>
        </figure>
      </section>

      <section className="wrap py-24 md:py-32">
        <div data-reveal>
          <X k="blog.eyebrow" as="p" className="text-[12px] font-semibold uppercase tracking-[0.24em]" />
          <X k="blog.title" as="h2" className="grad mt-4 text-[clamp(30px,4vw,48px)] font-semibold leading-[1.06] tracking-[-0.035em]" />
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 90}ms` } as React.CSSProperties} className="glass card flex flex-col rounded-[22px] p-6">
              <p className="faint text-[11px] uppercase tracking-[0.18em]">
                <T path="brandName" value={page.brandName} /> · <X k="blog.byline" />
              </p>
              <X k={`post.${index}.title`} as="h3" className="mt-4 text-[19px] font-semibold leading-[1.3] tracking-[-0.01em]" />
              <X k={`post.${index}.body`} as="p" multiline className="soft mt-3 text-[14px] leading-[1.6]" />
              <span aria-hidden className="mt-auto pt-6 text-[13px]" style={{ color: "var(--accent)" }}>
                Read →
              </span>
            </article>
          ))}
        </div>
      </section>

      <section id="contact" className="wrap pb-24 md:pb-32">
        <div className="glass relative overflow-hidden rounded-[32px] p-6 sm:p-10 md:p-14">
          <div aria-hidden className="glow -right-32 -top-32 h-80 w-80 opacity-30" />
          <div className="relative grid gap-12 md:grid-cols-2">
            <div>
              <X k="contact.eyebrow" as="p" className="text-[12px] font-semibold uppercase tracking-[0.24em]" />
              <X k="contact.title" as="h2" className="grad mt-4 text-[clamp(34px,4.8vw,60px)] font-semibold leading-[1.02] tracking-[-0.04em]" />
              <X k="contact.intro" as="p" multiline className="soft mt-5 text-[16px] leading-[1.65]" />
              <dl className="mt-10 grid gap-5 text-[15px]">
                <div>
                  <X k="contact.emailLabel" as="dt" className="faint text-[11px] uppercase tracking-[0.2em]" />
                  <dd className="mt-1">
                    <T path="email" value={page.email} />
                  </dd>
                </div>
                <div>
                  <X k="contact.phoneLabel" as="dt" className="faint text-[11px] uppercase tracking-[0.2em]" />
                  <dd className="mt-1">
                    <T path="phone" value={page.phone} />
                  </dd>
                </div>
                <div>
                  <X k="contact.addressLabel" as="dt" className="faint text-[11px] uppercase tracking-[0.2em]" />
                  <dd className="soft mt-1 leading-[1.6]">
                    <Address page={page} />
                  </dd>
                </div>
              </dl>
            </div>
            <div>
              <X k="contact.formTitle" as="p" className="text-[20px] font-semibold" />
              <p className="soft mt-1 text-[14px]">
                <X k="contact.formIntro" /> <T path="email" value={page.email} />
              </p>
              <ContactForm page={page} className="mt-6" fieldClass="field" buttonClass="btn mt-2 w-full justify-center sm:w-fit" />
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[.07]">
        <div className="wrap faint flex flex-wrap items-center justify-between gap-4 py-8 text-[12px]">
          <Logo page={page} invert className="text-[14px] text-white" />
          <span>
            © <T path="legalName" value={page.legalName} /> · <T path="city" value={page.city} />, <T path="region" value={page.region} />
          </span>
        </div>
      </footer>
    </Shell>
  );
}
