import { NextResponse } from "next/server";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import crypto from "node:crypto";
import { RELAIS_FILES } from "@/lib/relais/store";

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
  await mkdir(RELAIS_FILES, { recursive: true });
  await writeFile(path.join(RELAIS_FILES, stored), Buffer.from(await file.arrayBuffer()));

  return NextResponse.json({
    attachment: { filename: safe, stored, size: file.size, contentType: file.type || "application/octet-stream" },
  });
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
