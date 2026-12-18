import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { persistJson, readMirror } from "@/lib/storage";
import { STORAGE_ROOT } from "@/lib/storage-root";
import {
  ACCOUNT_COLORS,
  DEFAULT_SETTINGS,
  type CampaignStatus,
  type RelaisAccount,
  type RelaisCampaign,
  type RelaisOutboxItem,
  type RelaisRecipient,
  type RelaisSettings,
  type RelaisTemplate,
} from "@/lib/relais/types";

const CACHE_DIR = path.join(STORAGE_ROOT, ".msgate-cache");
const CACHE_FILE = path.join(CACHE_DIR, "relais.json");

/** Les pièces jointes des envois : un vrai fichier, sur le disque persistant. */
export const RELAIS_FILES = path.join(STORAGE_ROOT, "data", "relais");

type Store = {
  accounts: RelaisAccount[];
  recipients: RelaisRecipient[];
  templates: RelaisTemplate[];
  campaigns: RelaisCampaign[];
  settings: RelaisSettings;
  /**
   * Qui chaque boîte a contacté, et s'il a répondu : boîte → adresse → suivi.
   * Sert aux compteurs « Envoyés » et « En attente de réponse » (les files
   * d'envoi, elles, ne gardent que les quarante dernières).
   */
  contacts: Record<string, Record<string, ContactTrack>>;
  /** Mails écrits à la main refusés pour cadence, qui partent seuls plus tard. */
  outbox: RelaisOutboxItem[];
  /** Heures des mails écrits à la main partis, par boîte (deux dernières heures) : comptent dans le plafond horaire. */
  manualSent: { accountId: string; at: string }[];
};

export type ContactTrack = { first: string; last: string; count: number; repliedAt?: string | null };

function empty(): Store {
  return { accounts: [], recipients: [], templates: [], campaigns: [], settings: { ...DEFAULT_SETTINGS }, contacts: {}, outbox: [], manualSent: [] };
}

const mem = ((globalThis as typeof globalThis & { __msgateRelais?: Store }).__msgateRelais ??= empty());

/* Comme ailleurs : le drapeau vit avec la mémoire, sinon le rechargement à
   chaud le remet à zéro et la lecture suivante écrase la mémoire avec un
   fichier en retard. */
const flags = ((globalThis as typeof globalThis & { __msgateRelaisFlags?: { loaded: boolean } }).__msgateRelaisFlags ??= {
  loaded: false,
});

export function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Le message type donné à l'ouverture, pour que l'écran ne soit jamais vide. */
function starterTemplate(): RelaisTemplate {
  return {
    id: uid("tpl"),
    name: "Message par défaut",
    subject: "Bonjour {{prenom}}",
    bodyHtml: "<p>Bonjour {{prenom}},</p><p>Écris ton message ici.</p><p>Bien à toi,<br>{{expediteur}}</p>",
    attachments: [],
    isDefault: true,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Un raté de lecture ne vide pas la mémoire : seul un fichier réellement
 * absent vaut « rien à charger » (même raison que pour les bank pages, un
 * EBUSY passager sous Windows écrasait le store).
 */
async function load(): Promise<Store> {
  if (flags.loaded) return mem;
  try {
    const raw = await readFile(CACHE_FILE, "utf8");
    apply(JSON.parse(raw) as Partial<Store>);
    flags.loaded = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
      const remote = await readMirror(CACHE_FILE);
      try {
        if (remote) apply(JSON.parse(remote) as Partial<Store>);
      } catch {
        // Copie illisible : on repart du store vide.
      }
      flags.loaded = true;
    }
  }
  if (!mem.templates.length) mem.templates = [starterTemplate()];
  return mem;
}

function apply(parsed: Partial<Store>) {
  mem.accounts = Array.isArray(parsed.accounts) ? parsed.accounts : [];
  mem.recipients = Array.isArray(parsed.recipients) ? parsed.recipients : [];
  mem.templates = Array.isArray(parsed.templates) ? parsed.templates : [];
  mem.campaigns = Array.isArray(parsed.campaigns) ? parsed.campaigns : [];
  mem.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) };
  mem.contacts = parsed.contacts && typeof parsed.contacts === "object" ? parsed.contacts : {};
  mem.outbox = Array.isArray(parsed.outbox) ? parsed.outbox : [];
  mem.manualSent = Array.isArray(parsed.manualSent) ? parsed.manualSent : [];
  // Premier chargement après l'ajout du suivi : on repart des envois déjà faits.
  if (!parsed.contacts) {
    for (const campaign of mem.campaigns) {
      for (const send of campaign.sends) {
        if (send.status === "envoye" && send.sentAt) track(campaign.accountId, send.email, send.sentAt);
      }
    }
  }
}

function track(accountId: string, email: string, at: string) {
  const key = email.trim().toLowerCase();
  if (!key.includes("@")) return;
  const book = (mem.contacts[accountId] ??= {});
  const found = book[key];
  if (found) {
    found.count += 1;
    if (at > found.last) found.last = at;
    if (at < found.first) found.first = at;
  } else {
    book[key] = { first: at, last: at, count: 1, repliedAt: null };
  }
}

/** Le fichier d'avant chaque écriture est gardé, au cas où. */
async function persist() {
  await mkdir(CACHE_DIR, { recursive: true }).catch(() => undefined);
  if (!flags.loaded) return;

  const payload = JSON.stringify(mem, null, 2);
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

/* ------------------------------------------------------------------ Boîtes */

export async function listAccounts() {
  const store = await load();
  return [...store.accounts].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getAccount(id: string) {
  const store = await load();
  return store.accounts.find((account) => account.id === id) || null;
}

export async function findAccountByAddress(address: string) {
  const store = await load();
  const clean = address.trim().toLowerCase();
  return store.accounts.find((account) => account.address.toLowerCase() === clean) || null;
}

export async function createAccount(input: Omit<RelaisAccount, "id" | "color" | "createdAt" | "status">) {
  const store = await load();
  const account: RelaisAccount = {
    ...input,
    id: uid("box"),
    color: ACCOUNT_COLORS[store.accounts.length % ACCOUNT_COLORS.length],
    status: "inconnu",
    createdAt: new Date().toISOString(),
  };
  store.accounts.push(account);
  await persist();
  return account;
}

export async function updateAccount(id: string, patch: Partial<RelaisAccount>) {
  const store = await load();
  const account = store.accounts.find((item) => item.id === id);
  if (!account) return null;
  Object.assign(account, patch, { id: account.id, createdAt: account.createdAt });
  await persist();
  return account;
}

export async function deleteAccount(id: string) {
  const store = await load();
  const before = store.accounts.length;
  store.accounts = store.accounts.filter((account) => account.id !== id);
  store.campaigns = store.campaigns.filter((campaign) => campaign.accountId !== id);
  delete store.contacts[id];
  if (store.accounts.length !== before) await persist();
  return store.accounts.length !== before;
}

/* ----------------------------------------------------------- Destinataires */

export async function listRecipients() {
  const store = await load();
  return [...store.recipients].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function activeRecipients() {
  const store = await load();
  return store.recipients.filter((recipient) => recipient.status === "actif");
}

/**
 * Ajoute les nouvelles adresses. Une adresse déjà connue n'est pas recréée,
 * mais ses cases vides (nom, société, site) sont complétées par le collage.
 */
export async function addRecipients(rows: { email: string; name?: string; company?: string; website?: string }[]) {
  const store = await load();
  const byEmail = new Map(store.recipients.map((recipient) => [recipient.email.toLowerCase(), recipient]));
  let added = 0;
  let skipped = 0;
  let completed = 0;
  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    if (!email) continue;
    const name = row.name?.trim() || undefined;
    const company = row.company?.trim() || undefined;
    const website = row.website?.trim() || undefined;
    const known = byEmail.get(email);
    if (known) {
      const fill: Partial<RelaisRecipient> = {};
      if (name && !known.name) fill.name = name;
      if (company && !known.company) fill.company = company;
      if (website && !known.website) fill.website = website;
      if (Object.keys(fill).length) {
        Object.assign(known, fill);
        completed += 1;
      } else {
        skipped += 1;
      }
      continue;
    }
    const recipient: RelaisRecipient = {
      id: uid("dst"),
      email,
      name,
      company,
      website,
      status: "actif",
      createdAt: new Date().toISOString(),
    };
    store.recipients.push(recipient);
    byEmail.set(email, recipient);
    added += 1;
  }
  if (added || completed) await persist();
  return { added, skipped, completed };
}

export async function updateRecipients(ids: string[], patch: Partial<RelaisRecipient>) {
  const store = await load();
  const wanted = new Set(ids);
  let touched = 0;
  for (const recipient of store.recipients) {
    if (!wanted.has(recipient.id)) continue;
    Object.assign(recipient, patch, { id: recipient.id, createdAt: recipient.createdAt });
    touched += 1;
  }
  if (touched) await persist();
  return touched;
}

export async function deleteRecipients(ids: string[]) {
  const store = await load();
  const wanted = new Set(ids);
  const before = store.recipients.length;
  store.recipients = store.recipients.filter((recipient) => !wanted.has(recipient.id));
  const removed = before - store.recipients.length;
  if (removed) await persist();
  return removed;
}

/* --------------------------------------------------------- Messages types */

export async function listTemplates() {
  const store = await load();
  return [...store.templates].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name));
}

export async function getTemplate(id: string) {
  const store = await load();
  return store.templates.find((template) => template.id === id) || null;
}

export async function createTemplate(name: string) {
  const store = await load();
  const template: RelaisTemplate = {
    id: uid("tpl"),
    name,
    subject: "",
    bodyHtml: "",
    attachments: [],
    isDefault: store.templates.length === 0,
    updatedAt: new Date().toISOString(),
  };
  store.templates.push(template);
  await persist();
  return template;
}

export async function updateTemplate(id: string, patch: Partial<RelaisTemplate>) {
  const store = await load();
  const template = store.templates.find((item) => item.id === id);
  if (!template) return null;
  if (patch.isDefault) for (const item of store.templates) item.isDefault = false;
  Object.assign(template, patch, { id: template.id, updatedAt: new Date().toISOString() });
  await persist();
  return template;
}

export async function deleteTemplate(id: string) {
  const store = await load();
  if (store.templates.length <= 1) return false;
  const removed = store.templates.find((template) => template.id === id);
  store.templates = store.templates.filter((template) => template.id !== id);
  if (removed?.isDefault && store.templates[0]) store.templates[0].isDefault = true;
  await persist();
  return Boolean(removed);
}

/* ------------------------------------------------------------------ Envois */

export async function listCampaigns() {
  const store = await load();
  return [...store.campaigns].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getCampaign(id: string) {
  const store = await load();
  return store.campaigns.find((campaign) => campaign.id === id) || null;
}

export async function createCampaign(campaign: RelaisCampaign) {
  const store = await load();
  store.campaigns.push(campaign);
  // On ne garde que les quarante derniers envois : l'historique n'a pas à grossir sans fin.
  if (store.campaigns.length > 40) {
    store.campaigns = [...store.campaigns].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40);
  }
  await persist();
  return campaign;
}

export async function setCampaignStatus(id: string, status: CampaignStatus, patch: Partial<RelaisCampaign> = {}) {
  const store = await load();
  const campaign = store.campaigns.find((item) => item.id === id);
  if (!campaign) return null;
  campaign.status = status;
  Object.assign(campaign, patch);
  if (status === "termine") campaign.finishedAt = campaign.finishedAt ?? new Date().toISOString();
  await persist();
  return campaign;
}

/** Écrit la file telle qu'elle est : appelée après chaque mail parti. */
export async function saveCampaign(campaign: RelaisCampaign) {
  const store = await load();
  const index = store.campaigns.findIndex((item) => item.id === campaign.id);
  if (index >= 0) store.campaigns[index] = campaign;
  await persist();
}

/** Les envois qu'une boîte a réussis aujourd'hui (pour le quota du jour). */
export async function sentToday(accountId: string) {
  const store = await load();
  const today = new Date().toISOString().slice(0, 10);
  let count = 0;
  for (const campaign of store.campaigns) {
    if (campaign.accountId !== accountId) continue;
    for (const send of campaign.sends) {
      if (send.status === "envoye" && send.sentAt?.slice(0, 10) === today) count += 1;
    }
  }
  return count;
}

/** Les heures d'envoi réussis d'une boîte depuis `since` (ms), de la plus ancienne à la plus récente. */
export async function sentSince(accountId: string, since: number) {
  const store = await load();
  const times: number[] = [];
  for (const campaign of store.campaigns) {
    if (campaign.accountId !== accountId) continue;
    for (const send of campaign.sends) {
      if (send.status !== "envoye" || !send.sentAt) continue;
      const at = new Date(send.sentAt).getTime();
      if (at >= since) times.push(at);
    }
  }
  // Les mails écrits à la main partent du même serveur : ils comptent aussi.
  for (const item of store.manualSent ?? []) {
    if (item.accountId !== accountId) continue;
    const at = new Date(item.at).getTime();
    if (at >= since) times.push(at);
  }
  return times.sort((a, b) => a - b);
}

/** Un mail écrit à la main est parti : il compte dans le plafond horaire de la boîte. */
export async function logManualSend(accountId: string) {
  const store = await load();
  const cutoff = new Date(Date.now() - 2 * 60 * 60_000).toISOString();
  store.manualSent = [...(store.manualSent ?? []).filter((item) => item.at >= cutoff), { accountId, at: new Date().toISOString() }];
  await persist();
}

/* ------------------------------------------------- File des mails écrits à la main */

export async function listOutbox(accountId?: string) {
  const store = await load();
  return (store.outbox ?? []).filter((item) => !accountId || item.accountId === accountId);
}

export async function queueOutbox(item: Omit<RelaisOutboxItem, "id" | "createdAt" | "tries" | "status">) {
  const store = await load();
  const full: RelaisOutboxItem = { ...item, id: uid("out"), createdAt: new Date().toISOString(), tries: 0, status: "en_attente" };
  store.outbox = [...(store.outbox ?? []), full];
  await persist();
  return full;
}

export async function saveOutboxItem(item: RelaisOutboxItem) {
  const store = await load();
  const index = (store.outbox ?? []).findIndex((entry) => entry.id === item.id);
  if (index >= 0) store.outbox[index] = item;
  await persist();
}

export async function removeOutboxItem(id: string) {
  const store = await load();
  store.outbox = (store.outbox ?? []).filter((item) => item.id !== id);
  await persist();
}

/* ------------------------------------------------- Envoyés et réponses */

/** Un mail parti de cette boîte vers ces adresses (envoi en masse ou mail écrit à la main). */
export async function logSent(accountId: string, emails: string[]) {
  await load();
  const at = new Date().toISOString();
  for (const email of emails) track(accountId, email, at);
  await persist();
}

/**
 * La relève de la boîte de réception : un mail reçu d'une adresse contactée,
 * daté après le premier envoi, compte comme une réponse.
 */
export async function noteReplies(accountId: string, messages: { fromEmail?: string; date: string }[]) {
  const store = await load();
  const book = store.contacts[accountId];
  if (!book) return;
  let changed = false;
  for (const message of messages) {
    const found = message.fromEmail ? book[message.fromEmail.trim().toLowerCase()] : undefined;
    if (!found || found.repliedAt || message.date < found.first) continue;
    found.repliedAt = message.date;
    changed = true;
  }
  if (changed) await persist();
}

/** Les compteurs d'une boîte : mails envoyés, adresses en attente de réponse, adresses qui ont répondu. */
export async function contactStats(accountId: string) {
  const store = await load();
  const book = store.contacts[accountId] ?? {};
  let sent = 0;
  let awaiting = 0;
  let replied = 0;
  for (const entry of Object.values(book)) {
    sent += entry.count;
    if (entry.repliedAt) replied += 1;
    else awaiting += 1;
  }
  return { sent, awaiting, replied, contacted: new Set(Object.keys(book)) };
}

/* ---------------------------------------------------------------- Réglages */

export async function getSettings() {
  const store = await load();
  return { ...store.settings };
}

export async function saveSettings(patch: Partial<RelaisSettings>) {
  const store = await load();
  store.settings = { ...store.settings, ...patch };
  await persist();
  return { ...store.settings };
}

/** Les réglages d'une boîte écrasent les réglages généraux quand ils sont posés. */
export async function settingsFor(account: RelaisAccount): Promise<RelaisSettings> {
  const general = await getSettings();
  return {
    dailyCap: account.dailyCap ?? general.dailyCap,
    hourlyCap: account.hourlyCap ?? general.hourlyCap ?? DEFAULT_SETTINGS.hourlyCap,
    delayMin: account.delayMin ?? general.delayMin,
    delayMax: account.delayMax ?? general.delayMax,
    syncInterval: general.syncInterval,
  };
}
