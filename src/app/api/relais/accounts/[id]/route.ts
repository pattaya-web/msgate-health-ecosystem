import { NextResponse } from "next/server";
import { readFolder } from "@/lib/relais/inbox";
import { testAccount } from "@/lib/relais/mail";
import { getAccount, updateAccount } from "@/lib/relais/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Tester la connexion d'une boîte, ou la relever tout de suite. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await getAccount(id);
  if (!account) return NextResponse.json({ error: "Boîte introuvable." }, { status: 404 });

  const { action } = (await request.json().catch(() => ({}))) as { action?: string };

  if (action === "sync") {
    const result = await readFolder(id, undefined, { force: true });
    return NextResponse.json({ messages: result.messages.length, error: result.error ?? null });
  }

  const test = await testAccount(account);
  await updateAccount(id, { status: test.ok ? "ok" : "erreur", lastError: test.error ?? null });
  return NextResponse.json({ connected: test.ok, error: test.error ?? null });
}
