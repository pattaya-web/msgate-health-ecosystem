"use client";

import { createContext, createElement, useContext, useEffect, useRef, useState, type ClipboardEvent, type CSSProperties, type ElementType, type FocusEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { fastImage } from "@/lib/ecom-sites/fast-image";
import type { BankImageSlot, BankPage, BankPageDraft } from "@/lib/bank-pages/types";
import { themeOf } from "@/lib/bank-pages/types";
import { bankFontVars } from "@/components/bank-pages/fonts";
import { cn } from "@/lib/utils";

/**
 * Les briques communes aux gabarits de la page agence : le texte modifiable
 * sur place, les photos, l'apparition au défilement et les compteurs. Chaque
 * gabarit garde sa propre mise en page ; le contenu, lui, est le même.
 */

export type AnyBankPage = BankPage | BankPageDraft;

type EditContext = {
  editable: boolean;
  onEdit?: (path: string, value: string) => void;
};

export const Edit = createContext<EditContext>({ editable: false });

export function useEditable() {
  return useContext(Edit).editable;
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
}

/**
 * Un texte de la page. Lecture seule sur la page publique ; en édition, un
 * élément `contentEditable` qui remonte sa nouvelle valeur quand on le quitte.
 * Le contenu est posé via innerHTML pour que React ne se batte pas avec le
 * curseur pendant la frappe, et soit remis au propre après validation.
 */
export function T({ path, value, as = "span", className, multiline = false }: { path: string; value: string; as?: ElementType; className?: string; multiline?: boolean }) {
  const ctx = useContext(Edit);
  if (!ctx.editable) return createElement(as, { className }, value);
  return createElement(as, {
    className: cn(className, "bank-edit"),
    contentEditable: true,
    suppressContentEditableWarning: true,
    spellCheck: false,
    "data-edit": path,
    dangerouslySetInnerHTML: { __html: escapeHtml(value) },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      const next = event.currentTarget.innerText.replace(/ /g, " ").replace(/\n{3,}/g, "\n\n").trim();
      if (next !== value) ctx.onEdit?.(path, next);
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.currentTarget.innerHTML = escapeHtml(value);
        event.currentTarget.blur();
      } else if (event.key === "Enter" && (!multiline || event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        event.currentTarget.blur();
      }
    },
    onPaste: (event: ClipboardEvent<HTMLElement>) => {
      /* Le presse-papiers arrive en texte brut : pas de styles étrangers dans la page. */
      event.preventDefault();
      const text = event.clipboardData.getData("text/plain");
      document.execCommand("insertText", false, multiline ? text : text.replace(/\s*\n\s*/g, " "));
    },
  });
}

/* Textes de la page qui ne sont pas des champs du formulaire : un jeu de
   défauts, remplaçables un par un depuis l'aperçu et gardés dans `texts`. */
export const BANK_DEFAULT_TEXTS: Record<string, string> = {
  cta: "Get in touch",
  "cta.secondary": "See our results",
  "pillar.0.tag": "US DTC",
  "pillar.0.title": "Operators on the keys",
  "pillar.0.body": "No telephone game. The strategist who plans is the buyer who ships weekly changes.",
  "pillar.1.tag": "US DTC",
  "pillar.1.title": "Margin is the scoreboard",
  "pillar.1.body": "We judge campaigns on contribution margin and cash efficiency — screenshots don’t pay rent.",
  "pillar.2.tag": "US DTC",
  "pillar.2.title": "Creative with a cadence",
  "pillar.2.body": "Angles, hooks, and kill criteria. Winners get budget; losers get cut — on a fixed rhythm.",
  "services.eyebrow": "Services",
  "services.title": "Acquisition levers we run",
  "services.intro": "Pick Meta, TikTok, store conversion, or brand systems — alone or as one stack.",
  "results.eyebrow": "Results",
  "results.title": "Numbers that survive a P&L review",
  "results.intro": "Illustrative outcomes from acquisition work — ROAS held while scaling, margin recovered, creative systems that compound.",
  "about.eyebrow": "About",
  "about.title": "A performance partner built on clarity",
  "about.p1": "{brand} is the growth brand of {legal}. We exist for one reason: help DTC brands buy customers on Meta and TikTok without guessing — and without hiding behind vanity metrics.",
  "about.p2": "Our objective is simple and measurable: improve the economics of acquisition. That means protecting contribution margin, shortening payback where we can, and telling you early when spend should pause — not only when it should rise.",
  "about.p3": "Transparency is non-negotiable. Shared dashboards, weekly written notes, and open access to what we tested, what failed, and what we will try next. You stay in control of the strategy; we own the execution speed.",
  "about.li.0": "Objective: profitable customer acquisition — not just more spend.",
  "about.li.1": "Transparency: shared numbers, weekly notes, and honest kill decisions.",
  "about.li.2": "Focus: US DTC brands scaling on Meta and TikTok with clean tracking.",
  "value.0.title": "Radical transparency",
  "value.0.body": "You see the same numbers we do: spend, CAC, ROAS, and contribution margin — explained in plain English every week.",
  "value.1.title": "Clear objectives",
  "value.1.body": "We set targets before we scale: payback window, margin floor, and creative volume. No vague “brand awareness” escapes.",
  "value.2.title": "Operator accountability",
  "value.2.body": "The team that plans the week also ships the changes. You always know who owns the next test.",
  "value.3.title": "Registered US company",
  "value.3.body": "{legal} · professional billing and contracts.",
  "process.eyebrow": "Process",
  "process.title": "Diagnose → install → pressure-test → compound",
  "step.0.n": "01",
  "step.0.title": "Diagnose",
  "step.0.body": "Tracking, creative library, and unit economics — we map what actually blocks profitable scale.",
  "step.1.n": "02",
  "step.1.title": "Install",
  "step.1.body": "Clean structure, first angle batch, and guardrails so spend has a job from day one.",
  "step.2.n": "03",
  "step.2.title": "Pressure-test",
  "step.2.body": "Small controlled bets across hooks and audiences until winners prove they hold.",
  "step.3.n": "04",
  "step.3.title": "Compound",
  "step.3.body": "Scale winners, kill losers weekly, and report against margin — not vanity ROAS alone.",
  "blog.eyebrow": "Blog",
  "blog.title": "Latest from the growth floor",
  "blog.byline": "growth notes",
  "post.0.title": "Maximizing ROAS without killing contribution margin",
  "post.0.body": "Guessing is expensive. Here’s how DTC brands should read ROAS, CAC, and margin together before they scale another dollar.",
  "post.1.title": "Brand storytelling that converts — without the fluff",
  "post.1.body": "Shoppers don’t buy logos. They buy trust. Here’s how narrative, proof, and paid creative work together for DTC brands.",
  "post.2.title": "The playbook: Meta & TikTok as a power duo",
  "post.2.body": "One product isn’t enough anymore. Here’s how to run Meta and TikTok as one acquisition system — with roles, budgets, and creative that compound.",
  "quote.text": "They run our account like it’s their own money. Weekly notes, clear kill rules, and a margin we can finally plan around.",
  "quote.by": "Founder, DTC home brand",
  "team.caption": "The {brand} team — {city}, {region}",
  "contact.eyebrow": "Get in touch",
  "contact.title": "Ready to grow your brand?",
  "contact.intro": "Let’s review your Meta & TikTok setup and show where growth is blocked — then how to unlock it.",
  "contact.phoneLabel": "Phone",
  "contact.emailLabel": "Email",
  "contact.addressLabel": "Address",
  "contact.formTitle": "Ready to grow your business?",
  "contact.formIntro": "Fill out the form and we’ll get back within 24 hours. Prefer email?",
  "contact.submit": "Send message",
};

/** La page affichée, pour les textes libres (fournie par BankPageView). */
export const PageCtx = createContext<AnyBankPage | null>(null);

/** Un texte libre (corrigé ou par défaut), avec la marque, la raison sociale et la ville injectées. */
export function textOf(page: AnyBankPage, key: string) {
  const custom = page.texts?.[key];
  if (custom !== undefined) return custom;
  return (BANK_DEFAULT_TEXTS[key] ?? "")
    .replace(/\{brand\}/g, page.brandName)
    .replace(/\{legal\}/g, page.legalName)
    .replace(/\{city\}/g, page.city)
    .replace(/\{region\}/g, page.region);
}

/** Un texte libre modifiable sur place (clé de BANK_DEFAULT_TEXTS). */
export function X({ k, as, className, multiline }: { k: string; as?: ElementType; className?: string; multiline?: boolean }) {
  const page = useContext(PageCtx);
  if (!page) return null;
  return <T path={`texts.${k}`} value={textOf(page, k)} as={as} className={className} multiline={multiline} />;
}

/**
 * Une photo de la page. Sans image générée, un fond dégradé aux couleurs de la
 * marque avec son monogramme : la mise en page reste juste en attendant.
 */
export function Photo({ page, slot, className, alt, priority }: { page: AnyBankPage; slot: BankImageSlot; className?: string; alt?: string; priority?: boolean }) {
  const src = page.images?.[slot];
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={fastImage(src, 1200)} alt={alt ?? `${page.brandName} — ${slot}`} loading={priority ? "eager" : "lazy"} decoding="async" className={cn("block h-full w-full object-cover", className)} />
    );
  }
  const initial = (page.brandName.trim()[0] ?? "•").toUpperCase();
  return (
    <div
      aria-hidden
      className={cn("relative flex h-full w-full items-center justify-center overflow-hidden", className)}
      style={{
        background: "radial-gradient(120% 90% at 20% 10%, color-mix(in srgb, var(--accent) 38%, white) 0%, color-mix(in srgb, var(--accent) 70%, black) 100%)",
      }}
    >
      <span className="select-none text-[min(22vw,160px)] font-semibold leading-none text-white/15">{initial}</span>
    </div>
  );
}

/**
 * L'apparition au défilement : chaque élément marqué `data-reveal` monte en
 * fondu quand il entre à l'écran. Rien de caché sans JavaScript, ni en
 * édition, ni pour qui a demandé moins d'animations.
 */
export function useReveal(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = root.current;
    if (!el || !enabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    el.classList.add("fx-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    el.querySelectorAll("[data-reveal]:not(.is-in)").forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, [root, enabled]);
}

/** Les styles d'effets communs, posés une fois par gabarit. */
export const FX_CSS = `
@keyframes bank-rise { from { opacity: 0; transform: translate3d(0, 18px, 0); } to { opacity: 1; transform: none; } }
.bank-rise { animation: bank-rise .9s cubic-bezier(.2,.7,.2,1) both; animation-delay: var(--d, 0ms); }
@keyframes bank-zoom { from { transform: scale(1.08); } to { transform: scale(1); } }
.bank-zoom { animation: bank-zoom 2.4s cubic-bezier(.2,.7,.2,1) both; }
@media (prefers-reduced-motion: reduce) { .bank-rise, .bank-zoom { animation: none; } }
.bank-editing .bank-rise, .bank-editing .bank-zoom { animation: none; }
.fx-ready [data-reveal] { opacity: 0; transform: translate3d(0, 22px, 0); transition: opacity .8s cubic-bezier(.2,.7,.2,1), transform .8s cubic-bezier(.2,.7,.2,1); transition-delay: var(--d, 0ms); }
.fx-ready [data-reveal].is-in { opacity: 1; transform: none; }
@keyframes bank-marquee { from { transform: translate3d(0,0,0); } to { transform: translate3d(-50%,0,0); } }
.bank-marquee { display: flex; width: max-content; animation: bank-marquee var(--speed, 38s) linear infinite; }
@media (prefers-reduced-motion: reduce) { .bank-marquee { animation: none; } }
.bank-editing .bank-edit { cursor: text; border-radius: 4px; outline: 1px dashed transparent; outline-offset: 2px; transition: outline-color .12s, background-color .12s; }
.bank-editing .bank-edit:hover { outline-color: color-mix(in srgb, var(--accent) 70%, transparent); background: color-mix(in srgb, var(--accent) 9%, transparent); }
.bank-editing .bank-edit:focus { outline: 2px solid var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent); }
.bank-editing [contenteditable]:empty::before { content: "…"; opacity: .4; }
`;

/**
 * Un chiffre clé qui compte jusqu'à sa valeur quand il apparaît (« 4.2x »,
 * « +41% », « 24h »). En édition, ou si la valeur n'a pas de nombre, il
 * s'affiche tel quel.
 */
export function Count({ path, value, className }: { path: string; value: string; className?: string }) {
  const editable = useEditable();
  const ref = useRef<HTMLSpanElement>(null);
  const match = /^(\D*?)(\d+(?:[.,]\d+)?)(.*)$/.exec(value);
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || editable || !match || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const [, before, num, after] = match;
    const target = Number(num.replace(",", "."));
    const decimals = (num.split(/[.,]/)[1] ?? "").length;
    let frame = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 1400);
        const eased = 1 - Math.pow(1 - t, 3);
        setShown(`${before}${(target * eased).toFixed(decimals)}${after}`);
        if (t < 1) frame = requestAnimationFrame(tick);
        else setShown(null);
      };
      frame = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
    // La valeur suffit : `match` en découle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editable]);

  if (editable) return <T path={path} value={value} className={className} />;
  return (
    <span ref={ref} className={className}>
      {shown ?? value}
    </span>
  );
}

/** Le logo de la marque, ou son nom quand aucun logo n'est déposé. */
export function Logo({ page, className, invert }: { page: AnyBankPage; className?: string; invert?: boolean }) {
  if (page.logoDataUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={page.logoDataUrl} alt={page.brandName} className={cn("h-[20px] max-w-[160px] object-contain object-left", invert && "brightness-0 invert", className)} />;
  }
  return <T path="brandName" value={page.brandName} className={cn("font-semibold tracking-tight", className)} />;
}

/** Le formulaire de contact : écrit à l'adresse de la boîte, inerte en édition. */
export function ContactForm({ page, className, fieldClass, buttonClass }: { page: AnyBankPage; className?: string; fieldClass?: string; buttonClass?: string }) {
  const editable = useEditable();
  return (
    <form className={cn("grid gap-3", className)} action={`mailto:${page.email}`} method="post" encType="text/plain">
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="name" placeholder="Full name" readOnly={editable} className={fieldClass} />
        <input name="email" placeholder="Work email" type="email" readOnly={editable} className={fieldClass} />
      </div>
      <input name="site" placeholder="Website / store URL" readOnly={editable} className={fieldClass} />
      <select name="spend" defaultValue="" disabled={editable} className={fieldClass}>
        <option value="" disabled>
          Monthly ad spend
        </option>
        <option>Under $5k / month</option>
        <option>$5k – $15k / month</option>
        <option>$15k – $50k / month</option>
        <option>$50k – $100k / month</option>
        <option>$100k+ / month</option>
      </select>
      <textarea name="message" placeholder="Tell us about your brand" readOnly={editable} className={cn("min-h-28", fieldClass)} />
      <button className={buttonClass} type={editable ? "button" : "submit"}>
        <X k="contact.submit" />
      </button>
    </form>
  );
}

/** L'adresse postale complète, champ par champ modifiable. */
export function Address({ page, className }: { page: AnyBankPage; className?: string }) {
  return (
    <span className={className}>
      <T path="addressLine" value={page.addressLine} />
      <br />
      <T path="city" value={page.city} />, <T path="region" value={page.region} /> <T path="postalCode" value={page.postalCode} />
      <br />
      <T path="country" value={page.country} />
    </span>
  );
}

export const NAV = ["Services", "Results", "About", "Contact"] as const;

/**
 * L'enveloppe d'un gabarit : ses polices, les couleurs du thème choisi
 * (--accent, --accent-deep, --accent-wash), les effets communs, et le mode
 * édition (liens inertes, textes cliquables).
 */
export function Shell({ page, className, style, css, children }: { page: AnyBankPage; className?: string; style?: CSSProperties; css: string; children: ReactNode }) {
  const editable = useEditable();
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, !editable);
  const theme = themeOf(page.themeId);
  const vars = { "--accent": theme.blue, "--accent-deep": theme.deep, "--accent-wash": theme.wash, ...style } as CSSProperties;
  return (
    <div
      ref={ref}
      className={cn(bankFontVars, "min-h-screen overflow-x-clip antialiased", className, editable && "bank-editing")}
      style={vars}
      onClickCapture={(event) => {
        if (editable && (event.target as HTMLElement).closest("a")) event.preventDefault();
      }}
    >
      <style>{FX_CSS + css}</style>
      {children}
    </div>
  );
}

/** Le lien d'ancre d'une rubrique du menu (« Services » → #services). */
export function anchor(item: string) {
  return `#${item.toLowerCase()}`;
}
