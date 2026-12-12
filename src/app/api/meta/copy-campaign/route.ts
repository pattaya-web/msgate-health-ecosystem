import { NextResponse } from "next/server";
import { isMetaConfigured } from "@/lib/meta/client";
import { copyCampaignToAccount, planCampaignCopy, targetAccountInfo, type CopyCampaignInput, type CopyStep } from "@/lib/meta/copy-campaign";
import { sessionFromRequest } from "@/lib/auth/request";
import { appendJournal } from "@/lib/pilotage/journal";
import { OutOfScopeError, assertAccountInScope, assertObjectsInScope, associateAccountsFor } from "@/lib/associate/meta-access";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * GET ?accountId= : pixels et état du compte cible.
 * GET ?campaignId= : ce qui sera copié (pubs gardées, pubs ignorées).
 */
export async function GET(request: Request) {
  if (!isMetaConfigured()) return NextResponse.json({ error: "Meta not configured" }, { status: 503 });
  try {
    const params = new URL(request.url).searchParams;
    const scoped = await associateAccountsFor(request);
    const campaignId = params.get("campaignId")?.trim();
    if (campaignId) {
      if (scoped) await assertObjectsInScope([campaignId], scoped);
      return NextResponse.json({ plan: await planCampaignCopy(campaignId) });
    }
    const accountId = params.get("accountId")?.trim();
    if (!accountId) return NextResponse.json({ error: "accountId ou campaignId manquant" }, { status: 400 });
    if (scoped) assertAccountInScope(accountId, scoped);
    return NextResponse.json({ account: await targetAccountInfo(accountId) });
  } catch (error) {
    if (error instanceof OutOfScopeError) return NextResponse.json({ error: error.message }, { status: 403 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Lecture Meta impossible" }, { status: 502 });
  }
}

/** POST : la copie, étape par étape (une ligne JSON par étape). */
export async function POST(request: Request) {
  if (!isMetaConfigured()) return NextResponse.json({ error: "Meta not configured" }, { status: 503 });
  let body: CopyCampaignInput;
  try {
    body = (await request.json()) as CopyCampaignInput;
    if (!body?.sourceCampaignId || !body?.targetAccountId) {
      return NextResponse.json({ error: "Campagne source et compte cible requis" }, { status: 400 });
    }
    const scoped = await associateAccountsFor(request);
    if (scoped) {
      assertAccountInScope(body.targetAccountId, scoped);
      await assertObjectsInScope([body.sourceCampaignId], scoped);
    }
  } catch (error) {
    if (error instanceof OutOfScopeError) return NextResponse.json({ error: error.message }, { status: 403 });
    return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  }
  const who = sessionFromRequest(request)?.email ?? "?";
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: CopyStep | Record<string, unknown>) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        const result = await copyCampaignToAccount(body, send);
        await appendJournal({
          who,
          action: "create",
          level: "campaign",
          objectId: result.campaignId,
          objectName: result.campaignName,
          campaignId: result.campaignId,
          campaignName: result.campaignName,
          accountId: String(body.targetAccountId).replace(/^act_/, ""),
          before: null,
          after: `copie de ${body.sourceCampaignId} : ${result.ads.length} pub(s)${body.pixelId ? `, pixel ${body.pixelId}` : ""}`,
          currency: null,
          source: "uploader",
          note: "copie vers un autre compte",
        }).catch(() => null);
        send({ kind: "done", ...result });
      } catch (error) {
        send({ kind: "error", message: error instanceof Error ? error.message : "Copie impossible" });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
}
