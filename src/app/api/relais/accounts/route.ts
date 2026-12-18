import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import { testAccount } from "@/lib/relais/mail";
import { guessConfigFromDns } from "@/lib/relais/providers";
import { encryptSecret, secretReady } from "@/lib/relais/secret";
import { createAccount, deleteAccount, findAccountByAddress, getAccount, updateAccount } from "@/lib/relais/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Les identifiants d'une boîte ne se touchent qu'en admin. */
function adminOnly(request: Request) {
  return sessionFromRequest(request)?.role !== "admin"
    ? NextResponse.json({ error: "Réservé à l'administrateur." }, { status: 403 })
    : null;
}

/** `?guess=adresse` : les serveurs trouvés pour cette adresse (MX compris). */
export async function GET(request: Request) {
  const email = new URL(request.url).searchParams.get("guess");
  if (!email) return NextResponse.json({ error: "Adresse manquante." }, { status: 400 });
  return NextResponse.json(await guessConfigFromDns(email));
}

export async function POST(request: Request) {
  const denied = adminOnly(request);
  if (denied) return denied;
  if (!secretReady()) {
    return NextResponse.json({ error: "Chiffrement indisponible : AUTH_SECRET n'est pas posée sur le serveur." }, { status: 503 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const address = String(body.address ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!address.includes("@")) return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
    if (!password) return NextResponse.json({ error: "Mot de passe de la boîte obligatoire." }, { status: 400 });
    if (await findAccountByAddress(address)) return NextResponse.json({ error: "Cette boîte est déjà ajoutée." }, { status: 400 });

    const guessed = await guessConfigFromDns(address);
    const account = await createAccount({
      name: String(body.name ?? "").trim() || address.split("@")[0],
      address,
      secret: encryptSecret(password),
      imapHost: String(body.imapHost ?? guessed.imapHost),
      imapPort: Number(body.imapPort ?? guessed.imapPort),
      imapSecure: body.imapSecure === undefined ? guessed.imapSecure : Boolean(body.imapSecure),
      smtpHost: String(body.smtpHost ?? guessed.smtpHost),
      smtpPort: Number(body.smtpPort ?? guessed.smtpPort),
      smtpSecure: body.smtpSecure === undefined ? guessed.smtpSecure : Boolean(body.smtpSecure),
      fromName: body.fromName ? String(body.fromName) : undefined,
      active: true,
      dailyCap: null,
      delayMin: null,
      delayMax: null,
      lastError: null,
      lastSyncAt: null,
    });

    const test = await testAccount(account);
    await updateAccount(account.id, { status: test.ok ? "ok" : "erreur", lastError: test.error ?? null });
    return NextResponse.json({ id: account.id, connected: test.ok, error: test.error ?? null });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ajout impossible" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const denied = adminOnly(request);
  if (denied) return denied;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = String(body.id ?? "");
    const account = await getAccount(id);
    if (!account) return NextResponse.json({ error: "Boîte introuvable." }, { status: 404 });

    const patch: Record<string, unknown> = {};
    for (const key of ["name", "fromName", "signature", "imapHost", "smtpHost"] as const) {
      if (body[key] !== undefined) patch[key] = String(body[key]);
    }
    for (const key of ["imapPort", "smtpPort"] as const) {
      if (body[key] !== undefined) patch[key] = Number(body[key]);
    }
    for (const key of ["imapSecure", "smtpSecure", "active"] as const) {
      if (body[key] !== undefined) patch[key] = Boolean(body[key]);
    }
    for (const key of ["dailyCap", "hourlyCap", "delayMin", "delayMax"] as const) {
      if (body[key] !== undefined) patch[key] = body[key] === null || body[key] === "" ? null : Number(body[key]);
    }
    const password = body.password ? String(body.password) : "";
    if (password) patch.secret = encryptSecret(password);

    const updated = await updateAccount(id, patch);
    if (!updated) return NextResponse.json({ error: "Boîte introuvable." }, { status: 404 });

    // Les identifiants ou les serveurs ont bougé : on revérifie tout de suite.
    const touchedConnection = Boolean(password || body.imapHost || body.smtpHost || body.imapPort || body.smtpPort);
    if (touchedConnection) {
      const test = await testAccount(updated);
      await updateAccount(id, { status: test.ok ? "ok" : "erreur", lastError: test.error ?? null });
      return NextResponse.json({ connected: test.ok, error: test.error ?? null });
    }
    return NextResponse.json({ connected: updated.status === "ok" });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Modification impossible" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const denied = adminOnly(request);
  if (denied) return denied;
  const { id } = (await request.json().catch(() => ({}))) as { id?: string };
  if (!id) return NextResponse.json({ error: "Boîte manquante." }, { status: 400 });
  const removed = await deleteAccount(id);
  return NextResponse.json({ removed });
}
