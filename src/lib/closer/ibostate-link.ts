import { timingSafeEqual } from "crypto";
import type { CloserCall } from "./store";

/**
 * Le lien avec IBOState pour les rappels Telegram du closer (1 h avant, 30 min
 * avant, à l'heure). IBOState les programme tout seul quand un prospect réserve
 * sur le site ; pour un call posé ou déplacé dans le CRM, c'est le CRM qui les
 * demande (scheduleIboReminders). Avant chaque rappel, IBOState demande au CRM
 * si le call tient toujours à cette heure (route /api/closer/reminder-check) :
 * un call supprimé, annulé ou déplacé ne déclenche plus de rappel.
 *
 * Les deux sens utilisent la même clé partagée que la réception des leads
 * (CLOSER_INGEST_KEY, en-tête `x-closer-key`).
 */

const IBOSTATE_URL = (process.env.IBOSTATE_URL || "https://www.ibostate.com").replace(/\/$/, "");

export function ingestKeyOk(given: string | null) {
  const expected = process.env.CLOSER_INGEST_KEY?.trim() ?? "";
  if (expected.length < 24 || !given) return false;
  const a = Buffer.from(given.trim());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Les 10 derniers chiffres d'un numéro US (+1 717… et 717… sont le même). */
export function phoneKey(phone: string) {
  return phone.replace(/\D/g, "").slice(-10);
}

/** Demande à IBOState de programmer les rappels Telegram de ce call. 5 s max ; un échec ne bloque rien. */
export async function scheduleIboReminders(call: CloserCall): Promise<string> {
  const key = process.env.CLOSER_INGEST_KEY?.trim() ?? "";
  if (key.length < 24) return "pas de clé";
  if (call.status !== "booked" || Date.parse(call.startAt) < Date.now()) return "rien à programmer";
  try {
    const response = await fetch(`${IBOSTATE_URL}/api/schedule-reminders/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-closer-key": key },
      body: JSON.stringify({ name: call.name, phone: call.phone, start_iso: call.startAt, meet_url: call.joinUrl }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.error("[closer] rappels IBOState", response.status, (await response.text().catch(() => "")).slice(0, 200));
    return response.ok ? "ok" : `http ${response.status}`;
  } catch (error) {
    console.error("[closer] rappels IBOState", error instanceof Error ? error.message : error);
    return "erreur";
  }
}

/** Call supprimé ou annulé dans le CRM : IBOState efface son message du groupe « Call Booked » et l'événement d'agenda. */
export async function cleanupIboBooking(call: Pick<CloserCall, "ibo">): Promise<string> {
  const key = process.env.CLOSER_INGEST_KEY?.trim() ?? "";
  if (key.length < 24) return "pas de clé";
  if (!call.ibo || (!call.ibo.tg.length && !call.ibo.gcal)) return "rien à effacer";
  try {
    const response = await fetch(`${IBOSTATE_URL}/api/booking-cleanup/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-closer-key": key },
      body: JSON.stringify(call.ibo),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error("[closer] nettoyage IBOState", response.status, (await response.text().catch(() => "")).slice(0, 200));
    return response.ok ? "ok" : `http ${response.status}`;
  } catch (error) {
    console.error("[closer] nettoyage IBOState", error);
    return "erreur";
  }
}
