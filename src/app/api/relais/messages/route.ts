import { NextResponse } from "next/server";
import { cachedMessage, dropCached, patchCached, readFolder } from "@/lib/relais/inbox";
import { deleteMessage, sendMail, setFlag, humanError } from "@/lib/relais/mail";
import { getAccount, listAccounts } from "@/lib/relais/store";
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
    const message = cachedMessage(account.id, messageId);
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

  return NextResponse.json({
    accountId: account.id,
    folder: result.folder,
    folders: result.folders,
    error: result.error ?? null,
    // La liste n'a pas besoin du corps des mails : on l'allège.
    messages: messages.map(({ bodyHtml: _html, bodyText: _text, ...rest }) => {
      void _html;
      void _text;
      return rest;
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
    };

    const account = body.accountId ? await getAccount(body.accountId) : null;
    if (!account) return NextResponse.json({ error: "Choisis la boîte d'envoi." }, { status: 400 });
    const to = String(body.to ?? "").trim();
    if (!to) return NextResponse.json({ error: "Destinataire manquant." }, { status: 400 });

    const source = body.replyToId ? cachedMessage(account.id, body.replyToId) : null;
    await sendMail(account, {
      to,
      subject: String(body.subject ?? "").trim() || "(sans objet)",
      html: String(body.html ?? "") + (account.signature ?? ""),
      attachments: body.attachments ?? [],
      inReplyTo: source?.messageId ?? null,
      references: source?.messageId ?? null,
    });

    if (source && !source.seen) {
      await setFlag(account, source.folder, source.uid, "\\Seen", true);
      patchCached(account.id, source.id, { seen: true, answered: true });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: `Envoi impossible — ${humanError(error)}` }, { status: 502 });
  }
}
