import { NextResponse } from "next/server";
import { unreadOf } from "@/lib/relais/inbox";
import { campaignCounts, estimateMinutes } from "@/lib/relais/sender";
import { activeRecipients, getSettings, listAccounts, listCampaigns, listTemplates, saveSettings, sentToday, settingsFor } from "@/lib/relais/store";
import { secretReady } from "@/lib/relais/secret";
import type { RelaisSettings } from "@/lib/relais/types";

export const dynamic = "force-dynamic";

/** Tout ce que l'écran Relais affiche d'un coup : boîtes, envois, réglages. */
export async function GET() {
  const [accounts, campaigns, templates, recipients, settings] = await Promise.all([
    listAccounts(),
    listCampaigns(),
    listTemplates(),
    activeRecipients(),
    getSettings(),
  ]);

  const accountViews = await Promise.all(
    accounts.map(async (account) => {
      const own = await settingsFor(account);
      const { secret: _secret, ...rest } = account;
      void _secret;
      return {
        ...rest,
        sentToday: await sentToday(account.id),
        unread: unreadOf(account.id),
        effective: own,
      };
    }),
  );

  return NextResponse.json({
    ready: secretReady(),
    accounts: accountViews,
    campaigns: campaigns.slice(0, 20).map((campaign) => ({
      id: campaign.id,
      accountId: campaign.accountId,
      subject: campaign.subject,
      status: campaign.status,
      lastError: campaign.lastError ?? null,
      waitNote: campaign.status === "en_cours" ? (campaign.waitNote ?? null) : null,
      nextAt: campaign.nextAt ?? null,
      createdAt: campaign.createdAt,
      finishedAt: campaign.finishedAt ?? null,
      ...campaignCounts(campaign),
    })),
    templates,
    recipients: recipients.length,
    settings,
    estimate: estimateMinutes(recipients.length, settings),
  });
}

/** Les réglages généraux : quota du jour, délais, fréquence de relève. */
export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<RelaisSettings>;
    const dailyCap = Number(body.dailyCap);
    const hourlyCap = Number(body.hourlyCap);
    const delayMin = Number(body.delayMin);
    const delayMax = Number(body.delayMax);
    const syncInterval = Number(body.syncInterval);

    if (!Number.isFinite(dailyCap) || dailyCap < 1 || dailyCap > 10_000) {
      return NextResponse.json({ error: "Le quota du jour doit être entre 1 et 10 000." }, { status: 400 });
    }
    if (!Number.isFinite(hourlyCap) || hourlyCap < 1 || hourlyCap > 10_000) {
      return NextResponse.json({ error: "Les mails par heure doivent être entre 1 et 10 000." }, { status: 400 });
    }
    if (!Number.isFinite(delayMin) || delayMin < 1) {
      return NextResponse.json({ error: "Le délai minimum doit être d'au moins 1 seconde." }, { status: 400 });
    }
    if (!Number.isFinite(delayMax) || delayMax < delayMin) {
      return NextResponse.json({ error: "Le délai maximum doit être supérieur au minimum." }, { status: 400 });
    }

    const settings = await saveSettings({
      dailyCap,
      hourlyCap,
      delayMin,
      delayMax,
      syncInterval: Number.isFinite(syncInterval) && syncInterval >= 30 ? syncInterval : undefined,
    });
    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Enregistrement impossible" }, { status: 500 });
  }
}
