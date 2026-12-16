import { NextResponse } from "next/server";
import { campaignCounts, startCampaign } from "@/lib/relais/sender";
import { getCampaign, getTemplate, listCampaigns, saveCampaign, setCampaignStatus } from "@/lib/relais/store";
import type { RelaisAttachment } from "@/lib/relais/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const campaigns = await listCampaigns();
  return NextResponse.json({
    campaigns: campaigns.map((campaign) => ({
      id: campaign.id,
      accountId: campaign.accountId,
      subject: campaign.subject,
      status: campaign.status,
      lastError: campaign.lastError ?? null,
      nextAt: campaign.nextAt ?? null,
      createdAt: campaign.createdAt,
      finishedAt: campaign.finishedAt ?? null,
      ...campaignCounts(campaign),
    })),
  });
}

/**
 * Lancer un envoi depuis une ou plusieurs boîtes, ou piloter une file en
 * cours (pause, reprise, arrêt).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "pause" | "resume" | "cancel";
      campaignId?: string;
      accountIds?: string[];
      templateId?: string;
      recipientIds?: string[];
      subject?: string;
      bodyHtml?: string;
      attachments?: RelaisAttachment[];
    };

    if (body.action) {
      if (!body.campaignId) return NextResponse.json({ error: "Envoi introuvable." }, { status: 400 });
      const campaign = await getCampaign(body.campaignId);
      if (!campaign) return NextResponse.json({ error: "Envoi introuvable." }, { status: 404 });

      if (body.action === "pause") await setCampaignStatus(campaign.id, "en_pause");
      else if (body.action === "resume") await setCampaignStatus(campaign.id, "en_cours", { nextAt: new Date().toISOString(), lastError: null });
      else {
        for (const send of campaign.sends) if (send.status === "en_attente") send.status = "annule";
        campaign.status = "termine";
        campaign.finishedAt = new Date().toISOString();
        campaign.nextAt = null;
        await saveCampaign(campaign);
      }
      return NextResponse.json({ ok: true });
    }

    const accountIds = (body.accountIds ?? []).filter(Boolean);
    if (!accountIds.length) return NextResponse.json({ error: "Choisis au moins une boîte expéditrice." }, { status: 400 });

    // Mass mail : l'objet et le texte écrits à l'écran ; sinon un message prédéfini.
    const written =
      body.subject !== undefined || body.bodyHtml !== undefined
        ? { subject: String(body.subject ?? ""), bodyHtml: String(body.bodyHtml ?? ""), attachments: body.attachments ?? [] }
        : null;
    const template = written ?? (body.templateId ? await getTemplate(body.templateId) : null);
    if (!template) return NextResponse.json({ error: "Choisis le message à envoyer." }, { status: 400 });
    if (!template.subject.trim()) return NextResponse.json({ error: "L'objet du message est vide." }, { status: 400 });
    if (!template.bodyHtml.trim()) return NextResponse.json({ error: "Le message est vide." }, { status: 400 });

    const started: string[] = [];
    const errors: string[] = [];
    for (const accountId of accountIds) {
      const result = await startCampaign({
        accountId,
        subject: template.subject,
        bodyHtml: template.bodyHtml,
        attachments: template.attachments,
        recipientIds: body.recipientIds,
      });
      if (result.ok && result.campaign) started.push(result.campaign.id);
      else if (result.error) errors.push(result.error);
    }

    if (!started.length) return NextResponse.json({ error: errors[0] ?? "Aucun envoi lancé." }, { status: 400 });
    return NextResponse.json({ started, errors });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Envoi impossible" }, { status: 500 });
  }
}
