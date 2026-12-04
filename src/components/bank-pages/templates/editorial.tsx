"use client";

import { Address, anchor, ContactForm, Count, Logo, NAV, Photo, Shell, T, X, type AnyBankPage } from "@/components/bank-pages/kit";

/**
 * Éditorial : la page lue comme un magazine. Papier crème, grand serif,
 * photos pleine largeur légendées, services en liste numérotée à filets,
 * citation en exergue. L'accent du thème ne sert qu'en touches.
 */
const CSS = `
.ed { background: #f3eee5; color: #191714; font-family: var(--bf-inter), ui-sans-serif, system-ui, sans-serif; }
.ed .serif { font-family: var(--bf-serif), Georgia, serif; font-optical-sizing: auto; }
.ed .muted { color: #6b645a; }
.ed .rule { border-color: #d6cdbd; }
.ed .wrap { margin-inline: auto; max-width: 1240px; padding-inline: 22px; }
@media (min-width: 768px) { .ed .wrap { padding-inline: 40px; } }
.ed a { color: inherit; text-decoration: none; }
.ed .link { background-image: linear-gradient(currentColor, currentColor); background-size: 0% 1px; background-position: 0 100%; background-repeat: no-repeat; transition: background-size .45s cubic-bezier(.2,.7,.2,1); }
.ed .link:hover { background-size: 100% 1px; }
.ed .btn { display: inline-flex; align-items: center; gap: 10px; border-radius: 999px; background: #191714; color: #f3eee5; padding: 13px 22px; font-size: 14px; font-weight: 500; transition: background .25s, transform .25s; }
.ed .btn:hover { background: var(--accent-deep); transform: translateY(-1px); }
.ed .row { transition: background .35s; }
.ed .row:hover { background: color-mix(in srgb, var(--accent) 6%, transparent); }
.ed .row .arrow { transition: transform .35s cubic-bezier(.2,.7,.2,1), color .35s; }
.ed .row:hover .arrow { transform: translateX(6px); color: var(--accent-deep); }
.ed .dropcap::first-letter { font-family: var(--bf-serif), Georgia, serif; float: left; font-size: 4.2em; line-height: .82; padding: 6px 10px 0 0; color: var(--accent-deep); }
.ed .field { width: 100%; background: transparent; border: 0; border-bottom: 1px solid #bfb5a3; padding: 12px 0; font: inherit; color: inherit; outline: none; border-radius: 0; transition: border-color .2s; }
.ed .field:focus { border-color: #191714; }
.ed .field::placeholder { color: #8b8377; }
.ed .photo-frame { overflow: hidden; }
.ed .photo-frame img { transition: transform 1.4s cubic-bezier(.2,.7,.2,1); }
.ed .photo-frame:hover img { transform: scale(1.03); }
`;

export function EditorialTemplate({ page }: { page: AnyBankPage }) {
  return (
    <Shell page={page} className="ed text-[15px]" css={CSS}>
      <div className="rule border-b text-[11px] uppercase tracking-[0.18em]">
        <div className="wrap flex h-9 items-center justify-between muted">
          <span>
            <T path="city" value={page.city} />, <T path="region" value={page.region} />
          </span>
          <span className="hidden sm:inline">
            <T path="email" value={page.email} />
          </span>
        </div>
      </div>

      <header className="rule sticky top-0 z-40 border-b bg-[#f3eee5]/90 backdrop-blur-md">
        <div className="wrap flex h-16 items-center justify-between gap-6">
          <Logo page={page} className="serif text-[22px] font-medium tracking-[-0.02em]" />
          <nav className="hidden items-center gap-8 text-[13px] md:flex">
            {NAV.map((item) => (
              <a key={item} href={anchor(item)} className="link py-1">
                {item}
              </a>
            ))}
          </nav>
          <a href="#contact" className="btn !px-4 !py-2.5 text-[13px]">
            <X k="cta" />
          </a>
        </div>
      </header>

      <section className="wrap pb-10 pt-14 md:pb-16 md:pt-24">
        <p className="bank-rise muted text-[12px] uppercase tracking-[0.22em]" style={{ "--d": "0ms" } as React.CSSProperties}>
          <T path="brandName" value={page.brandName} /> — <span className="serif normal-case italic tracking-normal text-[15px]" style={{ color: "var(--accent-deep)" }}><T path="tagline" value={page.tagline} /></span>
        </p>
        <T
          path="heroTitle"
          value={page.heroTitle}
          as="h1"
          className="serif bank-rise mt-6 max-w-[16ch] text-[clamp(44px,8.2vw,112px)] font-light leading-[0.98] tracking-[-0.035em]"
        />
        <div className="bank-rise mt-10 grid gap-8 md:grid-cols-[1fr_auto] md:items-end" style={{ "--d": "160ms" } as React.CSSProperties}>
          <T path="heroSubtitle" value={page.heroSubtitle} as="p" multiline className="muted max-w-[54ch] text-[17px] leading-[1.65]" />
          <div className="flex flex-wrap items-center gap-5">
            <a href="#contact" className="btn">
              <X k="cta" /> <span aria-hidden>→</span>
            </a>
            <a href="#results" className="link text-[14px] font-medium">
              <X k="cta.secondary" />
            </a>
          </div>
        </div>
      </section>

      <figure className="wrap">
        <div className="photo-frame bank-rise aspect-[4/3] w-full md:aspect-[21/9]" style={{ "--d": "260ms" } as React.CSSProperties}>
          <Photo page={page} slot="hero" priority className="bank-zoom" />
        </div>
        <figcaption className="muted mt-3 flex justify-between gap-4 text-[12px]">
          <span>
            <span className="serif italic">Fig. 1</span> — <X k="team.caption" />
          </span>
          <span className="hidden sm:inline">
            <T path="city" value={page.city} />
          </span>
        </figcaption>
      </figure>

      <section className="wrap mt-16 md:mt-24">
        <div className="rule grid grid-cols-2 border-y md:grid-cols-4">
          {page.stats.map((stat, index) => (
            <div key={index} data-reveal style={{ "--d": `${index * 90}ms` } as React.CSSProperties} className={`rule px-1 py-7 md:px-6 md:py-9 ${index % 2 === 1 ? "border-l" : ""} ${index >= 2 ? "border-t md:border-t-0" : ""} ${index === 2 ? "md:border-l" : ""}`}>
              <Count path={`stats.${index}.value`} value={stat.value} className="serif block text-[clamp(36px,5vw,60px)] font-light leading-none tracking-[-0.03em]" />
              <T path={`stats.${index}.label`} value={stat.label} as="p" className="muted mt-3 text-[13px]" />
            </div>
          ))}
        </div>
      </section>

      <section id="services" className="wrap py-20 md:py-32">
        <div className="grid gap-6 md:grid-cols-[1fr_1.4fr] md:gap-16">
          <div data-reveal>
            <X k="services.eyebrow" as="p" className="muted text-[12px] uppercase tracking-[0.22em]" />
            <X k="services.title" as="h2" className="serif mt-4 text-[clamp(34px,4.6vw,60px)] font-light leading-[1.02] tracking-[-0.03em]" />
          </div>
          <X k="services.intro" as="p" multiline className="muted self-end text-[17px] leading-[1.65] md:max-w-[46ch]" />
        </div>
        <div className="rule mt-14 border-t">
          {page.services.map((service, index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 70}ms` } as React.CSSProperties} className="row rule grid gap-3 border-b py-8 md:grid-cols-[90px_1fr_1.2fr_40px] md:items-baseline md:gap-8 md:px-4 md:py-10">
              <span className="serif muted text-[15px] italic">{String(index + 1).padStart(2, "0")}</span>
              <T path={`services.${index}.title`} value={service.title} as="h3" className="serif text-[clamp(26px,3vw,38px)] font-light tracking-[-0.02em]" />
              <T path={`services.${index}.body`} value={service.body} as="p" multiline className="muted text-[15px] leading-[1.65]" />
              <span aria-hidden className="arrow hidden text-[22px] md:block">→</span>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-[#191714] text-[#f3eee5]">
        <div className="wrap grid items-center gap-12 py-20 md:grid-cols-[0.8fr_1.2fr] md:gap-20 md:py-28">
          <div data-reveal className="photo-frame aspect-[3/4] w-full max-w-[420px]">
            <Photo page={page} slot="portrait" />
          </div>
          <blockquote data-reveal style={{ "--d": "120ms" } as React.CSSProperties}>
            <span aria-hidden className="serif block text-[90px] leading-[0.5]" style={{ color: "var(--accent)" }}>
              “
            </span>
            <X k="quote.text" as="p" multiline className="serif mt-4 text-[clamp(26px,3.4vw,44px)] font-light italic leading-[1.22] tracking-[-0.015em]" />
            <footer className="mt-8 text-[13px] uppercase tracking-[0.2em] text-[#f3eee5]/60">
              — <X k="quote.by" />
            </footer>
          </blockquote>
        </div>
      </section>

      <section id="results" className="wrap py-20 md:py-32">
        <div data-reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <X k="results.eyebrow" as="p" className="muted text-[12px] uppercase tracking-[0.22em]" />
            <X k="results.title" as="h2" className="serif mt-4 max-w-[18ch] text-[clamp(34px,4.6vw,60px)] font-light leading-[1.02] tracking-[-0.03em]" />
          </div>
          <X k="results.intro" as="p" multiline className="muted max-w-[42ch] text-[15px] leading-[1.65]" />
        </div>
        <div className="mt-14 grid gap-x-12 sm:grid-cols-2">
          {page.results.map((result, index) => (
            <article key={index} data-reveal style={{ "--d": `${(index % 2) * 100}ms` } as React.CSSProperties} className="rule border-t py-9">
              <div className="flex items-baseline justify-between gap-4">
                <T path={`results.${index}.brand`} value={result.brand} as="p" className="muted text-[12px] uppercase tracking-[0.18em]" />
                <T path={`results.${index}.note`} value={result.note} as="p" className="muted text-right text-[12px]" />
              </div>
              <Count path={`results.${index}.metric`} value={result.metric} className="serif mt-5 block text-[clamp(56px,8vw,104px)] font-light leading-none tracking-[-0.04em]" />
              <T path={`results.${index}.detail`} value={result.detail} as="p" className="serif mt-3 text-[20px] italic" />
            </article>
          ))}
        </div>
      </section>

      <section id="about" className="rule border-t">
        <div className="wrap grid gap-12 py-20 md:grid-cols-[0.9fr_1.1fr] md:gap-20 md:py-32">
          <div className="md:sticky md:top-24 md:self-start">
            <div data-reveal className="photo-frame aspect-[3/4] w-full">
              <Photo page={page} slot="workspace" />
            </div>
          </div>
          <div>
            <X k="about.eyebrow" as="p" className="muted text-[12px] uppercase tracking-[0.22em]" />
            <X k="about.title" as="h2" className="serif mt-4 text-[clamp(34px,4.6vw,60px)] font-light leading-[1.02] tracking-[-0.03em]" />
            <X k="about.p1" as="p" multiline className="dropcap mt-10 text-[17px] leading-[1.75]" />
            <X k="about.p2" as="p" multiline className="muted mt-5 text-[16px] leading-[1.75]" />
            <X k="about.p3" as="p" multiline className="muted mt-5 text-[16px] leading-[1.75]" />
            <ul className="rule mt-10 border-t">
              {[0, 1, 2].map((index) => (
                <li key={index} className="rule flex gap-4 border-b py-4 text-[15px]">
                  <span className="serif italic" style={{ color: "var(--accent-deep)" }}>
                    {["i.", "ii.", "iii."][index]}
                  </span>
                  <X k={`about.li.${index}`} />
                </li>
              ))}
            </ul>
            <div className="mt-12 grid gap-8 sm:grid-cols-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} data-reveal style={{ "--d": `${(index % 2) * 90}ms` } as React.CSSProperties}>
                  <X k={`value.${index}.title`} as="h3" className="serif text-[21px]" />
                  <X k={`value.${index}.body`} as="p" multiline className="muted mt-2 text-[14px] leading-[1.65]" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#ebe4d7]">
        <div className="wrap py-20 md:py-28">
          <X k="process.eyebrow" as="p" className="muted text-[12px] uppercase tracking-[0.22em]" />
          <X k="process.title" as="h2" className="serif mt-4 max-w-[22ch] text-[clamp(30px,4vw,52px)] font-light leading-[1.05] tracking-[-0.03em]" />
          <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {[0, 1, 2, 3].map((index) => (
              <article key={index} data-reveal style={{ "--d": `${index * 90}ms` } as React.CSSProperties} className="rule border-t pt-6">
                <X k={`step.${index}.n`} as="p" className="serif text-[44px] font-light leading-none" />
                <X k={`step.${index}.title`} as="h3" className="serif mt-5 text-[22px]" />
                <X k={`step.${index}.body`} as="p" multiline className="muted mt-2 text-[14px] leading-[1.65]" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap py-20 md:py-28">
        <div className="flex items-end justify-between gap-6">
          <div>
            <X k="blog.eyebrow" as="p" className="muted text-[12px] uppercase tracking-[0.22em]" />
            <X k="blog.title" as="h2" className="serif mt-4 text-[clamp(30px,4vw,52px)] font-light leading-[1.05] tracking-[-0.03em]" />
          </div>
        </div>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <article key={index} data-reveal style={{ "--d": `${index * 90}ms` } as React.CSSProperties} className="group">
              {index === 0 ? (
                <div className="photo-frame mb-6 aspect-[4/3]">
                  <Photo page={page} slot="meeting" />
                </div>
              ) : index === 1 ? (
                <div className="photo-frame mb-6 aspect-[4/3]">
                  <Photo page={page} slot="team" />
                </div>
              ) : (
                <div className="photo-frame mb-6 aspect-[4/3]">
                  <Photo page={page} slot="city" />
                </div>
              )}
              <p className="muted text-[11px] uppercase tracking-[0.2em]">
                <T path="brandName" value={page.brandName} /> · <X k="blog.byline" />
              </p>
              <X k={`post.${index}.title`} as="h3" className="serif mt-3 text-[24px] leading-[1.2] tracking-[-0.01em]" />
              <X k={`post.${index}.body`} as="p" multiline className="muted mt-3 text-[14px] leading-[1.65]" />
            </article>
          ))}
        </div>
      </section>

      <section id="contact" className="rule border-t">
        <div className="wrap grid gap-14 py-20 md:grid-cols-2 md:gap-20 md:py-32">
          <div>
            <X k="contact.eyebrow" as="p" className="muted text-[12px] uppercase tracking-[0.22em]" />
            <X k="contact.title" as="h2" className="serif mt-4 text-[clamp(40px,6vw,84px)] font-light leading-[0.98] tracking-[-0.035em]" />
            <X k="contact.intro" as="p" multiline className="muted mt-6 max-w-[44ch] text-[16px] leading-[1.7]" />
            <dl className="mt-12 grid gap-6 text-[15px]">
              <div className="rule border-t pt-4">
                <X k="contact.emailLabel" as="dt" className="muted text-[11px] uppercase tracking-[0.2em]" />
                <dd className="serif mt-1 text-[22px]">
                  <T path="email" value={page.email} />
                </dd>
              </div>
              <div className="rule border-t pt-4">
                <X k="contact.phoneLabel" as="dt" className="muted text-[11px] uppercase tracking-[0.2em]" />
                <dd className="serif mt-1 text-[22px]">
                  <T path="phone" value={page.phone} />
                </dd>
              </div>
              <div className="rule border-t pt-4">
                <X k="contact.addressLabel" as="dt" className="muted text-[11px] uppercase tracking-[0.2em]" />
                <dd className="mt-1 leading-[1.6]">
                  <Address page={page} />
                </dd>
              </div>
            </dl>
          </div>
          <div className="md:pt-4">
            <X k="contact.formTitle" as="p" className="serif text-[26px]" />
            <p className="muted mt-2 text-[14px]">
              <X k="contact.formIntro" /> <T path="email" value={page.email} />
            </p>
            <ContactForm page={page} className="mt-8 !gap-5" fieldClass="field" buttonClass="btn mt-4 w-fit" />
          </div>
        </div>
      </section>

      <footer className="rule border-t">
        <div className="wrap overflow-hidden pt-12">
          <p className="serif text-[clamp(44px,11vw,180px)] font-light leading-[0.85] tracking-[-0.05em]">
            <T path="brandName" value={page.brandName} />
          </p>
        </div>
        <div className="wrap muted flex flex-wrap justify-between gap-3 py-8 text-[12px]">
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
