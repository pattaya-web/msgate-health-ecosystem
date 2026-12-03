import { NextResponse } from "next/server";
import { isMetaConfigured } from "@/lib/meta/client";
import { getAdTargets } from "@/lib/meta/ad-targets";
import { associateAccountsFor } from "@/lib/associate/meta-access";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Une page de l'Ads Manager demande ses pubs par paquets de 200 au plus. */
const MAX_IDS = 200;

/** Le CPA max (prix du produit ÷ ROAS cible) de chaque pub, pour l'afficher à côté de la créa. */
export async function POST(request: Request) {
  if (!isMetaConfigured()) return NextResponse.json({ error: "Meta not configured" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.map(String).filter(Boolean).slice(0, MAX_IDS) : [];
  if (!ids.length) return NextResponse.json({ ok: true, targets: {}, errors: [] });

  try {
    const { targets, errors } = await getAdTargets(ids);
    // Associé : seulement les pubs de ses comptes.
    const scoped = await associateAccountsFor(request);
    const visible = scoped
      ? Object.fromEntries(Object.entries(targets).filter(([, target]) => scoped.includes(target.accountId)))
      : targets;
    return NextResponse.json({ ok: true, targets: visible, errors: scoped ? [] : errors });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "CPA max indisponible" },
      { status: 502 }
    );
  }
}
