/**
 * Le parcours d'un candidat pour le closer (Kelly), consigne de Mady du 09/12/2026 :
 * statut affiché, UNE prochaine action, et les messages WhatsApp prêts à copier.
 *
 * Le statut vient de deux sources : ce que le closer a noté sur le lead
 * (callStatus) et son rendez-vous (Meeting Booked, Confirmed, No-show viennent
 * du call). Un lead n'est « Qualified / Ready » qu'après l'appel, jamais à
 * cause de son formulaire.
 *
 * Fichier sans dépendance serveur : utilisé par l'écran et par l'API.
 */

/** Ce que le closer note sur le lead. « todo » = New Lead, « called » = Contacted (noms gardés pour les données existantes). */
export type LeadCallStatus =
  | "todo"
  | "called"
  | "no-answer"
  | "interested"
  | "booked"
  | "follow-up"
  | "qualified-ready"
  | "not-eligible"
  | "not-interested"
  | "group-requested"
  | "onboarding";

/** Le statut affiché (avec ceux qui viennent du rendez-vous). */
export type PipelineStatus =
  | "new"
  | "called"
  | "no-answer"
  | "interested"
  | "meeting-booked"
  | "confirmed"
  | "no-show"
  | "follow-up"
  | "call-done"
  | "qualified-ready"
  | "not-eligible"
  | "not-interested"
  | "group-requested"
  | "onboarding";

export const PIPELINE_LABEL: Record<PipelineStatus, string> = {
  new: "New Lead",
  called: "Contacted",
  "no-answer": "No Answer",
  interested: "Interested",
  "meeting-booked": "Meeting Booked",
  confirmed: "Confirmed",
  "no-show": "No-show",
  "follow-up": "Follow-up",
  "call-done": "Call Done",
  "qualified-ready": "Qualified / Ready",
  "not-eligible": "Not Qualified",
  "not-interested": "Not Interested",
  "group-requested": "Group Requested",
  onboarding: "Onboarding",
};

/** Ce que veut dire chaque statut, en français, pour le closer. */
export const PIPELINE_HINT: Record<PipelineStatus, string> = {
  new: "Nouveau prospect",
  called: "Tu l'as contacté",
  "no-answer": "N'a pas répondu",
  interested: "Intéressé",
  "meeting-booked": "Rendez-vous réservé",
  confirmed: "Présence confirmée",
  "no-show": "Absent au rendez-vous",
  "follow-up": "À relancer",
  "call-done": "Call fait : choisis le résultat",
  "qualified-ready": "Candidat validé",
  "not-eligible": "Candidat refusé",
  "not-interested": "Pas intéressé",
  "group-requested": "Groupe demandé à Mady",
  onboarding: "Groupe créé, dossier en cours",
};

export const PIPELINE_TONE: Record<PipelineStatus, string> = {
  new: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  called: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  "no-answer": "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  interested: "bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300",
  "meeting-booked": "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  confirmed: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
  "no-show": "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  "follow-up": "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  "call-done": "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  "qualified-ready": "bg-green-200 text-green-900 dark:bg-green-500/25 dark:text-green-200",
  "not-eligible": "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  "not-interested": "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  "group-requested": "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
  onboarding: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
};

/** Les statuts que le closer choisit lui-même dans la fiche (les autres viennent du rendez-vous). */
export const MANUAL_STATUSES: LeadCallStatus[] = ["todo", "called", "no-answer", "interested", "follow-up", "qualified-ready", "not-eligible"];

export const STORED_LABEL: Record<LeadCallStatus, string> = {
  todo: PIPELINE_LABEL.new,
  called: PIPELINE_LABEL.called,
  "no-answer": PIPELINE_LABEL["no-answer"],
  interested: PIPELINE_LABEL.interested,
  booked: PIPELINE_LABEL["meeting-booked"],
  "follow-up": PIPELINE_LABEL["follow-up"],
  "qualified-ready": PIPELINE_LABEL["qualified-ready"],
  "not-eligible": PIPELINE_LABEL["not-eligible"],
  "not-interested": PIPELINE_LABEL["not-interested"],
  "group-requested": PIPELINE_LABEL["group-requested"],
  onboarding: PIPELINE_LABEL.onboarding,
};

/** Résultats d'après l'appel : ils l'emportent sur tout le reste. */
const OUTCOMES: LeadCallStatus[] = ["qualified-ready", "not-eligible", "not-interested", "group-requested", "onboarding"];
export type CallOutcome = "qualified-ready" | "not-eligible" | "follow-up";

/** Le rendez-vous du lead, tel que l'écran en a besoin. */
export type Meeting = {
  id: string;
  startAt: string;
  durationMin: number;
  status: "booked" | "done" | "no-show" | "cancelled";
  source: "ibostate" | "manual";
  joinUrl: string;
  /** Message de confirmation envoyé. */
  confirmedAt?: string | null;
  /** Le prospect a confirmé sa présence (« Attendance Confirmed »). */
  attendanceAt?: string | null;
  welcomeSentAt?: string | null;
  meetLinkSentAt?: string | null;
};

export type Situation = {
  callStatus?: LeadCallStatus | null;
  followUpAt?: string | null;
  lastContactAt?: string | null;
  meeting?: Meeting | null;
  /** Fuseau du prospect : on ne le relance pas la nuit. */
  tz?: string;
};

const ended = (meeting: Meeting, now: number) => now > Date.parse(meeting.startAt) + meeting.durationMin * 60_000;
const DAY = 86_400_000;

export function pipelineStatus({ callStatus, meeting }: Situation): PipelineStatus {
  const status = callStatus ?? "todo";
  if (OUTCOMES.includes(status)) return status as PipelineStatus;
  if (meeting?.status === "booked") return meeting.attendanceAt ? "confirmed" : "meeting-booked";
  if (status === "follow-up") return "follow-up";
  if (meeting?.status === "no-show") return "no-show";
  if (meeting?.status === "done") return "call-done";
  if (status === "no-answer" || status === "interested" || status === "called") return status;
  return "new";
}

export type ActionKey =
  | "call-or-message"
  | "book"
  | "wait-reply"
  | "welcome"
  | "wait-confirm"
  | "confirm"
  | "attendance"
  | "meet-link"
  | "join"
  | "ready"
  | "result"
  | "reschedule"
  | "follow-up"
  | "follow-up-later"
  | "group"
  | "wait-group"
  | "onboarding"
  | "none";

/** Le message WhatsApp qui va avec l'action (aucun envoi automatique : le closer appuie sur Envoyer dans WhatsApp). */
export type MessageKey = "first" | "welcome" | "confirm" | "meet" | "relaunch" | "reschedule";

export type NextAction = { key: ActionKey; label: string; hint: string; tone: string; message: MessageKey | null; urgent: boolean };

const TONE = {
  todo: "bg-sky-600 text-white",
  soon: "bg-amber-500 text-white",
  hot: "bg-rose-600 text-white",
  ok: "bg-green-600 text-white",
  calm: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  violet: "bg-violet-600 text-white",
};

function localHour(now: number, tz?: string) {
  try {
    return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz || "America/New_York", hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  } catch {
    return 12;
  }
}

export function nextAction(situation: Situation, now: number): NextAction {
  const { meeting, followUpAt, lastContactAt, tz } = situation;
  const status = pipelineStatus(situation);
  const act = (key: ActionKey, label: string, hint: string, tone: string, message: MessageKey | null, urgent = true): NextAction => ({ key, label, hint, tone, message, urgent });
  const hour = localHour(now, tz);
  const night = hour < 9 || hour >= 21;
  const contactedRecently = lastContactAt ? now - Date.parse(lastContactAt) < DAY : false;

  if (status === "group-requested") return act("wait-group", "Waiting for Group", "Mady crée le groupe WhatsApp", TONE.calm, null, false);
  if (status === "onboarding") return act("onboarding", "Onboarding", "Groupe créé, dossier en cours", TONE.calm, null, false);
  if (status === "qualified-ready") return act("group", "Request Group Creation", "Candidat validé : demande à Mady de créer le groupe", TONE.ok, null);
  if (status === "not-eligible" || status === "not-interested") return act("none", "No Action", "Rien à faire", TONE.calm, null, false);

  if (meeting && meeting.status === "booked") {
    const start = Date.parse(meeting.startAt);
    if (ended(meeting, now)) return act("result", "Choose Call Result", "Le call est passé : choisis le résultat", TONE.violet, null);
    if (now >= start - 10 * 60_000) return act("join", "Join the Call", "C'est l'heure : rejoins le Meet", TONE.ok, null);
    if (now >= start - 30 * 60_000 && !meeting.meetLinkSentAt) return act("meet-link", "Send Meet Link", "Le call est dans 30 min : envoie-lui le lien Meet", TONE.hot, "meet");
    if (meeting.source === "ibostate" && !meeting.welcomeSentAt && !meeting.confirmedAt)
      return act("welcome", "Send Welcome Message", "Il a réservé tout seul : ne propose pas d'autre RDV, envoie la bienvenue", TONE.todo, "welcome");
    if (meeting.attendanceAt) return act("ready", "Ready for the Call", "Présence confirmée : lien Meet 30 min avant", TONE.calm, null, false);
    if (meeting.confirmedAt) return act("attendance", "Mark Attendance", "Confirmation envoyée : note sa réponse", TONE.soon, null);
    if (start - now > DAY) return act("wait-confirm", "Meeting Booked", "Confirmation à envoyer la veille ou le jour du call", TONE.calm, null, false);
    return act("confirm", "Send Confirmation", "Le call approche : vérifie qu'il sera là", TONE.soon, "confirm");
  }

  if (status === "no-show") return act("reschedule", "Reschedule", "Absent : propose-lui un nouveau créneau", TONE.hot, "reschedule");
  if (status === "call-done") return act("result", "Choose Call Result", "Le call est fait : choisis le résultat", TONE.violet, null);
  if (status === "interested") return act("book", "Book the Meeting", "Intéressé : pose le Google Meet avec lui", TONE.todo, null);
  if (status === "follow-up" || status === "no-answer" || status === "called") {
    if (followUpAt && Date.parse(followUpAt) > now) return act("follow-up-later", "Follow-up Planned", "Relance prévue plus tard", TONE.calm, null, false);
    if (!followUpAt && contactedRecently) return act("wait-reply", "Waiting for Reply", "Déjà contacté : attends 24 h avant de relancer", TONE.calm, null, false);
    return act("follow-up", "Follow-up", night ? "Relance-le (c'est la nuit chez lui : message plutôt qu'appel)" : "Relance-le : appel ou message", TONE.soon, "relaunch");
  }
  return act("call-or-message", "Call or Message", night ? "C'est la nuit chez lui : envoie le message, appelle après 9 h" : "Appelle-le ou envoie-lui le message", TONE.todo, "first");
}

/* ---------- Messages WhatsApp (textes de Mady), [First Name] remplacé ---------- */

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

/** Lead sans rendez-vous. */
export function firstMessageText(name: string) {
  return [
    `Hi ${firstName(name)}! This is Kelly, Admissions Manager for the IBO Partnership Program!`,
    "",
    "You recently filled out a form on our website to become a U.S. Business Representative, with the opportunity to earn $1,000–$2,000 per month in passive income, depending on eligibility.",
    "",
    "I'd love to schedule a quick 15-minute Google Meet to explain how the program works and review your eligibility.",
    "",
    "As a thank-you for your time, we're offering a $20 attendance bonus, paid after completing the call!",
    "",
    "Would tomorrow at 11 AM or 4 PM (your local time) work better for you?",
  ].join("\n");
}

/** Lead qui a déjà réservé son call tout seul. */
export function welcomeText(name: string) {
  return [
    `Hi ${firstName(name)}! This is Kelly, Admissions Manager for the IBO Partnership Program! 😊`,
    "",
    "I saw that you've already booked your introductory call with us!",
    "",
    "I'm looking forward to meeting you and explaining how everything works.",
    "",
    "I'll send you a confirmation message before the call, so please keep an eye on your messages!",
    "",
    "Just a quick reminder: you'll receive a $20 attendance bonus after completing the call.",
    "",
    "Talk soon!",
  ].join("\n");
}

/** Reconfirmation avant le rendez-vous. */
export function confirmationText(name: string) {
  return [
    `Hey ${firstName(name)}! Kelly here 😊`,
    "",
    "Just checking in to confirm we're still good for our upcoming Google Meet!",
    "",
    "Everything is ready on my end. Are we still good to go?",
  ].join("\n");
}

/** 30 minutes avant : le lien Google Meet du rendez-vous. */
export function meetLinkText(name: string, link: string) {
  return [
    `Hey ${firstName(name)}! 😊`,
    "",
    "Our call is coming up in 30 minutes!",
    "",
    "Here's your Google Meet link:",
    link || "[MEETING LINK]",
    "",
    "Looking forward to speaking with you. See you soon!",
  ].join("\n");
}

/** Absent au rendez-vous : on lui propose un nouveau créneau. */
export function rescheduleText(name: string) {
  return [
    `Hi ${firstName(name)}! Kelly here 😊`,
    "",
    "It looks like we missed each other for our Google Meet. No worries at all!",
    "",
    "Would tomorrow at 11 AM or 4 PM (your local time) work better for you? Your $20 attendance bonus is still waiting for you.",
  ].join("\n");
}

/** Ce que Kelly envoie à Mady quand un candidat est validé. */
export function groupRequestText(name: string) {
  return `Create the group for ${firstName(name)}.\nGroup name: IBO Partnership | ${firstName(name)}`;
}

/* ---------- Checklist pendant l'appel ---------- */

export const CALL_CHECKLIST: Array<{ key: string; text: string }> = [
  { key: "citizen", text: "Citoyen américain ou résident permanent" },
  { key: "credit", text: "Credit score de 600 minimum" },
  { key: "record", text: "Pas d'antécédents judiciaires incompatibles avec le rôle" },
  { key: "bank", text: "Compte bancaire personnel américain" },
  { key: "tax", text: "Pas de dettes fiscales ni de liens fiscaux problématiques" },
  { key: "statements", text: "Peut fournir ses 3 derniers relevés bancaires personnels" },
  { key: "understands", text: "Comprend le rôle et ses responsabilités" },
  { key: "agrees", text: "D'accord pour poursuivre le processus" },
];
