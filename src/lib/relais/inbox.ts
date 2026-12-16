import { fetchBody, syncAccount } from "@/lib/relais/mail";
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

const FRESH_MS = 45_000;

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

/** La relève de fond : toutes les boîtes actives, l'une après l'autre. */
export async function syncAllAccounts() {
  for (const account of await listAccounts()) {
    if (!account.active) continue;
    await readFolder(account.id, undefined, { force: true }).catch(() => undefined);
  }
}
