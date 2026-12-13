import {
  closerForHost,
  leadFor,
  newId,
  phoneDigits,
  updateClosers,
  type Answer,
  type CloserCall,
  type CloserLead,
} from "@/lib/closer/store";

/**
 * Ce qu'IBOState envoie, tel quel (api/notify-lead.js du projet ibostate) :
 * `{ type: "booking", payload }` pour un call réservé sur /book/,
 * `{ type: "lead", payload }` pour un formulaire rempli. Les mêmes données
 * partent sur Telegram ; ici on les range.
 */

type Raw = Record<string, unknown>;

const str = (value: unknown, max = 300) => (value == null ? "" : String(value)).trim().slice(0, max);

function obj(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};
}

function answer(label: string, value: unknown): Answer | null {
  const text = str(value, 120);
  return text && text !== "—" ? { label, value: text } : null;
}

const QUAL_LABELS: Array<[string, string]> = [
  ["criminal_record", "Casier judiciaire"],
  ["credit_score", "Score de crédit"],
  ["has_llc", "A déjà une LLC"],
  ["understands", "Comprend le programme"],
  ["camera_on", "À l'heure"],
];

export async function ingestBooking(payload: Raw) {
  const start = new Date(str(payload.start_iso, 40));
  if (!str(payload.name) || !str(payload.phone) || Number.isNaN(start.getTime())) throw new Error("Réservation incomplète (nom, téléphone, heure)");
  const qual = obj(payload.qual);
  const answers = QUAL_LABELS.map(([key, label]) => answer(label, qual[key])).filter((item): item is Answer => Boolean(item));
  const meet = str(payload.meet_url, 200);

  return updateClosers((store) => {
    const host = str(payload.host, 60) || "Kelly";
    const digits = phoneDigits(str(payload.phone));
    const now = new Date().toISOString();
    const lead = leadFor(store.leads, str(payload.phone), str(payload.email));
    // La même réservation renvoyée (rechargement de page) ne fait pas deux calls.
    const existing = store.calls.find((call) => call.startAt === start.toISOString() && phoneDigits(call.phone) === digits);
    const call: CloserCall = {
      id: existing?.id ?? newId(),
      closerId: existing?.closerId ?? closerForHost(store.closers, host)?.id ?? null,
      host,
      startAt: start.toISOString(),
      durationMin: Math.min(Math.max(Number(payload.duration_minutes) || 15, 5), 240),
      prospectTz: str(payload.prospect_tz, 60) || "America/New_York",
      joinUrl: /^https:\/\//.test(meet) ? meet : "",
      name: str(payload.name, 120),
      phone: str(payload.phone, 40),
      // La page de réservation n'a que nom + téléphone : le mail vient de son formulaire (fiche lead).
      email: str(payload.email, 160) || lead?.email || existing?.email || "",
      notes: str(payload.notes, 600),
      answers,
      leadId: lead?.id ?? existing?.leadId ?? null,
      status: existing?.status ?? "booked",
      closerNote: existing?.closerNote ?? "",
      source: "ibostate",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    if (existing) Object.assign(existing, call);
    else store.calls.push(call);
    store.calls.sort((a, b) => a.startAt.localeCompare(b.startAt));
    if (store.calls.length > 5000) store.calls.splice(0, store.calls.length - 5000);
    return call;
  });
}

export async function ingestLead(payload: Raw) {
  const identity = obj(payload.identity);
  const address = obj(payload.address);
  const name = str(payload.full_name, 120) || [str(identity.firstName), str(identity.lastName)].filter(Boolean).join(" ");
  const email = str(obj(payload.email).email, 160) || str(payload.email, 160);
  const phone = str(obj(payload.phone).phone, 40) || str(payload.phone, 40);
  if (!name && !email && !phone) throw new Error("Lead vide");
  const status = str(obj(payload.ibostates_eligibility).status, 30);
  const answers = [
    answer("Score de crédit", payload.credit_score ?? obj(payload.creditScore).choice),
    answer("Âge", payload.age_range),
    answer("Statut pro", payload.employment_status),
    answer("Compte bancaire US", payload.has_bank_account),
    answer("Dettes fiscales / saisies", payload.has_tax_liens),
    answer("Citoyen / résident US", payload.us_resident),
  ].filter((item): item is Answer => Boolean(item));

  return updateClosers((store) => {
    const existing = leadFor(store.leads, phone, email);
    const lead: CloserLead = {
      id: existing?.id ?? newId(),
      name,
      email,
      phone,
      place: [str(address.city, 60), str(address.state, 40)].filter(Boolean).join(", "),
      telegram: str(payload.telegram, 60),
      preferredContact: str(payload.communication_preference, 60),
      // Qualifié ou disqualifié, rien entre les deux (les « needs_attention » du site sont disqualifiés).
      eligibility: status === "qualified" ? "qualified" : "disqualified",
      answers,
      notes: str(payload.notes, 600),
      receivedAt: new Date().toISOString(),
    };
    if (existing) Object.assign(existing, lead);
    else store.leads.unshift(lead);
    if (store.leads.length > 5000) store.leads.length = 5000;
    // Un call déjà réservé par ce prospect récupère sa fiche.
    for (const call of store.calls) {
      if (!call.leadId && leadFor([lead], call.phone, call.email)) call.leadId = lead.id;
    }
    return lead;
  });
}

/** Un lead du registre des qualifiés (export Telegram d'IBOState), tel qu'importé par l'admin. */
export type QualifiedLeadInput = {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  place?: unknown;
  telegram?: unknown;
  preferredContact?: unknown;
  answers?: unknown;
  notes?: unknown;
  receivedAt?: unknown;
};

/**
 * Remet dans le CRM la liste des leads qualifiés (registre du 18–24/11/2026,
 * consigne de Mady du 04/12/2026 : la nouvelle closer les retraite tous).
 * Un lead déjà là (même téléphone ou même mail) passe « qualifié » et récupère
 * ce qui lui manque, sans perdre ses réponses ; les autres sont créés.
 * `restart` remet tous les leads qualifiés à « à appeler », sans closer attitré.
 */
export async function importQualifiedLeads(items: QualifiedLeadInput[], restart: boolean) {
  return updateClosers((store) => {
    let added = 0;
    let updated = 0;
    const kept = new Set<string>();
    for (const item of items.slice(0, 1000)) {
      const name = str(item.name, 120);
      const email = str(item.email, 160).toLowerCase();
      const phone = str(item.phone, 40);
      if (!name && !email && !phone) continue;
      const answers = (Array.isArray(item.answers) ? item.answers : [])
        .map((raw) => answer(str(obj(raw).label, 60), obj(raw).value))
        .filter((value): value is Answer => Boolean(value && value.label));
      const received = str(item.receivedAt, 40);
      const existing = leadFor(store.leads, phone, email);
      if (existing) {
        existing.eligibility = "qualified";
        if (!existing.name && name) existing.name = name;
        if (!existing.email && email) existing.email = email;
        if (!existing.phone && phone) existing.phone = phone;
        if (!existing.place) existing.place = str(item.place, 100);
        if (!existing.telegram) existing.telegram = str(item.telegram, 60);
        if (!existing.preferredContact) existing.preferredContact = str(item.preferredContact, 60);
        if (existing.answers.length === 0) existing.answers = answers;
        const notes = str(item.notes, 600);
        if (notes && !existing.notes.includes(notes)) existing.notes = [existing.notes, notes].filter(Boolean).join(" · ").slice(0, 600);
        kept.add(existing.id);
        updated += 1;
        continue;
      }
      const lead: CloserLead = {
        id: newId(),
        name,
        email,
        phone,
        place: str(item.place, 100),
        telegram: str(item.telegram, 60),
        preferredContact: str(item.preferredContact, 60),
        eligibility: "qualified",
        answers,
        notes: str(item.notes, 600),
        receivedAt: !Number.isNaN(Date.parse(received)) ? new Date(received).toISOString() : new Date().toISOString(),
      };
      store.leads.push(lead);
      kept.add(lead.id);
      added += 1;
    }
    store.leads.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    let restarted = 0;
    if (restart) {
      for (const lead of store.leads) {
        if (lead.eligibility !== "qualified") continue;
        const before = lead.callStatus && lead.callStatus !== "todo" ? lead.callStatus : null;
        if (before) lead.callNote = [lead.callNote, `Avant le 04/12 : ${before}`].filter(Boolean).join(" · ").slice(0, 600);
        lead.callStatus = "todo";
        lead.callAttempts = 0;
        lead.lastCallAt = null;
        lead.closerId = null;
        restarted += 1;
      }
    }
    const qualified = store.leads.filter((lead) => lead.eligibility === "qualified").length;
    return { added, updated, restarted, qualified, outsideList: store.leads.filter((lead) => lead.eligibility === "qualified" && !kept.has(lead.id)).map((lead) => lead.name || lead.email) };
  });
}

/** IBOState renvoie, après l'envoi, les messages Telegram et l'événement d'agenda du call (pour les effacer avec lui). */
export async function ingestBookingRefs(payload: Raw) {
  const start = new Date(str(payload.start_iso, 40));
  const digits = phoneDigits(str(payload.phone));
  if (Number.isNaN(start.getTime()) || digits.length < 7) throw new Error("Références incomplètes");
  const tg = (Array.isArray(payload.tg) ? payload.tg : [])
    .map((item) => obj(item))
    .map((item) => ({ chat: str(item.chat, 40), id: Number(item.id) }))
    .filter((item) => item.chat && Number.isInteger(item.id) && item.id > 0)
    .slice(0, 10);
  const gcal = str(payload.gcal, 200);
  return updateClosers((store) => {
    const call = store.calls.find((item) => item.startAt === start.toISOString() && phoneDigits(item.phone) === digits);
    if (!call) return false;
    call.ibo = { tg, ...(gcal ? { gcal } : {}) };
    return true;
  });
}
