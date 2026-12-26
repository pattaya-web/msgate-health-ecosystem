/**
 * Le modèle d'un montage : des clips coupés mis bout à bout, des textes et des
 * emojis posés dessus avec leur fenêtre de temps, et une musique de fond.
 *
 * Les positions sont en % du cadre (centre de l'élément) et les tailles en
 * pixels pour une largeur de 1080 : l'aperçu et l'export les mettent à leur
 * propre échelle, le rendu est donc le même partout.
 */

export type MontageClip = {
  id: string;
  name: string;
  /** Adresse lue par l'aperçu (locale pendant l'envoi, puis celle du serveur). */
  src: string;
  file?: File;
  /** Adresse du fichier sur le serveur (/api/media/…), connue une fois l'envoi fini. */
  url?: string;
  uploading?: boolean;
  /** Durée du fichier source, en secondes. */
  duration: number;
  /** Début et fin gardés dans le fichier source. */
  in: number;
  out: number;
  width: number;
  height: number;
  /** Zoom dans l'image (1 = plein cadre), centré. */
  zoom?: number;
};

export type TextStyle = "tiktok" | "box" | "plain";
export type TextAlign = "left" | "center" | "right";

/** Les polices proposées pour les textes. La première est celle par défaut (police de TikTok). */
export const TEXT_FONTS = [
  { id: "tiktok", label: "TikTok", family: "" },
  { id: "arial", label: "Arial", family: "Arial, Helvetica, sans-serif" },
  { id: "impact", label: "Impact", family: "Impact, 'Arial Black', sans-serif" },
  { id: "georgia", label: "Georgia", family: "Georgia, 'Times New Roman', serif" },
  { id: "courier", label: "Machine", family: "'Courier New', Courier, monospace" },
  { id: "comic", label: "Comic", family: "'Comic Sans MS', 'Comic Sans', cursive" },
] as const;

/** La famille CSS d'une police ; vide pour TikTok (elle vient de la page). */
export function fontFamilyOf(id?: string) {
  return TEXT_FONTS.find((font) => font.id === id)?.family ?? "";
}

/** Le texte tel qu'il est affiché : en majuscules si demandé. */
export function shownText(item: { text: string; upper?: boolean }) {
  return item.upper ? item.text.toLocaleUpperCase("fr") : item.text;
}

/** Marge des textes alignés à gauche ou à droite, en % de la largeur. */
export const TEXT_MARGIN = 7;

export type MontageText = {
  id: string;
  kind: "text";
  text: string;
  start: number;
  end: number;
  x: number;
  y: number;
  size: number;
  style: TextStyle;
  color: string;
  /** Alignement : x est le bord gauche, le centre ou le bord droit du texte. */
  align?: TextAlign;
  /** Tout en majuscules. */
  upper?: boolean;
  /** Police (voir TEXT_FONTS) ; absente = TikTok. */
  font?: string;
  /** Sous-titre automatique : tous partagent une seule ligne de la timeline. */
  caption?: boolean;
  /** Groupe : les éléments du même groupe se sélectionnent et se déplacent ensemble. */
  group?: string;
};

export type MontageEmoji = {
  id: string;
  kind: "emoji";
  /** Code Unicode « 1f525 » ou « 1f1fa-1f1f8 » (nom du PNG Apple). */
  unified: string;
  glyph: string;
  start: number;
  end: number;
  x: number;
  y: number;
  size: number;
  group?: string;
};

export type MontageOverlay = MontageText | MontageEmoji;

export type MontageMusic = {
  name: string;
  src: string;
  file?: File;
  url?: string;
  uploading?: boolean;
  duration: number;
  /** Où la musique démarre dans le morceau (on saute l'intro). */
  offset: number;
  volume: number;
};

export function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function clipLength(clip: MontageClip) {
  return Math.max(0, clip.out - clip.in);
}

export function totalLength(clips: MontageClip[]) {
  return clips.reduce((sum, clip) => sum + clipLength(clip), 0);
}

/** Le clip joué au temps t du montage, et le temps correspondant dans son fichier. */
export function clipAt(clips: MontageClip[], t: number): { index: number; local: number; startsAt: number } | null {
  let at = 0;
  for (const [index, clip] of clips.entries()) {
    const len = clipLength(clip);
    if (t < at + len || index === clips.length - 1) return { index, local: clip.in + Math.min(len, Math.max(0, t - at)), startsAt: at };
    at += len;
  }
  return null;
}

/** Coupe un clip en deux au temps t du montage. */
export function splitAt(clips: MontageClip[], t: number): MontageClip[] {
  const hit = clipAt(clips, t);
  if (!hit) return clips;
  const clip = clips[hit.index];
  if (hit.local - clip.in < 0.1 || clip.out - hit.local < 0.1) return clips;
  const left = { ...clip, out: hit.local };
  const right = { ...clip, id: newId("clip"), in: hit.local };
  return [...clips.slice(0, hit.index), left, right, ...clips.slice(hit.index + 1)];
}

/** Emoji → nom du PNG Apple (« 🇺🇸 » → « 1f1fa-1f1f8 », « ❤️ » → « 2764-fe0f »). */
export function emojiUnified(glyph: string) {
  return [...glyph].map((char) => char.codePointAt(0)!.toString(16)).join("-");
}

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** Découpe un texte en morceaux texte / emoji, pour dessiner les emojis en version iPhone. */
export function textParts(text: string): Array<{ emoji: boolean; value: string }> {
  const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("fr", { granularity: "grapheme" }) : null;
  const graphemes = segmenter ? [...segmenter.segment(text)].map((part) => part.segment) : [...text];
  const parts: Array<{ emoji: boolean; value: string }> = [];
  for (const grapheme of graphemes) {
    const emoji = EMOJI.test(grapheme);
    const last = parts[parts.length - 1];
    if (!emoji && last && !last.emoji) last.value += grapheme;
    else parts.push({ emoji, value: grapheme });
  }
  return parts;
}

/**
 * Le PNG Apple d'un emoji. Le paquet npm n'a que du 64 px (flou en 1080) : le
 * 160 px vient du dépôt d'origine (iamcal/emoji-data), même version, servi par
 * jsDelivr avec l'accès CORS dont le canvas a besoin.
 */
export function appleEmoji(unified: string, size: 64 | 160 = 160) {
  return size === 160
    ? `https://cdn.jsdelivr.net/gh/iamcal/emoji-data@v15.1.2/img-apple-160/${unified}.png`
    : `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/${unified}.png`;
}

/** Variante sans le sélecteur FE0F, que certains PNG Apple n'ont pas dans leur nom. */
export function appleEmojiFallback(unified: string, size: 64 | 160 = 160) {
  return appleEmoji(unified.split("-").filter((part) => part !== "fe0f").join("-"), size);
}

/* ---------------- Sous-titres automatiques ---------------- */

export type CaptionWord = { text: string; start: number; end: number };

/** Les modèles de sous-titres : un style complet appliqué à toutes les lignes. */
export const CAPTION_TEMPLATES: Array<{ id: string; label: string; look: Pick<MontageText, "style" | "color" | "size"> & { font: string; upper: boolean } }> = [
  { id: "tiktok", label: "TikTok", look: { style: "tiktok", color: "#ffffff", size: 66, font: "tiktok", upper: false } },
  { id: "tiktok-caps", label: "TikTok MAJ", look: { style: "tiktok", color: "#ffffff", size: 70, font: "tiktok", upper: true } },
  { id: "punch", label: "Jaune punchy", look: { style: "tiktok", color: "#ffe14a", size: 78, font: "impact", upper: true } },
  { id: "insta", label: "Insta fond blanc", look: { style: "box", color: "#000000", size: 58, font: "tiktok", upper: false } },
  { id: "dark", label: "Fond noir", look: { style: "box", color: "#ffffff", size: 58, font: "tiktok", upper: false } },
  { id: "clean", label: "Simple", look: { style: "plain", color: "#ffffff", size: 62, font: "arial", upper: false } },
];

/**
 * Regroupe les mots en lignes courtes qui s'enchaînent sans jamais se chevaucher :
 * une ligne s'arrête au nombre de mots voulu, à une fin de phrase, ou à un silence.
 * Chaque ligne reste à l'écran jusqu'à la suivante (ou un court instant après son dernier mot).
 */
export function captionLines(words: CaptionWord[], maxWords: number, total: number): Array<{ text: string; start: number; end: number }> {
  const groups: CaptionWord[][] = [];
  let line: CaptionWord[] = [];
  for (const [index, word] of words.entries()) {
    line.push(word);
    const next = words[index + 1];
    const chars = line.reduce((sum, item) => sum + item.text.length + 1, 0);
    const stop = !next || line.length >= maxWords || /[.!?…]$/.test(word.text) || next.start - word.end > 0.45 || chars + next.text.length > 26;
    if (stop) {
      groups.push(line);
      line = [];
    }
  }
  return groups
    .map((group, index) => {
      const start = Math.max(0, group[0].start);
      const last = group[group.length - 1].end;
      const nextStart = groups[index + 1]?.[0].start ?? Infinity;
      // Pas de trou visible entre deux lignes proches, mais jamais deux lignes en même temps.
      const end = Math.min(nextStart, last + 0.35, total || Infinity);
      return { text: group.map((item) => item.text).join(" "), start, end: Math.max(end, start + 0.12) };
    })
    .filter((item) => item.start < (total || Infinity));
}
