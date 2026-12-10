import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";

/**
 * Reference Stores (demande de Mady, 10/12/2026) : les boutiques de référence
 * rangées par niche, pour chercher des produits et monter un catalogue vite.
 * Une liste partagée (Mady et Alexander), sur le disque persistant du serveur.
 *
 * À ne pas confondre avec reference-store.ts : la liste des domaines déjà lus
 * par le générateur de boutiques (taille du catalogue, dernière lecture).
 */

const CACHE_DIR = path.join(STORAGE_ROOT, ".msgate-cache");
const CACHE_FILE = path.join(CACHE_DIR, "ecom-reference-library.json");

export type ReferenceLink = { id: string; name: string; url: string; note: string };
export type ReferenceNiche = { id: string; name: string; links: ReferenceLink[] };
type Store = { niches: ReferenceNiche[] };

/** La liste de départ, donnée par Mady le 10/12/2026. */
const SEED: Array<[string, string[]]> = [
  [
    "Cat Supplies",
    [
      "https://simplymeowthings.com/",
      "https://snugglepawofficial.com/collections/cat",
      "https://puprus.com/collections/cats",
      "https://wafflespets.store/collections/all",
      "https://www.catpat.com/collections/shop-all",
    ],
  ],
  ["Dog & Pet Supplies", ["https://fieldandkinpets.com/collections/frontpage", "https://petsdailyessentials.com/"]],
  ["Fitness & Wellness", ["https://www.hovafit.com/", "https://aboundwellnessandbeauty.com/"]],
  ["Kitchen Accessories", ["https://buykitchensupplies.com/"]],
  ["Automotive & Home Accessories", ["https://apexhomegear.com/"]],
  ["Travel Accessories", ["https://www.purevave.com/"]],
];

const mem = ((globalThis as typeof globalThis & { __msgateRefLibrary?: Store & { loaded?: boolean } }).__msgateRefLibrary ??= { niches: [] });

/** Le nom affiché d'une boutique : son domaine, sans www ni extension (simplymeowthings.com → Simplymeowthings). */
export function storeNameOf(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const base = host.replace(/\.[a-z]{2,}(\.[a-z]{2})?$/i, "");
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return url;
  }
}

/** Un lien propre : https:// ajouté s'il manque, refusé s'il ne ressemble pas à un site. */
export function cleanUrl(input: string) {
  const raw = input.trim();
  if (!raw) throw new Error("Lien vide");
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error("Lien illisible");
  }
  if (!/\.[a-z]{2,}$/i.test(url.hostname)) throw new Error("Lien illisible");
  return url.toString();
}

function link(url: string, name = "", note = ""): ReferenceLink {
  const clean = cleanUrl(url);
  return { id: randomUUID(), name: name.trim().slice(0, 80) || storeNameOf(clean), url: clean, note: note.trim().slice(0, 200) };
}

async function load(): Promise<Store> {
  if (mem.loaded) return mem;
  try {
    const parsed = JSON.parse(await readFile(CACHE_FILE, "utf8")) as Store;
    mem.niches = Array.isArray(parsed.niches) ? parsed.niches : [];
  } catch {
    mem.niches = SEED.map(([name, urls]) => ({ id: randomUUID(), name, links: urls.map((url) => link(url)) }));
  }
  mem.loaded = true;
  return mem;
}

async function persist() {
  await mkdir(CACHE_DIR, { recursive: true });
  const tmp = `${CACHE_FILE}.tmp`;
  await writeFile(tmp, JSON.stringify({ niches: mem.niches }, null, 2));
  await rename(tmp, CACHE_FILE);
}

export async function listNiches() {
  return (await load()).niches;
}

export type LibraryAction =
  | { action: "add-niche"; name: string }
  | { action: "rename-niche"; nicheId: string; name: string }
  | { action: "delete-niche"; nicheId: string }
  | { action: "add-link"; nicheId: string; url: string; name?: string; note?: string }
  | { action: "update-link"; nicheId: string; linkId: string; url?: string; name?: string; note?: string; moveTo?: string }
  | { action: "delete-link"; nicheId: string; linkId: string };

/** Une modification de la liste ; renvoie la liste à jour. */
export async function changeLibrary(input: LibraryAction) {
  const store = await load();
  const niche = "nicheId" in input ? store.niches.find((item) => item.id === input.nicheId) : undefined;
  const needNiche = () => niche ?? (() => { throw new Error("Niche introuvable"); })();

  switch (input.action) {
    case "add-niche": {
      const name = input.name.trim().slice(0, 60);
      if (!name) throw new Error("Nom de niche vide");
      if (store.niches.some((item) => item.name.toLowerCase() === name.toLowerCase())) throw new Error("Cette niche existe déjà");
      store.niches.push({ id: randomUUID(), name, links: [] });
      break;
    }
    case "rename-niche": {
      const name = input.name.trim().slice(0, 60);
      if (!name) throw new Error("Nom de niche vide");
      needNiche().name = name;
      break;
    }
    case "delete-niche":
      store.niches = store.niches.filter((item) => item.id !== needNiche().id);
      break;
    case "add-link": {
      const target = needNiche();
      const added = link(input.url, input.name, input.note);
      if (target.links.some((item) => item.url === added.url)) throw new Error("Ce lien est déjà dans la niche");
      target.links.push(added);
      break;
    }
    case "update-link": {
      const target = needNiche();
      const current = target.links.find((item) => item.id === input.linkId);
      if (!current) throw new Error("Lien introuvable");
      if (typeof input.url === "string") current.url = cleanUrl(input.url);
      if (typeof input.name === "string") current.name = input.name.trim().slice(0, 80) || storeNameOf(current.url);
      if (typeof input.note === "string") current.note = input.note.trim().slice(0, 200);
      if (input.moveTo && input.moveTo !== target.id) {
        const destination = store.niches.find((item) => item.id === input.moveTo);
        if (!destination) throw new Error("Niche introuvable");
        target.links = target.links.filter((item) => item.id !== current.id);
        destination.links.push(current);
      }
      break;
    }
    case "delete-link":
      needNiche().links = needNiche().links.filter((item) => item.id !== input.linkId);
      break;
    default:
      throw new Error("Action inconnue");
  }
  await persist();
  return store.niches;
}
