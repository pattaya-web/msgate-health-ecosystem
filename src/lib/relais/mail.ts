import { ImapFlow, type ListResponse } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import path from "path";
import { existsSync } from "fs";
import { htmlToText } from "@/lib/sav/imap";
import { decryptSecret } from "@/lib/relais/secret";
import { RELAIS_FILES } from "@/lib/relais/store";
import type { RelaisAccount, RelaisAttachment, RelaisFolder, RelaisMessage, RelaisMessageFile } from "@/lib/relais/types";

/**
 * La couche IMAP / SMTP de Relais, une boîte à la fois.
 *
 * Le SAV lit une seule boîte réglée par variables d'environnement, le closer
 * envoie depuis une seule boîte notée dans son fichier : ni l'un ni l'autre ne
 * sait travailler sur plusieurs comptes. On reprend donc leurs gestes — la
 * danse connect / logout, la recherche du dossier « Envoyés », la copie du
 * message envoyé — avec les identifiants portés par chaque compte.
 */

function imapOf(account: RelaisAccount, extra: Partial<ConstructorParameters<typeof ImapFlow>[0]> = {}) {
  const client = new ImapFlow({
    host: account.imapHost,
    port: account.imapPort,
    secure: account.imapSecure,
    auth: { user: account.address, pass: decryptSecret(account.secret) },
    logger: false,
    // Certaines boîtes mutualisées servent un certificat au nom de l'hébergeur.
    tls: { rejectUnauthorized: false },
    socketTimeout: 60_000,
    greetingTimeout: 20_000,
    ...extra,
  });
  // Sans écouteur, un « Socket timeout » d'une connexion IMAP remonte en
  // exception non rattrapée dans tout le serveur.
  client.on("error", (error: unknown) => {
    console.error(`[relais] IMAP ${account.address}`, error instanceof Error ? error.message : error);
  });
  return client;
}

/*
 * Une connexion IMAP gardée ouverte par boîte pour les gestes faits à la main
 * (ouvrir un mail, le marquer lu, le supprimer, lire une pièce jointe). Se
 * connecter prend deux à trois secondes à chaque fois : en la réutilisant, ces
 * gestes répondent tout de suite. Elle se referme seule après une minute sans
 * usage. Les relèves de fond gardent leurs propres connexions, pour ne jamais
 * faire attendre un clic derrière une longue lecture.
 */
type Pooled = { client: ImapFlow; timer?: ReturnType<typeof setTimeout> };
const gp = globalThis as typeof globalThis & { __msgateRelaisPool?: Map<string, Pooled>; __msgateRelaisPoolChain?: Map<string, Promise<unknown>> };
const pool = (gp.__msgateRelaisPool ??= new Map<string, Pooled>());
const poolChain = (gp.__msgateRelaisPoolChain ??= new Map<string, Promise<unknown>>());
const POOL_IDLE_MS = 60_000;

function dropPooled(key: string, slot: Pooled) {
  if (slot.timer) clearTimeout(slot.timer);
  if (pool.get(key) === slot) pool.delete(key);
  void slot.client.logout().catch(() => slot.client.close());
}

async function withImap<T>(account: RelaisAccount, work: (client: ImapFlow) => Promise<T>): Promise<T> {
  const key = `${account.id}|${account.address}|${account.imapHost}|${account.imapPort}|${account.secret}`;
  const run = async (): Promise<T> => {
    for (let attempt = 0; ; attempt += 1) {
      let slot = pool.get(key);
      const reused = Boolean(slot?.client.usable);
      if (!slot || !slot.client.usable) {
        if (slot) dropPooled(key, slot);
        const client = imapOf(account);
        await client.connect();
        slot = { client };
        pool.set(key, slot);
      }
      if (slot.timer) clearTimeout(slot.timer);
      const current = slot;
      try {
        const result = await work(current.client);
        current.timer = setTimeout(() => dropPooled(key, current), POOL_IDLE_MS);
        return result;
      } catch (error) {
        dropPooled(key, current);
        // Une connexion gardée que le serveur a refermée entre-temps : on en rouvre une, une fois.
        if (reused && attempt === 0) continue;
        throw error;
      }
    }
  };
  // Une commande à la fois par connexion.
  const next = (poolChain.get(key) ?? Promise.resolve()).then(run, run);
  poolChain.set(key, next.catch(() => undefined));
  return next;
}

function smtpOf(account: RelaisAccount) {
  return nodemailer.createTransport({
    host: account.smtpHost,
    port: account.smtpPort,
    secure: account.smtpSecure,
    auth: { user: account.address, pass: decryptSecret(account.secret) },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 30_000,
    greetingTimeout: 20_000,
    // Sans ce délai, un serveur qui ne répond plus garde l'envoi en suspens dix minutes.
    socketTimeout: 60_000,
  });
}

/** L'erreur d'un serveur mail, dite en français à l'opérateur. */
export function humanError(error: unknown): string {
  const raw = String(
    (error as { responseText?: string; message?: string })?.responseText ??
      (error as { message?: string })?.message ??
      error,
  );
  if (/invalid credentials|auth.*fail|login failed|535|AUTHENTICATIONFAILED/i.test(raw)) {
    // « identifiants refusés » en tête : sender.ts reconnaît l'erreur par ces mots.
    return "identifiants refusés : le serveur dit que le mot de passe ne correspond pas à cette adresse. Private Email (Namecheap) : c'est le mot de passe de la boîte elle-même, testable sur privateemail.com. Gmail, Outlook, iCloud : il faut un mot de passe d'application.";
  }
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(raw)) return "serveur introuvable, vérifie son adresse.";
  if (/ETIMEDOUT|timeout/i.test(raw)) return "délai dépassé, vérifie le port et le chiffrement (SSL/TLS).";
  if (/ECONNREFUSED/i.test(raw)) return "connexion refusée par le serveur sur ce port.";
  if (/certificate/i.test(raw)) return "certificat TLS refusé.";
  return raw.slice(0, 300);
}

const ROLE_BY_SPECIAL: Record<string, RelaisFolder["role"]> = {
  "\\Inbox": "inbox",
  "\\Sent": "sent",
  "\\Drafts": "drafts",
  "\\Trash": "trash",
  "\\Junk": "spam",
  "\\All": "all",
};

function roleOf(box: ListResponse): RelaisFolder["role"] {
  if (box.path.toUpperCase() === "INBOX") return "inbox";
  const special = box.specialUse ? ROLE_BY_SPECIAL[box.specialUse] : undefined;
  if (special) return special;
  const name = box.path.toLowerCase();
  if (/(^|[./])(sent|envoy)/.test(name)) return "sent";
  if (/(^|[./])(draft|brouillon)/.test(name)) return "drafts";
  if (/(^|[./])(trash|corbeille|deleted)/.test(name)) return "trash";
  if (/(^|[./])(spam|junk|ind[ée]sirable)/.test(name)) return "spam";
  return null;
}

/** Teste la boîte dans les deux sens : lire, puis envoyer. */
export async function testAccount(account: RelaisAccount): Promise<{ ok: boolean; error?: string }> {
  let client: ImapFlow | null = null;
  try {
    client = imapOf(account);
    await client.connect();
    await client.list();
  } catch (error) {
    return { ok: false, error: `IMAP : ${humanError(error)}` };
  } finally {
    await client?.logout().catch(() => client?.close());
  }

  try {
    await smtpOf(account).verify();
  } catch (error) {
    return { ok: false, error: `SMTP : ${humanError(error)}` };
  }
  return { ok: true };
}

export type SyncResult = { folders: RelaisFolder[]; messages: RelaisMessage[]; uidValidity?: string; error?: string };

/** Le petit bout de texte montré sous l'objet, tiré du début du message. */
async function snippetOf(source?: Buffer) {
  if (!source?.length) return "";
  try {
    const parsed = await simpleParser(source);
    return (parsed.text || htmlToText(String(parsed.html || "")) || "").replace(/\s+/g, " ").trim().slice(0, 200);
  } catch {
    return "";
  }
}

type Structure = {
  type?: string;
  size?: number;
  disposition?: string;
  dispositionParameters?: Record<string, string>;
  parameters?: Record<string, string>;
  childNodes?: Structure[];
};

/** Les pièces jointes d'après la structure du message, sans le télécharger. */
function attachmentsOf(node?: Structure, found: RelaisMessageFile[] = []) {
  if (!node) return found;
  if (node.childNodes?.length) {
    for (const child of node.childNodes) attachmentsOf(child, found);
    return found;
  }
  const filename = node.dispositionParameters?.filename || node.parameters?.name;
  const isText = /^text\//i.test(node.type ?? "");
  if (node.disposition === "attachment" || (filename && !isText && node.disposition !== "inline")) {
    found.push({ filename: filename || "pièce jointe", size: node.size ?? 0, contentType: node.type });
  }
  return found;
}

/**
 * Relève une boîte : les dossiers, puis les derniers messages de celui qu'on
 * regarde. Rapide : on ne descend que les en-têtes et le début de chaque
 * nouveau message (le corps complet vient à l'ouverture, cf. fetchBody), et les
 * messages déjà connus (`known`) ne sont pas relus — seuls leurs drapeaux.
 */
export async function syncAccount(
  account: RelaisAccount,
  options: { folder?: string; limit?: number; known?: RelaisMessage[]; uidValidity?: string } = {},
): Promise<SyncResult> {
  const limit = options.limit ?? 120;
  let client: ImapFlow | null = null;
  const messages: RelaisMessage[] = [];
  let folders: RelaisFolder[] = [];
  let uidValidity: string | undefined;

  try {
    client = imapOf(account);
    await client.connect();
    const boxes = await client.list();
    folders = boxes
      .map((box) => ({ path: box.path, name: box.name || box.path, role: roleOf(box) }))
      .sort((a, b) => Number(b.role === "inbox") - Number(a.role === "inbox") || a.name.localeCompare(b.name));

    const wanted = options.folder || folders.find((folder) => folder.role === "inbox")?.path || "INBOX";
    const lock = await client.getMailboxLock(wanted);
    try {
      const mailbox = client.mailbox;
      const exists = mailbox && typeof mailbox === "object" ? mailbox.exists : 0;
      uidValidity = mailbox && typeof mailbox === "object" ? String(mailbox.uidValidity ?? "") : undefined;
      const known = new Map<number, RelaisMessage>();
      if (options.known && uidValidity && options.uidValidity === uidValidity) {
        for (const message of options.known) known.set(message.uid, message);
      }

      if (exists) {
        // 1. Les drapeaux des derniers messages : une ligne par message, très léger.
        const first = Math.max(1, exists - limit + 1);
        const fresh: number[] = [];
        for await (const item of client.fetch(`${first}:*`, { uid: true, flags: true }, { uid: false })) {
          const flags: Set<string> = item.flags ?? new Set<string>();
          const old = known.get(item.uid);
          if (old) {
            messages.push({ ...old, seen: flags.has("\\Seen"), flagged: flags.has("\\Flagged"), answered: flags.has("\\Answered") });
          } else {
            fresh.push(item.uid);
          }
        }

        // 2. Les nouveaux seulement : en-tête, structure et début du message.
        if (fresh.length) {
          for await (const item of client.fetch(
            fresh.join(","),
            { uid: true, flags: true, envelope: true, internalDate: true, bodyStructure: true, source: { start: 0, maxLength: 16_384 } },
            { uid: true },
          )) {
            const envelope = item.envelope;
            const from = envelope?.from?.[0];
            const flags: Set<string> = item.flags ?? new Set<string>();
            messages.push({
              id: `${account.id}:${wanted}:${item.uid}`,
              accountId: account.id,
              folder: wanted,
              uid: item.uid,
              messageId: envelope?.messageId ?? undefined,
              fromName: from?.name || undefined,
              fromEmail: from?.address?.toLowerCase() || undefined,
              to: (envelope?.to ?? []).map((entry) => entry.address ?? "").filter(Boolean),
              subject: envelope?.subject || "(sans objet)",
              snippet: await snippetOf(item.source as Buffer | undefined),
              attachments: attachmentsOf(item.bodyStructure as Structure | undefined),
              date: new Date(envelope?.date ?? item.internalDate ?? Date.now()).toISOString(),
              seen: flags.has("\\Seen"),
              flagged: flags.has("\\Flagged"),
              answered: flags.has("\\Answered"),
            });
          }
        }
      }
    } finally {
      lock.release();
    }

    messages.sort((a, b) => b.date.localeCompare(a.date));
    return { folders, messages, uidValidity };
  } catch (error) {
    return { folders, messages, uidValidity, error: humanError(error) };
  } finally {
    await client?.logout().catch(() => client?.close());
  }
}

/** Le corps complet d'un message, lu quand on l'ouvre. */
export async function fetchBody(account: RelaisAccount, folder: string, uid: number) {
  try {
    return await withImap(account, async (client) => {
      const lock = await client.getMailboxLock(folder);
      try {
        const item = await client.fetchOne(String(uid), { uid: true, source: true }, { uid: true });
        if (!item || !item.source) return { ok: false as const, error: "Message introuvable sur le serveur." };
        const parsed = await simpleParser(item.source as Buffer);
        return {
          ok: true as const,
          bodyHtml: typeof parsed.html === "string" ? parsed.html : undefined,
          bodyText: parsed.text ?? undefined,
          attachments: filesOfParsed(parsed.attachments),
        };
      } finally {
        lock.release();
      }
    });
  } catch (error) {
    return { ok: false as const, error: humanError(error) };
  }
}

type Body = { bodyHtml?: string; bodyText?: string; attachments: RelaisMessageFile[] };

type ParsedFile = { filename?: string; size: number; contentType: string; contentId?: string; cid?: string; related?: boolean; contentDisposition?: string; content: Buffer };

function nameOf(file: Pick<ParsedFile, "filename" | "contentType">, index: number) {
  if (file.filename) return file.filename;
  const ext = (file.contentType.split("/")[1] || "bin").replace(/[^a-z0-9]/gi, "").slice(0, 8);
  return `piece-jointe-${index + 1}.${ext}`;
}

/** Les pièces jointes telles que mailparser les a lues, avec de quoi les relire. */
function filesOfParsed(files?: ParsedFile[]): RelaisMessageFile[] {
  return (files ?? []).map((file, index) => {
    const cid = (file.cid || file.contentId || "").replace(/^<|>$/g, "") || undefined;
    return {
      filename: nameOf(file, index),
      size: file.size,
      contentType: file.contentType,
      index,
      cid,
      // Une image collée dans le corps (logo de signature) : affichée dans le mail, pas en pièce jointe.
      inline: Boolean(cid && file.related && /^image\//i.test(file.contentType) && file.contentDisposition !== "attachment"),
    };
  });
}

/**
 * Une pièce jointe d'un message, relue sur le serveur IMAP : par sa place,
 * contrôlée par son nom (le message a pu être relu entre-temps).
 */
export async function fetchAttachment(account: RelaisAccount, folder: string, uid: number, index: number, filename?: string) {
  try {
    return await withImap(account, async (client) => {
      const lock = await client.getMailboxLock(folder);
      try {
        const item = await client.fetchOne(String(uid), { uid: true, source: true }, { uid: true });
        if (!item || !item.source) return { ok: false as const, error: "Message introuvable sur le serveur." };
        const parsed = await simpleParser(item.source as Buffer);
        const files = (parsed.attachments ?? []) as ParsedFile[];
        let at = Number.isInteger(index) && index >= 0 && index < files.length ? index : -1;
        if (filename && (at < 0 || nameOf(files[at], at) !== filename)) {
          const byName = files.findIndex((file, i) => nameOf(file, i) === filename);
          if (byName >= 0) at = byName;
        }
        if (at < 0) return { ok: false as const, error: "Pièce jointe introuvable dans ce message." };
        const file = files[at];
        return { ok: true as const, filename: nameOf(file, at), contentType: file.contentType || "application/octet-stream", content: file.content };
      } finally {
        lock.release();
      }
    });
  } catch (error) {
    return { ok: false as const, error: humanError(error) };
  }
}

/**
 * Les corps de plusieurs messages en une seule connexion : on les lit à
 * l'avance, pour qu'ouvrir un mail soit instantané. Les très gros (pièces
 * jointes lourdes) restent pour l'ouverture.
 */
export async function fetchBodies(account: RelaisAccount, folder: string, uids: number[]) {
  const found = new Map<number, Body>();
  if (!uids.length) return found;
  let client: ImapFlow | null = null;
  try {
    client = imapOf(account);
    await client.connect();
    const lock = await client.getMailboxLock(folder);
    try {
      const small: number[] = [];
      for await (const item of client.fetch(uids.join(","), { uid: true, size: true }, { uid: true })) {
        if ((item.size ?? 0) <= 3_000_000) small.push(item.uid);
      }
      if (small.length) {
        for await (const item of client.fetch(small.join(","), { uid: true, source: true }, { uid: true })) {
          if (!item.source) continue;
          const parsed = await simpleParser(item.source as Buffer);
          found.set(item.uid, {
            bodyHtml: typeof parsed.html === "string" ? parsed.html : undefined,
            bodyText: parsed.text ?? "",
            attachments: filesOfParsed(parsed.attachments),
          });
        }
      }
    } finally {
      lock.release();
    }
  } catch {
    // Lecture d'avance seulement : l'ouverture du message réessaiera.
  } finally {
    await client?.logout().catch(() => client?.close());
  }
  return found;
}

/**
 * Une connexion qui reste ouverte sur la boîte de réception (IMAP IDLE) : le
 * serveur prévient dès qu'un mail arrive ou qu'un drapeau change, sans
 * attendre la relève suivante. Se reconnecte seule ; renvoie de quoi l'arrêter.
 */
export function watchInbox(account: RelaisAccount, onChange: () => void) {
  let stopped = false;
  let client: ImapFlow | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let delay = 5_000;

  const again = () => {
    if (stopped || timer) return;
    timer = setTimeout(() => {
      timer = null;
      void start();
    }, delay);
    delay = Math.min(delay * 2, 5 * 60_000);
  };

  const start = async () => {
    if (stopped) return;
    const current = imapOf(account, { socketTimeout: 30 * 60_000, maxIdleTime: 4 * 60_000 });
    client = current;
    current.on("exists", onChange);
    current.on("expunge", onChange);
    current.on("flags", onChange);
    current.on("error", () => undefined);
    current.on("close", again);
    try {
      await current.connect();
      await current.mailboxOpen("INBOX");
      delay = 5_000;
    } catch {
      current.close();
      again();
    }
  };

  void start();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    void client?.logout().catch(() => client?.close());
  };
}

/** Pose ou retire un drapeau sur le serveur (lu, suivi). */
export async function setFlag(account: RelaisAccount, folder: string, uid: number, flag: "\\Seen" | "\\Flagged", value: boolean) {
  try {
    return await withImap(account, async (client) => {
      const lock = await client.getMailboxLock(folder);
      try {
        const target = { uid: String(uid) };
        if (value) await client.messageFlagsAdd(target, [flag], { uid: true });
        else await client.messageFlagsRemove(target, [flag], { uid: true });
      } finally {
        lock.release();
      }
      return { ok: true as const };
    });
  } catch (error) {
    return { ok: false as const, error: humanError(error) };
  }
}

/** Met un message à la corbeille de la boîte. */
export async function deleteMessage(account: RelaisAccount, folder: string, uid: number) {
  try {
    return await withImap(account, async (client) => {
      const lock = await client.getMailboxLock(folder);
      try {
        await client.messageDelete({ uid: String(uid) }, { uid: true });
      } finally {
        lock.release();
      }
      return { ok: true as const };
    });
  } catch (error) {
    return { ok: false as const, error: humanError(error) };
  }
}

function filesOf(attachments: RelaisAttachment[]) {
  return attachments
    .map((file) => ({ filename: file.filename, full: path.join(RELAIS_FILES, file.stored), contentType: file.contentType }))
    .filter((file) => existsSync(file.full))
    .map((file) => ({ filename: file.filename, path: file.full, contentType: file.contentType }));
}

export type SendInput = {
  to: string;
  subject: string;
  html: string;
  attachments?: RelaisAttachment[];
  inReplyTo?: string | null;
  references?: string | null;
};

/**
 * Envoie un mail depuis la boîte, puis en pose une copie dans ses « Envoyés ».
 *
 * Le SMTP ne laisse aucune trace côté boîte (c'est ce qui manquait aux messages
 * auto du closer) : on recompose le message et on l'ajoute en IMAP. Gmail le
 * fait tout seul, on ne double pas.
 */
export async function sendMail(account: RelaisAccount, input: SendInput) {
  const messageId = `<${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}@${account.address.split("@")[1]}>`;
  const payload = {
    from: { name: account.fromName || account.name, address: account.address },
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: htmlToText(input.html),
    attachments: filesOf(input.attachments ?? []),
    inReplyTo: input.inReplyTo || undefined,
    references: input.references || undefined,
    messageId,
  };

  const transport = smtpOf(account);
  try {
    // Filet ultime : un envoi ne bloque jamais la file plus de 2 minutes.
    await withTimeout(transport.sendMail(payload), 120_000, "délai dépassé : le serveur d'envoi n'a pas répondu en 2 minutes.");
  } finally {
    transport.close();
  }
  if (!/gmail|googlemail/i.test(account.smtpHost)) void copyToSent(account, payload);
  return { messageId };
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

async function copyToSent(account: RelaisAccount, payload: ConstructorParameters<typeof MailComposer>[0]) {
  let client: ImapFlow | null = null;
  try {
    const raw = await new MailComposer(payload).compile().build();
    client = imapOf(account);
    await client.connect();
    const boxes = await client.list();
    const sent = boxes.find((box) => roleOf(box) === "sent")?.path ?? "Sent";
    await client.append(sent, raw, ["\\Seen"]);
  } catch (error) {
    // Une copie ratée ne doit jamais faire échouer un envoi parti.
    console.error("[relais] copie dans Envoyés impossible", error instanceof Error ? error.message : error);
  } finally {
    await client?.logout().catch(() => client?.close());
  }
}
