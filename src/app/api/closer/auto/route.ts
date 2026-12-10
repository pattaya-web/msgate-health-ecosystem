import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import { AUTO_LABEL, NOBOOK_LABEL, autoSettings, dueKind, nobookAt, runAutoMessages, sendAutoTest, smsReady, type AutoKind, type LeadKind } from "@/lib/closer/auto-messages";
import { readClosers, updateClosers } from "@/lib/closer/store";

export const dynamic = "force-dynamic";

/**
 * Messages automatiques aux prospects (admin) : réglages, journal des envois,
 * prochains envois prévus et test vers l'adresse / le numéro de Mady.
 */
async function view() {
  const store = await readClosers();
  const settings = autoSettings(store);
  const now = Date.now();
  // Ce qui partira bientôt : les 24 prochaines heures, minute par minute (le pas de
  // 5 min ratait « c'est l'heure », dont la fenêtre ne dure qu'une minute avant le call).
  const upcoming: Array<{ at: string; name: string; kind: AutoKind | LeadKind; label: string }> = [];
  // Leads qualifiés qui n'ont pas encore réservé : le lien pour réserver, 10 min après leur candidature.
  for (const lead of store.leads) {
    const at = nobookAt(lead, store, settings);
    if (at === null || now >= Date.parse(lead.receivedAt) + 3 * 3_600_000) continue;
    upcoming.push({ at: new Date(Math.max(at, now)).toISOString(), name: lead.name || lead.email, kind: "nobook", label: NOBOOK_LABEL });
  }
  for (const call of store.calls) {
    const start = Date.parse(call.startAt);
    if (call.status !== "booked" || Number.isNaN(start) || start < now || start > now + 24 * 3_600_000) continue;
    const seen = new Set<string>();
    let sim = { ...call, autoSent: { ...(call.autoSent ?? {}) } };
    for (let t = now; t < start + 10 * 60_000; t += 60_000) {
      const kind = dueKind(sim, settings, t);
      if (!kind || seen.has(kind)) continue;
      seen.add(kind);
      upcoming.push({ at: new Date(t).toISOString(), name: call.name, kind, label: AUTO_LABEL[kind] });
      sim = { ...sim, autoSent: { ...sim.autoSent, [kind]: new Date(t).toISOString() } };
    }
  }
  upcoming.sort((a, b) => a.at.localeCompare(b.at));
  const { twilio, ...visible } = settings;
  return {
    // Le jeton Twilio ne quitte jamais le serveur : l'écran sait seulement qu'il est posé.
    settings: visible,
    twilio: { sid: twilio?.sid ?? "", from: twilio?.from ?? "", tokenSet: Boolean(twilio?.token) },
    mailbox: store.mail?.address && store.mail.password ? store.mail.address : "",
    smsReady: smsReady(settings),
    upcoming: upcoming.slice(0, 30),
    log: store.autoLog ?? [],
  };
}

function adminOnly(request: Request) {
  const session = sessionFromRequest(request);
  return session?.role === "admin";
}

export async function GET(request: Request) {
  if (!adminOnly(request)) return NextResponse.json({ error: "Réservé à l'admin" }, { status: 403 });
  return NextResponse.json(await view());
}

type Body = {
  action?: "save" | "test" | "run";
  email?: boolean;
  sms?: boolean;
  telegramMention?: string;
  twilioSid?: string;
  twilioToken?: string;
  twilioFrom?: string;
  testEmail?: string;
  testPhone?: string;
  kind?: AutoKind | LeadKind | "all";
};

export async function POST(request: Request) {
  if (!adminOnly(request)) return NextResponse.json({ error: "Réservé à l'admin" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Body | null;
  if (!body?.action) return NextResponse.json({ error: "Requête illisible" }, { status: 400 });

  if (body.action === "save") {
    await updateClosers((store) => {
      const current = autoSettings(store);
      const mention = typeof body.telegramMention === "string" ? body.telegramMention.trim().replace(/^@+/, "").replace(/[^\w]/g, "").slice(0, 40) : current.telegramMention;
      store.auto = {
        email: typeof body.email === "boolean" ? body.email : current.email,
        sms: typeof body.sms === "boolean" ? body.sms : current.sms,
        telegramMention: mention,
        since: current.since || new Date().toISOString(),
      };
      // Twilio : SID et numéro remplacés s'ils sont donnés ; jeton vide = on garde l'ancien.
      if (typeof body.twilioSid === "string" || typeof body.twilioFrom === "string" || body.twilioToken) {
        const sid = String(body.twilioSid ?? current.twilio?.sid ?? "").trim().slice(0, 64);
        const from = String(body.twilioFrom ?? current.twilio?.from ?? "").trim().slice(0, 30);
        const token = String(body.twilioToken ?? "").trim().slice(0, 128) || current.twilio?.token || "";
        if (sid || from || token) store.auto.twilio = { sid, token, from };
        else delete store.auto.twilio;
      } else if (current.twilio) store.auto.twilio = current.twilio;
    });
    return NextResponse.json(await view());
  }

  if (body.action === "test") {
    const email = String(body.testEmail ?? "").trim().slice(0, 120);
    const phone = String(body.testPhone ?? "").trim().slice(0, 30);
    if (!email && !phone) return NextResponse.json({ error: "Mets ton adresse mail ou ton numéro" }, { status: 400 });
    const results = await sendAutoTest({ email, phone, kind: body.kind ?? "all", name: "Mady" });
    return NextResponse.json({ ...(await view()), results });
  }

  if (body.action === "run") {
    const sent = await runAutoMessages();
    return NextResponse.json({ ...(await view()), sent });
  }

  return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
}
