import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { persistJson, readMirror } from "@/lib/storage";
import { defaultBankPage, type BankPage } from "@/lib/bank-pages/types";
import { STORAGE_ROOT } from "@/lib/storage-root";

const CACHE_DIR = path.join(STORAGE_ROOT, ".msgate-cache");
const CACHE_FILE = path.join(CACHE_DIR, "bank-pages.json");

type Store = { pages: BankPage[] };

const mem = ((globalThis as typeof globalThis & {
  __msgateBankPages?: Store;
}).__msgateBankPages ??= { pages: [] });

/* Le drapeau vit avec la mémoire : une variable de module serait remise
   à zéro par le rechargement à chaud, et la lecture qui suit écraserait
   la mémoire avec un fichier en retard. */
const flags = ((globalThis as typeof globalThis & {
  __msgateBankPagesFlags?: { loaded: boolean };
}).__msgateBankPagesFlags ??= { loaded: false });

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48) || "page"
  );
}

function uid() {
  return `bp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/*
 * Un raté de lecture ne vide plus la mémoire.
 *
 * `catch { … = [] }` suivi de `loaded = true` transformait un EBUSY passager
 * — courant sous Windows quand un `persist()` concurrent fait son `rename` —
 * en store vide déclaré valide, que l'écriture suivante recopiait sur le
 * disque. Seul un fichier réellement absent vaut « rien à charger ».
 */
async function load(): Promise<Store> {
  if (flags.loaded) return mem;
  try {
    const raw = await readFile(CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Store;
    mem.pages = Array.isArray(parsed.pages) ? parsed.pages : mem.pages;
    flags.loaded = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
      // Disque vide (hébergeur) : la copie Supabase, si elle existe, fait foi.
      const remote = await readMirror(CACHE_FILE);
      try {
        const parsed = remote ? (JSON.parse(remote) as Store) : null;
        mem.pages = parsed && Array.isArray(parsed.pages) ? parsed.pages : [];
      } catch {
        mem.pages = [];
      }
      flags.loaded = true;
    }
  }
  return mem;
}

/** La page servie par un nom de domaine, quand une page en porte un. */
export async function getBankPageByDomain(host: string) {
  const store = await load();
  const clean = host.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");
  return store.pages.find((page) => (page.domain ?? "").toLowerCase().replace(/^www\./, "").trim() === clean) || null;
}

/** Le fichier d'avant chaque écriture est gardé, au cas où. */
async function persist() {
  // Un disque en lecture seule (hébergeur) n'empêche pas d'écrire : la copie Supabase prend le relais.
  await mkdir(CACHE_DIR, { recursive: true }).catch(() => undefined);
  if (!mem.pages.length && !flags.loaded) return;

  const payload = JSON.stringify({ pages: mem.pages }, null, 2);
  try {
    const previous = await readFile(CACHE_FILE, "utf8");
    if (previous.trim() && previous !== payload) {
      await writeFile(CACHE_FILE.replace(/\.json$/, ".bak.json"), previous);
    }
  } catch {
    // Rien à sauvegarder.
  }

  await persistJson(CACHE_FILE, payload, async () => {
    const tmp = `${CACHE_FILE}.${process.pid}.${Date.now().toString(36)}.tmp`;
    await writeFile(tmp, payload);
    await rename(tmp, CACHE_FILE);
  });
}

export async function listBankPages() {
  const store = await load();
  return [...store.pages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getBankPage(id: string) {
  const store = await load();
  return store.pages.find((page) => page.id === id) || null;
}

export async function getBankPageBySlug(slug: string) {
  const store = await load();
  return store.pages.find((page) => page.slug === slug) || null;
}

export async function createBankPage(input: Partial<BankPage> & { brandName: string }) {
  const store = await load();
  const now = new Date().toISOString();
  const base = defaultBankPage();
  let slug = slugify(input.slug || input.brandName);
  const taken = new Set(store.pages.map((page) => page.slug));
  if (taken.has(slug)) slug = `${slug}-${uid().slice(-4)}`;
  const page: BankPage = {
    ...base,
    ...input,
    id: uid(),
    slug,
    createdAt: now,
    updatedAt: now,
    brandName: input.brandName.trim(),
  };
  store.pages.unshift(page);
  await persist();
  return page;
}

export async function updateBankPage(id: string, patch: Partial<BankPage>) {
  const store = await load();
  const page = store.pages.find((item) => item.id === id);
  if (!page) return null;
  Object.assign(page, patch, { updatedAt: new Date().toISOString(), id: page.id, slug: page.slug });
  await persist();
  return page;
}

export async function deleteBankPage(id: string) {
  const store = await load();
  const next = store.pages.filter((page) => page.id !== id);
  if (next.length === store.pages.length) return false;
  store.pages = next;
  await persist();
  return true;
}
