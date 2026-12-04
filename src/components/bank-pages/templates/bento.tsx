"use client";

import { Address, anchor, ContactForm, Count, Logo, NAV, Photo, Shell, T, X, type AnyBankPage } from "@/components/bank-pages/kit";

/**
 * Bento : toute la page en grille de tuiles arrondies, façon produit SaaS.
 * Photos, chiffres et services s'imbriquent ; chaque tuile se soulève au survol.
 */
const CSS = `
.bt { background: #f2f2ef; color: #111214; font-family: var(--bf-inter), ui-sans-serif, system-ui, sans-serif; font-feature-settings: "ss01", "cv11"; }
.bt .wrap { margin-inline: auto; max-width: 1240px; padding-inline: 14px; }
@media (min-width: 768px) { .bt .wrap { padding-inline: 24px; } }
.bt a { color: inherit; text-decoration: none; }
.bt .soft { color: #64666b; }
.bt .tile { position: relative; overflow: hidden; border-radius: 28px; background: #fff; box-shadow: 0 1px 0 rgba(17,18,20,.04), 0 0 0 1px rgba(17,18,20,.05); transition: transform .4s cubic-bezier(.2,.7,.2,1), box-shadow .4s; }
.bt .lift:hover { transform: translateY(-4px); box-shadow: 0 1px 0 rgba(17,18,20,.04), 0 0 0 1px rgba(17,18,20,.06), 0 24px 50px -24px rgba(17,18,20,.28); }
.bt .tile-accent { background: var(--accent); color: #fff; }
.bt .tile-ink { background: #111214; color: #fff; }
.bt .tile-wash { background: var(--accent-wash); }
.bt .chip { display: inline-flex; align-items: center; gap: 8px; border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 600; background: rgba(17,18,20,.05); }
.bt .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border-radius: 999px; background: #111214; color: #fff; padding: 12px 20px; font-size: 14px; font-weight: 600; transition: transform .25s, background .25s; }
.bt .btn:hover { transform: translateY(-1px); background: var(--accent-deep); }
.bt .btn-light { background: #fff; color: #111214; }
.bt .btn-light:hover { background: #fff; color: var(--accent-deep); }
.bt .icon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 14px; background: var(--accent-wash); color: var(--accent-deep); font-weight: 700; font-size: 14px; }
.bt .tile img { transition: transform 1.2s cubic-bezier(.2,.7,.2,1); }
.bt .lift:hover img { transform: scale(1.04); }
.bt .field { width: 100%; border-radius: 14px; border: 1px solid rgba(17,18,20,.1); background: #f6f6f4; padding: 12px 14px; font: inherit; color: inherit; outline: none; transition: border-color .2s, background .2s, box-shadow .2s; }
.bt .field:focus { border-color: var(--accent); background: #fff; box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 16%, transparent); }
.bt .bars span { display: block; border-radius: 6px 6px 2px 2px; background: color-mix(in srgb, #fff 85%, transparent); transform-origin: bottom; }
@keyframes bt-grow { from { transform: scaleY(.12); } to { transform: none; } }
.bt .bars span { animation: bt-grow 1.1s cubic-bezier(.2,.7,.2,1) both; animation-delay: calc(400ms + var(--d, 0ms)); }
@media (prefers-reduced-motion: reduce) { .bt .bars span { animation: none; } }
.bank-editing .bars span { animation: none; }
`;

const BARS = [38, 52, 46, 64, 58, 76, 70, 92];

export function BentoTemplate({ page }: { page: AnyBankPage }) {
  return (
    <Shell page={page} className="bt pb-4 text-[15px]" css={CSS}>
      <header className="sticky top-0 z-50 pt-3">
        <div className="wrap">
          <div className="tile flex h-14 items-center justify-between !rounded-full bg-white/85 pl-5 pr-2 backdrop-blur-md">
            <Logo page={page} className="text-[15px]" />
            <nav className="hidden items-center gap-1 text-[13px] font-medium md:flex">
              {NAV.map((item) => (
                <a key={item} href={anchor(item)} className="soft rounded-full px-3.5 py-2 transition-colors hover:bg-black/5 hover:text-black">
                  {item}
                </a>
              ))}
            </nav>
            <a href="#contact" className="btn !px-4 !py-2.5 text-[13px]">
              <X k="cta" />
            </a>
          </div>
        </div>
      </header>

      <section className="wrap mt-3 grid gap-3 lg:grid-cols-4 lg:grid-rows-[auto_auto]">
        <div className="tile bank-rise flex flex-col justify-between p-7 md:p-10 lg:col-span-2 lg:row-span-2">
          <div>
            <span className="chip">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--accent)" }} />
              <T path="tagline" value={page.tagline} />
            </span>
            <T path="heroTitle" value={page.heroTitle} as="h1" className="mt-6 text-[clamp(38px,5.2vw,68px)] font-semibold leading-[1.02] tracking-[-0.045em]" />
            <T path="heroSubtitle" value={page.heroSubtitle} as="p" multiline className="soft mt-5 max-w-[52ch] text-[16px] leading-[1.6]" />
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <a href="#contact" className="btn">
              <X k="cta" /> <span aria-hidden>→</span>
            </a>
            <a href="#results" className="chip !px-4 !py-3 !text-[14px]">
              <X k="cta.secondary" />
            </a>
          </div>
        </div>
        <div className="tile lift bank-rise aspect-[16/10] lg:col-span-2 lg:aspect-auto lg:min-h-[300px]" style={{ "--d": "120ms" } as React.CSSProperties}>
          <Photo page={page} slot="hero" priority />
          <span className="chip absolute bottom-4 left-4 !bg-white/85 backdrop-blur">
            <X k="team.caption" />
          </span>
        </div>
        <div className="tile tile-accent bank-rise flex flex-col justify-between p-6" style={{ "--d": "200ms" } as React.CSSProperties}>
          <T path="stats.0.label" value={page.stats[0]?.label ?? ""} as="p" className="text-[13px] font-medium text-white/80" />
          <div className="bars mt-6 flex h-20 items-end gap-1.5">
            {BARS.map((height, index) => (
              <span key={index} className="flex-1" style={{ height: `${height}%`, "--d": `${index * 60}ms` } as React.CSSProperties} />
            ))}
          </div>
          <Count path="stats.0.value" value={page.stats[0]?.value ?? ""} className="mt-5 block text-[44px] font-semibold leading-none tracking-[-0.04em]" />
        </div>
        <div className="tile tile-ink bank-rise flex flex-col justify-between p-6" style={{ "--d": "260ms" } as React.CSSProperties}>
          <T path="stats.1.label" value={page.stats[1]?.label ?? ""} as="p" className="text-[13px] font-medium text-white/60" />
          <Count path="stats.1.value" value={page.stats[1]?.value ?? ""} className="mt-10 block text-[44px] font-semibold leading-none tracking-[-0.04em]" />
          <p className="mt-3 text-[12px] text-white/50">
            <T path="stats.2.value" value={page.stats[2]?.value ?? ""} /> · <T path="stats.2.label" value={page.stats[2]?.label ?? ""} />
          </p>
        </div>
      </section>

      <section className="wrap mt-3">
        <div className="tile flex flex-wrap items-center justify-between gap-x-10 gap-y-3 px-7 py-5 text-[13px]">
          <span className="soft">
            <T path="stats.3.label" value={page.stats[3]?.label ?? ""} /> — <T path="stats.3.value" value={page.stats[3]?.value ?? ""} className="font-semibold text-black" />
          </span>
          {page.results.map((result, index) => (
            <T key={index} path={`results.${index}.brand`} value={result.brand} className="font-semibold tracking-tight text-black/70" />
          ))}
        </div>
      </section>

      <section id="services" className="wrap mt-20 md:mt-28">
        <div className="mb-8 grid gap-4 px-2 md:grid-cols-2 md:items-end" data-reveal>
          <div>
            <X k="services.eyebrow" as="p" className="text-[13px] font-semibold" />
            <X k="services.title" as="h2" className="mt-2 text-[clamp(30px,4vw,48px)] font-semibold leading-[1.05] tracking-[-0.04em]" />
          </div>
          <X k="services.intro" as="p" multiline className="soft text-[15px] leading-[1.6] md:max-w-[44ch] md:justify-self-end" />
        </div>
        <div className="grid gap-3 md:grid-cols-6">
          {page.services.map((service, index) => {
            const span = ["md:col-span-4", "md:col-span-2", "md:col-span-2", "md:col-span-4"][index % 4];
            return (
              <article key={index} data-reveal style={{ "--d": `${(index % 2) * 90}ms` } as React.CSSProperties} className={`tile lift flex min-h-[240px] flex-col p-7 ${span} ${index === 3 ? "tile-wash" : ""}`}>
                {index === 0 ? (
                  <div className="grid h-full gap-6 sm:grid-cols-[1fr_0.9fr]">
                    <div className="flex flex-col">
                      <span className="icon">01</span>
                      <T path={`services.${index}.title`} value={service.title} as="h3" className="mt-auto pt-8 text-[24px] font-semibold tracking-[-0.03em]" />
                      <T path={`services.${index}.body`} value={service.body} as="p" multiline className="soft mt-2 text-[14.5px] leading-[1.6]" />
                    </div>
                    <div className="-m-7 ml-0 hidden overflow-hidden sm:block">
                      <Photo page={page} slot="workspace" />
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="icon">{String(index + 1).padStart(2, "0")}</span>
                    <T path={`services.${index}.title`} value={service.title} as="h3" className="mt-auto pt-8 text-[24px] font-semibold tracking-[-0.03em]" />
                    <T path={`services.${index}.body`} value={service.body} as="p" multiline className="soft mt-2 max-w-[48ch] text-[14.5px] leading-[1.6]" />
                  </>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section id="results" className="wrap mt-20 md:mt-28">
        <div className="mb-8 grid gap-4 px-2 md:grid-cols-2 md:items-end" data-reveal>
          <div>
            <X k="results.eyebrow" as="p" className="text-[13px] font-semibold" />
            <X k="results.title" as="h2" className="mt-2 text-[clamp(30px,4vw,48px)] font-semibold leading-[1.05] tracking-[-0.04em]" />
          </div>
          <X k="results.intro" as="p" multiline className="soft text-[15px] leading-[1.6] md:max-w-[44ch] md:justify-self-end" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {page.results.map((result, index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className={`tile lift flex min-h-[230px] flex-col p-6 ${index === 1 ? "tile-ink" : ""}`}>
              <T path={`results.${index}.brand`} value={result.brand} as="p" className={`text-[13px] font-medium ${index === 1 ? "text-white/60" : "soft"}`} />
              <Count path={`results.${index}.metric`} value={result.metric} className="mt-auto block pt-8 text-[52px] font-semibold leading-none tracking-[-0.05em]" />
              <T path={`results.${index}.detail`} value={result.detail} as="p" className="mt-3 text-[14px] font-semibold" />
              <T path={`results.${index}.note`} value={result.note} as="p" className={`mt-1 text-[12.5px] ${index === 1 ? "text-white/55" : "soft"}`} />
            </article>
          ))}
        </div>
      </section>

      <section id="about" className="wrap mt-20 grid gap-3 md:mt-28 lg:grid-cols-12">
        <div data-reveal className="tile lift aspect-[4/5] lg:col-span-4 lg:aspect-auto lg:min-h-[520px]">
          <Photo page={page} slot="portrait" />
        </div>
        <div data-reveal style={{ "--d": "90ms" } as React.CSSProperties} className="tile p-7 md:p-10 lg:col-span-8">
          <X k="about.eyebrow" as="p" className="text-[13px] font-semibold" />
          <X k="about.title" as="h2" className="mt-2 text-[clamp(28px,3.6vw,44px)] font-semibold leading-[1.06] tracking-[-0.04em]" />
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <X k="about.p1" as="p" multiline className="soft text-[15px] leading-[1.7]" />
            <X k="about.p2" as="p" multiline className="soft text-[15px] leading-[1.7]" />
          </div>
          <div className="mt-8 grid gap-2">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-start gap-3 rounded-2xl bg-[#f6f6f4] px-4 py-3 text-[14px]">
                <span aria-hidden className="mt-0.5 font-bold" style={{ color: "var(--accent)" }}>
                  ✓
                </span>
                <X k={`about.li.${index}`} />
              </div>
            ))}
          </div>
        </div>
        {[0, 1, 2, 3].map((index) => (
          <article key={index} data-reveal style={{ "--d": `${index * 70}ms` } as React.CSSProperties} className={`tile lift p-6 lg:col-span-3 ${index === 2 ? "tile-accent" : ""}`}>
            <X k={`value.${index}.title`} as="h3" className="text-[16px] font-semibold tracking-[-0.01em]" />
            <X k={`value.${index}.body`} as="p" multiline className={`mt-2 text-[13.5px] leading-[1.6] ${index === 2 ? "text-white/85" : "soft"}`} />
          </article>
        ))}
      </section>

      <section className="wrap mt-20 md:mt-28">
        <div className="tile p-7 md:p-10">
          <div data-reveal>
            <X k="process.eyebrow" as="p" className="text-[13px] font-semibold" />
            <X k="process.title" as="h2" className="mt-2 max-w-[24ch] text-[clamp(26px,3.4vw,40px)] font-semibold leading-[1.08] tracking-[-0.04em]" />
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className="rounded-[22px] bg-[#f6f6f4] p-5">
                <div className="flex items-center justify-between">
                  <X k={`step.${index}.n`} as="span" className="icon" />
                  <span aria-hidden className="h-px flex-1 translate-x-3 bg-black/10" />
                </div>
                <X k={`step.${index}.title`} as="h3" className="mt-6 text-[18px] font-semibold tracking-[-0.02em]" />
                <X k={`step.${index}.body`} as="p" multiline className="soft mt-2 text-[13.5px] leading-[1.6]" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap mt-3 grid gap-3 lg:grid-cols-3">
        <figure data-reveal className="tile tile-accent flex flex-col justify-between p-7 md:p-9 lg:col-span-2">
          <span aria-hidden className="text-[64px] font-semibold leading-[.6] text-white/40">
            “
          </span>
          <X k="quote.text" as="blockquote" multiline className="mt-4 text-[clamp(22px,2.6vw,32px)] font-medium leading-[1.3] tracking-[-0.025em]" />
          <X k="quote.by" as="figcaption" className="mt-8 text-[13px] font-medium text-white/75" />
        </figure>
        <div data-reveal style={{ "--d": "90ms" } as React.CSSProperties} className="tile lift aspect-[4/3] lg:aspect-auto">
          <Photo page={page} slot="meeting" />
        </div>
      </section>

      <section className="wrap mt-20 md:mt-28">
        <div className="mb-8 px-2" data-reveal>
          <X k="blog.eyebrow" as="p" className="text-[13px] font-semibold" />
          <X k="blog.title" as="h2" className="mt-2 text-[clamp(28px,3.6vw,44px)] font-semibold leading-[1.06] tracking-[-0.04em]" />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 80}ms` } as React.CSSProperties} className="tile lift flex flex-col p-6">
              <span className="chip w-fit">
                <T path="brandName" value={page.brandName} /> · <X k="blog.byline" />
              </span>
              <X k={`post.${index}.title`} as="h3" className="mt-5 text-[19px] font-semibold leading-[1.3] tracking-[-0.02em]" />
              <X k={`post.${index}.body`} as="p" multiline className="soft mt-3 text-[14px] leading-[1.6]" />
            </article>
          ))}
        </div>
      </section>

      <section id="contact" className="wrap mt-20 grid gap-3 md:mt-28 lg:grid-cols-5">
        <div className="tile tile-ink flex flex-col p-7 md:p-10 lg:col-span-2">
          <X k="contact.eyebrow" as="p" className="text-[13px] font-semibold text-white/60" />
          <X k="contact.title" as="h2" className="mt-2 text-[clamp(30px,3.8vw,46px)] font-semibold leading-[1.04] tracking-[-0.04em]" />
          <X k="contact.intro" as="p" multiline className="mt-4 text-[15px] leading-[1.6] text-white/70" />
          <dl className="mt-auto grid gap-4 pt-10 text-[14px]">
            <div className="rounded-2xl bg-white/[.06] px-4 py-3">
              <X k="contact.emailLabel" as="dt" className="text-[11px] uppercase tracking-[0.16em] text-white/45" />
              <dd className="mt-0.5">
                <T path="email" value={page.email} />
              </dd>
            </div>
            <div className="rounded-2xl bg-white/[.06] px-4 py-3">
              <X k="contact.phoneLabel" as="dt" className="text-[11px] uppercase tracking-[0.16em] text-white/45" />
              <dd className="mt-0.5">
                <T path="phone" value={page.phone} />
              </dd>
            </div>
            <div className="rounded-2xl bg-white/[.06] px-4 py-3">
              <X k="contact.addressLabel" as="dt" className="text-[11px] uppercase tracking-[0.16em] text-white/45" />
              <dd className="mt-0.5 leading-[1.55] text-white/80">
                <Address page={page} />
              </dd>
            </div>
          </dl>
        </div>
        <div className="tile p-7 md:p-10 lg:col-span-3">
          <X k="contact.formTitle" as="p" className="text-[22px] font-semibold tracking-[-0.02em]" />
          <p className="soft mt-1 text-[14px]">
            <X k="contact.formIntro" /> <T path="email" value={page.email} />
          </p>
          <ContactForm page={page} className="mt-6" fieldClass="field" buttonClass="btn mt-2 w-full sm:w-fit" />
        </div>
      </section>

      <footer className="wrap mt-3">
        <div className="tile flex flex-wrap items-center justify-between gap-3 px-7 py-5 text-[12.5px]">
          <Logo page={page} className="text-[14px]" />
          <span className="soft">
            © <T path="legalName" value={page.legalName} /> · <T path="city" value={page.city} />, <T path="region" value={page.region} />
          </span>
        </div>
      </footer>
    </Shell>
  );
}
