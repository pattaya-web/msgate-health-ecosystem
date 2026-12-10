/**
 * Messages automatiques aux prospects d'IBOState (demande de Mady, 10/12/2026).
 *
 * Mail (boîte commune de Kelly, Private Email) + SMS (Twilio, quand il est
 * réglé), envoyés tout seuls par le serveur :
 *   - confirm : le call vient d'être posé — par le prospect sur ibostate.com ou
 *               par la closeuse à la main depuis la fiche du lead — avec le lien
 *               Zoom, « Ajouter à Google Agenda » et l'invitation .ics ;
 *   - r120    : 2 h avant le call (lien Zoom + agenda) ;
 *   - start   : à l'heure du call, « je vous attends sur le Zoom ».
 *
 * Trois messages au total, pas un de plus (demande de Mady, 10/12/2026) : plus de
 * rappel 3 h, plus de rappel 1 h, plus de mail après le call (ni Show up ni No show).
 *
 * Et pour un lead qualifié qui n'a pas réservé de call 10 min après sa
 * candidature : un mail (+ SMS) « choisis ton créneau » avec le lien de
 * réservation, une seule fois par lead (lead.autoSent.nobook), en plus de
 * l'appel de Kelly (demande de Mady, 10/12/2026).
 *
 * Kelly, elle, reçoit ses rappels Telegram 2 h, 30 min avant et à l'heure (IBOState).
 *
 * Chaque message n'est envoyé qu'une fois par call (call.autoSent) ; un call
 * déplacé repart à zéro, un call annulé ou supprimé ne reçoit plus rien.
 */

import { ImapFlow } from "imapflow";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { callLink, leadFor, readClosers, updateClosers, type CloserCall, type CloserLead, type CloserStore } from "@/lib/closer/store";

export type AutoKind = "confirm" | "r120" | "start";
/** Message envoyé à un lead (pas à un call). */
export type LeadKind = "nobook";

export const AUTO_LABEL: Record<AutoKind, string> = {
  confirm: "Confirmation de réservation (lien Zoom + agenda)",
  r120: "Rappel 2 h avant (lien Zoom + agenda)",
  start: "C'est l'heure : rejoindre le Zoom",
};
export const NOBOOK_LABEL = "Qualifié sans call : lien pour réserver";

export type AutoSettings = {
  email: boolean;
  sms: boolean;
  twilio?: { sid: string; token: string; from: string };
  /** Pseudo Telegram de la closeuse, tagué dans les rappels du groupe « Call Booked ». */
  telegramMention: string;
  /** Les calls réservés avant cette date ne reçoivent pas de confirmation (pas de rafale au lancement). */
  since: string;
};

export type AutoLogEntry = { at: string; callId: string; name: string; kind: AutoKind | LeadKind | "test"; email: string; sms: string };

const KELLY_WHATSAPP = "+1 (580) 208-1986";
const BOOKING_URL = "https://www.ibostate.com/call/";
const SIGNATURE = ["Kelly", "Admissions Manager, IBO Partnership Program"];

export function autoSettings(store: CloserStore): AutoSettings {
  return {
    email: store.auto?.email ?? true,
    sms: store.auto?.sms ?? true,
    telegramMention: store.auto?.telegramMention ?? "",
    since: store.auto?.since ?? "",
    twilio: store.auto?.twilio,
  };
}

/* ---------- Canaux ---------- */

/** Le compte Twilio : celui collé dans le CRM, sinon les variables d'environnement. */
function twilioOf(settings?: Pick<AutoSettings, "twilio">) {
  const saved = settings?.twilio;
  if (saved?.sid && saved.token && saved.from) return { sid: saved.sid, token: saved.token, from: saved.from, service: "" };
  return {
    sid: process.env.TWILIO_ACCOUNT_SID || "",
    token: process.env.TWILIO_AUTH_TOKEN || "",
    from: process.env.TWILIO_FROM || "",
    service: process.env.TWILIO_MESSAGING_SERVICE_SID || "",
  };
}

export function smsReady(settings?: Pick<AutoSettings, "twilio">) {
  const t = twilioOf(settings);
  return Boolean(t.sid && t.token && (t.from || t.service));
}

/** Numéro au format international : un numéro américain à 10 chiffres prend +1. */
export function e164(phone: string) {
  const raw = phone.trim();
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") && digits.length >= 8) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return digits.length >= 8 ? `+${digits}` : "";
}

async function sendSms(settings: AutoSettings, to: string, text: string): Promise<string> {
  if (!smsReady(settings)) return "SMS non réglé";
  const number = e164(to);
  if (!number) return "numéro illisible";
  const t = twilioOf(settings);
  const sid = t.sid;
  const form = new URLSearchParams({ To: number, Body: text });
  if (t.from) form.set("From", e164(t.from) || t.from);
  else form.set("MessagingServiceSid", t.service);
  try {
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${t.token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return "ok";
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    return `refusé : ${String(body.message ?? response.status).slice(0, 120)}`;
  } catch (error) {
    return `erreur : ${error instanceof Error ? error.message : "réseau"}`;
  }
}

type Invite = { filename: string; content: string };

async function sendEmail(store: CloserStore, to: string, subject: string, text: string, invite?: Invite): Promise<string> {
  const box = store.mail;
  if (!box?.address || !box.password) return "boîte mail non réglée";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) return "adresse illisible";
  try {
    const transport = nodemailer.createTransport({
      host: process.env.CLOSER_SMTP_HOST || "mail.privateemail.com",
      port: Number(process.env.CLOSER_SMTP_PORT || 465),
      secure: Number(process.env.CLOSER_SMTP_PORT || 465) === 465,
      auth: { user: box.address, pass: box.password },
      connectionTimeout: 15_000,
    });
    const mail = {
      from: { name: "Kelly | IBO Partnership Program", address: box.address },
      to: to.trim(),
      subject,
      text,
      html: htmlOf(text),
      date: new Date(),
      ...(invite ? { icalEvent: { filename: invite.filename, method: "PUBLISH" as const, content: invite.content } } : {}),
    };
    await transport.sendMail(mail);
    await copyToSent(box.address, box.password, mail);
    return "ok";
  } catch (error) {
    return `erreur : ${error instanceof Error ? error.message.slice(0, 120) : "SMTP"}`;
  }
}

/**
 * L'envoi SMTP ne laisse aucune trace dans la boîte : on dépose une copie dans
 * « Envoyés » (IMAP) pour que Kelly voie les mails automatiques partis. Un échec
 * ici n'empêche pas l'envoi, déjà fait.
 */
async function copyToSent(user: string, pass: string, mail: ConstructorParameters<typeof MailComposer>[0]) {
  const client = new ImapFlow({
    host: process.env.CLOSER_IMAP_HOST || "mail.privateemail.com",
    port: Number(process.env.CLOSER_IMAP_PORT || 993),
    secure: true,
    auth: { user, pass },
    logger: false,
  });
  try {
    const raw = await new MailComposer(mail).compile().build();
    await client.connect();
    const boxes = await client.list();
    const sent = boxes.find((item) => item.specialUse === "\\Sent")?.path ?? boxes.find((item) => /^(inbox[./])?sent(\s|$|[-_ ]?(items|mail))/i.test(item.path))?.path ?? "Sent";
    await client.append(sent, raw, ["\\Seen"]);
  } catch (error) {
    console.error("[closer-auto] copie dans Envoyés impossible", error instanceof Error ? error.message : error);
  } finally {
    await client.logout().catch(() => undefined);
  }
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Le mail en HTML tout simple : paragraphes, liens cliquables. */
function htmlOf(text: string) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((block) =>
      escapeHtml(block)
        .replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1a73e8">$1</a>')
        .replace(/\n/g, "<br>")
    )
    .map((block) => `<p style="margin:0 0 14px">${block}</p>`)
    .join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2933;max-width:560px">${paragraphs}</div>`;
}

/* ---------- Textes (anglais : les prospects sont américains) ---------- */

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

function whenText(call: Pick<CloserCall, "startAt" | "prospectTz">) {
  const tz = call.prospectTz || "America/New_York";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(new Date(call.startAt));
  } catch {
    return new Date(call.startAt).toUTCString();
  }
}

function timeText(call: Pick<CloserCall, "startAt" | "prospectTz">) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: call.prospectTz || "America/New_York",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(new Date(call.startAt));
  } catch {
    return "";
  }
}

export type MessageCall = Pick<CloserCall, "name" | "startAt" | "prospectTz" | "durationMin"> & { link: string };

/** Le nom de la visio d'après son lien (Google Meet aujourd'hui, Zoom si le lien change). */
function videoName(link: string) {
  if (/zoom\.us\//i.test(link)) return "Zoom";
  if (/meet\.google\.com\//i.test(link)) return "Google Meet";
  return "Video call";
}

const icsDate = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const EVENT_TITLE = "Call with Kelly – IBO Partnership Program";

/** Lien « Ajouter à Google Agenda » : l'événement déjà rempli (heure, lien de la visio). */
export function googleCalendarUrl(call: MessageCall) {
  const start = Date.parse(call.startAt);
  const end = start + (call.durationMin || 15) * MIN;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: EVENT_TITLE,
    dates: `${icsDate(start)}/${icsDate(end)}`,
    details: call.link ? `Join here: ${call.link}` : "Kelly will send you the link before the call.",
    location: call.link || "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** L'invitation .ics jointe au mail de confirmation (Apple, Outlook, Gmail : « Ajouter à l'agenda »). */
export function inviteFor(call: MessageCall, organizer: string): Invite {
  const start = Date.parse(call.startAt);
  const end = start + (call.durationMin || 15) * MIN;
  const esc = (value: string) => value.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IBO Partnership Program//Call//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${start}-${call.name.replace(/\W+/g, "").slice(0, 20) || "call"}@ibostate.com`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(EVENT_TITLE)}`,
    `DESCRIPTION:${esc(call.link ? `Join here: ${call.link}` : "Kelly will send you the link before the call.")}`,
    call.link ? `LOCATION:${esc(call.link)}` : "",
    call.link ? `URL:${call.link}` : "",
    organizer ? `ORGANIZER;CN=Kelly:mailto:${organizer}` : "",
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Call with Kelly in 30 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return { filename: "call-with-kelly.ics", content: lines.join("\r\n") };
}

export function messageFor(kind: AutoKind, call: MessageCall): { subject: string; email: string; sms: string } {
  const first = firstName(call.name);
  const when = whenText(call);
  const time = timeText(call);
  const link = call.link;
  const stop = "Reply STOP to opt out.";
  const video = videoName(link);
  switch (kind) {
    case "confirm":
      return {
        subject: `Your call with Kelly is confirmed – ${when}`,
        email: [
          `Hi ${first},`,
          "Thank you for booking your introductory call for the IBO Partnership Program! Here are the details:",
          [`📅 ${when}`, link ? `📍 ${video}: ${link}` : "📍 Video call (the link will be sent before the call)", `⏱ About ${call.durationMin || 15} minutes`].join("\n"),
          `👉 Add it to your calendar so you don't miss it:\n${googleCalendarUrl(call)}\n(or open the invitation attached to this email)`,
          "I'll explain how the program works and review your eligibility with you. Please be there on time: we only accept 5 new partners each month, so this spot is reserved just for you.",
          `I'll send you one reminder 2 hours before. If you need to change the time, just reply to this email or text me on WhatsApp at ${KELLY_WHATSAPP}.`,
          "See you soon!",
          SIGNATURE.join("\n"),
        ].join("\n\n"),
        sms: `Hi ${first}, this is Kelly from the IBO Partnership Program. Your call is confirmed for ${when}.${link ? ` ${video}: ${link}` : ""} Add it to your calendar! Need another time? WhatsApp me at ${KELLY_WHATSAPP}. ${stop}`,
      };
    case "r120":
      return {
        subject: `Our call is in 2 hours (${time})`,
        email: [
          `Hi ${first},`,
          `Quick reminder: our call is today at ${time}, in about 2 hours.`,
          link ? `📍 Your ${video} link:\n${link}` : "",
          `📅 Add it to your calendar:\n${googleCalendarUrl(call)}`,
          "Please join on time, from a quiet place with a good connection.",
          `Can't make it? Text me on WhatsApp at ${KELLY_WHATSAPP} and we'll find another time.`,
          SIGNATURE.join("\n"),
        ]
          .filter(Boolean)
          .join("\n\n"),
        sms: `Hi ${first}, Kelly here! Our call is today at ${time}, in 2 hours.${link ? ` ${video}: ${link}` : ""} Can't make it? WhatsApp me at ${KELLY_WHATSAPP}. ${stop}`,
      };
    case "start":
      return {
        subject: `It's time! I'm waiting for you on ${video} (${time})`,
        email: [
          `Hi ${first},`,
          `It's time for our call — I'm waiting for you on ${video}.`,
          link ? `📍 Join now:\n${link}` : "",
          `Having trouble joining? Text me on WhatsApp at ${KELLY_WHATSAPP}.`,
          SIGNATURE.join("\n"),
        ]
          .filter(Boolean)
          .join("\n\n"),
        sms: `Hi ${first}, it's time for our call — I'm waiting for you on ${video}.${link ? ` Join now: ${link}` : ""} - Kelly. ${stop}`,
      };
  }
}

/* ---------- Quand envoyer ---------- */

const MIN = 60_000;

/** Les messages à envoyer maintenant pour ce call (au plus un par passage, le plus urgent). */
export function dueKind(call: CloserCall, settings: AutoSettings, now: number): AutoKind | null {
  const start = Date.parse(call.startAt);
  if (Number.isNaN(start)) return null;
  if (call.status !== "booked") return null;
  const sent = call.autoSent ?? {};
  const since = Date.parse(settings.since || "") || 0;
  // Quand le call a été posé : réservé sur le site, ajouté à la main dans le CRM, ou déplacé.
  const posed = Math.max(Date.parse(call.createdAt) || 0, Date.parse(call.autoResetAt || "") || 0);

  // 1. Posé il y a moins de 6 h et call à venir : confirmation tout de suite, quelle que soit la provenance.
  if (!sent.confirm && posed >= since && now - posed < 6 * 60 * MIN && start > now) return "confirm";
  const sinceConfirm = sent.confirm ? now - Date.parse(sent.confirm) : Infinity;

  // 3. À l'heure du call, et seulement là (jusqu'à 10 min après) : « je vous attends sur le Zoom ».
  if (!sent.start && now >= start - MIN && now < start + 10 * MIN) return "start";

  // 2. 2 h avant, dans une fenêtre fermée : jamais collé à la confirmation, jamais en retard.
  if (!sent.r120 && sinceConfirm >= 30 * MIN && now >= start - 120 * MIN && now < start - 10 * MIN) return "r120";

  return null;
}

/* ---------- Lead qualifié qui n'a pas réservé ---------- */

/** 10 min après la candidature ; plus rien après 3 h (pas de mail à un vieux lead). */
const NOBOOK_AFTER = 10 * MIN;
const NOBOOK_UNTIL = 3 * 60 * MIN;
/** Statuts où le lead n'a plus besoin du lien : call pris, ou lead écarté. */
const NOBOOK_SKIP = new Set(["booked", "not-eligible", "not-interested", "qualified-ready", "group-requested"]);

/** Quand le mail « choisis ton créneau » part pour ce lead (null : jamais). */
export function nobookAt(lead: CloserLead, store: Pick<CloserStore, "calls">, settings: AutoSettings): number | null {
  if (lead.eligibility !== "qualified" || lead.autoSent?.nobook) return null;
  if (!lead.email && !lead.phone) return null;
  if (lead.callStatus && NOBOOK_SKIP.has(lead.callStatus)) return null;
  const received = Date.parse(lead.receivedAt);
  const since = Date.parse(settings.since || "") || 0;
  if (Number.isNaN(received) || received < since) return null;
  const booked = store.calls.some((call) => call.status !== "cancelled" && (call.leadId === lead.id || leadFor([lead], call.phone, call.email)));
  if (booked) return null;
  return received + NOBOOK_AFTER;
}

function nobookDue(lead: CloserLead, store: Pick<CloserStore, "calls">, settings: AutoSettings, now: number) {
  const at = nobookAt(lead, store, settings);
  return at !== null && now >= at && now < Date.parse(lead.receivedAt) + NOBOOK_UNTIL;
}

export function nobookMessage(name: string): { subject: string; email: string; sms: string } {
  const first = firstName(name);
  return {
    subject: "Your IBO application – pick a time for your call",
    email: [
      `Hi ${first},`,
      "Thank you for applying to the IBO Partnership Program! Your application looks like a great fit, and the next step is a short call with me (10 to 15 minutes, free) where I explain how the program works.",
      `👉 Pick the time that works best for you here:\n${BOOKING_URL}`,
      "We only accept 5 new partners each month, so I recommend booking your spot soon.",
      `I'll also try to give you a quick call. Any questions? Just reply to this email or text me on WhatsApp at ${KELLY_WHATSAPP}.`,
      "Talk soon!",
      SIGNATURE.join("\n"),
    ].join("\n\n"),
    sms: `Hi ${first}, it's Kelly from the IBO Partnership Program. Thanks for applying! Pick a time for your quick call here: ${BOOKING_URL} (only 5 spots per month). Reply STOP to opt out.`,
  };
}

async function deliverNobook(store: CloserStore, settings: AutoSettings, target: { email: string; phone: string; name: string }) {
  const message = nobookMessage(target.name);
  const email = !settings.email ? "coupé" : target.email ? await sendEmail(store, target.email, message.subject, message.email) : "pas d'adresse";
  const sms = !settings.sms ? "coupé" : target.phone ? await sendSms(settings, target.phone, message.sms) : "pas de numéro";
  return { email, sms };
}

/* ---------- Envoi ---------- */

function linkOf(store: CloserStore, call: CloserCall) {
  return callLink(store, call);
}

async function deliver(store: CloserStore, settings: AutoSettings, kind: AutoKind, target: { email: string; phone: string }, call: MessageCall) {
  const message = messageFor(kind, call);
  const invite = kind === "confirm" || kind === "r120" ? inviteFor(call, store.mail?.address ?? "") : undefined;
  const email = !settings.email ? "coupé" : target.email ? await sendEmail(store, target.email, message.subject, message.email, invite) : "pas d'adresse";
  const sms = !settings.sms ? "coupé" : target.phone ? await sendSms(settings, target.phone, message.sms) : "pas de numéro";
  return { email, sms };
}

let running = false;

/** Un passage : envoie ce qui est dû, note l'envoi sur le call et dans le journal. */
export async function runAutoMessages(now = Date.now()) {
  if (running) return 0;
  running = true;
  try {
    const store = await readClosers();
    // Premier passage : la date de départ (pas de confirmation pour les réservations d'avant).
    if (!store.auto?.since) {
      await updateClosers((next) => {
        next.auto = { ...autoSettings(next), since: new Date(now).toISOString() };
      });
      return 0;
    }
    const settings = autoSettings(store);
    if (!settings.email && !settings.sms) return 0;
    const due = store.calls
      .map((call) => ({ call, kind: dueKind(call, settings, now) }))
      .filter((item): item is { call: CloserCall; kind: AutoKind } => Boolean(item.kind));
    let count = 0;
    for (const { call, kind } of due.slice(0, 20)) {
      // Noté AVANT l'envoi : un passage qui plante ne renvoie pas le même message en boucle.
      const marked = await updateClosers((next) => {
        const live = next.calls.find((item) => item.id === call.id);
        if (!live || live.startAt !== call.startAt || live.status !== call.status || live.autoSent?.[kind]) return false;
        live.autoSent = { ...(live.autoSent ?? {}), [kind]: new Date().toISOString() };
        return true;
      });
      if (!marked) continue;
      // Pas de mail sur le call (réservé avec nom + téléphone) : celui de sa fiche lead.
      const lead = (call.leadId && store.leads.find((item) => item.id === call.leadId)) || leadFor(store.leads, call.phone, call.email);
      const target = { email: call.email || lead?.email || "", phone: call.phone || lead?.phone || "" };
      const result = await deliver(store, settings, kind, target, { ...call, link: linkOf(store, call) });
      await logSend({ at: new Date().toISOString(), callId: call.id, name: call.name, kind, ...result });
      count += 1;
    }
    // Leads qualifiés sans call réservé 10 min après leur candidature : le lien pour réserver.
    const fresh = await readClosers();
    const waiting = fresh.leads.filter((lead) => nobookDue(lead, fresh, settings, now)).slice(0, 20);
    for (const lead of waiting) {
      const marked = await updateClosers((next) => {
        const live = next.leads.find((item) => item.id === lead.id);
        if (!live || !nobookDue(live, next, settings, now)) return false;
        live.autoSent = { ...(live.autoSent ?? {}), nobook: new Date().toISOString() };
        return true;
      });
      if (!marked) continue;
      const result = await deliverNobook(fresh, settings, { email: lead.email, phone: lead.phone, name: lead.name });
      await logSend({ at: new Date().toISOString(), callId: `lead:${lead.id}`, name: lead.name || lead.email, kind: "nobook", ...result });
      count += 1;
    }
    return count;
  } catch (error) {
    console.error("[closer-auto] passage en échec", error);
    return 0;
  } finally {
    running = false;
  }
}

async function logSend(entry: AutoLogEntry) {
  await updateClosers((store) => {
    store.autoLog = [entry, ...(store.autoLog ?? [])].slice(0, 60);
  });
}

/** Test de Mady : tous les messages (ou un seul) vers son adresse et son numéro, avec un faux call dans 3 h. */
export async function sendAutoTest(target: { email: string; phone: string; kind?: AutoKind | LeadKind | "all"; name?: string }) {
  const store = await readClosers();
  const settings = { ...autoSettings(store), email: Boolean(target.email), sms: Boolean(target.phone) };
  const closer = store.closers.find((item) => item.active && item.meetUrl);
  const call: MessageCall = {
    name: target.name?.trim() || "Test",
    startAt: new Date(Date.now() + 3 * 60 * MIN).toISOString(),
    prospectTz: "America/New_York",
    durationMin: 15,
    link: closer?.meetUrl || "",
  };
  const kinds: Array<AutoKind | LeadKind> = !target.kind || target.kind === "all" ? ["nobook", "confirm", "r120", "start"] : [target.kind];
  const results: Array<{ kind: AutoKind | LeadKind; email: string; sms: string }> = [];
  for (const kind of kinds) {
    const result = kind === "nobook" ? await deliverNobook(store, settings, { ...target, name: call.name }) : await deliver(store, settings, kind, target, call);
    results.push({ kind, ...result });
  }
  await logSend({
    at: new Date().toISOString(),
    callId: "test",
    name: `Test → ${[target.email, target.phone].filter(Boolean).join(" / ")}`,
    kind: "test",
    email: results.map((item) => item.email).join(", "),
    sms: results.map((item) => item.sms).join(", "),
  });
  return results;
}

/* ---------- Boucle du serveur ---------- */

const state = globalThis as unknown as { __closerAuto?: ReturnType<typeof setInterval> };

/** Toutes les minutes, en production (ou avec CLOSER_AUTO_TICK=1 en local). */
export function startAutoMessages() {
  if (state.__closerAuto) return;
  if (process.env.NODE_ENV !== "production" && process.env.CLOSER_AUTO_TICK !== "1") return;
  if (process.env.CLOSER_AUTO_TICK === "0") return;
  state.__closerAuto = setInterval(() => void runAutoMessages(), 60_000);
  setTimeout(() => void runAutoMessages(), 20_000);
}
