import { NextResponse } from "next/server";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import crypto from "node:crypto";
import { RELAIS_FILES } from "@/lib/relais/store";
import { fileResponse, typeOf } from "@/lib/relais/serve";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 20 * 1024 * 1024;

/** Les pièces jointes des envois, posées sur le disque persistant (`data/relais`). */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Fichier trop lourd (20 Mo au plus)." }, { status: 400 });

  const safe = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "piece-jointe";
  const stored = `${crypto.randomBytes(8).toString("hex")}-${safe}`;
  const name = file.name.trim().slice(0, 160) || safe;
  await mkdir(RELAIS_FILES, { recursive: true });
  await writeFile(path.join(RELAIS_FILES, stored), Buffer.from(await file.arrayBuffer()));

  return NextResponse.json({
    attachment: { filename: name, stored, size: file.size, contentType: typeOf(name, file.type) },
  });
}

/** Rouvrir un fichier joint à un mail qu'on écrit : `?stored=…&name=…`, `&download=1` pour le télécharger. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const stored = url.searchParams.get("stored") ?? "";
  // Un nom de fichier, jamais un chemin : on ne sort pas du dossier.
  if (!stored || stored.includes("..") || stored.includes("/") || stored.includes("\\")) {
    return NextResponse.json({ error: "Fichier invalide." }, { status: 400 });
  }
  const content = await readFile(path.join(RELAIS_FILES, stored)).catch(() => null);
  if (!content) return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  const name = url.searchParams.get("name") || stored.replace(/^[0-9a-f]{16}-/, "");
  return fileResponse(content, name, url.searchParams.get("type") ?? undefined, url.searchParams.get("download") === "1");
}

export async function DELETE(request: Request) {
  const { stored } = (await request.json().catch(() => ({}))) as { stored?: string };
  // Un nom de fichier, jamais un chemin : on ne sort pas du dossier.
  if (!stored || stored.includes("..") || stored.includes("/") || stored.includes("\\")) {
    return NextResponse.json({ error: "Fichier invalide." }, { status: 400 });
  }
  await unlink(path.join(RELAIS_FILES, stored)).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
