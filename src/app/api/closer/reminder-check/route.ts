import { NextResponse } from "next/server";
import { ingestKeyOk, phoneKey } from "@/lib/closer/ibostate-link";
import { callLink, readClosers } from "@/lib/closer/store";

export const dynamic = "force-dynamic";

/**
 * IBOState demande, juste avant d'envoyer un rappel Telegram, si le call tient
 * toujours : même prospect (téléphone, sinon nom), même heure, toujours prévu.
 * Réponse { send: false } : le call a été supprimé, annulé, fait ou déplacé,
 * le rappel n'est pas envoyé.
 */
export async function POST(request: Request) {
  if (!ingestKeyOk(request.headers.get("x-closer-key"))) return NextResponse.json({ error: "Clé refusée" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { start_iso?: string; phone?: string; name?: string } | null;
  const start = Date.parse(String(body?.start_iso ?? ""));
  if (!body || Number.isNaN(start)) return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  const phone = phoneKey(String(body.phone ?? ""));
  const name = String(body.name ?? "").trim().toLowerCase();
  const store = await readClosers();
  const call = store.calls.find(
    (item) =>
      item.status === "booked" &&
      Math.abs(Date.parse(item.startAt) - start) < 2 * 60_000 &&
      (phone.length >= 7 ? phoneKey(item.phone) === phone : Boolean(name) && item.name.trim().toLowerCase() === name)
  );
  // Avec le rappel : qui taguer (pseudo Telegram de la closeuse, réglé dans le CRM) et où en est le prospect.
  const mention = store.auto?.telegramMention?.trim().replace(/^@?/, "@") ?? "";
  return NextResponse.json({
    send: Boolean(call),
    mention: mention.length > 1 ? mention : "",
    confirmed: Boolean(call?.attendanceAt),
    leadReminded: Boolean(call?.autoSent?.r120 || call?.autoSent?.confirm),
    // Le lien de visio à jour (la salle Zoom de Kelly), même si le rappel a été programmé avec l'ancien Meet.
    link: call ? callLink(store, call) : "",
  });
}
