import { readClosers, updateClosers, type CloserLead } from "./store";

/**
 * Le bilan des leads du soir : à 23 h (heure de Dubaï), un message court dans
 * le groupe Telegram « Leads IBO » — combien de formulaires reçus ce jour-là,
 * combien de qualifiés, de disqualifiés (et d'« à vérifier »).
 *
 * Le CRM compte (il reçoit chaque formulaire d'IBOState) ; c'est IBOState qui
 * poste, avec son bot @ibostate_leads_bot déjà dans le groupe (route
 * /api/leads-report/, même clé partagée CLOSER_INGEST_KEY, en-tête x-closer-key).
 */

const IBOSTATE_URL = (process.env.IBOSTATE_URL || "https://www.ibostate.com").replace(/\/$/, "");
export const REPORT_TZ = "Asia/Dubai";
export const REPORT_HOUR = 23;

export function dayInTz(date: Date | number | string, timeZone = REPORT_TZ) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
}

export type LeadCounts = { total: number; qualified: number; disqualified: number; review: number };

export function countLeads(leads: CloserLead[], day: string): LeadCounts {
  const counts: LeadCounts = { total: 0, qualified: 0, disqualified: 0, review: 0 };
  for (const lead of leads) {
    if (!lead.receivedAt || dayInTz(lead.receivedAt) !== day) continue;
    counts.total += 1;
    if (lead.eligibility === "qualified") counts.qualified += 1;
    else if (lead.eligibility === "disqualified") counts.disqualified += 1;
    else counts.review += 1;
  }
  return counts;
}

export function buildLeadsReport(counts: LeadCounts, day: string) {
  const title = new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
  const rate = counts.total ? ` (${Math.round((counts.qualified / counts.total) * 100)} %)` : "";
  const lines = [`<b>Leads IBO · ${title}</b>`];
  if (!counts.total) lines.push("Aucun lead aujourd'hui.");
  else {
    lines.push(`Total : ${counts.total}`, `Qualifiés : ${counts.qualified}${rate}`, `Disqualifiés : ${counts.disqualified}`);
    if (counts.review) lines.push(`À vérifier : ${counts.review}`);
  }
  return lines.join("\n");
}

/** Envoie le bilan d'un jour (Dubaï) dans le groupe Leads IBO, par IBOState. */
export async function sendLeadsReport(day = dayInTz(new Date())) {
  const key = process.env.CLOSER_INGEST_KEY?.trim() ?? "";
  if (key.length < 24) throw new Error("Clé CLOSER_INGEST_KEY manquante");
  const store = await readClosers();
  const counts = countLeads(store.leads, day);
  const response = await fetch(`${IBOSTATE_URL}/api/leads-report/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-closer-key": key },
    body: JSON.stringify({ text: buildLeadsReport(counts, day) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`IBOState a refusé le bilan (${response.status}) ${(await response.text().catch(() => "")).slice(0, 120)}`);
  await updateClosers((next) => {
    const sent = (next.leadsReport ??= {});
    sent[day] = new Date().toISOString();
    // On garde les 60 derniers jours.
    for (const old of Object.keys(sent).sort().slice(0, -60)) delete sent[old];
  });
  return counts;
}

function hourInTz(now: Date, timeZone = REPORT_TZ) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now));
}

const holder = globalThis as unknown as { __leadsReport?: ReturnType<typeof setInterval>; __leadsReportBusy?: boolean };

/** Une fois par jour, entre 23 h et minuit à Dubaï (rattrapé si le serveur redémarre dans l'heure). */
export async function runLeadsReport(now = new Date()) {
  if (holder.__leadsReportBusy || hourInTz(now) !== REPORT_HOUR) return;
  holder.__leadsReportBusy = true;
  try {
    const day = dayInTz(now);
    if ((await readClosers()).leadsReport?.[day]) return;
    await sendLeadsReport(day).catch((error) => console.error("[leads-report]", error instanceof Error ? error.message : error));
  } finally {
    holder.__leadsReportBusy = false;
  }
}

export function startLeadsReport() {
  if (holder.__leadsReport) return;
  if (process.env.NODE_ENV !== "production" && process.env.CLOSER_AUTO_TICK !== "1") return;
  if (process.env.CLOSER_AUTO_TICK === "0") return;
  holder.__leadsReport = setInterval(() => void runLeadsReport(), 60_000);
}
