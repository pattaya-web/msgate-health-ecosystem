import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import { isFullAdmin } from "@/lib/auth/restricted";
import { meFor } from "@/lib/team-journal/me";
import { readJournal } from "@/lib/team-journal/store";
import { sendTodoRecap } from "@/lib/team-journal/telegram";

export const dynamic = "force-dynamic";

/** Le bouton « Récap to-do » du journal : la to-do de chacun, taguée, dans le groupe Telegram. Mady seulement. */
export async function POST(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const me = meFor(await readJournal(), session);
  if (!isFullAdmin(session) || me !== "mady") return NextResponse.json({ error: "Réservé à Mady" }, { status: 403 });
  try {
    await sendTodoRecap(me);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Envoi impossible" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
