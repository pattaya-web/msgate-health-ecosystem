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
export function lookCss(id?: string | null) {
  const look = lookOf(id);
  if (!look) return "";
  // Doublé (.shopfront.shopfront) : ces règles passent devant celles de la boutique, posées après.
  return `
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
