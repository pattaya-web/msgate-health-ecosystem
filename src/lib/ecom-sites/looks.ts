/**
 * Les styles de boutique : chaque boutique générée a son propre design.
 *
 * Demande de Mady (10/12/2026) : à partir du même site modèle on doit pouvoir
 * sortir plusieurs boutiques qui ne se ressemblent pas — mêmes produits, mêmes
 * prix, mais pas le même design ni les mêmes images. Un style change les
 * polices, la forme des boutons et des cartes, les titres, et l'ambiance des
 * photos (fond des photos produit, lumière des scènes). Les deux couleurs de
 * marque s'ajoutent par-dessus.
 *
 * Les polices sont chargées par app/s/[slug]/layout.tsx (variables --f-…).
 */

import type { EcomThemeId } from "@/lib/ecom-sites/types";

export type LookId = "classic" | "editorial" | "soft" | "bold" | "minimal" | "luxe" | "modern" | "playful" | "organic" | "studio" | "future" | "neo";

export type Look = {
  id: LookId;
  label: string;
  hint: string;
  /** Encre et fond clair du thème de base (l'accent vient des couleurs de marque). */
  theme: EcomThemeId;
  head: string;
  body: string;
  headWeight: number;
  upper: boolean;
  /** Interlettrage des titres. */
  track: string;
  btn: string;
  card: string;
  /** Les images (cartes, bannières) suivent l'arrondi des cartes. */
  media: string;
  /** Bordure des cartes produit : fine, aucune ou épaisse. */
  border: string;
  /** Fond des photos produit (le produit seul, refait d'après la source). */
  photo: string;
  /** Ambiance des bannières et scènes. */
  mood: string;
};

export const LOOKS: Look[] = [
  {
    id: "classic",
    label: "Classique",
    hint: "Doux et arrondi",
    theme: "glow",
    head: "var(--f-jakarta)",
    body: "var(--f-jakarta)",
    headWeight: 750,
    upper: false,
    track: "-0.02em",
    btn: "999px",
    card: "18px",
    media: "18px",
    border: "1px solid var(--line)",
    photo: "Plain seamless background in a soft warm off-white tone, the product centred and fully in frame.",
    mood: "Bright, airy natural daylight, fresh and friendly.",
  },
  {
    id: "editorial",
    label: "Magazine",
    hint: "Titres serif, lignes fines",
    theme: "mono",
    head: "var(--f-playfair)",
    body: "var(--f-inter)",
    headWeight: 600,
    upper: false,
    track: "-0.01em",
    btn: "2px",
    card: "4px",
    media: "2px",
    border: "1px solid var(--line)",
    photo: "The product placed on a pale stone slab against a light grey wall, soft side light, centred and fully in frame.",
    mood: "Editorial magazine look: muted natural tones, soft side light, subtle film grain.",
  },
  {
    id: "soft",
    label: "Cocooning",
    hint: "Très arrondi et tendre",
    theme: "amber",
    head: "var(--f-nunito)",
    body: "var(--f-nunito)",
    headWeight: 800,
    upper: false,
    track: "-0.01em",
    btn: "999px",
    card: "28px",
    media: "28px",
    border: "none",
    photo: "Soft pastel seamless backdrop with a gentle diffused shadow, the product centred and fully in frame.",
    mood: "Warm, cosy and tender: pastel tones, soft morning light.",
  },
  {
    id: "bold",
    label: "Impact",
    hint: "Gros titres en capitales",
    theme: "mono",
    head: "var(--f-anton)",
    body: "var(--f-inter)",
    headWeight: 400,
    upper: true,
    track: "0.01em",
    btn: "0px",
    card: "0px",
    media: "0px",
    border: "2px solid var(--ink)",
    photo: "Solid colour studio backdrop in a light tint of the brand colour, crisp studio light with a clean hard shadow, the product centred and fully in frame.",
    mood: "Punchy and high-contrast: bold colour blocks, crisp light, energetic.",
  },
  {
    id: "minimal",
    label: "Épuré",
    hint: "Sobre, beaucoup d'air",
    theme: "marine",
    head: "var(--f-dmsans)",
    body: "var(--f-dmsans)",
    headWeight: 500,
    upper: false,
    track: "-0.03em",
    btn: "8px",
    card: "12px",
    media: "12px",
    border: "none",
    photo: "Pure white background, minimal, a faint natural shadow, the product centred and fully in frame.",
    mood: "Clean and minimal: lots of negative space, cool even daylight.",
  },
  {
    id: "luxe",
    label: "Luxe",
    hint: "Élégant, serif raffiné",
    theme: "forest",
    head: "var(--f-bodoni)",
    body: "var(--f-jost)",
    headWeight: 500,
    upper: false,
    track: "0em",
    btn: "0px",
    card: "0px",
    media: "0px",
    border: "1px solid var(--line)",
    photo: "Warm beige linen backdrop with soft directional light, the product centred and fully in frame.",
    mood: "Refined and premium: warm neutral tones, soft directional light, calm composition.",
  },
  // Quatre styles de plus (10/12/2026) : dix au total, tirés au hasard à chaque boutique.
  {
    id: "modern",
    label: "Tech",
    hint: "Géométrique, net",
    theme: "marine",
    head: "var(--f-grotesk)",
    body: "var(--f-inter)",
    headWeight: 700,
    upper: false,
    track: "-0.03em",
    btn: "10px",
    card: "14px",
    media: "10px",
    border: "1px solid var(--line)",
    photo: "Light cool-grey gradient studio backdrop, crisp even light with a soft reflection under the product, centred and fully in frame.",
    mood: "Modern and sharp: cool neutral tones, crisp clean light, precise composition.",
  },
  {
    id: "playful",
    label: "Fun",
    hint: "Rond, joyeux, coloré",
    theme: "glow",
    head: "var(--f-fredoka)",
    body: "var(--f-nunito)",
    headWeight: 600,
    upper: false,
    track: "0em",
    btn: "999px",
    card: "22px",
    media: "22px",
    border: "2px solid var(--line)",
    photo: "Bright cheerful pastel backdrop in a light tint of the brand colour, soft even light, the product centred and fully in frame.",
    mood: "Joyful and playful: bright cheerful colours, sunny light, lively everyday moments.",
  },
  {
    id: "organic",
    label: "Nature",
    hint: "Serif doux, tons naturels",
    theme: "forest",
    head: "var(--f-fraunces)",
    body: "var(--f-outfit)",
    headWeight: 600,
    upper: false,
    track: "-0.01em",
    btn: "999px",
    card: "16px",
    media: "16px",
    border: "none",
    photo: "Natural light wood surface with a soft green plant shadow on a warm off-white wall, the product centred and fully in frame.",
    mood: "Natural and calm: earthy tones, wood and plants, soft window daylight.",
  },
  {
    id: "studio",
    label: "Studio",
    hint: "Sans-serif carré, contrasté",
    theme: "mono",
    head: "var(--f-poppins)",
    body: "var(--f-poppins)",
    headWeight: 700,
    upper: false,
    track: "-0.02em",
    btn: "6px",
    card: "8px",
    media: "6px",
    border: "1px solid var(--line)",
    photo: "Clean mid-grey seamless studio backdrop, soft key light from the left with a gentle shadow, the product centred and fully in frame.",
    mood: "Studio product photography: neutral greys, controlled soft light, sharp detail.",
  },
  // Deux styles futuristes (demande de Mady, 18/12/2026 : boutiques Oakmont « futuristes, propres, deux couleurs »).
  {
    id: "future",
    label: "Futur",
    hint: "Graphite et lueur de couleur",
    theme: "mono",
    head: "var(--f-grotesk)",
    body: "var(--f-jost)",
    headWeight: 700,
    upper: true,
    track: "0.04em",
    btn: "4px",
    card: "6px",
    media: "6px",
    border: "1px solid var(--line)",
    photo: "Smooth seamless gradient backdrop from deep graphite to a dark tint of the brand colour, a thin rim light in the brand colour outlining the product, a soft reflection on a glossy black floor, the product centred and fully in frame.",
    mood: "Futuristic and sleek: graphite surfaces, soft glow in the brand colour, clean architectural lines, calm high-tech atmosphere.",
  },
  {
    id: "neo",
    label: "Néo",
    hint: "Blanc brillant, lignes nettes",
    theme: "marine",
    head: "var(--f-grotesk)",
    body: "var(--f-inter)",
    headWeight: 600,
    upper: false,
    track: "-0.04em",
    btn: "999px",
    card: "20px",
    media: "20px",
    border: "1px solid var(--line)",
    photo: "Bright white glossy acrylic surface with a soft mirror reflection, a pale gradient backdrop with a subtle glow in the brand colour, the product centred and fully in frame.",
    mood: "Clean futuristic minimalism: bright white surfaces, soft gradients in the brand colour, smooth curves, airy daylight.",
  },
];

export function lookOf(id?: string | null): Look | null {
  return LOOKS.find((look) => look.id === id) ?? null;
}

// Affectations de la refonte. Le style sélectionné ensuite dans le CRM reste prioritaire.
// Identifiant court du slug → style initial, composition, ancien choix du CRM.
const presets: Record<string, [LookId, number, string | null]> = {
  "1y39du2": ["neo", 4, "neo"],
  "1m1qtmb": ["playful", 33, "playful"],
  "q5133e": ["bold", 2, "bold"],
  "ghr4ri": ["editorial", 0, "editorial"],
  "lr9xs8": ["future", 37, "future"],
  "1f0rl79": ["minimal", 18, "minimal"],
  "hj0un1": ["soft", 1, "studio"],
  "vilaps": ["luxe", 34, "modern"],
  "1snd6vx": ["organic", 16, "neo"],
  "23w21u": ["bold", 53, "bold"],
  "1ss2vt4": ["playful", 4, "future"],
  "gycd1n": ["modern", 66, "bold"],
  "1ot9bbc": ["soft", 12, "soft"],
  "dvyv9z": ["minimal", 32, "bold"],
  "1dt6cd8": ["organic", 5, "luxe"],
  "kz7jq5": ["studio", 48, "studio"],
  "18atujg": ["editorial", 21, "editorial"],
  "9ayjtb": ["classic", 8, null],
  "gv3x6i": ["luxe", 17, "editorial"],
  "1pha0xj": ["modern", 36, "minimal"],
  "17yevkh": ["organic", 34, "soft"],
  "4s7dh": ["luxe", 4, "classic"],
  "fubbdb": ["studio", 5, "studio"],
  "3vunwm": ["soft", 48, "luxe"],
  "16xf6ea": ["playful", 18, null],
  "lt9n0i": ["minimal", 5, "studio"],
  "1o4ny57": ["editorial", 42, "bold"],
  "1yb2esk": ["classic", 50, "classic"],
  "l1mfho": ["luxe", 48, "minimal"],
  "1cn79o7": ["neo", 66, "soft"],
  "jb1c2": ["soft", 37, "soft"],
  "2xz0pw": ["editorial", 49, "editorial"],
  "ylct5": ["playful", 65, "modern"],
  "bw3428": ["bold", 16, "soft"],
  "1p9x8lb": ["classic", 69, "studio"],
  "48o93p": ["future", 2, "modern"],
  "1vmgrom": ["modern", 19, "bold"],
  "1egk0zw": ["minimal", 40, "minimal"],
  "s9lrhf": ["bold", 37, "soft"],
  "1lvyzog": ["organic", 44, null],
  "dajlg": ["luxe", 13, null],
  "owjc35": ["bold", 64, null],
  "ugllyg": ["soft", 18, null],
};

type DesignSite = { slug: string; manualLook?: boolean; look?: string | null; composition?: number };

/** Attribue une composition à la création uniquement. Les choix explicites restent prioritaires. */
export function nextDesign(sites: DesignSite[], requested?: string) {
  const designs = sites.map(presentation);
  const recent = new Set(designs.slice(0, LOOKS.length - 1).map(d => d.look?.id));
  const look = lookOf(requested) ?? LOOKS.find(item => !recent.has(item.id)) ?? LOOKS[0];
  const used = new Set(designs.filter(d => d.look?.id === look.id).map(d => d.variant));
  // Alterner cadrage, densité, sens de lecture et cartes horizontales.
  const cycle = [0, 21, 42, 7, 56, 67, 14, 49, 26, 37, 18, 73, 53, 12, 35, 30];
  const composition = cycle.find(v => !used.has(v)) ?? cycle[sites.length % cycle.length];
  return { look: look.id, composition };
}

export function presentation(site: DesignSite) {
  if (typeof site.composition === "number" && Number.isInteger(site.composition) && site.composition >= 0 && site.composition < 128) {
    return { look: lookOf(site.look), variant: site.composition };
  }
  let hash = 2166136261;
  for (const c of site.slug) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  const preset = presets[(hash >>> 0).toString(36)];
  const selected = lookOf(site.look);
  if (!preset) return { look: selected, variant: null };
  const [id, variant, previous] = preset;
  return { look: site.manualLook || (selected && selected.id !== previous) ? selected : lookOf(id), variant };
}

type Layout = {
  hero: "split" | "cover" | "poster" | "stack";
  reverse?: boolean;
  columns: number;
  detail: number;
  css: string;
};

const layouts: Record<LookId, Layout> = {
  classic: { hero: "cover", columns: 4, detail: 50, css: `
    .shopfront [data-banner] { margin: 1.2rem auto; width: 95%; border-radius: 24px; }
  ` },
  editorial: { hero: "split", reverse: true, columns: 3, detail: 57, css: `
    .shopfront main h1 { font-size: clamp(2.4rem,5vw,5rem); }
    .shopfront [data-catalog] a.card { border: 0; border-bottom: 1px solid; }
    .shopfront header { border-block: 1px solid; }
  ` },
  soft: { hero: "split", columns: 4, detail: 46, css: `
    .shopfront [data-banner] .hero-media { border-radius: 45% 45% 2rem 2rem; }
    .shopfront [data-banner] { padding: 4%; text-align: center; }
    .shopfront [data-banner] .flex { justify-content: center; }
    .shopfront [data-catalog] a.card { box-shadow: 0 8px 26px #35221710; text-align: center; }
  ` },
  bold: { hero: "poster", columns: 2, detail: 54, css: `
    .shopfront [data-banner] .wrap > div { border-left: .65rem solid var(--accent); }
    .shopfront [data-catalog] { gap: 4px; }
    .shopfront [data-catalog] h3 { font-size: clamp(1rem,2vw,1.65rem); }
  ` },
  minimal: { hero: "stack", columns: 3, detail: 52, css: `
    .shopfront [data-banner], .shopfront [data-pack] { background: white; }
    .shopfront [data-catalog] a.card > div:last-child { padding-inline: 0; }
    .shopfront [data-catalog] { column-gap: 3vw; row-gap: 3rem; }
  ` },
  luxe: { hero: "poster", reverse: true, columns: 3, detail: 58, css: `
    .shopfront [data-banner] .wrap > div { text-align: center; outline: 1px solid var(--accent); outline-offset: -10px; }
    .shopfront [data-banner] .flex { justify-content: center; }
    .shopfront [data-catalog] a.card { text-align: center; }
    .shopfront header nav { text-transform: uppercase; letter-spacing: .1em; }
  ` },
  modern: { hero: "split", columns: 4, detail: 50, css: `
    .shopfront [data-banner] { background: white; border-block: 1px solid var(--line); }
    .shopfront [data-catalog] { gap: 1px; background: var(--line); border: 1px solid var(--line); }
    .shopfront [data-catalog] a.card { background: white; border: none; border-radius: 0; }
  ` },
  playful: { hero: "stack", reverse: true, columns: 4, detail: 45, css: `
    .shopfront [data-banner] .hero-media { width: 92%; margin: 1rem auto; border-radius: 3rem; border: 3px solid; }
    .shopfront [data-catalog] a.card, .shopfront main .btn { box-shadow: 4px 4px var(--ink); }
    .shopfront [data-banner] h1 { font-size: clamp(2rem,6vw,5rem); }
  ` },
  organic: { hero: "split", reverse: true, columns: 2, detail: 48, css: `
    .shopfront [data-banner] { padding: 4%; }
    .shopfront [data-banner] .hero-media { border-radius: 50% 50% 0 0; }
    .shopfront [data-catalog] { gap: 4vw; }
    .shopfront [data-catalog] a.card { border-radius: 5rem 5rem 0 0; }
  ` },
  studio: { hero: "stack", columns: 4, detail: 60, css: `
    .shopfront [data-banner] .hero-media { order: -2; }
    .shopfront [data-banner] .wrap { border-bottom: 1px solid; }
    .shopfront [data-catalog] { gap: .5rem; }
    .shopfront [data-catalog] a.card { border: 0; }
  ` },
  future: { hero: "poster", columns: 4, detail: 47, css: `
    .shopfront [data-banner] .wrap > div { background: #ffffffed; backdrop-filter: blur(16px); border-radius: 2rem; }
    .shopfront [data-catalog] a.card { background: linear-gradient(white,var(--wash)); }
  ` },
  neo: { hero: "split", columns: 3, detail: 55, css: `
    .shopfront [data-banner] { margin: 2vw; border-radius: 2rem; background: linear-gradient(130deg,var(--wash),white); }
    .shopfront [data-banner] .hero-media { border-radius: 2rem; }
    .shopfront [data-catalog] a.card { padding: .6rem; }
  ` },
};

// Le ZIP Shopify reprend le style de la boutique. Ne générer que sa composition.
function layoutCss(id: LookId, variant: number) {
  const { hero, reverse, columns, detail, css } = layouts[id];
  const alignRight = Boolean(reverse) !== Boolean(variant & 1);
  const dense = variant & 2;
  const framed = variant & 4;
  const centered = variant & 8;
  const wide = variant & 16;
  const mediaWidth = detail + (wide ? 4 : -4);
  const separate = hero === "split" || hero === "stack";
  return `
    .shopfront main h1 { overflow-wrap: anywhere; text-wrap: balance; }
    .shopfront [data-banner] { min-height: 0; }
    ${separate ? `
      .shopfront [data-banner] { display: flex; flex-direction: column; }
      .shopfront [data-banner] > div:not(.wrap) { display: none; }
      .shopfront [data-banner] .hero-media { position: static; z-index: auto; height: clamp(240px,62vw,480px); animation: none; object-position: 75% center; }
      .shopfront [data-banner] .wrap { padding-block: 2.5rem; order: -1; }
      .shopfront [data-banner] .hero-media[data-image-key="hero-mobile"] { object-position: center 78%; }
    ` : ""}
    ${hero === "stack" ? `
      .shopfront [data-banner] .wrap > div { margin: auto; text-align: center; max-width: 850px; }
      .shopfront [data-banner] .flex { justify-content: center; }
    ` : ""}
    ${hero === "poster" ? `
      .shopfront [data-banner] > div:not(.wrap) { display: none; }
      .shopfront [data-banner] .wrap { padding-block: 12rem 1rem; }
      .shopfront [data-banner] .wrap > div { background: white; padding: clamp(1.5rem,4vw,4rem); ${alignRight ? "margin-left:auto;" : ""} }
    ` : ""}
    @media (min-width:768px) {
      .shopfront [data-detail] { grid-template-columns: ${alignRight ? 100-mediaWidth : mediaWidth}fr ${alignRight ? mediaWidth : 100-mediaWidth}fr; align-items: start; }
      ${alignRight ? ".shopfront [data-pack] .wrap > :last-child, .shopfront [data-detail] > :nth-child(2) { order:-1; }" : ""}
      ${hero === "poster" ? ".shopfront [data-banner] .wrap { padding-block: 6rem; }" : ""}
      ${hero === "split" ? `
        .shopfront [data-banner] { display: grid; grid-template-columns: ${alignRight ? "54fr 46fr" : "46fr 54fr"}; }
        .shopfront [data-banner] .wrap { grid-area: 1 / ${alignRight ? 2 : 1}; padding: 6vw 4vw; align-self: center; }
        .shopfront [data-banner] .hero-media { grid-area: 1 / ${alignRight ? 1 : 2}; height: 100%; min-height: 420px; max-height: 780px; align-self: center; }
      ` : ""}
    }
    @media (min-width:1024px) {
      .shopfront [data-catalog] { grid-template-columns: repeat(${dense ? (columns === 4 ? 3 : columns + 1) : columns}, minmax(0,1fr)); }
    }
    ${css}
    ${framed ? `
      .shopfront [data-pack], .shopfront [data-banner] { width: 94%; margin: 3vw auto; border: 1px solid var(--line); }
      .shopfront [data-pack] .wrap { padding-inline: 4vw; }
      .shopfront [data-detail] > div:nth-child(2) { padding: clamp(16px,3vw,48px); background: var(--sand); }
    ` : ""}
    ${centered ? `
      .shopfront [data-banner] .wrap > div, .shopfront [data-pack] .wrap > div:first-child { text-align: center; margin-inline: auto; }
      .shopfront :is([data-banner],[data-pack]) .flex { justify-content: center; }
      .shopfront [data-catalog] a.card { text-align: center; }
    ` : ""}
    @media (min-width: 1024px) {
      ${wide ? ".shopfront main .wrap { max-width: 1520px; }" : ""}
      ${variant & 32 ? ".shopfront header { box-shadow: 0 3px 12px #00000008; }" : ""}
      ${variant & 64 ? ".shopfront [data-catalog] a.card { flex-direction: row; align-items: center; } .shopfront [data-catalog] a.card > div:first-child { width: 42%; flex-shrink: 0; } .shopfront [data-catalog] { grid-template-columns: repeat(2,minmax(0,1fr)); }" : ""}
    }
  `.replace(/\.shopfront/g, ".shopfront.shopfront.shopfront");
}

/** Couleurs de marque toutes prêtes : la principale (boutons, accents) et un fond doux. */
export const PALETTES: Array<{ name: string; primary: string; secondary: string }> = [
  { name: "Encre", primary: "#1f2937", secondary: "#f3f4f6" },
  { name: "Sauge", primary: "#4d7c5a", secondary: "#eef4ee" },
  { name: "Terracotta", primary: "#c0603a", secondary: "#fbefe8" },
  { name: "Océan", primary: "#1d6fa5", secondary: "#e8f3fa" },
  { name: "Prune", primary: "#7b3f6e", secondary: "#f6edf4" },
  { name: "Moutarde", primary: "#b7862b", secondary: "#fbf4e3" },
  { name: "Corail", primary: "#e0645c", secondary: "#fdefee" },
  { name: "Forêt", primary: "#2f5d46", secondary: "#edf3ef" },
  { name: "Lavande", primary: "#6d5bd0", secondary: "#f0eefc" },
  { name: "Cacao", primary: "#6b4a3a", secondary: "#f5eee9" },
  { name: "Rose", primary: "#d1517f", secondary: "#fdeef4" },
  { name: "Turquoise", primary: "#14897f", secondary: "#e7f6f4" },
];

/** Le CSS du style, posé sous .shopfront. Vide pour une boutique sans style (rendu d'avant). */
export function lookCss(id?: string | null, variant: number | null = null) {
  const look = lookOf(id);
  if (!look) return "";
  // Doublé (.shopfront.shopfront) : ces règles passent devant celles de la boutique, posées après.
  return (variant === null ? "" : layoutCss(look.id, variant)) + `
    .shopfront { font-family: ${look.body}, ui-sans-serif, system-ui, sans-serif; }
    .shopfront h1, .shopfront h2, .shopfront h3 {
      font-family: ${look.head}, ui-serif, Georgia, serif;
      font-weight: ${look.headWeight};
      letter-spacing: ${look.track};
      ${look.upper ? "text-transform: uppercase;" : ""}
    }
    .shopfront .btn, .shopfront .btn-ghost { border-radius: ${look.btn}; }
    ${look.upper ? ".shopfront .btn, .shopfront .btn-ghost { text-transform: uppercase; letter-spacing: .06em; }" : ""}
    .shopfront .card { border-radius: ${look.card}; border: ${look.border}; }
    .shopfront .rounded-3xl, .shopfront .rounded-2xl, .shopfront .rounded-xl { border-radius: ${look.media}; }
    .shopfront [data-contact-form] input, .shopfront [data-contact-form] textarea { border-radius: ${look.btn === "999px" ? "14px" : look.btn}; }
  `.replace(/\.shopfront/g, ".shopfront.shopfront");
}
