"use client";

import type { BankPage, BankPageDraft } from "@/lib/bank-pages/types";
import { templateOf, themeOf } from "@/lib/bank-pages/types";
import { cn } from "@/lib/utils";
import { Edit, PageCtx, T, textOf } from "@/components/bank-pages/kit";
import { EditorialTemplate } from "@/components/bank-pages/templates/editorial";
import { NoirTemplate } from "@/components/bank-pages/templates/noir";
import { BentoTemplate } from "@/components/bank-pages/templates/bento";
import { BoldTemplate } from "@/components/bank-pages/templates/bold";
import { AtlasTemplate } from "@/components/bank-pages/templates/atlas";

export { BANK_DEFAULT_TEXTS } from "@/components/bank-pages/kit";

/**
 * La page agence, telle que la banque la verra — et, en mode édition, telle
 * que l'opérateur la corrige : chaque texte se clique et se modifie sur place,
 * le résultat est identique au pixel près à la page publique.
 */

/**
 * La page agence dans son gabarit (Original, Éditorial, Noir, Bento, Bold,
 * Atlas). Le contenu est le même pour tous ; seul le gabarit choisi change la
 * mise en page, la typographie et les effets.
 */
export function BankPageView({ page, editable = false, onEdit }: { page: BankPage | BankPageDraft; editable?: boolean; onEdit?: (path: string, value: string) => void }) {
  const template = templateOf(page);
  return (
    <Edit.Provider value={{ editable, onEdit }}>
      <PageCtx.Provider value={page}>
        {template === "editorial" ? (
          <EditorialTemplate page={page} />
        ) : template === "noir" ? (
          <NoirTemplate page={page} />
        ) : template === "bento" ? (
          <BentoTemplate page={page} />
        ) : template === "bold" ? (
          <BoldTemplate page={page} />
        ) : template === "atlas" ? (
          <AtlasTemplate page={page} />
        ) : (
          <ClassicTemplate page={page} editable={editable} onEdit={onEdit} />
        )}
      </PageCtx.Provider>
    </Edit.Provider>
  );
}

function ClassicTemplate({ page, editable, onEdit }: { page: BankPage | BankPageDraft; editable: boolean; onEdit?: (path: string, value: string) => void }) {
  const theme = themeOf(page.themeId);
  const vars = {
    "--blue": theme.blue,
    "--blue-deep": theme.deep,
    "--blue-wash": theme.wash,
    "--ink": "#0a1620",
    "--ink-soft": "#5a6b78",
    "--line": "#e2eef3",
    "--surface": "#f7fbfd",
  } as React.CSSProperties;

  /* Un texte libre, avec la marque et la raison sociale injectées dans les défauts. */
  const tx = (key: string) => textOf(page, key);
  const tp = (key: string) => `texts.${key}`;

  return (
    <Edit.Provider value={{ editable, onEdit }}>
      <div
        className={cn("bank-site min-h-screen bg-white text-[15px] antialiased", editable && "bank-editing")}
        style={vars}
        onClickCapture={(event) => {
          /* En édition, les liens ne naviguent pas : on clique pour corriger. */
          if (editable && (event.target as HTMLElement).closest("a")) event.preventDefault();
        }}
      >
        <style>{`
        .bank-site { color: var(--ink); font-family: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif; }
        .bank-site .wrap { margin-inline: auto; max-width: 1120px; padding-inline: 20px; }
        .bank-site .btn {
          display:inline-flex; align-items:center; justify-content:center;
          border-radius:10px; background:var(--blue); color:#fff; font-weight:600;
          padding:11px 18px; letter-spacing:-0.01em;
          box-shadow: 0 0 0 1px color-mix(in srgb, var(--blue) 55%, white),
            0 14px 34px -14px color-mix(in srgb, var(--blue) 80%, transparent),
            0 0 28px -8px color-mix(in srgb, var(--blue) 55%, transparent);
        }
        .bank-site .btn:hover { filter: brightness(1.04); }
        .bank-site a { color: inherit; text-decoration: none; }
        .bank-site input, .bank-site select, .bank-site textarea {
          width:100%; border-radius:10px; border:1px solid #d7e6ec; background:#fff;
          padding:10px 12px; font: inherit; color: var(--ink);
        }
        .bank-editing .bank-edit { cursor: text; border-radius: 4px; outline: 1px dashed transparent; outline-offset: 2px; transition: outline-color .12s, background-color .12s; }
        .bank-editing .bank-edit:hover { outline-color: color-mix(in srgb, var(--blue) 70%, transparent); background: color-mix(in srgb, var(--blue) 9%, transparent); }
        .bank-editing .bank-edit:focus { outline: 2px solid var(--blue); background: #fff; color: var(--ink); box-shadow: 0 0 0 4px color-mix(in srgb, var(--blue) 18%, transparent); }
        .bank-editing .btn.bank-edit:focus { color: #fff; background: var(--blue); }
        .bank-editing [contenteditable]:empty::before { content: "…"; opacity: .4; }
      `}</style>

        <header className="sticky top-0 z-40 border-b border-[color:var(--line)]/70 bg-white/80 backdrop-blur-sm">
          <div className="wrap flex h-14 items-center justify-between md:h-16">
            {page.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={page.logoDataUrl} alt={page.brandName} className="h-[19px] max-w-[152px] object-contain object-left" />
            ) : (
              <T path="brandName" value={page.brandName} className="text-[15px] font-semibold tracking-tight" />
            )}
            <nav className="hidden items-center gap-0.5 text-[13px] font-semibold text-[color:var(--ink)]/70 lg:flex">
              {["Home", "Services", "Results", "About", "Contact"].map((item) => (
                <a key={item} href={`#${item.toLowerCase()}`} className="rounded-md px-3 py-2 hover:bg-[color:var(--blue-wash)]">
                  {item}
                </a>
              ))}
            </nav>
            <a href="#contact" className="btn hidden text-[13px] lg:inline-flex">
              <T path={tp("cta")} value={tx("cta")} />
            </a>
          </div>
        </header>

        <section id="home" className="wrap grid gap-10 py-14 md:grid-cols-[1.12fr_0.88fr] md:py-[72px]">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--blue-deep)]">
              <T path="brandName" value={page.brandName} /> · <T path="tagline" value={page.tagline} />
            </p>
            <T path="heroTitle" value={page.heroTitle} as="h1" className="mt-3 text-[34px] font-semibold leading-[1.12] tracking-[-0.035em] md:text-[48px]" />
            <T path="heroSubtitle" value={page.heroSubtitle} as="p" multiline className="mt-4 max-w-xl text-[16px] leading-relaxed text-[color:var(--ink-soft)]" />
            <a href="#contact" className="btn mt-7">
              <T path={tp("cta")} value={tx("cta")} />
            </a>
            <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {page.stats.map((stat, index) => (
                <div key={index}>
                  <T path={`stats.${index}.value`} value={stat.value} as="p" className="text-[22px] font-semibold tracking-tight" />
                  <T path={`stats.${index}.label`} value={stat.label} as="p" className="text-[12px] text-[color:var(--ink-soft)]" />
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3">
            {[0, 1, 2].map((index) => (
              <article key={index} className="rounded-2xl bg-[color:var(--blue-wash)] p-5 ring-1 ring-[color:var(--line)]">
                <T path={tp(`pillar.${index}.tag`)} value={tx(`pillar.${index}.tag`)} as="p" className="text-[12px] font-semibold uppercase tracking-wide text-[color:var(--blue-deep)]" />
                <T path={tp(`pillar.${index}.title`)} value={tx(`pillar.${index}.title`)} as="h3" className="mt-1 text-[16px] font-semibold" />
                <T path={tp(`pillar.${index}.body`)} value={tx(`pillar.${index}.body`)} as="p" multiline className="mt-1 text-sm leading-relaxed text-[color:var(--ink-soft)]" />
              </article>
            ))}
          </div>
        </section>

        <section id="services" className="border-t border-[color:var(--line)] bg-[color:var(--surface)] py-14">
          <div className="wrap">
            <T path={tp("services.eyebrow")} value={tx("services.eyebrow")} as="p" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--blue-deep)]" />
            <T path={tp("services.title")} value={tx("services.title")} as="h2" className="mt-2 text-[28px] font-semibold tracking-tight" />
            <T path={tp("services.intro")} value={tx("services.intro")} as="p" multiline className="mt-2 max-w-2xl text-sm text-[color:var(--ink-soft)]" />
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {page.services.map((service, index) => (
                <article key={index} className="rounded-2xl bg-white p-5 ring-1 ring-[color:var(--line)]">
                  <T path={`services.${index}.title`} value={service.title} as="h3" className="text-[16px] font-semibold" />
                  <T path={`services.${index}.body`} value={service.body} as="p" multiline className="mt-2 text-sm leading-relaxed text-[color:var(--ink-soft)]" />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="results" className="wrap py-14">
          <T path={tp("results.eyebrow")} value={tx("results.eyebrow")} as="p" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--blue-deep)]" />
          <T path={tp("results.title")} value={tx("results.title")} as="h2" className="mt-2 text-[28px] font-semibold tracking-tight" />
          <T path={tp("results.intro")} value={tx("results.intro")} as="p" multiline className="mt-2 max-w-2xl text-sm text-[color:var(--ink-soft)]" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {page.results.map((result, index) => (
              <article key={index} className="rounded-2xl bg-[color:var(--surface)] p-5 ring-1 ring-[color:var(--line)]">
                <T path={`results.${index}.brand`} value={result.brand} as="p" className="text-[12px] font-medium text-[color:var(--ink-soft)]" />
                <T path={`results.${index}.metric`} value={result.metric} as="p" className="mt-2 text-[28px] font-semibold tracking-tight" />
                <T path={`results.${index}.detail`} value={result.detail} as="p" className="text-sm font-medium" />
                <T path={`results.${index}.note`} value={result.note} as="p" className="mt-1 text-[12px] text-[color:var(--ink-soft)]" />
              </article>
            ))}
          </div>
        </section>

        <section id="about" className="border-t border-[color:var(--line)] bg-[color:var(--surface)] py-14">
          <div className="wrap grid gap-10 md:grid-cols-2">
            <div>
              <T path={tp("about.eyebrow")} value={tx("about.eyebrow")} as="p" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--blue-deep)]" />
              <T path={tp("about.title")} value={tx("about.title")} as="h2" className="mt-2 text-[28px] font-semibold tracking-tight" />
              <T path={tp("about.p1")} value={tx("about.p1")} as="p" multiline className="mt-4 text-sm leading-relaxed text-[color:var(--ink-soft)]" />
              <T path={tp("about.p2")} value={tx("about.p2")} as="p" multiline className="mt-3 text-sm leading-relaxed text-[color:var(--ink-soft)]" />
              <T path={tp("about.p3")} value={tx("about.p3")} as="p" multiline className="mt-3 text-sm leading-relaxed text-[color:var(--ink-soft)]" />
              <ul className="mt-5 space-y-2 text-sm text-[color:var(--ink-soft)]">
                {[0, 1, 2].map((index) => (
                  <T key={index} path={tp(`about.li.${index}`)} value={tx(`about.li.${index}`)} as="li" />
                ))}
              </ul>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((index) => (
                <article key={index} className="rounded-2xl bg-white p-4 ring-1 ring-[color:var(--line)]">
                  <T path={tp(`value.${index}.title`)} value={tx(`value.${index}.title`)} as="h3" className="text-sm font-semibold" />
                  <T path={tp(`value.${index}.body`)} value={tx(`value.${index}.body`)} as="p" multiline className="mt-1 text-[13px] leading-relaxed text-[color:var(--ink-soft)]" />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="wrap py-14">
          <T path={tp("process.eyebrow")} value={tx("process.eyebrow")} as="p" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--blue-deep)]" />
          <T path={tp("process.title")} value={tx("process.title")} as="h2" className="mt-2 text-[28px] font-semibold tracking-tight" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <article key={index} className="rounded-2xl p-5 ring-1 ring-[color:var(--line)]">
                <T path={tp(`step.${index}.n`)} value={tx(`step.${index}.n`)} as="p" className="text-[12px] font-semibold text-[color:var(--blue)]" />
                <T path={tp(`step.${index}.title`)} value={tx(`step.${index}.title`)} as="h3" className="mt-2 font-semibold" />
                <T path={tp(`step.${index}.body`)} value={tx(`step.${index}.body`)} as="p" multiline className="mt-1 text-sm text-[color:var(--ink-soft)]" />
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-[color:var(--line)] bg-[color:var(--surface)] py-14">
          <div className="wrap">
            <T path={tp("blog.eyebrow")} value={tx("blog.eyebrow")} as="p" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--blue-deep)]" />
            <T path={tp("blog.title")} value={tx("blog.title")} as="h2" className="mt-2 text-[28px] font-semibold tracking-tight" />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <article key={index} className="rounded-2xl bg-white p-5 ring-1 ring-[color:var(--line)]">
                  <T path={tp(`post.${index}.title`)} value={tx(`post.${index}.title`)} as="h3" className="text-[15px] font-semibold leading-snug" />
                  <p className="mt-2 text-[12px] text-[color:var(--ink-soft)]">
                    <T path="brandName" value={page.brandName} /> · <T path={tp("blog.byline")} value={tx("blog.byline")} />
                  </p>
                  <T path={tp(`post.${index}.body`)} value={tx(`post.${index}.body`)} as="p" multiline className="mt-2 text-sm leading-relaxed text-[color:var(--ink-soft)]" />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="border-t border-[color:var(--line)] bg-[color:var(--ink)] py-14 text-white">
          <div className="wrap grid gap-10 md:grid-cols-2">
            <div>
              <T path={tp("contact.eyebrow")} value={tx("contact.eyebrow")} as="p" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/50" />
              <T path={tp("contact.title")} value={tx("contact.title")} as="h2" className="mt-2 text-[28px] font-semibold tracking-tight" />
              <T path={tp("contact.intro")} value={tx("contact.intro")} as="p" multiline className="mt-3 text-sm text-white/70" />
              <p className="mt-6 text-sm text-white/80">
                <T path={tp("contact.phoneLabel")} value={tx("contact.phoneLabel")} className="block text-[11px] uppercase tracking-wide text-white/45" />
                <T path="phone" value={page.phone} />
                <T path={tp("contact.emailLabel")} value={tx("contact.emailLabel")} className="mt-3 block text-[11px] uppercase tracking-wide text-white/45" />
                <T path="email" value={page.email} />
                <T path={tp("contact.addressLabel")} value={tx("contact.addressLabel")} className="mt-3 block text-[11px] uppercase tracking-wide text-white/45" />
                <T path="addressLine" value={page.addressLine} />
                <br />
                <T path="city" value={page.city} />, <T path="region" value={page.region} /> <T path="postalCode" value={page.postalCode} />
                <br />
                <T path="country" value={page.country} />
              </p>
            </div>
            <form className="grid gap-3" action={`mailto:${page.email}`} method="post" encType="text/plain">
              <T path={tp("contact.formTitle")} value={tx("contact.formTitle")} as="p" className="text-[18px] font-semibold" />
              <p className="text-[13px] text-white/60">
                <T path={tp("contact.formIntro")} value={tx("contact.formIntro")} /> <T path="email" value={page.email} />
              </p>
              <input name="name" placeholder="Full name" readOnly={editable} />
              <input name="email" placeholder="Email" type="email" readOnly={editable} />
              <input name="site" placeholder="Website / store URL" readOnly={editable} />
              <select name="spend" defaultValue="" disabled={editable}>
                <option value="" disabled>
                  Monthly ad spend
                </option>
                <option>Under $5k / month</option>
                <option>$5k – $15k / month</option>
                <option>$15k – $50k / month</option>
                <option>$50k – $100k / month</option>
                <option>$100k+ / month</option>
              </select>
              <textarea className="min-h-24" name="message" placeholder="Message" readOnly={editable} />
              <button className="btn mt-1 w-fit" type={editable ? "button" : "submit"}>
                <T path={tp("contact.submit")} value={tx("contact.submit")} />
              </button>
            </form>
          </div>
        </section>

        <footer className="bg-[color:var(--ink)] pb-8 text-center text-[11px] text-white/40">
          <T path="legalName" value={page.legalName} /> · <T path="country" value={page.country} />
        </footer>
      </div>
    </Edit.Provider>
  );
}
