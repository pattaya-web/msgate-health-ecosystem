/**
 * Le CRM en anglais, sans réécrire chaque composant : un dictionnaire
 * français → anglais (src/lib/i18n/en.json, construit depuis les textes du
 * code) appliqué à l'écran. Les textes dynamiques (`${n} créas`) y sont des
 * modèles avec {0}, {1}… ; les dates en toutes lettres passent par une table
 * des jours et des mois.
 */

export type Dictionary = { exact: Record<string, string>; patterns: Array<[string, string]> };

type Pattern = { re: RegExp; anchor: string; en: string; order: number[]; letters: number };

const norm = (text: string) => text.replace(/\s+/g, " ").trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const DAYS: Record<string, string> = {
  lundi: "Monday", mardi: "Tuesday", mercredi: "Wednesday", jeudi: "Thursday", vendredi: "Friday", samedi: "Saturday", dimanche: "Sunday",
  "lun.": "Mon", "mar.": "Tue", "mer.": "Wed", "jeu.": "Thu", "ven.": "Fri", "sam.": "Sat", "dim.": "Sun",
};
const MONTHS: Record<string, string> = {
  janvier: "January", février: "February", mars: "March", avril: "April", mai: "May", juin: "June", juillet: "July", août: "August",
  septembre: "September", octobre: "October", novembre: "November", décembre: "December",
  "janv.": "Jan", "févr.": "Feb", "avr.": "Apr", "juil.": "Jul", "sept.": "Sep", "oct.": "Oct", "nov.": "Nov", "déc.": "Dec",
  janv: "Jan", févr: "Feb", avr: "Apr", juil: "Jul", sept: "Sep", oct: "Oct", nov: "Nov", déc: "Dec",
};
const DATE_WORDS = { ...DAYS, ...MONTHS };
const DATE_RE = new RegExp(
  `(?<![\\p{L}])(${Object.keys(DATE_WORDS)
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join("|")})(?![\\p{L}])`,
  "giu"
);

/** « mercredi 25 novembre à 23:00 » → « Wednesday 25 November at 23:00 ». null si rien de daté. */
function translateDate(text: string) {
  if (!/\d/.test(text)) return null;
  let changed = false;
  const out = text
    .replace(DATE_RE, (word) => {
      const lower = word.toLowerCase();
      const en = DATE_WORDS[lower];
      if (!en) return word;
      changed = true;
      return en;
    })
    .replace(/(\p{L}|\d) à (\d)/gu, (_, before, after) => `${before} at ${after}`)
    .replace(/(\d) au (\d)/g, (whole, before, after) => {
      changed = true;
      return `${before} to ${after}`;
    });
  return changed ? out.replace(/(\d)h(\d\d)/g, "$1:$2") : null;
}

/** Les séparateurs d'une phrase composée (« Info : … », « Mady · 12 ventes · … ») : chaque morceau se traduit seul. */
const SEPARATORS = /( : | · | — | – |\. )/;

export class Translator {
  private exact: Map<string, string>;
  private patterns: Pattern[];

  constructor(dictionary: Dictionary) {
    this.exact = new Map(Object.entries(dictionary.exact).map(([fr, en]) => [norm(fr), en]));
    this.patterns = dictionary.patterns
      .map(([fr, en]) => {
        const parts = norm(fr).split(/(\{\d+\})/);
        const order: number[] = [];
        let source = "^";
        let literal = "";
        for (const part of parts) {
          const slot = /^\{(\d+)\}$/.exec(part);
          if (slot) {
            order.push(Number(slot[1]));
            // Une valeur peut être vide (le « s » du pluriel quand il n'y en a qu'un).
            source += "(.*?)";
          } else {
            source += escape(part);
            literal += part;
          }
        }
        // Le plus long morceau fixe sert de filtre rapide avant l'expression régulière.
        const anchor = parts.filter((part) => !/^\{\d+\}$/.test(part)).sort((a, b) => b.length - a.length)[0] ?? "";
        return { re: new RegExp(`${source}$`, "s"), anchor, en, order, letters: literal.replace(/[^\p{L}]/gu, "").length };
      })
      // Un modèle sans vrai texte (« {0} {1} ») attraperait n'importe quoi.
      .filter((pattern) => pattern.letters >= 3)
      .sort((a, b) => b.letters - a.letters);
  }

  /** La traduction d'un texte affiché, espaces autour conservés ; null s'il n'y a rien à changer. */
  translate(raw: string, depth = 0): string | null {
    const key = norm(raw);
    if (!key || !/\p{L}/u.test(key)) return null;
    let en = this.whole(key, depth);
    if (en === undefined && depth < 2 && SEPARATORS.test(key)) {
      // Phrase composée : on traduit chaque morceau ; rien ne change si aucun ne se traduit.
      let changed = false;
      const parts = key.split(SEPARATORS).map((part, index) => {
        if (index % 2 === 1) return part === " : " ? ": " : part;
        const piece = this.translate(part, depth + 1);
        if (piece === null) return part;
        changed = true;
        return piece;
      });
      if (changed) en = parts.join("");
    }
    if (en === undefined || en === key) return null;
    const lead = /^\s*/.exec(raw)?.[0] ?? "";
    const trail = /\s*$/.exec(raw)?.[0] ?? "";
    return lead + en + trail;
  }

  /** La traduction du texte entier (dictionnaire, modèle ou date), sans le découper. */
  private whole(key: string, depth: number): string | undefined {
    let en = this.exact.get(key);
    if (en === undefined) {
      for (const pattern of this.patterns) {
        if (pattern.anchor && !key.includes(pattern.anchor)) continue;
        const match = pattern.re.exec(key);
        if (!match) continue;
        en = pattern.en.replace(/\{(\d+)\}/g, (whole, index: string) => {
          const at = pattern.order.indexOf(Number(index));
          if (at < 0) return "";
          const value = match[at + 1];
          // Une valeur elle-même française (« taux BCE du 03/12 ») est traduite aussi.
          return depth < 4 ? (this.translate(value, depth + 1) ?? value) : value;
        });
        break;
      }
    }
    if (en === undefined) en = translateDate(key) ?? undefined;
    // Le point final (ou « … ») ajouté autour d'un texte connu.
    if (en === undefined && depth < 4) {
      const tail = /([.…:!?]+)$/.exec(key)?.[1];
      if (tail && key.length > tail.length) {
        const inner = this.whole(key.slice(0, -tail.length).trim(), depth + 1);
        if (inner !== undefined) en = inner + tail;
      }
    }
    return en;
  }
}

const ATTRIBUTES = ["placeholder", "title", "aria-label"] as const;
const SKIP = "script,style,code,pre,textarea,[contenteditable=''],[contenteditable='true'],[translate='no'],[data-no-translate]";

/**
 * Traduit l'écran et tout ce qui y apparaît ensuite (MutationObserver : les
 * changements sont traités avant l'affichage, sans clignotement). React garde
 * ses nœuds texte : on change leur contenu, jamais la structure.
 */
export function startDomTranslation(translator: Translator, root: Node = document.documentElement) {
  const seen = new WeakMap<Node, string>();

  const skipped = (element: Element | null) => !element || Boolean(element.closest(SKIP));

  const text = (node: Text) => {
    const value = node.nodeValue ?? "";
    if (seen.get(node) === value || skipped(node.parentElement)) return;
    const en = translator.translate(value);
    if (en !== null && en !== value) {
      node.nodeValue = en;
      seen.set(node, en);
    } else seen.set(node, value);
  };

  const attributes = (element: Element) => {
    if (skipped(element)) return;
    for (const name of ATTRIBUTES) {
      const value = element.getAttribute(name);
      if (!value) continue;
      const en = translator.translate(value);
      if (en !== null && en !== value) element.setAttribute(name, en);
    }
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) return text(node as Text);
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as Element;
    if (element.matches(SKIP)) return;
    attributes(element);
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let current = walker.nextNode(); current; current = walker.nextNode()) {
      if (current.nodeType === Node.TEXT_NODE) text(current as Text);
      else attributes(current as Element);
    }
  };

  walk(root);
  if (document.title) {
    const en = translator.translate(document.title);
    if (en) document.title = en;
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "characterData") text(record.target as Text);
      else if (record.type === "attributes") attributes(record.target as Element);
      else record.addedNodes.forEach(walk);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRIBUTES] });
  return () => observer.disconnect();
}
