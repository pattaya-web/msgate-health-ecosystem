import { NextResponse } from "next/server";
import { createTemplate, deleteTemplate, listTemplates, updateTemplate } from "@/lib/relais/store";
import type { RelaisAttachment } from "@/lib/relais/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ templates: await listTemplates() });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { name?: string };
  const template = await createTemplate(String(body.name ?? "").trim() || "Nouveau message");
  return NextResponse.json({ template });
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    subject?: string;
    bodyHtml?: string;
    attachments?: RelaisAttachment[];
    isDefault?: boolean;
  };
  if (!body.id) return NextResponse.json({ error: "Message introuvable." }, { status: 400 });

  const patch: Record<string, unknown> = {};
  if (body.name !== undefined) patch.name = String(body.name);
  if (body.subject !== undefined) patch.subject = String(body.subject);
  if (body.bodyHtml !== undefined) patch.bodyHtml = String(body.bodyHtml);
  if (body.attachments !== undefined) patch.attachments = body.attachments;
  if (body.isDefault) patch.isDefault = true;

  const template = await updateTemplate(body.id, patch);
  if (!template) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  return NextResponse.json({ template });
}

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { id?: string };
  if (!body.id) return NextResponse.json({ error: "Message introuvable." }, { status: 400 });
  const removed = await deleteTemplate(body.id);
  if (!removed) return NextResponse.json({ error: "Garde au moins un message." }, { status: 400 });
  return NextResponse.json({ removed });
}
