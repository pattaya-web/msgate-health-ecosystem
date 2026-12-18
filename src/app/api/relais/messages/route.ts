import { NextResponse } from "next/server";
import { cachedMessage, dropCached, isRefreshing, openMessage, patchCached, readFolder, syncedAt, unreadOf } from "@/lib/relais/inbox";
import { deleteMessage, sendMail, setFlag, humanError } from "@/lib/relais/mail";
import { contactStats, getAccount, listAccounts, listOutbox, logManualSend, logSent, queueOutbox, settingsFor } from "@/lib/relais/store";
import { isRateLimited, nextFreeSlot, parisClock } from "@/lib/relais/sender";
import type { RelaisAttachment } from "@/lib/relais/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** La liste d'un dossier, ou le contenu d'un message précis. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const accountId = url.searchParams.get("account") ?? "";
  const messageId = url.searchParams.get("id");

  const accounts = await listAccounts();
  if (!accounts.length) return NextResponse.json({ accounts: [], folders: [], messages: [] });
  const account = accounts.find((item) => item.id === accountId) ?? accounts[0];

  if (messageId) {
    const message = await openMessage(account.id, messageId);
    if (!message) return NextResponse.json({ error: "Message introuvable — relève la boîte." }, { status: 404 });
    return NextResponse.json({ message });
  }

  const folder = url.searchParams.get("folder") ?? undefined;
  const result = await readFolder(account.id, folder, { force: url.searchParams.get("force") === "1" });

  const search = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const unreadOnly = url.searchParams.get("unread") === "1";
  let messages = result.messages;
  if (search) {
    messages = messages.filter((message) =>
      [message.subject, message.fromEmail, message.fromName, message.snippet].some((field) => (field ?? "").toLowerCase().includes(search)),
    );
  }
  if (unreadOnly) messages = messages.filter((message) => !message.seen);

  const stats = await contactStats(account.id);
  const inInbox = result.folders.find((item) => item.path === result.folder)?.role === "inbox";

  return NextResponse.json({
    accountId: account.id,
    folder: result.folder,
    folders: result.folders,
    error: result.error ?? null,
    refreshing: isRefreshing(account.id, result.folder ?? ""),
    syncedAt: syncedAt(account.id, result.folder ?? ""),
    // Les compteurs au-dessus de la boîte : non lus, envoyés, en attente de réponse, ont répondu.
    counts: { unread: unreadOf(account.id), sent: stats.sent, awaiting: stats.awaiting, replied: stats.replied },
    // Les mails écrits à la main gardés pour cadence : ils partent seuls.
    outbox: (await listOutbox(account.id)).map((item) => ({ id: item.id, to: item.to, subject: item.subject, nextAt: item.nextAt, status: item.status, lastError: item.lastError ?? null })),
    // La liste n'a pas besoin du corps des mails : on l'allège.
    messages: messages.map(({ bodyHtml: _html, bodyText: _text, ...rest }) => {
      void _html;
      void _text;
      const fromContact = Boolean(rest.fromEmail && stats.contacted.has(rest.fromEmail.trim().toLowerCase()));
      // « Nouvel e-mail à répondre » : dans la boîte de réception, pas encore répondu, et nouveau ou venu de quelqu'un qu'on a contacté.
      return { ...rest, fromContact, toAnswer: inInbox && !rest.answered && (!rest.seen || fromContact) };
    }),
  });
}

/** Marquer lu / non lu / suivi. */
export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { accountId?: string; id?: string; seen?: boolean; flagged?: boolean };
  const account = body.accountId ? await getAccount(body.accountId) : null;
  const message = account && body.id ? cachedMessage(account.id, body.id) : null;
  if (!account || !message) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });

  if (body.seen !== undefined) {
    const result = await setFlag(account, message.folder, message.uid, "\\Seen", body.seen);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
    patchCached(account.id, message.id, { seen: body.seen });
  }
  if (body.flagged !== undefined) {
    const result = await setFlag(account, message.folder, message.uid, "\\Flagged", body.flagged);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
    patchCached(account.id, message.id, { flagged: body.flagged });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { accountId?: string; id?: string };
  const account = body.accountId ? await getAccount(body.accountId) : null;
  const message = account && body.id ? cachedMessage(account.id, body.id) : null;
  if (!account || !message) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });

  const result = await deleteMessage(account, message.folder, message.uid);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  dropCached(account.id, message.id);
  return NextResponse.json({ ok: true });
}

/** Écrire un mail, ou répondre à celui qui est ouvert. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      accountId?: string;
      to?: string;
      subject?: string;
      html?: string;
      attachments?: RelaisAttachment[];
      replyToId?: string;
      /** Réponse : cite le message d'origine sous le texte. */
      quote?: boolean;
    };

    const account = body.accountId ? await getAccount(body.accountId) : null;
    if (!account) return NextResponse.json({ error: "Choisis la boîte d'envoi." }, { status: 400 });
    const to = String(body.to ?? "").trim();
    if (!to) return NextResponse.json({ error: "Destinataire manquant." }, { status: 400 });

    const source = body.replyToId ? await openMessage(account.id, body.replyToId) : null;
    const mail = {
      to,
      subject: String(body.subject ?? "").trim() || "(sans objet)",
      html: String(body.html ?? "") + (account.signature ?? "") + (source && body.quote ? quoteOf(source) : ""),
      attachments: body.attachments ?? [],
      inReplyTo: source?.messageId ?? null,
      references: source?.messageId ?? null,
    };

    // Plafond horaire de la boîte (Private Email en essai : 20 mails par heure) :
    // le mail n'est pas perdu, il est gardé et part tout seul au premier créneau libre.
    const queue = async (at: Date) => {
      await queueOutbox({ accountId: account.id, ...mail, nextAt: at.toISOString() });
      if (source) {
        if (!source.seen) await setFlag(account, source.folder, source.uid, "\\Seen", true);
        patchCached(account.id, source.id, { seen: true, answered: true });
      }
      return NextResponse.json({
        ok: true,
        queued: true,
        note: `Limite d'envoi de la boîte atteinte pour l'heure : ton message est gardé et partira tout seul vers ${parisClock(at)}. Rien à refaire.`,
      });
    };

    const settings = await settingsFor(account);
    const slot = await nextFreeSlot(account.id, settings.hourlyCap);
    if (slot) return await queue(slot);

    try {
      await sendMail(account, mail);
    } catch (error) {
      if (isRateLimited(error)) return await queue(new Date(Date.now() + 10 * 60_000));
      throw error;
    }
    await logManualSend(account.id);

    if (source) {
      if (!source.seen) await setFlag(account, source.folder, source.uid, "\\Seen", true);
      patchCached(account.id, source.id, { seen: true, answered: true });
    } else {
      // Un mail écrit à la main compte dans « Envoyés » et « En attente de réponse ».
      await logSent(account.id, to.split(/[,;\s]+/).filter((item) => item.includes("@")));
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: `Envoi impossible — ${humanError(error)}` }, { status: 502 });
  }
}

/** Le message d'origine cité sous la réponse, comme dans une vraie boîte mail. */
function quoteOf(source: { fromName?: string; fromEmail?: string; date: string; bodyHtml?: string; bodyText?: string }) {
  const who = source.fromName ? `${source.fromName} &lt;${source.fromEmail ?? ""}&gt;` : (source.fromEmail ?? "");
  const when = new Date(source.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  const body = source.bodyHtml || `<pre style="white-space:pre-wrap;font-family:inherit">${(source.bodyText ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>`;
  return `<br><div>Le ${when}, ${who} a écrit :</div><blockquote style="margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex">${body}</blockquote>`;
}
