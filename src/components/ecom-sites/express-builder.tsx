"use client";

import { useEffect, useRef, useState } from "react";
import { PricePoints } from "@/components/ecom-sites/reference-stores";
import { ArrowLeft, ArrowRight, Check, ExternalLink, ImagePlus, Loader2, RefreshCw, Rocket, Search, Shuffle, Upload, X } from "lucide-react";
import type { CheckItem } from "@/lib/ecom-sites/checklist";
import { toast } from "sonner";
import { SUBSCRIPTION_WORDS, money, snapPrice, type EcomSite } from "@/lib/ecom-sites/types";
import { LOOKS, PALETTES, lookOf, type LookId } from "@/lib/ecom-sites/looks";
import { cn } from "@/lib/utils";

/**
 * La boutique express, en 4 étapes guidées (10/12/2026) : le site à copier
 * (lu tout de suite : produits et prix montrés), la marque (nom, style du
 * site, couleurs, logo), la société (papiers de la LLC déposés), puis un gros
 * bouton. Chaque boutique a son style : un même modèle recopié une 2e fois
 * prend un autre design et de nouvelles photos.
 *
 * Avant : un écran, un bouton.
 *
 * Le parcours détaillé demandait une dizaine de gestes dans l'ordre — lire le
 * modèle, cocher, copier, charger la LLC, lancer les packagings, puis les
 * visuels, puis la page « about ». Ici tout part d'un coup : le modèle est
 * copié (produits, prix, mise en page), la LLC, l'email et le téléphone
 * remplissent footer et politiques, et les images de marque s'enchaînent
 * toutes seules. Marché US, achat unique. On retouche ensuite dans l'aperçu.
 */

type Props = {
  /** Ouvre la boutique dans l'éditeur (aperçu modifiable). */
  onOpen: (siteId: string) => Promise<void>;
  /** La liste des boutiques a changé. */
  onListChange: () => Promise<void>;
  /** Un résultat d'image arrive : l'éditeur le pose sur son brouillon si c'est cette boutique. */
  onSiteUpdate: (siteId: string, patch: (site: EcomSite) => Partial<EcomSite>) => void;
  /** Un site choisi dans Reference Stores : posé à l'étape 1 et lu tout de suite. */
  startUrl?: { url: string; nonce: number } | null;
};

type Llc = {
  legalName: string;
  stateOfIncorporation: string;
  addressLine: string;
  city: string;
  region: string;
  postalCode: string;
};

const EMPTY_LLC: Llc = { legalName: "", stateOfIncorporation: "", addressLine: "", city: "", region: "", postalCode: "" };

/**
 * Un logo écrit, quand on n'en a pas : dix façons différentes (10/12/2026, les
 * trois d'avant se répétaient d'une boutique à l'autre). Dessiné au canvas,
 * à la couleur de la marque : l'aperçu du choix est exactement le fichier posé.
 */
const WORDMARK_STYLES = ["serif", "sans", "soft", "monogram", "badge", "underline", "twotone", "frame", "script", "tech"] as const;
type WordmarkStyle = (typeof WORDMARK_STYLES)[number];
const INK = "#1f2937";

function drawWordmark(name: string, color: string, style: WordmarkStyle): string {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible");
  const S = 140;
  const pad = 24;
  const font = (weight: number | string, size: number, family: string, spacing = 0) => {
    ctx.font = `${weight} ${size}px ${family}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(spacing * size)}px`;
  };
  const measure = (text: string) => Math.ceil(ctx.measureText(text).width);
  /** Redimensionner efface le canvas et ses réglages : on peint après. */
  const finish = (width: number, height: number, paint: () => void) => {
    canvas.width = Math.max(1, Math.ceil(width));
    canvas.height = Math.max(1, Math.ceil(height));
    ctx.textBaseline = "middle";
    paint();
    return canvas.toDataURL("image/png");
  };
  const clean = name.trim() || "Brand";

  switch (style) {
    case "serif":
    case "sans":
    case "soft":
    case "script": {
      const spec = {
        serif: { weight: 400, family: "Georgia, 'Times New Roman', serif", spacing: 0.22, text: clean.toUpperCase() },
        sans: { weight: 900, family: "'Arial Black', 'Helvetica Neue', Arial, sans-serif", spacing: 0.04, text: clean.toUpperCase() },
        soft: { weight: 700, family: "'Trebuchet MS', 'Segoe UI', sans-serif", spacing: 0, text: clean.toLowerCase() },
        script: { weight: 400, family: "'Segoe Script', 'Brush Script MT', 'Lucida Handwriting', cursive", spacing: 0, text: clean },
      }[style];
      const set = () => font(spec.weight, S, spec.family, spec.spacing);
      set();
      const width = measure(spec.text);
      const dot = style === "soft" ? Math.round(S * 0.16) : 0;
      return finish(width + pad * 2 + dot * 3, S * 1.45, () => {
        set();
        ctx.fillStyle = color;
        ctx.fillText(spec.text, pad, canvas.height / 2);
        if (dot) {
          ctx.beginPath();
          ctx.arc(pad + width + dot * 1.6, canvas.height / 2 + S * 0.28, dot, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
    case "monogram": {
      const D = S * 1.15;
      const set = () => font(600, S * 0.78, "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", 0.01);
      set();
      const width = measure(clean);
      const gap = S * 0.3;
      return finish(pad + D + gap + width + pad, D + pad * 2, () => {
        const cy = canvas.height / 2;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pad + D / 2, cy, D / 2, 0, Math.PI * 2);
        ctx.fill();
        font(700, S * 0.66, "Georgia, 'Times New Roman', serif");
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(clean.charAt(0).toUpperCase(), pad + D / 2, cy + S * 0.03);
        ctx.textAlign = "left";
        set();
        ctx.fillStyle = INK;
        ctx.fillText(clean, pad + D + gap, cy);
      });
    }
    case "badge": {
      const text = clean.toUpperCase();
      const set = () => font(800, S * 0.72, "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", 0.12);
      set();
      const width = measure(text);
      const px = S * 0.5;
      const boxH = S * 1.35;
      return finish(width + px * 2 + 8, boxH + 8, () => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(4, 4, canvas.width - 8, boxH, S * 0.28);
        ctx.fill();
        set();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(text, 4 + px, 4 + boxH / 2);
      });
    }
    case "underline": {
      const set = () => font("italic 400", S, "Georgia, 'Times New Roman', serif", 0);
      set();
      const width = measure(clean);
      return finish(width + pad * 2, S * 1.7, () => {
        set();
        ctx.fillStyle = INK;
        ctx.fillText(clean, pad, S * 0.7);
        ctx.fillStyle = color;
        ctx.fillRect(pad + 4, S * 1.3, Math.max(width * 0.32, S * 0.9), S * 0.1);
      });
    }
    case "twotone": {
      const words = clean.split(/\s+/);
      const first = words.length > 1 ? words[0] : clean.slice(0, Math.ceil(clean.length / 2));
      const rest = words.length > 1 ? ` ${words.slice(1).join(" ")}` : clean.slice(first.length);
      const set = () => font(800, S, "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", -0.02);
      set();
      const w1 = measure(first);
      const w2 = measure(rest);
      return finish(w1 + w2 + pad * 2, S * 1.45, () => {
        set();
        ctx.fillStyle = color;
        ctx.fillText(first, pad, canvas.height / 2);
        ctx.fillStyle = INK;
        ctx.fillText(rest, pad + w1, canvas.height / 2);
      });
    }
    case "frame": {
      const text = clean.toUpperCase();
      const set = () => font(600, S * 0.66, "'Century Gothic', 'Segoe UI', Arial, sans-serif", 0.3);
      set();
      const width = measure(text);
      const line = S * 0.05;
      const px = S * 0.45;
      const boxH = S * 1.3;
      return finish(width + px * 2 + line * 2, boxH + line * 2, () => {
        ctx.strokeStyle = color;
        ctx.lineWidth = line;
        ctx.strokeRect(line / 2, line / 2, canvas.width - line, canvas.height - line);
        set();
        ctx.fillStyle = color;
        ctx.fillText(text, line + px, canvas.height / 2);
      });
    }
    case "tech": {
      const text = clean.toLowerCase().replace(/\s+/g, "");
      const set = () => font(700, S * 0.9, "Consolas, 'Courier New', monospace", -0.02);
      set();
      const mark = "/";
      const wm = measure(mark);
      const width = measure(text);
      return finish(wm + width + pad * 2 + S * 0.1, S * 1.4, () => {
        set();
        ctx.fillStyle = color;
        ctx.fillText(mark, pad, canvas.height / 2);
        ctx.fillStyle = INK;
        ctx.fillText(text, pad + wm + S * 0.1, canvas.height / 2);
      });
    }
  }
}

async function renderWordmark(name: string, color: string, style: WordmarkStyle): Promise<string> {
  return drawWordmark(name, color, style);
}

/** Les logos écrits utilisés récemment (toutes boutiques) : le prochain en prend un autre. */
const USED_MARKS_KEY = "msgate-store-wordmarks";
function freshWordmark(): WordmarkStyle {
  let recent: WordmarkStyle[] = [];
  try {
    recent = JSON.parse(localStorage.getItem(USED_MARKS_KEY) || "[]") as WordmarkStyle[];
  } catch {
    /* rien */
  }
  const free = WORDMARK_STYLES.filter((style) => !recent.includes(style));
  const chosen = (free.length ? free : [...WORDMARK_STYLES])[Math.floor(Math.random() * (free.length || WORDMARK_STYLES.length))];
  try {
    localStorage.setItem(USED_MARKS_KEY, JSON.stringify([...recent, chosen].slice(-6)));
  } catch {
    /* rien */
  }
  return chosen;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
  return json;
}

async function patchSite(siteId: string, patch: Partial<EcomSite>) {
  const res = await fetch(`/api/ecom-sites/${siteId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
  const json = (await res.json().catch(() => ({}))) as { site?: EcomSite; error?: string };
  if (!res.ok || !json.site) throw new Error(json.error || "Enregistrement impossible");
  return json.site;
}

async function readSite(siteId: string) {
  const res = await fetch(`/api/ecom-sites/${siteId}`);
  const json = (await res.json()) as { site?: EcomSite };
  return json.site ?? null;
}

function dataUrlOf(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Lecture du fichier impossible"));
    reader.readAsDataURL(file);
  });
}

/**
 * Une photo de document, réduite à 2000 px de côté en JPEG : un scan de
 * téléphone pèse 5 à 10 Mo, la vision n'a pas besoin de plus pour lire.
 */
async function shrinkImage(file: File) {
  const url = await dataUrlOf(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("image illisible"));
      element.src = url;
    });
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return url;
  }
}

/** Un document de LLC tel que la route le lit : PDF, image (scan, photo, capture) ou texte. */
export async function llcDoc(file: File) {
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") return { fileName: file.name, pdfBase64: await dataUrlOf(file) };
  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|heic|gif)$/i.test(file.name)) return { fileName: file.name, imageBase64: await shrinkImage(file) };
  return { fileName: file.name, text: await file.text() };
}

/** Le descripteur bancaire : 22 caractères, lettres et chiffres. */
function descriptorOf(brand: string) {
  return brand.toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, 22);
}

type Run = {
  siteId: string;
  brand: string;
  slug: string;
  step: string;
  packs: { done: number; total: number } | null;
  media: { done: number; total: number } | null;
  about: "running" | "done" | "fail";
  finished: boolean;
};

const field =
  "h-8 w-full rounded-lg bg-white px-2.5 text-[12px] text-slate-900 ring-1 ring-slate-900/10 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/30 dark:bg-slate-900 dark:text-slate-100 dark:ring-white/10";

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      {children}
    </label>
  );
}

/** Les polices des styles, approchées dans le CRM pour les vignettes de choix (la boutique a les vraies). */
const LOOK_PREVIEW: Record<LookId, { family: string; weight: number; upper?: boolean }> = {
  classic: { family: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", weight: 750 },
  editorial: { family: "Georgia, 'Times New Roman', serif", weight: 600 },
  soft: { family: "'Trebuchet MS', 'Segoe UI', sans-serif", weight: 800 },
  bold: { family: "Impact, 'Arial Narrow', 'Arial Black', sans-serif", weight: 400, upper: true },
  minimal: { family: "'Helvetica Neue', Arial, sans-serif", weight: 500 },
  luxe: { family: "'Didot', 'Bodoni MT', Georgia, serif", weight: 500 },
  modern: { family: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", weight: 700 },
  playful: { family: "'Comic Sans MS', 'Trebuchet MS', sans-serif", weight: 700 },
  organic: { family: "Georgia, 'Times New Roman', serif", weight: 600 },
  studio: { family: "'Century Gothic', 'Segoe UI', Arial, sans-serif", weight: 700 },
  future: { family: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", weight: 700, upper: true },
  neo: { family: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", weight: 600 },
};

/** Les styles déjà utilisés par modèle (sur ce navigateur) : une 2e boutique du même modèle prend un autre style. */
const USED_KEY = "msgate-store-looks";
function usedLooks(model: string): LookId[] {
  try {
    const all = JSON.parse(localStorage.getItem(USED_KEY) || "{}") as Record<string, LookId[]>;
    return all[model] ?? [];
  } catch {
    return [];
  }
}
function rememberLook(model: string, look: LookId) {
  try {
    const all = JSON.parse(localStorage.getItem(USED_KEY) || "{}") as Record<string, LookId[]>;
    all[model] = [...(all[model] ?? []), look].slice(-12);
    localStorage.setItem(USED_KEY, JSON.stringify(all));
  } catch {
    /* rien */
  }
}
const modelKey = (url: string) => url.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

/** Un style pas encore utilisé pour ce modèle, au hasard, avec une palette au hasard. */
function freshDesign(model: string) {
  const used = new Set(usedLooks(model));
  const free = LOOKS.filter((look) => !used.has(look.id));
  const look = pick(free.length ? free : LOOKS).id;
  const palette = pick(PALETTES);
  const wordmark = freshWordmark();
  return { look, palette, wordmark };
}

type ModelRead = { products: Array<{ handle: string; name: string; price: number; imageUrl?: string }> };

const STEPS = ["Le site à copier", "Ta marque", "Ta société", "C'est parti"] as const;

const big =
  "h-12 w-full rounded-xl bg-white px-4 text-[15px] text-slate-900 ring-1 ring-slate-900/15 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:bg-slate-900 dark:text-slate-100 dark:ring-white/15";

export function ExpressBuilder({ onOpen, onListChange, onSiteUpdate, startUrl }: Props) {
  const [step, setStep] = useState(0);
  const [url, setUrl] = useState("");
  const [model, setModel] = useState<ModelRead | null>(null);
  const [modelFor, setModelFor] = useState("");
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [brand, setBrand] = useState("");
  const [maxProducts, setMaxProducts] = useState(0);
  const [look, setLook] = useState<LookId>("classic");
  const [primary, setPrimary] = useState("#1f2937");
  const [secondary, setSecondary] = useState("#f3f4f6");
  const [logo, setLogo] = useState("");
  const [style, setStyle] = useState<WordmarkStyle>("serif");
  // Les dix logos écrits, dessinés au nom tapé : l'aperçu est le fichier qui sera posé.
  const [markPreviews, setMarkPreviews] = useState<Partial<Record<WordmarkStyle, string>>>({});
  useEffect(() => {
    const timer = setTimeout(() => {
      const text = brand.trim() || "Ta marque";
      const next: Partial<Record<WordmarkStyle, string>> = {};
      for (const key of WORDMARK_STYLES) {
        try {
          next[key] = drawWordmark(text, primary, key);
        } catch {
          /* aperçu texte */
        }
      }
      setMarkPreviews(next);
    }, 200);
    return () => clearTimeout(timer);
  }, [brand, primary]);
  const [llc, setLlc] = useState<Llc>(EMPTY_LLC);
  const [llcNote, setLlcNote] = useState("");
  const [llcBusy, setLlcBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [domain, setDomain] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [launched, setLaunched] = useState("");
  const docInput = useRef<HTMLInputElement>(null);

  const patchRun = (siteId: string, patch: Partial<Run>) =>
    setRuns((current) => current.map((run) => (run.siteId === siteId ? { ...run, ...patch } : run)));

  /** Un nouveau design au hasard (style jamais utilisé pour ce modèle, palette, logo écrit). */
  function surprise(forModel = url) {
    const design = freshDesign(modelKey(forModel));
    setLook(design.look);
    setPrimary(design.palette.primary);
    setSecondary(design.palette.secondary);
    setStyle(design.wordmark);
    setLogo("");
  }

  /** Étape 1 : on lit le site modèle tout de suite, pour montrer ce qu'on va reprendre. */
  async function readModel(from = url) {
    const target = from.trim();
    if (!target) return toast.error("Colle le lien du site à copier");
    setReading(true);
    setReadError("");
    try {
      const read = await postJson<ModelRead>("/api/ecom-sites/reference", { action: "read", domain: target });
      const usable = (read.products ?? []).filter((product) => !SUBSCRIPTION_WORDS.test(product.name));
      if (!usable.length) throw new Error("On n'a trouvé aucun produit sur ce site. Vérifie le lien, ou essaie un autre site.");
      setModel({ products: usable });
      setModelFor(target);
      surprise(target);
    } catch (error) {
      setModel(null);
      setReadError(error instanceof Error ? error.message : "Site illisible");
    } finally {
      setReading(false);
    }
  }

  // Un site lancé depuis Reference Stores : retour à l'étape 1, lien posé et lu.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!startUrl) return;
    const timer = setTimeout(() => {
      setStep(0);
      setUrl(startUrl.url);
      root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      void readModel(startUrl.url);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement quand un nouveau site est choisi
  }, [startUrl?.nonce]);

  /** Les statuts et documents de la LLC : raison sociale, État, adresse. Jamais de valeur devinée. */
  async function readLlc(files: FileList | File[] | null) {
    const list = files ? [...files] : [];
    if (!list.length) return;
    setLlcBusy(true);
    setLlcNote("");
    try {
      const docs = await Promise.all(list.map(llcDoc));
      const body = await postJson<{ entity: Llc & { supportEmail?: string; supportPhone?: string; missing?: string[] }; files?: Array<{ fileName: string; hint?: string }> }>(
        "/api/ecom-sites/llc",
        { docs }
      );
      const entity = body.entity;
      setLlc((current) => {
        const next = { ...current };
        for (const key of Object.keys(EMPTY_LLC) as Array<keyof Llc>) if (entity[key]) next[key] = entity[key];
        return next;
      });
      if (entity.supportEmail && !email) setEmail(entity.supportEmail);
      if (entity.supportPhone && !phone) setPhone(entity.supportPhone);
      const hints = (body.files ?? []).map((file) => file.hint).filter(Boolean);
      setLlcNote([entity.missing?.length ? `Pas trouvé dans les papiers : ${entity.missing.join(", ")}. Remplis-le à la main.` : "Papiers lus ✓", ...hints].join(" "));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Documents illisibles");
    } finally {
      setLlcBusy(false);
      if (docInput.current) docInput.current.value = "";
    }
  }

  /**
   * Les images, toutes seules après la copie : photos produit (le produit seul,
   * d'après la source, sur le fond du style), puis bannière, catégories et
   * scènes avec ce produit, et la page « about ». Chaque image est enregistrée
   * dès qu'elle sort.
   */
  async function runImages(siteId: string) {
    const deadline = Date.now() + 12 * 60_000;

    const about = (async () => {
      try {
        const body = await postJson<{ story?: EcomSite["aboutStory"]; taskId?: string | null }>("/api/ecom-sites/about", { action: "generate", siteId });
        if (body.story) onSiteUpdate(siteId, () => ({ aboutStory: body.story }));
        let taskId = body.taskId ?? null;
        while (taskId && Date.now() < deadline) {
          await sleep(5000);
          const status = await postJson<{ state?: string; urls?: string[] }>("/api/ecom-sites/about", { action: "status", taskId });
          if (status.urls?.length) {
            const aboutImageUrl = status.urls[0];
            await patchSite(siteId, { aboutImageUrl, aboutTaskId: null });
            onSiteUpdate(siteId, () => ({ aboutImageUrl, aboutTaskId: null }));
            taskId = null;
          } else if (status.state === "fail") throw new Error("photo about");
        }
        patchRun(siteId, { about: "done" });
      } catch {
        patchRun(siteId, { about: "fail" });
      }
    })();

    let firstPack = "";
    try {
      patchRun(siteId, { step: "Photos des produits" });
      const started = await postJson<{ jobs: Array<{ handle: string; taskId: string | null }> }>("/api/ecom-sites/packaging", { action: "generate", siteId });
      const pending = new Map(started.jobs.filter((job) => job.taskId).map((job) => [job.taskId as string, job.handle]));
      const total = pending.size;
      patchRun(siteId, { packs: { done: 0, total } });
      while (pending.size && Date.now() < deadline) {
        await sleep(5000);
        const status = await postJson<{ results?: Array<{ taskId: string; urls?: string[]; state?: string }> }>("/api/ecom-sites/packaging", { action: "status", taskIds: [...pending.keys()] });
        const ready: Array<{ handle: string; url: string }> = [];
        for (const result of status.results ?? []) {
          const handle = pending.get(result.taskId);
          if (!handle) continue;
          if (result.urls?.length) {
            ready.push({ handle, url: result.urls[0] });
            pending.delete(result.taskId);
          } else if (result.state === "fail") pending.delete(result.taskId);
        }
        if (ready.length) {
          if (!firstPack) firstPack = ready[0].url;
          await postJson("/api/ecom-sites/packaging", { action: "attach", siteId, ready });
          const byHandle = new Map(ready.map((item) => [item.handle, item.url]));
          onSiteUpdate(siteId, (site) => ({
            products: site.products.map((product) =>
              byHandle.has(product.handle) ? { ...product, imageUrl: byHandle.get(product.handle)!, packagingTaskId: null } : product
            ),
          }));
        }
        patchRun(siteId, { packs: { done: total - pending.size, total } });
      }
    } catch (error) {
      toast.error(`Photos produit : ${error instanceof Error ? error.message : "échec"}`);
    }

    try {
      patchRun(siteId, { step: "Bannière et photos d'ambiance" });
      const started = await postJson<{ jobs: Array<{ key: string; taskId: string | null }> }>("/api/ecom-sites/media", { action: "generate", siteId, packUrl: firstPack || undefined });
      const pending = new Map(started.jobs.filter((job) => job.taskId).map((job) => [job.taskId as string, job.key]));
      const total = pending.size;
      patchRun(siteId, { media: { done: 0, total } });
      while (pending.size && Date.now() < deadline) {
        await sleep(5000);
        const status = await postJson<{ results?: Array<{ taskId: string; urls?: string[]; state?: string }> }>("/api/ecom-sites/media", { action: "status", taskIds: [...pending.keys()] });
        const ready: Array<{ key: string; url: string }> = [];
        for (const result of status.results ?? []) {
          const key = pending.get(result.taskId);
          if (!key) continue;
          if (result.urls?.length) {
            ready.push({ key, url: result.urls[0] });
            pending.delete(result.taskId);
          } else if (result.state === "fail") pending.delete(result.taskId);
        }
        if (ready.length) {
          // Chaque visuel à sa place : bannière, scène n°, image de catégorie.
          const place = (site: EcomSite): Partial<EcomSite> => {
            let heroImageUrl = site.heroImageUrl;
            let heroMobileImageUrl = site.heroMobileImageUrl;
            const lifestyleUrls = [...(site.lifestyleUrls ?? [])];
            let categories = site.categories;
            for (const item of ready) {
              if (item.key === "hero") heroImageUrl = item.url;
              else if (item.key === "hero-mobile") heroMobileImageUrl = item.url;
              else if (item.key.startsWith("lifestyle:")) lifestyleUrls[Number(item.key.slice(10)) || 0] = item.url;
              else if (item.key.startsWith("category:")) {
                const id = item.key.slice(9);
                categories = categories.map((category) => (category.id === id ? { ...category, imageUrl: item.url } : category));
              }
            }
            return { heroImageUrl, heroMobileImageUrl, lifestyleUrls: lifestyleUrls.filter(Boolean), categories };
          };
          const stored = await readSite(siteId);
          if (stored) await patchSite(siteId, place(stored));
          onSiteUpdate(siteId, place);
        }
        patchRun(siteId, { media: { done: total - pending.size, total } });
      }
    } catch (error) {
      toast.error(`Visuels : ${error instanceof Error ? error.message : "échec"}`);
    }

    await about;
    patchRun(siteId, { step: "Prête ✓", finished: true });
    toast.success("Boutique prête : toutes les images sont posées");
  }

  async function create() {
    const target = modelFor || url.trim();
    const name = brand.trim();
    if (!model || !target) return setStep(0);
    if (!name) return setStep(1);
    if (!email.trim() || !phone.trim()) return setStep(2);
    setCreating("Copie des produits");
    try {
      const handles = (maxProducts ? model.products.slice(0, maxProducts) : model.products).map((product) => product.handle);
      const chosen = lookOf(look);
      setCreating(`${handles.length} produits — textes de marque`);
      const logoDataUrl = logo || (await renderWordmark(name, primary, style));
      const cloned = await postJson<{ site: EcomSite; warnings?: string[] }>("/api/ecom-sites/clone", {
        domain: target,
        look,
        brandName: name,
        themeId: chosen?.theme ?? "mono",
        logoDataUrl,
        brandColors: { primary, secondary },
        handles,
      });

      setCreating("Société et contact");
      const site = await patchSite(cloned.site.id, {
        ...Object.fromEntries(Object.entries(llc).filter(([, value]) => value.trim())),
        look,
        themeId: chosen?.theme ?? "mono",
        country: "United States",
        supportEmail: email.trim(),
        supportPhone: phone.trim(),
        billingDescriptor: descriptorOf(name),
        currency: "USD",
        shipsFrom: "United States",
        domain: domain.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, ""),
      });
      rememberLook(modelKey(target), look);

      await onListChange();
      await onOpen(site.id);
      setRuns((current) => [
        { siteId: site.id, brand: name, slug: site.slug, step: "Images en cours", packs: null, media: null, about: "running", finished: false },
        ...current,
      ]);
      if (cloned.warnings?.length) toast.warning(cloned.warnings.join(" "));
      setLaunched(name);

      // Boutique suivante : la société et le téléphone restent, le reste repart à zéro.
      setUrl("");
      setModel(null);
      setModelFor("");
      setBrand("");
      setLogo("");
      setEmail("");
      setDomain("");
      setStep(0);
      void runImages(site.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Création impossible");
    } finally {
      setCreating(null);
    }
  }

  const llcFilled = Object.values(llc).filter((value) => value.trim()).length;
  const prices = model?.products.map((product) => snapPrice(product.price)) ?? [];
  const priceText = prices.length ? `de ${money(Math.min(...prices))} à ${money(Math.max(...prices))}` : "";
  const alreadyMade = model ? usedLooks(modelKey(modelFor)).length : 0;
  const canNext = [Boolean(model && modelFor === url.trim()), Boolean(brand.trim()), Boolean(email.trim() && phone.trim()), true][step];
  const chosenLook = lookOf(look);
  const preview = LOOK_PREVIEW[look];
  const brandText = brand.trim() || "Ta marque";

  return (
    <div ref={root} className="space-y-3">
      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-900/[0.08] dark:bg-slate-900/70 dark:ring-white/10">
        {/* Les étapes, en haut, cliquables pour revenir en arrière. */}
        <div className="grid grid-cols-4 border-b border-slate-100 dark:border-white/10">
          {STEPS.map((title, index) => (
            <button
              key={title}
              type="button"
              onClick={() => index <= step && setStep(index)}
              className={cn(
                "flex flex-col items-center gap-1 px-1 py-3 text-center sm:flex-row sm:justify-center sm:gap-2",
                index === step ? "bg-sky-50 dark:bg-sky-500/10" : "",
                index > step && "cursor-default opacity-50"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
                  index < step ? "bg-green-600 text-white" : index === step ? "bg-sky-600 text-white" : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                )}
              >
                {index < step ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span className="text-[11.5px] font-semibold leading-tight sm:text-[13px]">{title}</span>
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-6">
          {launched && step === 0 && !url && (
            <div className="mb-4 rounded-xl bg-green-50 p-3 text-[14px] text-green-900 ring-1 ring-green-200 dark:bg-green-500/10 dark:text-green-200 dark:ring-green-500/30">
              🎉 <b>{launched}</b> est lancée ! Les images se font toutes seules (≈ 3 min, garde l&apos;onglet ouvert). Tu peux déjà faire la boutique suivante.
            </div>
          )}

          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-[20px] font-bold">Colle le lien du site à copier</h3>
                <p className="text-[13.5px] text-slate-500">On reprend ses produits, ramenés sur nos price points. Le design et les photos seront nouveaux.</p>
                <PricePoints className="mt-1.5" />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setReadError("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && void readModel()}
                  placeholder="https://site-exemple.com"
                  className={big}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => void readModel()}
                  disabled={reading}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 text-[15px] font-bold text-white disabled:opacity-60"
                >
                  {reading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                  {reading ? "Lecture…" : "Lire le site"}
                </button>
              </div>
              {readError && <p className="rounded-xl bg-rose-50 p-3 text-[14px] text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">😕 {readError}</p>}
              {model && modelFor === url.trim() && (
                <div className="space-y-3 rounded-xl bg-green-50 p-3 ring-1 ring-green-200 dark:bg-green-500/10 dark:ring-green-500/30">
                  <p className="text-[15px] font-bold text-green-900 dark:text-green-200">
                    {`✓ ${model.products.length} produits trouvés${priceText ? ` · prix ${priceText}` : ""} (prix ramenés sur nos price points)`}
                  </p>
                  {alreadyMade > 0 && (
                    <p className="text-[13px] text-green-900 dark:text-green-200">
                      {`Tu as déjà fait ${alreadyMade} boutique${alreadyMade > 1 ? "s" : ""} avec ce site : on te met un autre design automatiquement.`}
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {model.products.slice(0, 12).map((product) => (
                      <div key={product.handle} className="overflow-hidden rounded-lg bg-white ring-1 ring-slate-900/5 dark:bg-slate-900">
                        {product.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.imageUrl} alt="" className="aspect-square w-full bg-slate-100 object-cover dark:bg-slate-800" loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
                        ) : (
                          <div className="aspect-square w-full bg-slate-100 dark:bg-slate-800" />
                        )}
                        <p className="truncate px-1.5 pt-1 text-[10.5px] text-slate-600 dark:text-slate-300">{product.name}</p>
                        <p className="px-1.5 pb-1 text-[11px] font-bold">
                          {money(snapPrice(product.price))}
                          {product.price > 0 && Math.abs(snapPrice(product.price) - product.price) > 0.001 && <span className="ml-1 font-normal text-slate-400 line-through">{money(product.price)}</span>}
                        </p>
                      </div>
                    ))}
                  </div>
                  <label className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
                    Combien de produits ?
                    <select value={maxProducts} onChange={(e) => setMaxProducts(Number(e.target.value))} className="h-10 rounded-lg bg-white px-3 text-[14px] ring-1 ring-slate-900/15 dark:bg-slate-900">
                      <option value={0}>{`Tous (${model.products.length})`}</option>
                      {[6, 8, 12, 20].filter((count) => count < model.products.length).map((count) => (
                        <option key={count} value={count}>
                          {count}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-[20px] font-bold">Ta marque</h3>
                <p className="text-[13.5px] text-slate-500">Le nom, le style et les couleurs. Pas d&apos;idée ? Appuie sur « Surprends-moi ».</p>
              </div>
              <label className="block">
                <span className="mb-1 block text-[14px] font-semibold">Nom de la boutique</span>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Ex. : Cat & Nest" className={big} autoFocus />
              </label>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold">Le style du site</span>
                  <button type="button" onClick={() => surprise()} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-[13px] font-bold text-white">
                    <Shuffle className="h-4 w-4" /> Surprends-moi
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {LOOKS.map((item) => {
                    const font = LOOK_PREVIEW[item.id];
                    const on = item.id === look;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setLook(item.id)}
                        className={cn("overflow-hidden text-left ring-1 transition", on ? "ring-[3px] ring-sky-500" : "ring-slate-900/10 hover:ring-slate-900/30 dark:ring-white/10")}
                        style={{ borderRadius: Math.min(parseInt(item.card) || 0, 16) + 4, background: secondary }}
                      >
                        <div className="p-3">
                          <p className="truncate text-[19px] leading-tight" style={{ fontFamily: font.family, fontWeight: font.weight, textTransform: font.upper ? "uppercase" : undefined, color: "#1a1a1a" }}>
                            {brandText}
                          </p>
                          <span className="mt-2 inline-block px-3 py-1 text-[11px] font-bold text-white" style={{ background: primary, borderRadius: item.btn === "999px" ? 999 : parseInt(item.btn) || 0 }}>
                            Shop now
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 bg-white/80 px-3 py-1.5 dark:bg-slate-900/80">
                          <span className="text-[13px] font-bold">{item.label}</span>
                          <span className="truncate text-[11px] text-slate-500">{item.hint}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-2 block text-[14px] font-semibold">Les couleurs</span>
                <div className="flex flex-wrap items-center gap-2">
                  {PALETTES.map((palette) => {
                    const on = palette.primary === primary && palette.secondary === secondary;
                    return (
                      <button
                        key={palette.name}
                        type="button"
                        title={palette.name}
                        onClick={() => {
                          setPrimary(palette.primary);
                          setSecondary(palette.secondary);
                        }}
                        className={cn("flex h-10 w-10 overflow-hidden rounded-full ring-1", on ? "ring-[3px] ring-sky-500" : "ring-slate-900/15")}
                      >
                        <span className="h-full w-1/2" style={{ background: palette.primary }} />
                        <span className="h-full w-1/2" style={{ background: palette.secondary }} />
                      </button>
                    );
                  })}
                  <label className="flex items-center gap-1.5 text-[12px] text-slate-500" title="Choisir à la main">
                    <input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="h-10 w-10 cursor-pointer rounded border-0 bg-transparent p-0" />
                    <input type="color" value={secondary} onChange={(e) => setSecondary(e.target.value)} className="h-10 w-10 cursor-pointer rounded border-0 bg-transparent p-0" />
                    À la main
                  </label>
                </div>
              </div>

              <div>
                <span className="mb-2 block text-[14px] font-semibold">Le logo</span>
                <div className="flex flex-wrap items-center gap-2">
                  {WORDMARK_STYLES.map((key) => {
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setStyle(key);
                          setLogo("");
                        }}
                        className={cn("flex h-12 max-w-[200px] items-center overflow-hidden rounded-xl bg-white px-3 ring-1", !logo && style === key ? "ring-[3px] ring-sky-500" : "ring-slate-900/10 dark:ring-white/10")}
                      >
                        {markPreviews[key] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={markPreviews[key]} alt="" className="h-8 w-auto max-w-[170px] object-contain" />
                        ) : (
                          <span className="truncate text-[15px]" style={{ color: primary }}>{brandText}</span>
                        )}
                      </button>
                    );
                  })}
                  <label className={cn("flex h-12 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-50 px-3 text-[13px] font-semibold ring-1 dark:bg-slate-800", logo ? "ring-[3px] ring-sky-500" : "ring-slate-900/10 dark:ring-white/10")}>
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logo} alt="" className="h-7 w-auto max-w-[100px] object-contain" />
                    ) : (
                      <ImagePlus className="h-4 w-4" />
                    )}
                    {logo ? "Mon logo ✓" : "J'ai mon logo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setLogo(String(reader.result || ""));
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-[20px] font-bold">Ta société</h3>
                <p className="text-[13.5px] text-slate-500">Dépose les papiers de la LLC : tout se remplit tout seul. Vérifie juste que c&apos;est bon.</p>
              </div>
              <button
                type="button"
                onClick={() => docInput.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  void readLlc([...event.dataTransfer.files]);
                }}
                disabled={llcBusy}
                className={cn(
                  "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-7 text-center",
                  dragging ? "border-sky-500 bg-sky-50 dark:bg-sky-500/10" : "border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800/50"
                )}
              >
                {llcBusy ? <Loader2 className="h-8 w-8 animate-spin text-sky-600" /> : <Upload className="h-8 w-8 text-sky-600" />}
                <span className="text-[16px] font-bold">{llcBusy ? "Lecture des papiers…" : "Dépose ici les papiers de la LLC"}</span>
                <span className="text-[12.5px] text-slate-500">PDF, photo ou capture d&apos;écran · ou clique pour choisir</span>
              </button>
              <input ref={docInput} type="file" multiple accept=".pdf,.txt,application/pdf,text/plain,image/*" className="hidden" onChange={(event) => void readLlc(event.target.files)} />
              {llcNote && <p className="rounded-xl bg-slate-50 p-3 text-[13px] dark:bg-slate-800/60">{llcNote}</p>}

              <div className="grid gap-2 sm:grid-cols-6">
                <Field label="Nom de la société" className="sm:col-span-4">
                  <input value={llc.legalName} onChange={(e) => setLlc({ ...llc, legalName: e.target.value })} placeholder="BRAND HOLDINGS LLC" className={field} />
                </Field>
                <Field label="État de la LLC" className="sm:col-span-2">
                  <input value={llc.stateOfIncorporation} onChange={(e) => setLlc({ ...llc, stateOfIncorporation: e.target.value })} placeholder="Wyoming" className={field} />
                </Field>
                <Field label="Adresse" className="sm:col-span-3">
                  <input value={llc.addressLine} onChange={(e) => setLlc({ ...llc, addressLine: e.target.value })} placeholder="30 N Gould St Ste R" className={field} />
                </Field>
                <Field label="Ville">
                  <input value={llc.city} onChange={(e) => setLlc({ ...llc, city: e.target.value })} placeholder="Sheridan" className={field} />
                </Field>
                <Field label="État">
                  <input value={llc.region} onChange={(e) => setLlc({ ...llc, region: e.target.value })} placeholder="WY" className={field} />
                </Field>
                <Field label="Code postal">
                  <input value={llc.postalCode} onChange={(e) => setLlc({ ...llc, postalCode: e.target.value })} placeholder="82801" className={field} />
                </Field>
              </div>
              {llcFilled ? (
                <button type="button" onClick={() => { setLlc(EMPTY_LLC); setLlcNote(""); }} className="inline-flex items-center gap-1 text-[12px] text-slate-400 hover:text-rose-600">
                  <X className="h-3 w-3" /> Vider la société
                </button>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[14px] font-semibold">Email de la boutique *</span>
                  <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder={`support@${(brand.trim() || "marque").toLowerCase().replace(/[^a-z0-9]+/g, "")}.com`} className={big} type="email" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[14px] font-semibold">Téléphone *</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (307) 555-0123" className={big} />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-[14px] font-semibold">Nom de domaine <span className="font-normal text-slate-400">(pas obligatoire)</span></span>
                  <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="marque.com" className={big} />
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-[20px] font-bold">Tout est prêt</h3>
                <p className="text-[13.5px] text-slate-500">Vérifie, puis appuie sur le gros bouton vert.</p>
              </div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-900/10 dark:divide-white/5 dark:ring-white/10">
                {(
                  [
                    ["Site copié", `${modelKey(modelFor)} · ${maxProducts || model?.products.length || 0} produits${priceText ? ` · ${priceText}` : ""}`, 0],
                    ["Marque", brand.trim(), 1],
                    ["Style", `${chosenLook?.label ?? ""} — ${chosenLook?.hint ?? ""}`, 1],
                    ["Société", llc.legalName || "— (pas de société)", 2],
                    ["Contact", `${email} · ${phone}`, 2],
                  ] as Array<[string, string, number]>
                ).map(([label, value, target]) => (
                  <div key={label} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[12px] text-slate-500">{label}</p>
                      <p className="truncate text-[15px] font-semibold" style={label === "Marque" ? { fontFamily: preview.family, fontWeight: preview.weight, color: primary } : undefined}>
                        {value}
                      </p>
                    </div>
                    <button type="button" onClick={() => setStep(target)} className="shrink-0 text-[13px] font-semibold text-sky-700 dark:text-sky-300">
                      Modifier
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void create()}
                disabled={Boolean(creating)}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-green-600 text-[17px] font-bold text-white shadow-sm hover:bg-green-700 disabled:opacity-70"
              >
                {creating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Rocket className="h-5 w-5" />}
                {creating ? creating : "Créer la boutique"}
              </button>
              <p className="text-center text-[12.5px] text-slate-500">≈ 1 min pour la boutique, puis ≈ 3 min pour les photos. Elle reste en brouillon jusqu&apos;à ce que tu la publies.</p>
            </div>
          )}

          {step < 3 && (
            <div className="mt-6 flex items-center justify-between gap-2">
              {step > 0 ? (
                <button type="button" onClick={() => setStep(step - 1)} className="inline-flex h-12 items-center gap-1.5 rounded-xl bg-slate-100 px-5 text-[15px] font-semibold dark:bg-slate-800">
                  <ArrowLeft className="h-4 w-4" /> Retour
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => canNext && setStep(step + 1)}
                disabled={!canNext}
                className="inline-flex h-12 items-center gap-1.5 rounded-xl bg-sky-600 px-6 text-[15px] font-bold text-white disabled:opacity-40"
              >
                Suivant <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
          {!canNext && step < 3 && (
            <p className="mt-2 text-right text-[12.5px] text-slate-500">
              {step === 0 ? "Lis d'abord le site (bouton bleu)." : step === 1 ? "Donne un nom à la boutique." : "Email et téléphone sont obligatoires."}
            </p>
          )}
        </div>
      </div>

      {runs.length ? (
        <div className="space-y-2">
          {runs.map((run) => (
            <div key={run.siteId} className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-4 py-3 text-[14px] ring-1 ring-slate-900/[0.08] dark:bg-slate-900/70">
              {run.finished ? <Check className="h-5 w-5 text-green-600" /> : <Loader2 className="h-5 w-5 animate-spin text-sky-600" />}
              <span className="font-bold">{run.brand}</span>
              <span className="text-slate-500">{run.step}</span>
              {run.packs ? <span className="text-[12px] text-slate-400">{`photos ${run.packs.done}/${run.packs.total}`}</span> : null}
              {run.media ? <span className="text-[12px] text-slate-400">{`ambiance ${run.media.done}/${run.media.total}`}</span> : null}
              {run.finished && <UnderwriterChecklist siteId={run.siteId} />}
              <div className="ml-auto flex gap-2">
                <button type="button" onClick={() => void onOpen(run.siteId)} className="rounded-lg bg-sky-600 px-3 py-1.5 text-[13px] font-semibold text-white">
                  Modifier dans l&apos;aperçu
                </button>
                <a href={`/s/${run.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-[13px] font-semibold dark:bg-slate-800">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Voir
                </a>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * La checklist de l'underwriter, en une ligne sous la boutique prête : le
 * compte des points, et ce qui reste à faire en clair (ce qui bloque la
 * publication d'abord). Le détail complet reste dans l'éditeur.
 */
function UnderwriterChecklist({ siteId }: { siteId: string }) {
  const [items, setItems] = useState<CheckItem[] | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let live = true;
    void fetch(`/api/ecom-sites/${siteId}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((body: { checklist?: CheckItem[] }) => live && setItems(body.checklist ?? []))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [siteId, nonce]);

  if (!items) return <Loader2 className="h-4 w-4 animate-spin text-slate-400" />;
  const open = [...items.filter((item) => item.status === "fail"), ...items.filter((item) => item.status === "warn")];
  const ok = items.length - open.length;
  return (
    <details className="w-full text-[12.5px]">
      <summary className="cursor-pointer select-none text-slate-600 dark:text-slate-300">
        <b>Checklist underwriter</b>
        {` · ${ok}/${items.length} ✓`}
        {open.length ? <span className="text-amber-700 dark:text-amber-300">{` · ${open.length} à voir`}</span> : <span className="text-green-700"> · tout est bon</span>}
        <button type="button" onClick={(event) => { event.preventDefault(); setItems(null); setNonce((value) => value + 1); }} className="ml-2 inline-flex align-middle text-slate-400 hover:text-slate-700" title="Revérifier">
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </summary>
      <ul className="mt-1.5 space-y-0.5">
        {open.map((item) => (
          <li key={item.id} className="flex gap-1.5">
            <span className={item.status === "fail" ? "text-rose-600" : "text-amber-600"}>{item.status === "fail" ? "✗" : "!"}</span>
            <span>
              <b>{item.label}</b>
              {item.detail ? <span className="text-slate-500">{` — ${item.detail}`}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
