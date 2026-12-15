import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import {
  cleanIdentifier,
  callLink,
  closerForHost,
  leadFor,
  newAccessToken,
  newId,
  readClosers,
  updateClosers,
  validTimezone,
  type CallStatus,
  type Closer,
  type CloserCall,
  type CloserLead,
  type CloserStore,
} from "@/lib/closer/store";
import { loadAuthUsers } from "@/lib/auth/session";
import { cleanupIboBooking, scheduleIboReminders } from "@/lib/closer/ibostate-link";
import { importQualifiedLeads, type QualifiedLeadInput } from "@/lib/closer/ingest";
import { hashPassword } from "@/lib/auth/password";
import { IBOSTATE_HOST, LEAD_STATUS_LABEL, leadReason, leadTz, placeTz, type LeadCallStatus, type LeadReason } from "@/lib/closer/leads";
import { CALL_CHECKLIST, type Meeting } from "@/lib/closer/workflow";
import { escapeHtml, sendTelegram } from "@/lib/sav/telegram";

export const dynamic = "force-dynamic";

export type CallView = CloserCall & { lead: CloserLead | null; closerName: string };
export type CloserView = Omit<Closer, "accessToken" | "passwordHash"> & { accessUrl: string; hasPassword: boolean };
/** La boîte mail commune des closers. */
export type CloserMail = { address: string; password: string };
/** Un lead à appeler, avec ce qu'il faut pour la liste : raison, fuseau, call déjà posé. */
/** tzKnown : faux quand on ne connaît pas son État (fuseau de New York par défaut, à vérifier avec lui). callId : son rendez-vous. */
export type LeadView = CloserLead & { reason: LeadReason | null; tz: string; tzKnown: boolean; ownerId: string | null; callAt: string | null; callId: string | null; callSource: "ibostate" | "manual" | null; meeting: Meeting | null };
export type CloserPayload = {
  role: "admin" | "closer";
  me: { name: string; timezone: string; meetUrl: string } | null;
  /** La boîte mail commune : montrée à l'admin et aux closers actifs. */
  mail: CloserMail | null;
  closers: CloserView[];
  calls: CallView[];
  leads: LeadView[];
  ingestReady: boolean;
};

function baseUrl(request: Request) {
  const env = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  if (env) return env;
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(/:$/, "");
  return `${proto}://${host}`;
}

function viewOf(store: CloserStore, calls: CloserCall[]): CallView[] {
  const names = new Map(store.closers.map((closer) => [closer.id, closer.name]));
  const leads = new Map(store.leads.map((lead) => [lead.id, lead]));
  return calls.map((call) => ({
    ...call,
    joinUrl: callLink(store, call),
    lead: (call.leadId && leads.get(call.leadId)) || leadFor(store.leads, call.phone, call.email),
    closerName: (call.closerId && names.get(call.closerId)) || "",
  }));
}

/** Le closer qui appelle ce lead : celui choisi, sinon celui des réservations IBOState. */
function leadOwner(store: CloserStore, lead: CloserLead) {
  return lead.closerId ?? closerForHost(store.closers, IBOSTATE_HOST)?.id ?? null;
}

/** Le lien de call d'un closer : le sien, sinon celui de son dernier call reçu d'IBOState. */
function meetOf(store: CloserStore, closer: Closer) {
  if (closer.meetUrl) return closer.meetUrl;
  return [...store.calls].reverse().find((call) => call.closerId === closer.id && call.joinUrl)?.joinUrl ?? "";
}

function meetingOf(store: CloserStore, lead: CloserLead): Meeting | null {
  const call = [...store.calls].reverse().find((item) => item.status !== "cancelled" && (item.leadId === lead.id || leadFor([lead], item.phone, item.email)));
  if (!call) return null;
  const { id, startAt, durationMin, status, source, confirmedAt, attendanceAt, welcomeSentAt, meetLinkSentAt } = call;
  return { id, startAt, durationMin, status, source, joinUrl: callLink(store, call), confirmedAt, attendanceAt, welcomeSentAt, meetLinkSentAt };
}

/** Le lead d'un call (pour noter le dernier contact). */
function leadOfCall(store: CloserStore, call: CloserCall) {
  return (call.leadId && store.leads.find((lead) => lead.id === call.leadId)) || leadFor(store.leads, call.phone, call.email);
}

function leadViews(store: CloserStore, leads: CloserLead[]): LeadView[] {
  return leads.map((lead) => {
    const call = [...store.calls]
      .reverse()
      // Un call annulé ou manqué (no-show) ne compte pas : le lead est à rappeler.
      .find((item) => item.status !== "cancelled" && item.status !== "no-show" && (item.leadId === lead.id || leadFor([lead], item.phone, item.email)));
    return {
      ...lead,
      reason: leadReason(lead),
      tz: leadTz(lead),
      tzKnown: placeTz(lead.place) !== null,
      ownerId: leadOwner(store, lead),
      callAt: call?.startAt ?? null,
      callId: call?.id ?? null,
      // « ibostate » : il a réservé tout seul sur le site ; « manual » : le closer a posé le RDV.
      callSource: call?.source ?? null,
      // Son dernier rendez-vous, même manqué (No-show) ou fait : il décide de la prochaine action.
      meeting: meetingOf(store, lead),
    };
  });
}

function payloadFor(request: Request, store: CloserStore, role: "admin" | "closer", identifier: string): CloserPayload {
  const base = baseUrl(request);
  if (role === "closer") {
    const me = store.closers.find((closer) => closer.identifier === identifier && closer.active);
    return {
      role,
      me: me ? { name: me.name, timezone: me.timezone, meetUrl: meetOf(store, me) } : null,
      mail: me ? (store.mail ?? null) : null,
      closers: [],
      calls: me ? viewOf(store, store.calls.filter((call) => call.closerId === me.id)) : [],
      // Tous ses leads, qualifiés ou non, comme l'admin (rapport du jour, onglets Tous / Disqualifiés).
      // Sa liste de travail reste filtrée à l'écran : qualifiés, à vérifier, et non qualifiés à 550–599.
      leads: me ? leadViews(store, store.leads.filter((lead) => leadOwner(store, lead) === me.id)) : [],
      ingestReady: true,
    };
  }
  return {
    role,
    me: null,
    closers: store.closers.map(({ accessToken, passwordHash, ...closer }) => ({ ...closer, accessUrl: `${base}/api/closer/acces?t=${accessToken}`, hasPassword: Boolean(passwordHash) })),
    mail: store.mail ?? null,
    calls: viewOf(store, store.calls),
    leads: leadViews(store, store.leads.slice(0, 500)),
    ingestReady: (process.env.CLOSER_INGEST_KEY?.trim().length ?? 0) >= 24,
  };
}

export async function GET(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  if (session.role !== "admin" && session.role !== "closer") return NextResponse.json({ error: "Réservé à l'admin et aux closers" }, { status: 403 });
  return NextResponse.json(payloadFor(request, await readClosers(), session.role, session.email));
}

type Body = {
  action?: string;
  id?: string;
  name?: string;
  identifier?: string;
  timezone?: string;
  aliases?: string[] | string;
  active?: boolean;
  closerId?: string | null;
  status?: CallStatus;
  closerNote?: string;
  password?: string;
  confirmed?: boolean;
  attendance?: boolean;
  welcomeSent?: boolean;
  meetLinkSent?: boolean;
  callId?: string;
  followUpAt?: string | null;
  contacted?: boolean;
  checklist?: Record<string, boolean>;
  requestGroup?: boolean;
  meetUrl?: string;
  mailAddress?: string;
  mailPassword?: string;
  callStatus?: LeadCallStatus;
  callNote?: string;
  startAt?: string;
  durationMin?: number;
  prospectTz?: string;
  call?: Partial<CloserCall>;
  leads?: QualifiedLeadInput[];
  restart?: boolean;
};

const STATUSES: CallStatus[] = ["booked", "done", "no-show", "cancelled"];

/** Prévient Mady sur Telegram : un candidat validé attend son groupe WhatsApp. */
async function notifyGroupRequest(lead: { name: string; phone: string; place: string; closer: string }) {
  const first = lead.name.trim().split(/\s+/)[0] || lead.name;
  try {
    await sendTelegram(
      [
        `👥 <b>Create the group for ${escapeHtml(first)}.</b>`,
        `Nom du groupe : <b>IBO Partnership | ${escapeHtml(first)}</b>`,
        `Candidat : ${escapeHtml(lead.name)}${lead.phone ? ` · ${escapeHtml(lead.phone)}` : ""}${lead.place ? ` · ${escapeHtml(lead.place)}` : ""}`,
        `Validé par ${escapeHtml(lead.closer)} après le call.`,
      ].join("\n")
    );
  } catch (error) {
    console.error("[closer] demande de groupe non envoyée sur Telegram", error);
  }
}

export async function POST(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const isAdmin = session.role === "admin";
  if (!isAdmin && session.role !== "closer") return NextResponse.json({ error: "Réservé à l'admin et aux closers" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Body | null;
  if (!body?.action) return NextResponse.json({ error: "Requête illisible" }, { status: 400 });

  // Import des leads qualifiés (registre IBOState), réservé à l'admin.
  if (body.action === "import-leads") {
    if (!isAdmin) return NextResponse.json({ error: "Réservé à l'admin" }, { status: 403 });
    if (!Array.isArray(body.leads)) return NextResponse.json({ error: "Liste de leads manquante" }, { status: 400 });
    const summary = await importQualifiedLeads(body.leads, body.restart === true);
    return NextResponse.json({ ...payloadFor(request, await readClosers(), "admin", session.email), summary });
  }

  // Bilan des leads du jour dans le groupe Telegram Leads IBO (sinon tous les soirs à 23 h, Dubaï).
  if (body.action === "send-leads-report") {
    if (!isAdmin) return NextResponse.json({ error: "Réservé à l'admin" }, { status: 403 });
    try {
      const { sendLeadsReport } = await import("@/lib/closer/leads-report");
      await sendLeadsReport();
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Envoi refusé" }, { status: 502 });
    }
    return NextResponse.json(payloadFor(request, await readClosers(), "admin", session.email));
  }

  try {
    // Le hachage prend du temps : il se fait avant d'ouvrir le fichier des closers.
    const password = isAdmin && body.action === "set-password" ? String(body.password ?? "").trim() : "";
    const passwordHash = password.length >= 4 ? await hashPassword(password) : "";
    // Call posé ou déplacé : ses rappels Telegram sont demandés à IBOState après l'enregistrement.
    let remindId: string | null = null;
    // Call supprimé : son message Telegram et son événement d'agenda sont effacés après l'enregistrement.
    let cleanup: CloserCall | null = null;
    let groupFor: { name: string; phone: string; place: string; closer: string } | null = null;
    const store = await updateClosers((store) => {
      const fail = (message: string): never => {
        throw new Error(message);
      };

      // Le closer ne touche qu'au statut et à la note de SES calls.
      if (body.action === "update-call") {
        const call = store.calls.find((item) => item.id === body.id) ?? fail("Call introuvable");
        if (!isAdmin) {
          const me = store.closers.find((closer) => closer.identifier === session.email && closer.active);
          if (!me || call.closerId !== me.id) fail("Ce call n'est pas dans ton agenda");
        }
        if (body.status && STATUSES.includes(body.status)) call.status = body.status;
        if (typeof body.closerNote === "string") call.closerNote = body.closerNote.slice(0, 2000);
        if (typeof body.confirmed === "boolean") call.confirmedAt = body.confirmed ? new Date().toISOString() : null;
        // Les messages du parcours : le closer les envoie lui-même, on note seulement que c'est fait.
        const stamp = (value: unknown) => (value ? new Date().toISOString() : null);
        if (typeof body.attendance === "boolean") call.attendanceAt = stamp(body.attendance);
        if (typeof body.welcomeSent === "boolean") call.welcomeSentAt = stamp(body.welcomeSent);
        if (typeof body.meetLinkSent === "boolean") call.meetLinkSentAt = stamp(body.meetLinkSent);
        if (body.confirmed || body.welcomeSent || body.meetLinkSent) {
          const lead = leadOfCall(store, call);
          if (lead) lead.lastContactAt = new Date().toISOString();
        }
        // Changer l'heure du rendez-vous (erreur de saisie, le prospect décale) : il faudra le reconfirmer.
        if (body.startAt !== undefined) {
          const start = new Date(String(body.startAt));
          if (Number.isNaN(start.getTime())) fail("Date et heure du rendez-vous requises");
          if (start.getTime() < Date.now() - 5 * 60_000) fail("Ce créneau est déjà passé");
          if (start.toISOString() !== call.startAt) {
            call.startAt = start.toISOString();
            call.confirmedAt = null;
            call.attendanceAt = null;
            call.meetLinkSentAt = null;
            // Nouvelle heure : les messages automatiques repartent (confirmation de la nouvelle heure comprise).
            call.autoSent = {};
            call.autoResetAt = new Date().toISOString();
            if (call.status !== "booked") call.status = "booked";
            remindId = call.id;
          }
          if (validTimezone(String(body.prospectTz ?? ""))) call.prospectTz = String(body.prospectTz);
          store.calls.sort((a, b) => a.startAt.localeCompare(b.startAt));
        }
        call.updatedAt = new Date().toISOString();
        return store;
      }

      // Les leads : le closer ne touche qu'aux siens.
      if (body.action === "update-lead" || body.action === "book-lead") {
        const lead = store.leads.find((item) => item.id === body.id) ?? fail("Lead introuvable");
        const ownerId = leadOwner(store, lead);
        const me = isAdmin ? null : store.closers.find((closer) => closer.identifier === session.email && closer.active);
        if (!isAdmin && (!me || ownerId !== me.id)) fail("Ce lead n'est pas dans ta liste");
        const now = new Date().toISOString();

        if (body.action === "update-lead") {
          if (body.callStatus && body.callStatus in LEAD_STATUS_LABEL) {
            const before = lead.callStatus;
            lead.callStatus = body.callStatus;
            if (body.callStatus !== "follow-up" && body.callStatus !== "no-answer") lead.followUpAt = null;
            // Résultat noté après le call : le rendez-vous passé compte comme fait (Show up).
            if (["qualified-ready", "not-eligible", "follow-up"].includes(body.callStatus) && typeof body.callId === "string") {
              const call = store.calls.find((item) => item.id === body.callId);
              if (call && call.status === "booked" && Date.parse(call.startAt) <= Date.now()) call.status = "done";
            }
            // Case « appelé » décochée : l'essai ne compte plus.
            if (body.callStatus === "todo" && before === "called") {
              lead.callAttempts = Math.max(0, (lead.callAttempts ?? 1) - 1);
              lead.lastCallAt = null;
            }
            // Un essai d'appel compte quand le résultat est noté (sauf retour à « À appeler »).
            if (["called", "no-answer", "interested"].includes(body.callStatus)) {
              lead.callAttempts = (lead.callAttempts ?? 0) + 1;
              lead.lastCallAt = now;
              lead.lastContactAt = now;
            }
          }
          if (body.followUpAt !== undefined) {
            const at = body.followUpAt ? new Date(String(body.followUpAt)) : null;
            if (at && Number.isNaN(at.getTime())) fail("Date de relance invalide");
            lead.followUpAt = at ? at.toISOString() : null;
            if (at && lead.callStatus !== "no-answer") lead.callStatus = "follow-up";
          }
          if (body.contacted) lead.lastContactAt = now;
          if (body.checklist && typeof body.checklist === "object") {
            const keys = new Set(CALL_CHECKLIST.map((item) => item.key));
            const next = { ...(lead.checklist ?? {}) };
            for (const [key, value] of Object.entries(body.checklist as Record<string, unknown>)) if (keys.has(key)) next[key] = Boolean(value);
            lead.checklist = next;
          }
          // Candidat validé : le closer demande à Mady de créer le groupe (il ne le crée jamais lui-même).
          if (body.requestGroup) {
            lead.callStatus = "group-requested";
            lead.groupRequestedAt = now;
            groupFor = { name: lead.name, phone: lead.phone, place: lead.place, closer: me?.name ?? "Mady" };
          }
          if (typeof body.callNote === "string") lead.callNote = body.callNote.slice(0, 2000);
          return store;
        }

        // Le 2e rendez-vous (call de closing), posé pendant l'appel.
        const closer = store.closers.find((item) => item.id === (me?.id ?? ownerId)) ?? fail("Pas de closer pour ce lead");
        const start = new Date(String(body.startAt ?? ""));
        if (Number.isNaN(start.getTime())) fail("Date et heure du rendez-vous requises");
        if (start.getTime() < Date.now() - 5 * 60_000) fail("Ce créneau est déjà passé");
        remindId = newId();
        store.calls.push({
          id: remindId,
          closerId: closer.id,
          host: closer.aliases[0] || closer.name,
          startAt: start.toISOString(),
          durationMin: Math.min(Math.max(Number(body.durationMin) || 15, 5), 240),
          prospectTz: validTimezone(String(body.prospectTz ?? "")) ? String(body.prospectTz) : leadTz(lead),
          joinUrl: meetOf(store, closer),
          name: lead.name || lead.email || "Prospect",
          phone: lead.phone,
          email: lead.email,
          notes: "",
          answers: [],
          leadId: lead.id,
          status: "booked",
          closerNote: lead.callNote ?? "",
          source: "manual",
          createdAt: now,
          updatedAt: now,
        });
        store.calls.sort((a, b) => a.startAt.localeCompare(b.startAt));
        lead.callStatus = "booked";
        lead.callAttempts = (lead.callAttempts ?? 0) + 1;
        lead.lastCallAt = now;
        return store;
      }

      // Le closer gère tout son planning : il peut supprimer ses propres calls.
      if (body.action === "delete-call") {
        const index = store.calls.findIndex((item) => item.id === body.id);
        if (index < 0) fail("Call introuvable");
        const call = store.calls[index];
        if (!isAdmin) {
          const me = store.closers.find((closer) => closer.identifier === session.email && closer.active);
          if (!me || call.closerId !== me.id) fail("Ce call n'est pas dans ton agenda");
        }
        store.calls.splice(index, 1);
        cleanup = call;
        // Plus aucun RDV pour ce lead : il redevient à appeler.
        const lead = call.leadId ? store.leads.find((item) => item.id === call.leadId) : leadFor(store.leads, call.phone, call.email);
        if (lead && lead.callStatus === "booked" && !store.calls.some((item) => item.status !== "cancelled" && (item.leadId === lead.id || leadFor([lead], item.phone, item.email)))) {
          lead.callStatus = "todo";
        }
        return store;
      }

      if (body.action === "add-call" && !isAdmin) {
        const me = store.closers.find((closer) => closer.identifier === session.email && closer.active) ?? fail("Ton accès closer n'est plus actif");
        body.call = { ...(body.call ?? {}), closerId: me.id, joinUrl: "" };
      }

      if (!isAdmin && body.action !== "add-call") fail("Réservé à l'admin");

      if (body.action === "save-closer") {
        const name = String(body.name ?? "").trim().slice(0, 60);
        const identifier = cleanIdentifier(String(body.identifier ?? "") || name);
        const timezone = String(body.timezone ?? "").trim();
        const aliases = (Array.isArray(body.aliases) ? body.aliases : String(body.aliases ?? "").split(","))
          .map((alias) => alias.trim())
          .filter(Boolean)
          .slice(0, 10);
        if (!name) fail("Le prénom du closer est requis");
        if (identifier.length < 2) fail("Identifiant trop court");
        if (!validTimezone(timezone)) fail("Fuseau horaire inconnu");
        // Un identifiant de closer ne doit pas reprendre un compte existant (Mady, Noah…).
        if (loadAuthUsers().users.some((user) => user.email === identifier)) fail("Cet identifiant est déjà pris par un compte du CRM");
        if (store.closers.some((closer) => closer.identifier === identifier && closer.id !== body.id)) fail("Cet identifiant est déjà pris par un autre closer");
        const existing = body.id ? store.closers.find((closer) => closer.id === body.id) : null;
        const meetUrl = typeof body.meetUrl === "string" ? body.meetUrl.trim().slice(0, 200) : existing?.meetUrl ?? "";
        if (meetUrl && !/^https:\/\//.test(meetUrl)) fail("Le lien de call doit commencer par https://");
        if (existing) Object.assign(existing, { name, identifier, timezone, aliases, meetUrl });
        else
          store.closers.push({ id: newId(), name, identifier, timezone, aliases, accessToken: newAccessToken(), active: true, createdAt: new Date().toISOString() });
        // Les calls déjà reçus pour un de ses noms d'hôte lui reviennent.
        for (const call of store.calls) if (!call.closerId) call.closerId = closerForHost(store.closers, call.host)?.id ?? null;
        return store;
      }

      if (body.action === "regenerate-link") {
        const closer = store.closers.find((item) => item.id === body.id) ?? fail("Closer introuvable");
        closer.accessToken = newAccessToken();
        return store;
      }

      if (body.action === "set-password") {
        const closer = store.closers.find((item) => item.id === body.id) ?? fail("Closer introuvable");
        if (!passwordHash) fail("Mot de passe trop court (4 caractères minimum)");
        closer.passwordHash = passwordHash;
        return store;
      }

      // La boîte mail commune : adresse vide = on la retire ; mot de passe vide = on garde l'ancien.
      if (body.action === "set-mail") {
        const address = String(body.mailAddress ?? "").trim().toLowerCase().slice(0, 120);
        if (!address) {
          delete store.mail;
          return store;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) fail("Adresse mail invalide");
        const mailPassword = typeof body.mailPassword === "string" ? body.mailPassword.trim().slice(0, 200) : "";
        store.mail = { address, password: mailPassword || store.mail?.password || "" };
        return store;
      }

      if (body.action === "toggle-closer") {
        const closer = store.closers.find((item) => item.id === body.id) ?? fail("Closer introuvable");
        closer.active = Boolean(body.active);
        return store;
      }

      if (body.action === "remove-closer") {
        const index = store.closers.findIndex((item) => item.id === body.id);
        if (index < 0) fail("Closer introuvable");
        const [removed] = store.closers.splice(index, 1);
        for (const call of store.calls) if (call.closerId === removed.id) call.closerId = null;
        return store;
      }

      if (body.action === "assign-call") {
        const call = store.calls.find((item) => item.id === body.id) ?? fail("Call introuvable");
        if (body.closerId && !store.closers.some((closer) => closer.id === body.closerId)) fail("Closer introuvable");
        call.closerId = body.closerId || null;
        call.updatedAt = new Date().toISOString();
        return store;
      }

      if (body.action === "add-call") {
        const input = body.call ?? {};
        const start = new Date(String(input.startAt ?? ""));
        if (!String(input.name ?? "").trim()) fail("Nom du prospect requis");
        if (Number.isNaN(start.getTime())) fail("Date et heure du call requises");
        const now = new Date().toISOString();
        // Pas de closer choisi : le call va au closer actif (Kelly), avec son lien Meet.
        const owner = store.closers.find((closer) => closer.id === input.closerId) ?? store.closers.find((closer) => closer.active) ?? null;
        // Le prospect a déjà une fiche lead (même numéro ou e-mail) : le call s'y rattache.
        const known = leadFor(store.leads, String(input.phone ?? ""), String(input.email ?? ""));
        remindId = newId();
        store.calls.push({
          id: remindId,
          closerId: owner?.id ?? null,
          host: owner ? owner.aliases[0] || owner.name : "",
          startAt: start.toISOString(),
          durationMin: Math.min(Math.max(Number(input.durationMin) || 15, 5), 240),
          prospectTz: validTimezone(String(input.prospectTz ?? "")) ? String(input.prospectTz) : "America/New_York",
          joinUrl: /^https:\/\//.test(String(input.joinUrl ?? "")) ? String(input.joinUrl) : owner ? meetOf(store, owner) : "",
          name: String(input.name).trim().slice(0, 120),
          phone: String(input.phone ?? "").trim().slice(0, 40),
          email: String(input.email ?? "").trim().slice(0, 160),
          notes: String(input.notes ?? "").trim().slice(0, 600),
          answers: [],
          leadId: known?.id ?? null,
          status: "booked",
          closerNote: "",
          source: "manual",
          createdAt: now,
          updatedAt: now,
        });
        store.calls.sort((a, b) => a.startAt.localeCompare(b.startAt));
        if (known) {
          known.callStatus = "booked";
          known.lastCallAt = now;
        }
        return store;
      }

      // Supprime un lead (test, doublon…) et ses calls, pour de bon.
      if (body.action === "delete-lead") {
        const index = store.leads.findIndex((item) => item.id === body.id);
        if (index < 0) fail("Lead introuvable");
        store.leads.splice(index, 1);
        store.calls = store.calls.filter((item) => item.leadId !== body.id);
        return store;
      }

      return fail("Action inconnue");
    });
    const remind = remindId ? store.calls.find((item) => item.id === remindId) : null;
    if (remind) await scheduleIboReminders(remind);
    if (cleanup) await cleanupIboBooking(cleanup);
    if (groupFor) await notifyGroupRequest(groupFor);
    return NextResponse.json(payloadFor(request, store, isAdmin ? "admin" : "closer", session.email));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Action impossible" }, { status: 400 });
  }
}
