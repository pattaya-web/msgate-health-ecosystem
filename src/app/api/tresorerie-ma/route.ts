import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import { partnerFor } from "@/lib/tresorerie-ma/access";
import { addExpense, deleteExpense, expensesVersion, listExpenses, stopExpense, updateExpense } from "@/lib/tresorerie-ma/store";
import { reportToday } from "@/lib/report-tz";
import { sanitizeInput } from "@/lib/tresorerie-ma/types";

export const dynamic = "force-dynamic";

const FORBIDDEN = { error: "Réservé à Mady et Alexander" };

/**
 * Trésorerie M & A, réservée à Mady et Alexander (vérifié ici, sur la session,
 * pas seulement dans le menu). GET ?v=<version> répond { unchanged: true }
 * quand rien n'a bougé : l'écran relit souvent sans tout retélécharger.
 */
export async function GET(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const me = await partnerFor(session);
  if (!me) return NextResponse.json(FORBIDDEN, { status: 403 });
  const param = new URL(request.url).searchParams.get("v");
  const version = await expensesVersion();
  if (param !== null && param !== "" && Number(param) === version) return NextResponse.json({ unchanged: true, version, me });
  return NextResponse.json({ expenses: await listExpenses(), version, me });
}

/** { action: "add", expense } · { action: "update", id, expense } · { action: "delete", id } · { action: "stop", id } (abonnement) */
export async function POST(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const me = await partnerFor(session);
  if (!me) return NextResponse.json(FORBIDDEN, { status: 403 });
  let body: { action?: unknown; id?: unknown; expense?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  }
  const id = typeof body.id === "string" ? body.id : "";
  try {
    if (body.action === "delete") {
      if (!id || !(await deleteExpense(id))) return NextResponse.json({ error: "Dépense introuvable" }, { status: 404 });
    } else if (body.action === "stop") {
      if (!id || !(await stopExpense(id, reportToday().slice(0, 7)))) return NextResponse.json({ error: "Abonnement introuvable" }, { status: 404 });
    } else if (body.action === "add" || body.action === "update") {
      const input = sanitizeInput(body.expense);
      if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
      if (body.action === "add") await addExpense(input.value, me);
      else if (!id || !(await updateExpense(id, input.value))) return NextResponse.json({ error: "Dépense introuvable" }, { status: 404 });
    } else {
      return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Écriture impossible" }, { status: 500 });
  }
  return NextResponse.json({ expenses: await listExpenses(), version: await expensesVersion(), me });
}
