import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "node:crypto";
import { readAttachment } from "@/lib/relais/inbox";
import { fileResponse, typeOf } from "@/lib/relais/serve";
import { RELAIS_FILES } from "@/lib/relais/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Une pièce jointe d'un mail reçu : `?account=…&id=…&i=…` l'ouvre en aperçu,
 * `&download=1` la télécharge.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const accountId = url.searchParams.get("account") ?? "";
  const id = url.searchParams.get("id") ?? "";
  const index = Number(url.searchParams.get("i") ?? "-1");
  if (!accountId || !id) return NextResponse.json({ error: "Pièce jointe introuvable." }, { status: 400 });

  const result = await readAttachment(accountId, id, index);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 404 });
  return fileResponse(result.content, result.filename, result.contentType, url.searchParams.get("download") === "1");
}

/**
 * Reprendre une pièce jointe reçue dans un mail qu'on écrit (transfert, ou
 * glissée depuis le mail ouvert) : elle est copiée avec les autres envois.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { accountId?: string; id?: string; index?: number };
  if (!body.accountId || !body.id || typeof body.index !== "number") return NextResponse.json({ error: "Pièce jointe introuvable." }, { status: 400 });

  const result = await readAttachment(body.accountId, body.id, body.index);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 404 });

  const safe = result.filename.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "piece-jointe";
  const stored = `${crypto.randomBytes(8).toString("hex")}-${safe}`;
  await mkdir(RELAIS_FILES, { recursive: true });
  await writeFile(path.join(RELAIS_FILES, stored), result.content);
  return NextResponse.json({
    attachment: { filename: result.filename, stored, size: result.content.length, contentType: typeOf(result.filename, result.contentType) },
  });
}
