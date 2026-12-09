/**
 * Messages automatiques aux prospects d'IBOState (demande de Mady, 10/12/2026).
 *
 * Mail (boîte commune de Kelly, Private Email) + SMS (Twilio, quand il est
 * réglé), envoyés tout seuls par le serveur :
 *   - confirm : le prospect vient de réserver tout seul sur ibostate.com ;
 *   - r180    : 3 h avant le call ;
 *   - r60     : 1 h avant, avec le lien Google Meet ;
 *   - after   : après le call, s'il est venu (« Show up ») ;
 *   - missed  : après le call, s'il n'est pas venu (« No show »), avec le lien pour reprendre un créneau.
 *
 * Kelly, elle, reçoit ses rappels Telegram 2 h et 30 min avant (IBOState) :
 * les horaires ne tombent jamais en même temps que ceux du prospect.
 *
 * Chaque message n'est envoyé qu'une fois par call (call.autoSent) ; un call
 * déplacé repart à zéro, un call annulé ou supprimé ne reçoit plus rien.
 */

import nodemailer from "nodemailer";
import { readClosers, updateClosers, type CloserCall, type CloserStore } from "@/lib/closer/store";

export type AutoKind = "confirm" | "r180" | "r60" | "after" | "missed";

export const AUTO_LABEL: Record<AutoKind, string> = {
  confirm: "Confirmation de réservation",
  r180: "Rappel 3 h avant",
  r60: "Rappel 1 h avant (lien Meet)",
  after: "Merci après le call (Show up)",
  missed: "Nouveau créneau (No show)",
};

export type AutoSettings = {
  email: boolean;
  sms: boolean;
  twilio?: { sid: string; token: string; from: string };
  /** Pseudo Telegram de la closeuse, tagué dans les rappels du groupe « Call Booked ». */
  telegramMention: string;
  /** Les calls réservés avant cette date ne reçoivent pas de confirmation (pas de rafale au lancement). */
  since: string;
};

export type AutoLogEntry = { at: string; callId: string; name: string; kind: AutoKind | "test"; email: string; sms: string };

const KELLY_WHATSAPP = "+1 (423) 760-1805";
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

async function sendEmail(store: CloserStore, to: string, subject: string, text: string): Promise<string> {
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
    await transport.sendMail({
      from: { name: "Kelly | IBO Partnership Program", address: box.address },
      to: to.trim(),
      subject,
      text,
      html: htmlOf(text),
    });
    return "ok";
  } catch (error) {
    return `erreur : ${error instanceof Error ? error.message.slice(0, 120) : "SMTP"}`;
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

export function messageFor(kind: AutoKind, call: MessageCall): { subject: string; email: string; sms: string } {
  const first = firstName(call.name);
  const when = whenText(call);
  const time = timeText(call);
  const link = call.link;
  const stop = "Reply STOP to opt out.";
  switch (kind) {
    case "confirm":
      return {
        subject: `Your call with Kelly is confirmed – ${when}`,
        email: [
          `Hi ${first},`,
          "Thank you for booking your introductory call for the IBO Partnership Program! Here are the details:",
          [`📅 ${when}`, link ? `📍 Google Meet: ${link}` : "📍 Google Meet (the link will be sent before the call)", `⏱ About ${call.durationMin || 15} minutes`].join("\n"),
          "I'll explain how the program works and review your eligibility with you. As a thank-you for your time, you'll receive a $20 attendance bonus after completing the call.",
          `I'll send you a reminder before the call. If you need to change the time, just reply to this email or text me on WhatsApp at ${KELLY_WHATSAPP}.`,
          "See you soon!",
          SIGNATURE.join("\n"),
        ].join("\n\n"),
        sms: `Hi ${first}, this is Kelly from the IBO Partnership Program. Your call is confirmed for ${when}.${link ? ` Google Meet: ${link}` : ""} Need another time? WhatsApp me at ${KELLY_WHATSAPP}. ${stop}`,
      };
    case "r180":
      return {
        subject: `Reminder: our call today at ${time}`,
        email: [
          `Hi ${first},`,
          `Just a friendly reminder that our call is today at ${time}, in about 3 hours.`,
          link ? `Here's your Google Meet link:\n${link}` : "",
          "Please join from a quiet place with a good connection. Your $20 attendance bonus is waiting for you after the call!",
          `Can't make it? Text me on WhatsApp at ${KELLY_WHATSAPP} and we'll find another time.`,
          SIGNATURE.join("\n"),
        ]
          .filter(Boolean)
          .join("\n\n"),
        sms: `Hi ${first}, Kelly here! Reminder: our call is today at ${time} (in 3 hours).${link ? ` Google Meet: ${link}` : ""} Can't make it? WhatsApp me at ${KELLY_WHATSAPP}. ${stop}`,
      };
    case "r60":
      return {
        subject: `Our call starts in 1 hour (${time})`,
        email: [
          `Hi ${first},`,
          `Our call starts in 1 hour, at ${time}.`,
          link ? `Join here when it's time:\n${link}` : "",
          "See you very soon!",
          SIGNATURE.join("\n"),
        ]
          .filter(Boolean)
          .join("\n\n"),
        sms: `Hi ${first}, our call starts in 1 hour (${time}).${link ? ` Join here: ${link}` : ""} See you soon! - Kelly. ${stop}`,
      };
    case "after":
      return {
        subject: "Thank you for the call today",
        email: [
          `Hi ${first},`,
          "Thank you for taking the time to speak with me today, it was great meeting you!",
          `I'll be in touch shortly with the next steps. If you have any questions in the meantime, text me on WhatsApp at ${KELLY_WHATSAPP}.`,
          "Talk soon!",
          SIGNATURE.join("\n"),
        ].join("\n\n"),
        sms: `Hi ${first}, thank you for the call today, it was great meeting you! I'll be in touch shortly with the next steps. - Kelly. ${stop}`,
      };
    case "missed":
      return {
        subject: "We missed you today – pick a new time",
        email: [
          `Hi ${first},`,
          "It looks like we missed each other for our call today. No worries at all!",
          `You can pick a new time that works better for you here:\n${BOOKING_URL}`,
          "Your $20 attendance bonus is still waiting for you.",
          SIGNATURE.join("\n"),
        ].join("\n\n"),
        sms: `Hi ${first}, it's Kelly. We missed each other for our call today, no worries! Pick a new time here: ${BOOKING_URL} Your $20 bonus is still waiting. ${stop}`,
      };
  }
}

/* ---------- Quand envoyer ---------- */

const MIN = 60_000;

/** Les messages à envoyer maintenant pour ce call (au plus un par passage, le plus urgent). */
export function dueKind(call: CloserCall, settings: AutoSettings, now: number): AutoKind | null {
  const start = Date.parse(call.startAt);
  if (Number.isNaN(start)) return null;
  const sent = call.autoSent ?? {};
  const since = Date.parse(settings.since || "") || 0;
  const created = Date.parse(call.createdAt) || 0;
  const end = start + (call.durationMin || 15) * MIN;

  if (call.status === "booked") {
    // Réservé tout seul sur le site, il y a moins de 6 h : confirmation tout de suite.
    if (!sent.confirm && call.source === "ibostate" && created >= since && now - created < 6 * 60 * MIN && start > now) return "confirm";
    const sinceConfirm = sent.confirm ? now - Date.parse(sent.confirm) : Infinity;
    const justConfirmed = sinceConfirm < 60 * MIN;
    // Réservé au dernier moment : le lien part 30 min après la confirmation, pas deux messages d'affilée.
    if (!sent.r60 && sinceConfirm >= 30 * MIN && now >= start - 60 * MIN && now < start - 5 * MIN) return "r60";
    if (!sent.r180 && !sent.r60 && !justConfirmed && now >= start - 180 * MIN && now < start - 75 * MIN) return "r180";
    return null;
  }
  // Après le call : il faut que Kelly ait dit « Show up » ou « No show » (jusqu'à 48 h après).
  if (start < since || now < end || now > start + 48 * 60 * MIN) return null;
  if (call.status === "done" && !sent.after) return "after";
  if (call.status === "no-show" && !sent.missed) return "missed";
  return null;
}

/* ---------- Envoi ---------- */

function linkOf(store: CloserStore, call: CloserCall) {
  const closer = store.closers.find((item) => item.id === call.closerId);
  return call.joinUrl || closer?.meetUrl || "";
}

async function deliver(store: CloserStore, settings: AutoSettings, kind: AutoKind, target: { email: string; phone: string }, call: MessageCall) {
  const message = messageFor(kind, call);
  const email = !settings.email ? "coupé" : target.email ? await sendEmail(store, target.email, message.subject, message.email) : "pas d'adresse";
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
      const result = await deliver(store, settings, kind, { email: call.email, phone: call.phone }, { ...call, link: linkOf(store, call) });
      await logSend({ at: new Date().toISOString(), callId: call.id, name: call.name, kind, ...result });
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
export async function sendAutoTest(target: { email: string; phone: string; kind?: AutoKind | "all"; name?: string }) {
  const store = await readClosers();
  const settings = { ...autoSettings(store), email: Boolean(target.email), sms: Boolean(target.phone) };
  const closer = store.closers.find((item) => item.active && item.meetUrl);
  const call: MessageCall = {
    name: target.name?.trim() || "Test",
    startAt: new Date(Date.now() + 3 * 60 * MIN).toISOString(),
    prospectTz: "America/New_York",
    durationMin: 15,
    link: closer?.meetUrl || "https://meet.google.com/qas-nsyp-obx",
  };
  const kinds: AutoKind[] = !target.kind || target.kind === "all" ? ["confirm", "r180", "r60", "after", "missed"] : [target.kind];
  const results: Array<{ kind: AutoKind; email: string; sms: string }> = [];
  for (const kind of kinds) {
    const result = await deliver(store, settings, kind, target, call);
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
