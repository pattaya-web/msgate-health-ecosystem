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
};

function empty(): Store {
  return { accounts: [], recipients: [], templates: [], campaigns: [], settings: { ...DEFAULT_SETTINGS } };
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

export async function addRecipients(rows: { email: string; name?: string; company?: string }[]) {
  const store = await load();
  const known = new Set(store.recipients.map((recipient) => recipient.email.toLowerCase()));
  let added = 0;
  let skipped = 0;
  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    if (!email) continue;
    if (known.has(email)) {
      skipped += 1;
      continue;
    }
    known.add(email);
    store.recipients.push({
      id: uid("dst"),
      email,
      name: row.name?.trim() || undefined,
      company: row.company?.trim() || undefined,
      status: "actif",
      createdAt: new Date().toISOString(),
    });
    added += 1;
  }
  if (added) await persist();
  return { added, skipped };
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
    delayMin: account.delayMin ?? general.delayMin,
    delayMax: account.delayMax ?? general.delayMax,
    syncInterval: general.syncInterval,
  };
}
