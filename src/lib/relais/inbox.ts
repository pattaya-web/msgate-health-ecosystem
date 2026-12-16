import { syncAccount } from "@/lib/relais/mail";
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
  fetchedAt: number;
  error?: string;
};

const cache = ((globalThis as typeof globalThis & { __msgateRelaisInbox?: Map<string, Entry> }).__msgateRelaisInbox ??= new Map<
  string,
  Entry
>());

const FRESH_MS = 60_000;

function entryOf(accountId: string): Entry {
  const found = cache.get(accountId);
  if (found) return found;
  const created: Entry = { folders: [], byFolder: new Map(), fetchedAt: 0 };
  cache.set(accountId, created);
  return created;
}

/**
 * Les messages d'un dossier. Relève la boîte si le cache est vieux ou vide,
 * sauf si `force` demande une relève dans tous les cas (bouton « Relever »).
 */
export async function readFolder(accountId: string, folder?: string, options: { force?: boolean } = {}) {
  const account = await getAccount(accountId);
  if (!account) return { folders: [], messages: [], error: "Boîte introuvable." };

  const entry = entryOf(accountId);
  const wanted = folder || entry.folders.find((item) => item.role === "inbox")?.path || "";
  const cached = wanted ? entry.byFolder.get(wanted) : undefined;
  const fresh = Date.now() - entry.fetchedAt < FRESH_MS;

  if (!options.force && cached && fresh) {
    return { folders: entry.folders, messages: cached, folder: wanted, error: entry.error };
  }

  const result = await syncAccount(account, { folder: wanted || undefined });
  entry.folders = result.folders.length ? result.folders : entry.folders;
  entry.fetchedAt = Date.now();
  entry.error = result.error;

  const landed = result.folders.find((item) => item.path === wanted)?.path || entry.folders.find((item) => item.role === "inbox")?.path || wanted;
  if (!result.error) entry.byFolder.set(landed, result.messages);
  // Les réponses reçues font baisser « En attente de réponse ».
  if (!result.error && entry.folders.find((item) => item.path === landed)?.role === "inbox") {
    await noteReplies(account.id, result.messages);
  }

  await updateAccount(account.id, {
    status: result.error ? "erreur" : "ok",
    lastError: result.error ?? null,
    lastSyncAt: result.error ? account.lastSyncAt : new Date().toISOString(),
  });

  return {
    folders: entry.folders,
    messages: entry.byFolder.get(landed) ?? [],
    folder: landed,
    error: result.error,
  };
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
