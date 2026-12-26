import { fetchAttachment, fetchBodies, fetchBody, syncAccount, watchInbox } from "@/lib/relais/mail";
import { getAccount, listAccounts, noteReplies, updateAccount } from "@/lib/relais/store";
import type { RelaisFolder, RelaisMessage } from "@/lib/relais/types";

/**
 * Les mails lus, tenus en mémoire seulement.
 *
 * Même choix que le SAV (src/lib/sav/store.ts) : le courrier des clients ne
 * descend pas sur le disque. Un redémarrage vide ce cache, la relève suivante
 * le remplit — les boîtes, elles, restent sur le disque, et les envois aussi.
 */

type Entry = {
  folders: RelaisFolder[];
  /** Les messages du dossier regardé, par chemin de dossier. */
  byFolder: Map<string, RelaisMessage[]>;
  /** UIDVALIDITY de chaque dossier : s'il change, les UID connus ne valent plus rien. */
  validity: Map<string, string>;
  /** Dernière relève réussie de chaque dossier. */
  fetchedAt: Map<string, number>;
  error?: string;
};

const cache = ((globalThis as typeof globalThis & { __msgateRelaisInbox2?: Map<string, Entry> }).__msgateRelaisInbox2 ??= new Map<
  string,
  Entry
>());

/** Les relèves en cours, pour qu'un double clic ou deux onglets n'en lancent pas deux. */
const running = ((globalThis as typeof globalThis & { __msgateRelaisRunning?: Map<string, Promise<unknown>> }).__msgateRelaisRunning ??= new Map<
  string,
  Promise<unknown>
>());

const FRESH_MS = 10_000;
/** Les plus récents dont on lit le corps d'avance, pour une ouverture instantanée. */
const PREFETCH = 250;

function entryOf(accountId: string): Entry {
  const found = cache.get(accountId);
  if (found) return found;
  const created: Entry = { folders: [], byFolder: new Map(), validity: new Map(), fetchedAt: new Map() };
  cache.set(accountId, created);
  return created;
}

/** Relève un dossier sur le serveur et range le résultat dans le cache. */
async function refresh(accountId: string, wanted: string) {
  const key = `${accountId}|${wanted}`;
  const pending = running.get(key);
  if (pending) return pending as Promise<string>;

  const job = (async () => {
    const account = await getAccount(accountId);
    if (!account) return wanted;
    const entry = entryOf(accountId);
    const result = await syncAccount(account, {
      folder: wanted || undefined,
      known: wanted ? entry.byFolder.get(wanted) : undefined,
      uidValidity: wanted ? entry.validity.get(wanted) : undefined,
    });
    entry.folders = result.folders.length ? result.folders : entry.folders;
    entry.error = result.error;

    const landed = result.folders.find((item) => item.path === wanted)?.path || entry.folders.find((item) => item.role === "inbox")?.path || wanted;
    if (!result.error) {
      entry.byFolder.set(landed, result.messages);
      if (result.uidValidity) entry.validity.set(landed, result.uidValidity);
      entry.fetchedAt.set(landed, Date.now());
      // Les réponses reçues font baisser « En attente de réponse ».
      if (entry.folders.find((item) => item.path === landed)?.role === "inbox") await noteReplies(account.id, result.messages);
      void prefetch(accountId, landed).catch(() => undefined);
    }

    await updateAccount(account.id, {
      status: result.error ? "erreur" : "ok",
      lastError: result.error ?? null,
      lastSyncAt: result.error ? account.lastSyncAt : new Date().toISOString(),
    });
    return landed;
  })().finally(() => running.delete(key));

  running.set(key, job);
  return job;
}

/** Lit d'avance le corps des derniers messages du dossier, en une connexion. */
async function prefetch(accountId: string, folder: string) {
  const key = `${accountId}|${folder}|bodies`;
  if (running.has(key)) return;
  const job = (async () => {
    const account = await getAccount(accountId);
    const list = cache.get(accountId)?.byFolder.get(folder) ?? [];
    if (!account) return;
    const missing = [...list]
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, PREFETCH)
      .filter((message) => message.bodyHtml === undefined && message.bodyText === undefined);
    if (!missing.length) return;
    const bodies = await fetchBodies(account, folder, missing.map((message) => message.uid));
    for (const message of missing) {
      const body = bodies.get(message.uid);
      if (!body) continue;
      message.bodyHtml = body.bodyHtml;
      message.bodyText = body.bodyText ?? "";
      if (body.attachments.length) message.attachments = body.attachments;
    }
  })().finally(() => running.delete(key));
  running.set(key, job);
  await job;
}

/** Quand a eu lieu la dernière relève réussie de ce dossier (ms). */
export function syncedAt(accountId: string, folder: string) {
  return cache.get(accountId)?.fetchedAt.get(folder) ?? null;
}

/**
 * Les messages d'un dossier. Ce qui est déjà en mémoire part tout de suite ;
 * s'il a plus de 45 s, une relève se lance derrière et l'écran la prendra au
 * prochain rafraîchissement. On n'attend le serveur que la première fois, ou
 * quand `force` le demande (bouton « Relever »).
 */
export async function readFolder(accountId: string, folder?: string, options: { force?: boolean } = {}) {
  const account = await getAccount(accountId);
  if (!account) return { folders: [], messages: [], error: "Boîte introuvable." };

  const entry = entryOf(accountId);
  const wanted = folder || entry.folders.find((item) => item.role === "inbox")?.path || "";
  const cached = wanted ? entry.byFolder.get(wanted) : undefined;

  if (!options.force && cached) {
    if (Date.now() - (entry.fetchedAt.get(wanted) ?? 0) > FRESH_MS) void refresh(accountId, wanted).catch(() => undefined);
    return { folders: entry.folders, messages: cached, folder: wanted, error: entry.error };
  }

  const landed = await refresh(accountId, wanted);
  return {
    folders: entry.folders,
    messages: entry.byFolder.get(landed) ?? [],
    folder: landed,
    error: entry.error,
  };
}

/** Une relève de ce dossier tourne-t-elle en ce moment ? */
export function isRefreshing(accountId: string, folder: string) {
  return running.has(`${accountId}|${folder}`);
}

/** Un message avec son corps : lu sur le serveur à la première ouverture, puis gardé. */
export async function openMessage(accountId: string, id: string) {
  const message = cachedMessage(accountId, id);
  if (!message) return null;
  if (message.bodyHtml !== undefined || message.bodyText !== undefined) return message;
  const account = await getAccount(accountId);
  if (!account) return message;
  const body = await fetchBody(account, message.folder, message.uid);
  if (body.ok) {
    message.bodyHtml = body.bodyHtml;
    message.bodyText = body.bodyText ?? "";
    if (body.attachments.length) message.attachments = body.attachments;
    return message;
  }
  // Pas gardé en cache : la prochaine ouverture réessaiera.
  return { ...message, bodyText: `(Impossible de lire ce message : ${body.error})` };
}

export function cachedMessage(accountId: string, id: string) {
  const entry = cache.get(accountId);
  if (!entry) return null;
  for (const messages of entry.byFolder.values()) {
    const found = messages.find((message) => message.id === id);
    if (found) return found;
  }
  return null;
}

/** Change un drapeau dans le cache, pour que l'écran suive sans tout relire. */
export function patchCached(accountId: string, id: string, patch: Partial<RelaisMessage>) {
  const message = cachedMessage(accountId, id);
  if (message) Object.assign(message, patch);
}

export function dropCached(accountId: string, id: string) {
  const entry = cache.get(accountId);
  if (!entry) return;
  for (const [folder, messages] of entry.byFolder) {
    entry.byFolder.set(
      folder,
      messages.filter((message) => message.id !== id),
    );
  }
}

/** Le nombre de non-lus de la boîte de réception, pour la pastille du menu. */
export function unreadOf(accountId: string) {
  const entry = cache.get(accountId);
  if (!entry) return 0;
  const inbox = entry.folders.find((folder) => folder.role === "inbox")?.path;
  if (!inbox) return 0;
  return (entry.byFolder.get(inbox) ?? []).filter((message) => !message.seen).length;
}

/** La relève de fond : toutes les boîtes actives en même temps. */
export async function syncAllAccounts() {
  const accounts = (await listAccounts()).filter((account) => account.active);
  await Promise.all(accounts.map((account) => readFolder(account.id, undefined, { force: true }).catch(() => undefined)));
}

/* Les connexions qui restent ouvertes sur chaque boîte de réception. */
type Watcher = { stop: () => void; signature: string; timer?: ReturnType<typeof setTimeout>; again?: boolean };
const watchers = ((globalThis as typeof globalThis & { __msgateRelaisWatchers?: Map<string, Watcher> }).__msgateRelaisWatchers ??= new Map<
  string,
  Watcher
>());

/** Un changement signalé par le serveur : on relève la boîte de réception, une fois les signaux calmés. */
function onInboxChange(accountId: string) {
  const watcher = watchers.get(accountId);
  if (!watcher) return;
  if (watcher.timer) clearTimeout(watcher.timer);
  watcher.timer = setTimeout(() => {
    watcher.timer = undefined;
    const inbox = cache.get(accountId)?.folders.find((item) => item.role === "inbox")?.path || "";
    const pending = running.get(`${accountId}|${inbox}`);
    // Une relève tourne déjà : elle a peut-être lu avant ce changement, on en refait une derrière.
    const run = () => refresh(accountId, inbox).catch(() => undefined);
    if (pending) void pending.finally(run);
    else void run();
  }, 700);
}

/**
 * Ouvre (ou referme) la connexion permanente de chaque boîte active. Appelé
 * par la boucle de fond : une boîte ajoutée, modifiée ou mise en pause suit.
 */
export async function syncWatchers() {
  const accounts = (await listAccounts()).filter((account) => account.active && account.status !== "erreur");
  const wanted = new Map(accounts.map((account) => [account.id, `${account.address}|${account.imapHost}|${account.imapPort}|${account.secret}`]));
  for (const [id, watcher] of watchers) {
    if (wanted.get(id) !== watcher.signature) {
      watcher.stop();
      if (watcher.timer) clearTimeout(watcher.timer);
      watchers.delete(id);
    }
  }
  for (const account of accounts) {
    if (watchers.has(account.id)) continue;
    const signature = wanted.get(account.id) ?? "";
    watchers.set(account.id, { signature, stop: watchInbox(account, () => onInboxChange(account.id)) });
  }
}

type FileHit = { filename: string; contentType: string; content: Buffer; at: number };

/** Les dernières pièces jointes lues : rouvrir un PDF ne repasse pas par le serveur IMAP. */
const files = ((globalThis as typeof globalThis & { __msgateRelaisFiles?: Map<string, FileHit> }).__msgateRelaisFiles ??= new Map<string, FileHit>());
const FILES_MAX_BYTES = 80 * 1024 * 1024;

/** Une pièce jointe d'un mail reçu, par la place qu'elle a dans le message. */
export async function readAttachment(accountId: string, id: string, index: number) {
  const key = `${accountId}|${id}|${index}`;
  const hit = files.get(key);
  if (hit) {
    hit.at = Date.now();
    return { ok: true as const, ...hit };
  }
  const account = await getAccount(accountId);
  const message = cachedMessage(accountId, id) ?? (await openMessage(accountId, id));
  if (!account || !message) return { ok: false as const, error: "Message introuvable — relève la boîte." };
  const known = message.attachments.find((file) => file.index === index) ?? message.attachments[index];
  const result = await fetchAttachment(account, message.folder, message.uid, index, known?.filename);
  if (!result.ok) return result;

  files.set(key, { filename: result.filename, contentType: result.contentType, content: result.content, at: Date.now() });
  // On garde les plus récentes, sous un plafond de mémoire.
  let total = [...files.values()].reduce((sum, item) => sum + item.content.length, 0);
  for (const [name, item] of [...files.entries()].sort((a, b) => a[1].at - b[1].at)) {
    if (total <= FILES_MAX_BYTES || name === key) continue;
    files.delete(name);
    total -= item.content.length;
  }
  return result;
}
