import { NextResponse } from "next/server";
import { isMetaConfigured } from "@/lib/meta/client";
import { getAdsetAge, setAdsetAgeMax } from "@/lib/meta/write";
import { OutOfScopeError, assertObjectsInScope, associateAccountsFor } from "@/lib/associate/meta-access";
import { sessionFromRequest } from "@/lib/auth/request";
import { appendJournal, snapshotEntity } from "@/lib/pilotage/journal";

export const dynamic = "force-dynamic";

const isId = (value: unknown): value is string => typeof value === "string" && /^\d{5,30}$/.test(value);

/** Âge ciblé par un ad set : GET ?id= pour lire, POST { id, ageMax } pour fixer un âge max strict. */
export async function GET(request: Request) {
  if (!isMetaConfigured()) return NextResponse.json({ error: "Meta not configured" }, { status: 503 });
  const id = new URL(request.url).searchParams.get("id");
  if (!isId(id)) return NextResponse.json({ error: "id d'ad set attendu" }, { status: 400 });
  try {
    const scoped = await associateAccountsFor(request);
    if (scoped) await assertObjectsInScope([id], scoped);
    return NextResponse.json({ ok: true, ...(await getAdsetAge(id)) });
  } catch (error) {
    if (error instanceof OutOfScopeError) return NextResponse.json({ error: error.message }, { status: 403 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Lecture impossible" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  if (!isMetaConfigured()) return NextResponse.json({ error: "Meta not configured" }, { status: 503 });
  try {
    const body = (await request.json()) as { id?: unknown; ageMax?: unknown };
    if (!isId(body.id) || typeof body.ageMax !== "number") {
      return NextResponse.json({ error: "Attendu { id, ageMax }" }, { status: 400 });
    }
    const scoped = await associateAccountsFor(request);
    if (scoped) await assertObjectsInScope([body.id], scoped);
    const before = await getAdsetAge(body.id);
    const after = await setAdsetAgeMax({ id: body.id, ageMax: body.ageMax });
    try {
      const snap = await snapshotEntity(body.id, "adset");
      await appendJournal({
        who: sessionFromRequest(request)?.email ?? "?",
        action: "note",
        level: "adset",
        objectId: body.id,
        objectName: after.name,
        campaignId: snap?.campaignId ?? null,
        campaignName: snap?.campaignName ?? "",
        accountId: snap?.accountId ?? null,
        before: `Âge ${before.ageMin}-${before.ageMax}${before.advantageAudience ? " (Advantage+)" : ""}`,
        after: `Âge ${after.ageMin}-${after.ageMax} strict`,
        currency: null,
        source: "ads",
        note: "Âge max du ciblage",
      });
    } catch {
      // Le journal ne bloque jamais une modification déjà faite chez Meta.
    }
    return NextResponse.json({ ok: true, before, after });
  } catch (error) {
    if (error instanceof OutOfScopeError) return NextResponse.json({ error: error.message }, { status: 403 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Modification impossible" }, { status: 502 });
  }
}
