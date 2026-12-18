import { humanError, sendMail } from "@/lib/relais/mail";
import {
  activeRecipients,
  getAccount,
  listCampaigns,
  saveCampaign,
  sentSince,
  sentToday,
  settingsFor,
  uid,
} from "@/lib/relais/store";
import type { RelaisAccount, RelaisCampaign, RelaisRecipient } from "@/lib/relais/types";

/**
 * Le moteur d'envoi.
 *
 * Une file par boîte, un mail à la fois, avec une attente tirée au hasard
 * entre le délai mini et le délai maxi : c'est ce qui évite de ressembler à
 * un robot. Les files tournent en parallèle, chacune à son rythme.
 *
 * Tout l'état est dans le fichier du store : un redémarrage du serveur en
 * plein envoi ne perd rien, la boucle reprend au premier destinataire encore
 * en attente. Le quota du jour atteint, la file attend vingt minutes et
 * repart toute seule au lieu de tomber en erreur.
 */

/** Remplace les variables du message pour un destinataire. */
export function fill(template: string, recipient: Pick<RelaisRecipient, "email" | "name" | "company">, account: RelaisAccount) {
  const full = (recipient.name ?? "").trim();
  const firstName = full ? full.split(/\s+/)[0] : (recipient.email.split("@")[0] || "").replace(/[._-]+/g, " ");
  const lastName = full.split(/\s+/).slice(1).join(" ");
  return template
    .replace(/\{\{\s*prenom\s*\}\}/gi, firstName)
    .replace(/\{\{\s*nom_complet\s*\}\}/gi, full || firstName)
    .replace(/\{\{\s*nom\s*\}\}/gi, lastName || firstName)
    .replace(/\{\{\s*email\s*\}\}/gi, recipient.email)
    .replace(/\{\{\s*entreprise\s*\}\}/gi, recipient.company ?? "")
    .replace(/\{\{\s*expediteur\s*\}\}/gi, account.fromName || account.name)
    .replace(/\{\{\s*boite\s*\}\}/gi, account.address);
}

export { estimateMinutes } from "@/lib/relais/types";

/** « 14:05 », heure de Paris. */
function clock(at: Date) {
  return at.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
}

function randomDelay(min: number, max: number) {
  const low = Math.max(1, Math.min(min, max));
  const high = Math.max(low, max);
  return Math.round(low + Math.random() * (high - low));
}

export type StartInput = {
  accountId: string;
  subject: string;
  bodyHtml: string;
  attachments?: RelaisCampaign["attachments"];
  recipientIds?: string[];
};

/** Prépare la file d'une boîte et la lance. */
export async function startCampaign(input: StartInput): Promise<{ ok: boolean; campaign?: RelaisCampaign; error?: string }> {
  const account = await getAccount(input.accountId);
  if (!account) return { ok: false, error: "Boîte introuvable." };
  if (!account.active) return { ok: false, error: `${account.name} est en pause.` };

  const running = (await listCampaigns()).find(
    (campaign) => campaign.accountId === account.id && (campaign.status === "en_cours" || campaign.status === "en_pause"),
  );
  if (running) return { ok: false, error: `${account.name} a déjà un envoi en cours.` };

  let targets = await activeRecipients();
  if (input.recipientIds?.length) {
    const wanted = new Set(input.recipientIds);
    targets = targets.filter((recipient) => wanted.has(recipient.id));
  }
  if (!targets.length) return { ok: false, error: "Aucun destinataire actif." };

  const campaign: RelaisCampaign = {
    id: uid("env"),
    accountId: account.id,
    subject: input.subject,
    bodyHtml: input.bodyHtml,
    attachments: input.attachments ?? [],
    status: "en_cours",
    sends: targets.map((recipient) => ({ recipientId: recipient.id, email: recipient.email, status: "en_attente" })),
    nextAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  const { createCampaign } = await import("@/lib/relais/store");
  await createCampaign(campaign);
  return { ok: true, campaign };
}

export function campaignCounts(campaign: RelaisCampaign) {
  let sent = 0;
  let failed = 0;
  let pending = 0;
  for (const send of campaign.sends) {
    if (send.status === "envoye") sent += 1;
    else if (send.status === "echec") failed += 1;
    else if (send.status === "en_attente") pending += 1;
  }
  return { sent, failed, pending, total: campaign.sends.length };
}

let working = false;
let workingSince = 0;

/** Un tour de boucle : au plus un mail par file due. */
async function tick() {
  // Un tour coincé (connexion qui ne répond plus) ne doit jamais geler les envois :
  // au-delà de 5 minutes, on repart.
  if (working && Date.now() - workingSince < 5 * 60_000) return;
  if (working) console.error("[relais] tour d'envoi bloqué depuis plus de 5 min, on repart");
  working = true;
  workingSince = Date.now();
  try {
    const now = Date.now();
    for (const campaign of await listCampaigns()) {
      if (campaign.status !== "en_cours") continue;
      if (campaign.nextAt && new Date(campaign.nextAt).getTime() > now) continue;

      const account = await getAccount(campaign.accountId);
      if (!account) {
        campaign.status = "erreur";
        campaign.lastError = "Boîte supprimée.";
        await saveCampaign(campaign);
        continue;
      }

      // Plus rien en file : l'envoi est fini tout de suite, sans attendre une
      // fenêtre de quota qui n'a plus rien à envoyer.
      const next = campaign.sends.find((send) => send.status === "en_attente");
      if (!next) {
        campaign.status = "termine";
        campaign.finishedAt = new Date().toISOString();
        campaign.nextAt = null;
        campaign.waitNote = null;
        await saveCampaign(campaign);
        continue;
      }

      const settings = await settingsFor(account);
      if ((await sentToday(account.id)) >= settings.dailyCap) {
        const resume = new Date(now + 20 * 60_000);
        campaign.nextAt = resume.toISOString();
        campaign.waitNote = `Quota du jour atteint (${settings.dailyCap}). Suite automatique, rien à faire.`;
        await saveCampaign(campaign);
        continue;
      }

      // Au plus `hourlyCap` mails sur 60 minutes glissantes : passé ce nombre, la file
      // dort jusqu'à ce que le plus ancien de l'heure sorte de la fenêtre, puis repart seule.
      const lastHour = await sentSince(account.id, now - 60 * 60_000);
      if (lastHour.length >= settings.hourlyCap) {
        const oldest = lastHour[lastHour.length - settings.hourlyCap];
        const resume = new Date(oldest + 60 * 60_000 + 30_000);
        campaign.nextAt = resume.toISOString();
        campaign.waitNote = `${settings.hourlyCap} mails envoyés dans l'heure (limite de la boîte). Suite automatique à ${clock(resume)}, heure de Paris : rien à faire, la page peut être fermée.`;
        await saveCampaign(campaign);
        continue;
      }

      const { listRecipients } = await import("@/lib/relais/store");
      const recipient = (await listRecipients()).find((item) => item.id === next.recipientId) ?? {
        email: next.email,
        name: undefined,
        company: undefined,
      };

      try {
        await sendMail(account, {
          to: next.email,
          subject: fill(campaign.subject, recipient, account),
          html: fill(campaign.bodyHtml, recipient, account) + (account.signature ?? ""),
          attachments: campaign.attachments,
        });
        next.status = "envoye";
        next.sentAt = new Date().toISOString();
        campaign.lastError = null;
        campaign.waitNote = null;
        const { logSent } = await import("@/lib/relais/store");
        await logSent(account.id, [next.email]);
      } catch (error) {
        const message = humanError(error);
        // Plafond horaire du serveur (Private Email : ~20 mails par heure et par boîte) :
        // le mail n'est pas raté, on le garde en file et la boîte reprend seule plus tard.
        if (isRateLimited(error)) {
          const resume = new Date(Date.now() + 30 * 60_000);
          campaign.nextAt = resume.toISOString();
          campaign.waitNote = `Le serveur de la boîte demande de ralentir. Suite automatique à ${clock(resume)}, heure de Paris : rien à faire.`;
          await saveCampaign(campaign);
          continue;
        }
        next.status = "echec";
        next.error = message;
        campaign.lastError = message;
        // Identifiants refusés : inutile de marteler le serveur avec toute la liste.
        if (/identifiants refusés/.test(message)) {
          campaign.status = "erreur";
          const { updateAccount } = await import("@/lib/relais/store");
          await updateAccount(account.id, { status: "erreur", lastError: message });
          await saveCampaign(campaign);
          continue;
        }
      }

      campaign.nextAt = new Date(Date.now() + randomDelay(settings.delayMin, settings.delayMax) * 1000).toISOString();
      await saveCampaign(campaign);
    }
  } catch (error) {
    console.error("[relais] tour d'envoi", error instanceof Error ? error.message : error);
  } finally {
    working = false;
  }
}

type SchedulerState = { send?: ReturnType<typeof setInterval>; sync?: ReturnType<typeof setInterval> };
const state = ((globalThis as typeof globalThis & { __msgateRelaisTimers?: SchedulerState }).__msgateRelaisTimers ??= {});

/**
 * Lancé au démarrage du serveur (src/instrumentation.ts).
 *
 * Comme les messages auto du closer : une seule boucle par process, pas de
 * tour en développement sauf `RELAIS_TICK=1`, et `RELAIS_TICK=0` l'éteint
 * partout. La relève IMAP est séparée : elle est lente, elle ne doit pas
 * retarder un envoi.
 */
export function startRelais() {
  if (process.env.RELAIS_TICK === "0") return;
  if (process.env.NODE_ENV !== "production" && process.env.RELAIS_TICK !== "1") return;

  if (!state.send) {
    state.send = setInterval(() => void tick(), 5_000);
    setTimeout(() => void tick(), 15_000);
  }

  if (!state.sync) {
    const loop = async () => {
      const { syncAllAccounts, syncWatchers } = await import("@/lib/relais/inbox");
      await syncAllAccounts().catch(() => undefined);
      // Chaque boîte garde aussi une connexion ouverte : un mail reçu arrive à l'écran en quelques secondes.
      await syncWatchers().catch(() => undefined);
    };
    // Filet de sécurité toutes les 30 s ; l'essentiel arrive par la connexion permanente.
    state.sync = setInterval(() => void loop(), 30_000);
    setTimeout(() => void loop(), 5_000);
  }
}

/** Refus temporaire pour cadence (« too many messages », 421, 4.7.x, 451) : à réessayer plus tard. */
function isRateLimited(error: unknown) {
  const raw = String(
    (error as { response?: string; message?: string })?.response ?? (error as { message?: string })?.message ?? error,
  );
  return /too many (messages|mails|recipients)|rate limit|sending limit|try again later|\b421\b|\b451\b|4\.7\.\d/i.test(raw);
}
