import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { persistJson, readMirror } from "@/lib/storage";
import { STORAGE_ROOT } from "@/lib/storage-root";

/**
 * Les boîtes mail pro (Namecheap Private Email) de chaque domaine de LLC.
 *
 * Namecheap n'a pas d'API pour créer une boîte : on la crée dans son tableau
 * de bord. Ce registre garde la liste des boîtes voulues et faites, et la
 * clé DKIM copiée depuis Namecheap, pour donner les DNS à poser. Aucun mot
 * de passe n'est gardé ici.
 */

export type MailboxStatus = "todo" | "created";

export type Mailbox = {
  address: string;
  status: MailboxStatus;
  createdAt: string;
  updatedAt: string;
  by?: string;
};

export type MailDomain = {
  domain: string;
  /** Ajouté à la main (pas lu sur une boutique ou une page agence). */
  manual?: boolean;
  legalName?: string;
  /** La valeur « v=DKIM1;k=rsa;p=… » copiée depuis Namecheap (Private Email → Manage → Show DKIM). */
  dkim?: string;
  mailboxes: Mailbox[];
};

type Store = { domains: MailDomain[] };

const CACHE_DIR = path.join(STORAGE_ROOT, ".msgate-cache");
const CACHE_FILE = path.join(CACHE_DIR, "private-email.json");

const mem = ((globalThis as typeof globalThis & { __msgatePrivateEmail?: Store }).__msgatePrivateEmail ??= { domains: [] });
const flags = ((globalThis as typeof globalThis & { __msgatePrivateEmailFlags?: { loaded: boolean } }).__msgatePrivateEmailFlags ??= {
  loaded: false,
});

/** « https://www.Marque.com/ » → « marque.com » ; null si ce n'est pas un nom de domaine. */
export function cleanDomain(value: string | null | undefined) {
  const domain = (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) ? domain : null;
}

/** « Support » → « support@marque.com » ; null si la partie avant @ n'est pas valable. */
export function mailboxAddress(local: string, domain: string) {
  const name = local.trim().toLowerCase().replace(/@.*$/, "");
  return /^[a-z0-9]([a-z0-9._+-]*[a-z0-9])?$/.test(name) ? `${name}@${domain}` : null;
}

async function load(): Promise<Store> {
  if (flags.loaded) return mem;
  try {
    const parsed = JSON.parse(await readFile(CACHE_FILE, "utf8")) as Store;
    mem.domains = Array.isArray(parsed.domains) ? parsed.domains : mem.domains;
    flags.loaded = true;
  } catch (error) {
    // Seul un fichier absent vaut « rien à charger » : un raté passager ne vide pas le registre.
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") throw error;
    const remote = await readMirror(CACHE_FILE);
    try {
      const parsed = remote ? (JSON.parse(remote) as Store) : null;
      mem.domains = parsed && Array.isArray(parsed.domains) ? parsed.domains : [];
    } catch {
      mem.domains = [];
    }
    flags.loaded = true;
  }
  return mem;
}

async function persist() {
  await mkdir(CACHE_DIR, { recursive: true }).catch(() => undefined);
  const payload = JSON.stringify({ domains: mem.domains }, null, 2);
  await persistJson(CACHE_FILE, payload, async () => {
    const tmp = `${CACHE_FILE}.${process.pid}.${Date.now().toString(36)}.tmp`;
    await writeFile(tmp, payload);
    await rename(tmp, CACHE_FILE);
  });
}

export async function listMailDomains() {
  const store = await load();
  return store.domains;
}

/** Le domaine du registre, créé vide s'il n'y était pas. */
async function entry(domain: string, manual = false) {
  const store = await load();
  let found = store.domains.find((item) => item.domain === domain);
  if (!found) {
    found = { domain, mailboxes: [], ...(manual ? { manual: true } : {}) };
    store.domains.push(found);
  }
  return found;
}

export async function addMailDomain(domain: string, legalName?: string) {
  const found = await entry(domain, true);
  if (legalName?.trim()) found.legalName = legalName.trim();
  await persist();
  return found;
}

export async function removeMailDomain(domain: string) {
  const store = await load();
  store.domains = store.domains.filter((item) => item.domain !== domain);
  mem.domains = store.domains;
  await persist();
}

export async function setDkim(domain: string, dkim: string) {
  const found = await entry(domain);
  // Namecheap montre la clé avec des espaces ou des guillemets selon l'écran : on garde la valeur nue.
  const value = dkim.replace(/["\s]+/g, "").trim();
  if (value) found.dkim = value;
  else delete found.dkim;
  await persist();
  return found;
}

export async function upsertMailbox(domain: string, address: string, status: MailboxStatus, by?: string) {
  const found = await entry(domain);
  const now = new Date().toISOString();
  const box = found.mailboxes.find((item) => item.address === address);
  if (box) Object.assign(box, { status, updatedAt: now, ...(by ? { by } : {}) });
  else found.mailboxes.push({ address, status, createdAt: now, updatedAt: now, ...(by ? { by } : {}) });
  await persist();
  return found;
}

export async function removeMailbox(domain: string, address: string) {
  const found = await entry(domain);
  found.mailboxes = found.mailboxes.filter((item) => item.address !== address);
  await persist();
  return found;
}
