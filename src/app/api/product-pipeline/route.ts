import { NextResponse } from "next/server";
import { appUserFor } from "@/lib/auth/session";
import { sessionFromRequest } from "@/lib/auth/request";
import { addProduct, deleteProduct, importAirtable, listProducts, pipelineVersion, updateProduct, type AirtableRecordInput } from "@/lib/product-pipeline/store";
import { sanitizePatch, STAGE_BY_ID } from "@/lib/product-pipeline/types";

export const dynamic = "force-dynamic";

/**
 * Le pipeline produits (Mainsheet US), commun à Mady et Alexander.
 * GET ?v=<version> répond { unchanged: true } quand rien n'a bougé depuis : le
 * navigateur le relit souvent sans retélécharger toute la liste.
 */
export async function GET(request: Request) {
  const param = new URL(request.url).searchParams.get("v");
  const version = await pipelineVersion();
  // Sans ?v (premier chargement), toujours renvoyer la liste, même vide (version 0).
  if (param !== null && param !== "" && Number(param) === version) return NextResponse.json({ unchanged: true, version });
  return NextResponse.json({ products: await listProducts(), version });
}

/**
 * { action: "add", patch } · { action: "update", id, patch } · { action: "delete", id }
 * · { action: "import", records } (enregistrements Airtable, admin seulement).
 * Les automatisations (DONE-OK → étape suivante, FAIL-CUT → Flop) tournent ici, côté serveur.
 */
export async function POST(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const who = appUserFor(session).full_name;
  let body: { action?: unknown; id?: unknown; patch?: unknown; records?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  }

  let message: string | null = null;
  let movedTo: string | null = null;
  let id: string | null = null;

  if (body.action === "add") {
    const patch = sanitizePatch(body.patch);
    if (!patch?.name) return NextResponse.json({ error: "Donne un nom au produit" }, { status: 400 });
    id = (await addProduct(patch, who)).id;
  } else if (body.action === "update" && typeof body.id === "string") {
    const patch = sanitizePatch(body.patch);
    if (!patch) return NextResponse.json({ error: "Rien à modifier" }, { status: 400 });
    if (patch.name !== undefined && !patch.name) return NextResponse.json({ error: "Le nom ne peut pas être vide" }, { status: 400 });
    const result = await updateProduct(body.id, patch, who);
    if (!result) return NextResponse.json({ error: "Produit introuvable (supprimé par l'autre ?)" }, { status: 404 });
    id = body.id;
    if (result.moved) movedTo = STAGE_BY_ID.get(result.moved.to)?.label ?? null;
  } else if (body.action === "delete" && typeof body.id === "string") {
    if (!(await deleteProduct(body.id))) return NextResponse.json({ error: "Produit introuvable" }, { status: 404 });
  } else if (body.action === "import" && Array.isArray(body.records)) {
    if (session.role !== "admin") return NextResponse.json({ error: "Import réservé à l'admin" }, { status: 403 });
    const result = await importAirtable(body.records as AirtableRecordInput[], who);
    message = `${result.added} produit(s) importé(s), ${result.skipped} déjà présent(s) ou sans nom`;
  } else {
    return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
  }

  return NextResponse.json({ products: await listProducts(), version: await pipelineVersion(), id, movedTo, message });
}
