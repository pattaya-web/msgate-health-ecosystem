import { NextResponse } from "next/server";
import { addRecipients, deleteRecipients, listRecipients, updateRecipients } from "@/lib/relais/store";
import type { RecipientStatus } from "@/lib/relais/types";

export const dynamic = "force-dynamic";

const EMAIL_ANYWHERE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

export async function GET() {
  const recipients = await listRecipients();
  const counts = recipients.reduce<Record<string, number>>((acc, recipient) => {
    acc[recipient.status] = (acc[recipient.status] ?? 0) + 1;
    return acc;
  }, {});
  return NextResponse.json({ recipients, counts, total: recipients.length });
}

/**
 * Un collage brut : on repère l'adresse où qu'elle soit sur la ligne, puis le
 * nom et la société s'ils suivent, séparés par `;`, `,`, `|` ou une tabulation.
 * « Paul Durand <paul@societe.com> » et « paul@societe.com;Paul;Société »
 * marchent tous les deux.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { bulk?: string };
    const text = String(body.bulk ?? "");
    if (!text.trim()) return NextResponse.json({ error: "Colle au moins une adresse." }, { status: 400 });

    const rows: { email: string; name?: string; company?: string }[] = [];
    for (const line of text.split(/\r?\n/)) {
      const found = line.match(EMAIL_ANYWHERE);
      if (!found?.length) continue;
      const email = found[0];
      const rest = line
        .replace(email, "")
        .split(/[;,|\t]/)
        .map((part) => part.replace(/[<>"]/g, "").trim())
        .filter(Boolean);
      rows.push({ email, name: rest[0], company: rest[1] });
    }
    if (!rows.length) return NextResponse.json({ error: "Aucune adresse trouvée dans ce collage." }, { status: 400 });

    const result = await addRecipients(rows);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ajout impossible" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { ids?: string[]; status?: RecipientStatus };
  if (!body.ids?.length) return NextResponse.json({ error: "Aucun destinataire visé." }, { status: 400 });
  if (!body.status) return NextResponse.json({ error: "Rien à modifier." }, { status: 400 });
  const updated = await updateRecipients(body.ids, { status: body.status });
  return NextResponse.json({ updated });
}

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { ids?: string[] };
  if (!body.ids?.length) return NextResponse.json({ error: "Aucun destinataire visé." }, { status: 400 });
  const removed = await deleteRecipients(body.ids);
  return NextResponse.json({ removed });
}
