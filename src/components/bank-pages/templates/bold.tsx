"use client";

import { Address, anchor, ContactForm, Count, Logo, NAV, Photo, Shell, T, X, type AnyBankPage } from "@/components/bank-pages/kit";

/**
 * Bold : typo géante en capitales, aplats à la couleur du thème, bordures
 * noires et ombres décalées, bandeau défilant, pastille qui tourne. Une page
 * qui assume d'être vue.
 */
const CSS = `
.bd { background: #f1efe8; color: #0c0c0c; font-family: var(--bf-display), var(--bf-inter), ui-sans-serif, system-ui, sans-serif; }
.bd .body { font-family: var(--bf-inter), ui-sans-serif, system-ui, sans-serif; }
.bd .wrap { margin-inline: auto; max-width: 1280px; padding-inline: 18px; }
@media (min-width: 768px) { .bd .wrap { padding-inline: 36px; } }
.bd a { color: inherit; text-decoration: none; }
.bd .mega { text-transform: uppercase; font-weight: 800; letter-spacing: -0.045em; line-height: .9; overflow-wrap: anywhere; }
.bd .box { border: 2px solid #0c0c0c; background: #fff; box-shadow: 6px 6px 0 #0c0c0c; transition: transform .2s, box-shadow .2s; }
.bd .box.hov:hover { transform: translate(-3px, -3px); box-shadow: 9px 9px 0 #0c0c0c; }
.bd .btn { display: inline-flex; align-items: center; gap: 10px; border: 2px solid #0c0c0c; background: var(--accent); color: #fff; padding: 13px 22px; font-weight: 700; font-size: 14px; text-transform: uppercase; letter-spacing: .02em; box-shadow: 4px 4px 0 #0c0c0c; transition: transform .15s, box-shadow .15s; }
.bd .btn:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0 #0c0c0c; }
.bd .btn:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 #0c0c0c; }
.bd .btn-ink { background: #0c0c0c; color: #f1efe8; }
.bd .accent-bg { background: var(--accent); color: #fff; }
.bd .accent-tx { color: var(--accent); }
.bd .stroke { -webkit-text-stroke: 2px #0c0c0c; color: transparent; }
.bd .field { width: 100%; border: 2px solid #0c0c0c; background: #fff; padding: 13px 14px; font: inherit; color: inherit; outline: none; border-radius: 0; transition: box-shadow .15s; }
.bd .field:focus { box-shadow: 4px 4px 0 var(--accent); }
@keyframes bd-spin { to { transform: rotate(360deg); } }
.bd .spin { animation: bd-spin 16s linear infinite; }
@media (prefers-reduced-motion: reduce) { .bd .spin { animation: none; } }
.bank-editing .spin { animation: none; }
.bd .photo { border: 2px solid #0c0c0c; overflow: hidden; background: #0c0c0c; }
.bd .photo img { filter: saturate(1.05) contrast(1.04); }
`;

export function BoldTemplate({ page }: { page: AnyBankPage }) {
  const ticker = page.services.map((service) => service.title);
  return (
    <Shell page={page} className="bd text-[15px]" css={CSS}>
      <header className="sticky top-0 z-50 border-b-2 border-[#0c0c0c] bg-[#f1efe8]">
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <Logo page={page} className="whitespace-nowrap text-[12px] font-extrabold uppercase tracking-[-0.03em] sm:text-[18px]" />
          <nav className="body hidden items-center gap-7 text-[13px] font-semibold uppercase tracking-[0.06em] md:flex">
            {NAV.map((item) => (
              <a key={item} href={anchor(item)} className="hover:underline hover:decoration-2 hover:underline-offset-4">
                {item}
              </a>
            ))}
          </nav>
          <a href="#contact" className="btn shrink-0 whitespace-nowrap !px-2.5 !py-2 text-[11px] sm:!px-4 sm:text-[12px]">
            <X k="cta" />
          </a>
        </div>
      </header>

      <section className="wrap pb-16 pt-10 md:pb-24 md:pt-16">
        <p className="body bank-rise flex flex-wrap items-center gap-3 text-[12px] font-semibold uppercase tracking-[0.16em]">
          <span className="accent-bg border-2 border-[#0c0c0c] px-2.5 py-1">
            <T path="tagline" value={page.tagline} />
          </span>
          <span>
            <T path="city" value={page.city} />, <T path="region" value={page.region} />
          </span>
        </p>
        <T path="heroTitle" value={page.heroTitle} as="h1" className="mega bank-rise mt-6 text-[clamp(28px,7.6vw,112px)]" />
        <div className="mt-10 grid gap-10 md:grid-cols-[1fr_1.05fr] md:items-end md:gap-12">
          <div className="bank-rise" style={{ "--d": "140ms" } as React.CSSProperties}>
            <T path="heroSubtitle" value={page.heroSubtitle} as="p" multiline className="body max-w-[48ch] text-[18px] leading-[1.6]" />
            <div className="mt-8 flex flex-wrap gap-4">
              <a href="#contact" className="btn">
                <X k="cta" /> <span aria-hidden>→</span>
              </a>
              <a href="#results" className="btn btn-ink">
                <X k="cta.secondary" />
              </a>
            </div>
          </div>
          <div className="bank-rise relative" style={{ "--d": "240ms" } as React.CSSProperties}>
            <div className="photo box aspect-[4/3] md:rotate-[1.5deg]">
              <Photo page={page} slot="hero" priority />
            </div>
            <div className="accent-bg absolute -left-4 -top-8 grid h-[118px] w-[118px] place-items-center rounded-full border-2 border-[#0c0c0c] md:-left-10 md:h-[140px] md:w-[140px]">
              <svg viewBox="0 0 100 100" className="spin absolute inset-0 h-full w-full" aria-hidden>
                <defs>
                  <path id="bd-circle" d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0" />
                </defs>
                <text fontSize="8.5" fontWeight="700" fill="#fff" style={{ textTransform: "uppercase" }}>
                  <textPath href="#bd-circle" textLength="228" lengthAdjust="spacingAndGlyphs">{`${page.brandName} • ${page.tagline} • `}</textPath>
                </text>
              </svg>
              <Count path="stats.0.value" value={page.stats[0]?.value ?? ""} className="relative text-[22px] font-extrabold md:text-[26px]" />
            </div>
          </div>
        </div>
      </section>

      <div className="accent-bg overflow-hidden border-y-2 border-[#0c0c0c] py-4">
        <div className="bank-marquee gap-8 pr-8" style={{ "--speed": "30s" } as React.CSSProperties}>
          {[0, 1, 2].map((copy) => (
            <div key={copy} aria-hidden={copy > 0} className="mega flex shrink-0 items-center gap-8 text-[clamp(28px,4vw,52px)]">
              {ticker.map((item, index) => (
                <span key={index} className="flex items-center gap-8 whitespace-nowrap">
                  {item}
                  <span className="text-[#0c0c0c]">✺</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section className="wrap grid grid-cols-2 gap-4 py-16 md:grid-cols-4 md:gap-6 md:py-20">
        {page.stats.map((stat, index) => (
          <div key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className={`box p-5 md:p-6 ${index === 1 ? "accent-bg" : ""}`}>
            <Count path={`stats.${index}.value`} value={stat.value} className="mega block text-[clamp(34px,4.4vw,56px)]" />
            <T path={`stats.${index}.label`} value={stat.label} as="p" className="body mt-3 text-[13px] font-semibold uppercase tracking-[0.08em]" />
          </div>
        ))}
      </section>

      <section id="services" className="wrap pb-20 md:pb-28">
        <div data-reveal className="grid gap-6 md:grid-cols-[1.3fr_1fr] md:items-end">
          <div>
            <X k="services.eyebrow" as="p" className="body accent-tx text-[13px] font-bold uppercase tracking-[0.16em]" />
            <X k="services.title" as="h2" className="mega mt-3 text-[clamp(28px,4.6vw,64px)]" />
          </div>
          <X k="services.intro" as="p" multiline className="body text-[16px] leading-[1.6]" />
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {page.services.map((service, index) => (
            <article key={index} data-reveal style={{ "--d": `${(index % 2) * 90}ms` } as React.CSSProperties} className="box hov flex flex-col p-7 md:p-9">
              <div className="flex items-start justify-between gap-4">
                <span className="mega stroke text-[64px] md:text-[80px]">{String(index + 1).padStart(2, "0")}</span>
                <span aria-hidden className="accent-bg grid h-11 w-11 place-items-center border-2 border-[#0c0c0c] text-[20px]">
                  ↗
                </span>
              </div>
              <T path={`services.${index}.title`} value={service.title} as="h3" className="mega mt-6 text-[clamp(24px,3vw,40px)]" />
              <T path={`services.${index}.body`} value={service.body} as="p" multiline className="body mt-3 text-[15px] leading-[1.6]" />
            </article>
          ))}
        </div>
      </section>

      <section id="results" className="bg-[#0c0c0c] text-[#f1efe8]">
        <div className="wrap py-20 md:py-28">
          <div data-reveal className="grid gap-6 md:grid-cols-[1.3fr_1fr] md:items-end">
            <div>
              <X k="results.eyebrow" as="p" className="body accent-tx text-[13px] font-bold uppercase tracking-[0.16em]" />
              <X k="results.title" as="h2" className="mega mt-3 text-[clamp(28px,4.6vw,64px)]" />
            </div>
            <X k="results.intro" as="p" multiline className="body text-[16px] leading-[1.6] text-white/70" />
          </div>
          <div className="mt-14 grid border-t-2 border-white/20 sm:grid-cols-2">
            {page.results.map((result, index) => (
              <article key={index} data-reveal style={{ "--d": `${(index % 2) * 90}ms` } as React.CSSProperties} className={`border-b-2 border-white/20 py-8 sm:px-6 ${index % 2 === 1 ? "sm:border-l-2" : "sm:pl-0"}`}>
                <T path={`results.${index}.brand`} value={result.brand} as="p" className="body text-[12px] font-semibold uppercase tracking-[0.16em] text-white/55" />
                <Count path={`results.${index}.metric`} value={result.metric} className="mega accent-tx mt-4 block text-[clamp(64px,9vw,128px)]" />
                <T path={`results.${index}.detail`} value={result.detail} as="p" className="mt-2 text-[20px] font-bold uppercase tracking-[-0.01em]" />
                <T path={`results.${index}.note`} value={result.note} as="p" className="body mt-1 text-[14px] text-white/60" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="accent-bg border-b-2 border-[#0c0c0c]">
        <div className="wrap grid gap-12 py-20 md:grid-cols-[0.85fr_1.15fr] md:gap-16 md:py-28">
          <div data-reveal className="relative">
            <div className="photo aspect-[3/4] -rotate-[1.5deg] shadow-[8px_8px_0_#0c0c0c]">
              <Photo page={page} slot="portrait" />
            </div>
            <div className="box absolute -bottom-6 right-2 max-w-[240px] -rotate-[1deg] p-4 text-[#0c0c0c] md:-right-6">
              <X k="quote.by" as="p" className="body text-[12px] font-semibold uppercase tracking-[0.1em]" />
            </div>
          </div>
          <div data-reveal style={{ "--d": "100ms" } as React.CSSProperties}>
            <X k="about.eyebrow" as="p" className="body text-[13px] font-bold uppercase tracking-[0.16em] text-white/80" />
            <X k="about.title" as="h2" className="mega mt-3 text-[clamp(28px,4.2vw,60px)]" />
            <X k="about.p1" as="p" multiline className="body mt-8 text-[17px] leading-[1.65]" />
            <X k="about.p2" as="p" multiline className="body mt-4 text-[16px] leading-[1.65] text-white/85" />
            <ul className="mt-8 grid gap-3">
              {[0, 1, 2].map((index) => (
                <li key={index} className="body flex items-start gap-3 border-2 border-[#0c0c0c] bg-[#f1efe8] px-4 py-3 text-[14.5px] font-medium text-[#0c0c0c]">
                  <span aria-hidden className="font-black">✓</span>
                  <X k={`about.li.${index}`} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="wrap py-20 md:py-28">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className="box hov p-6">
              <X k={`value.${index}.title`} as="h3" className="text-[19px] font-extrabold uppercase leading-[1.05] tracking-[-0.02em]" />
              <X k={`value.${index}.body`} as="p" multiline className="body mt-3 text-[14px] leading-[1.6]" />
            </article>
          ))}
        </div>
      </section>

      <section className="border-y-2 border-[#0c0c0c] bg-white">
        <div className="wrap py-20 md:py-28">
          <X k="process.eyebrow" as="p" className="body accent-tx text-[13px] font-bold uppercase tracking-[0.16em]" />
          <X k="process.title" as="h2" className="mega mt-3 max-w-[16ch] text-[clamp(28px,4.6vw,64px)]" />
          <div className="mt-12 grid gap-0 border-2 border-[#0c0c0c] sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className={`p-6 md:p-7 ${index > 0 ? "border-t-2 border-[#0c0c0c] sm:border-t-0" : ""} ${index % 2 === 1 ? "sm:border-l-2" : ""} ${index >= 2 ? "sm:border-t-2 lg:border-t-0" : ""} ${index === 2 ? "lg:border-l-2" : ""} ${index === 1 ? "accent-bg" : ""}`}>
                <X k={`step.${index}.n`} as="p" className="mega text-[56px]" />
                <X k={`step.${index}.title`} as="h3" className="mt-4 text-[22px] font-extrabold uppercase tracking-[-0.02em]" />
                <X k={`step.${index}.body`} as="p" multiline className="body mt-2 text-[14px] leading-[1.6]" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap grid gap-10 py-20 md:grid-cols-[1.2fr_0.8fr] md:items-center md:py-28">
        <figure data-reveal>
          <span aria-hidden className="mega accent-tx block text-[140px] leading-[.55]">
            “
          </span>
          <X k="quote.text" as="blockquote" multiline className="mt-6 text-[clamp(26px,3.4vw,44px)] font-bold leading-[1.15] tracking-[-0.03em]" />
          <X k="quote.by" as="figcaption" className="body mt-6 text-[13px] font-semibold uppercase tracking-[0.14em]" />
        </figure>
        <div data-reveal style={{ "--d": "100ms" } as React.CSSProperties} className="photo box aspect-[4/3] rotate-[1deg]">
          <Photo page={page} slot="team" />
        </div>
      </section>

      <section className="wrap pb-20 md:pb-28">
        <X k="blog.eyebrow" as="p" className="body accent-tx text-[13px] font-bold uppercase tracking-[0.16em]" />
        <X k="blog.title" as="h2" className="mega mt-3 text-[clamp(32px,4.6vw,60px)]" />
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className="box hov flex flex-col p-6">
              <p className="body text-[11px] font-bold uppercase tracking-[0.14em]">
                <T path="brandName" value={page.brandName} /> · <X k="blog.byline" />
              </p>
              <X k={`post.${index}.title`} as="h3" className="mt-4 text-[21px] font-extrabold uppercase leading-[1.08] tracking-[-0.02em]" />
              <X k={`post.${index}.body`} as="p" multiline className="body mt-3 text-[14px] leading-[1.6]" />
            </article>
          ))}
        </div>
      </section>

      <section id="contact" className="border-t-2 border-[#0c0c0c] bg-[#0c0c0c] text-[#f1efe8]">
        <div className="wrap grid gap-12 py-20 md:grid-cols-2 md:py-28">
          <div>
            <X k="contact.eyebrow" as="p" className="body accent-tx text-[13px] font-bold uppercase tracking-[0.16em]" />
            <X k="contact.title" as="h2" className="mega mt-3 text-[clamp(36px,5.6vw,84px)]" />
            <X k="contact.intro" as="p" multiline className="body mt-6 max-w-[44ch] text-[16px] leading-[1.65] text-white/70" />
            <dl className="body mt-10 grid gap-5">
              <div>
                <X k="contact.emailLabel" as="dt" className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50" />
                <dd className="mt-1 text-[20px] font-semibold">
                  <T path="email" value={page.email} />
                </dd>
              </div>
              <div>
                <X k="contact.phoneLabel" as="dt" className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50" />
                <dd className="mt-1 text-[20px] font-semibold">
                  <T path="phone" value={page.phone} />
                </dd>
              </div>
              <div>
                <X k="contact.addressLabel" as="dt" className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50" />
                <dd className="mt-1 leading-[1.6] text-white/80">
                  <Address page={page} />
                </dd>
              </div>
            </dl>
          </div>
          <div className="border-2 border-[#f1efe8] bg-[#f1efe8] p-6 text-[#0c0c0c] shadow-[8px_8px_0_var(--accent)] md:p-8">
            <X k="contact.formTitle" as="p" className="text-[24px] font-extrabold uppercase leading-[1.05] tracking-[-0.02em]" />
            <p className="body mt-2 text-[14px]">
              <X k="contact.formIntro" /> <T path="email" value={page.email} />
            </p>
            <ContactForm page={page} className="body mt-6" fieldClass="field" buttonClass="btn mt-2 w-fit" />
          </div>
        </div>
      </section>

      <footer className="bg-[#0c0c0c] text-[#f1efe8]">
        <div className="wrap overflow-hidden border-t-2 border-white/15 pt-10">
          <p className="mega text-[clamp(40px,9vw,160px)]">
            <T path="brandName" value={page.brandName} />
          </p>
        </div>
        <div className="wrap body flex flex-wrap justify-between gap-3 py-8 text-[12px] uppercase tracking-[0.1em] text-white/50">
          <span>
            © <T path="legalName" value={page.legalName} />
          </span>
          <span>
            <T path="city" value={page.city} />, <T path="region" value={page.region} /> · <T path="country" value={page.country} />
          </span>
        </div>
      </footer>
    </Shell>
  );
}
