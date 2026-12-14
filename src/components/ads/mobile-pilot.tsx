"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useMounted } from "@/lib/use-mounted";
import { createPortal } from "react-dom";
/* eslint-disable @next/next/no-img-element -- miniatures fbcdn signées, l'optimiseur ne peut pas les garder. */
import { ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Image as ImageIcon, Loader2, Pencil, Play, X } from "lucide-react";
import { toast } from "sonner";
import { useRoasTone } from "@/components/ads/roas-tone";
import { cn, formatCurrency, formatCreatedFr, formatNumber } from "@/lib/utils";
import { PHASE_TABS, BUCKET_LABELS, type CampaignBucket, type PhaseTab } from "@/lib/meta/buckets";
import { isAccountKilled, isCampaignLive } from "@/lib/meta/account-flow";
import type {
  AccountNode,
  AdNode,
  AdsetNode,
  BucketGroup,
  CampaignNode,
  EntityLevel,
  EntityStatus,
  Metrics,
} from "@/lib/meta/types";
import { BudgetCell, StatusToggle, loadCreative } from "@/components/ads/bits";
import { copyText } from "@/components/ads/creative-panel";
import { adDelivery, deliveryReasons } from "@/lib/meta/delivery";
import { liveCreatives, missingCreatives, needsRefill } from "@/lib/meta/refill";
import { askName } from "@/components/ads/rename-dialog";

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

const PHASE_CHIP: Record<CampaignBucket, string> = {
  hyperscaling: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  scaling: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  testing: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  other: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};


const money = (value: number) => (value >= 1000 ? formatCurrency(value) : `${value.toFixed(0)}$`);

/** Vue Lead : leads, CPL, CPM à la place des achats, du CPA et du ROAS ; pas de refill créa. */
const LeadViewContext = createContext(false);
const cplOf = (metrics: Metrics) => (metrics.leads ? metrics.spend / metrics.leads : 0);
const cpmOf = (metrics: Metrics) => (metrics.impressions ? (metrics.spend / metrics.impressions) * 1000 : 0);

/** Same columns as desktop: Spend · Achats · CPA · CPC · CTR · ROAS */
function StatRow({
  metrics,
  large,
  compact,
}: {
  metrics: Metrics;
  large?: boolean;
  compact?: boolean;
}) {
  const roasTone = useRoasTone();
  const lead = useContext(LeadViewContext);
  const dark = "text-slate-900 dark:text-slate-50";
  const cells: ReadonlyArray<{ label: string; value: string; className: string }> = lead
    ? [
        { label: "Spend", value: money(metrics.spend), className: dark },
        { label: "Leads", value: metrics.leads ? formatNumber(metrics.leads) : "—", className: dark },
        { label: "CPL", value: cplOf(metrics) ? cplOf(metrics).toFixed(2) : "—", className: dark },
        { label: "CPC", value: metrics.cpc ? metrics.cpc.toFixed(2) : "—", className: dark },
        { label: "CTR", value: metrics.ctr ? `${metrics.ctr.toFixed(1)}%` : "—", className: dark },
        { label: "CPM", value: cpmOf(metrics) ? cpmOf(metrics).toFixed(2) : "—", className: dark },
      ]
    : [
          { label: "Spend", value: money(metrics.spend), className: "text-slate-900 dark:text-slate-50" },
          {
            label: "Achats",
            value: metrics.purchases ? formatNumber(metrics.purchases) : "—",
            className: "text-slate-900 dark:text-slate-50",
          },
          {
            label: "CPA",
            value: metrics.purchases > 0 ? (metrics.spend / metrics.purchases).toFixed(2) : "—",
            className: "text-slate-900 dark:text-slate-50",
          },
          {
            label: "CPC",
            value: metrics.cpc ? metrics.cpc.toFixed(2) : "—",
            className: "text-slate-900 dark:text-slate-50",
          },
          {
            label: "CTR",
            value: metrics.ctr ? `${metrics.ctr.toFixed(1)}%` : "—",
            className: "text-slate-900 dark:text-slate-50",
          },
          {
            label: "ROAS",
            value: metrics.roas ? metrics.roas.toFixed(2) : "—",
            className: roasTone(metrics.roas),
          },
        ];
  return (
    <div className="grid grid-cols-6 gap-1 text-center tabular-nums">
      {cells.map((cell) => (
        <div key={cell.label}>
          <p
            className={cn(
              "font-medium uppercase leading-none text-slate-400",
              compact ? "text-[8px]" : "text-[9.5px]"
            )}
          >
            {cell.label}
          </p>
          <p
            className={cn(
              "mt-0.5 font-semibold leading-none",
              compact ? "text-[11px]" : large ? "text-[15px]" : "text-[13px]",
              cell.className
            )}
          >
            {cell.value}
          </p>
        </div>
      ))}
    </div>
  );
}

type FlatCampaign = {
  key: string;
  bucket: CampaignBucket;
  account: AccountNode;
  campaign: CampaignNode;
};

/** Les campagnes rangées par compte pub (le plus dépensier d'abord), puis par dépense. */
function byAccount(rows: FlatCampaign[]): FlatCampaign[] {
  const spendOf = new Map<string, number>();
  for (const row of rows) spendOf.set(row.account.accountId, (spendOf.get(row.account.accountId) ?? 0) + row.campaign.metrics.spend);
  return [...rows].sort(
    (a, b) =>
      (spendOf.get(b.account.accountId) ?? 0) - (spendOf.get(a.account.accountId) ?? 0) ||
      a.account.accountId.localeCompare(b.account.accountId) ||
      b.campaign.metrics.spend - a.campaign.metrics.spend
  );
}

function flattenCampaigns(groups: BucketGroup[]): FlatCampaign[] {
  const byCampaign = new Map<string, FlatCampaign>();

  for (const group of groups) {
    for (const account of group.accounts) {
      if (isAccountKilled(account)) continue;

      const live = account.campaigns.filter(isCampaignLive);
      if (!live.length) continue;

      for (const campaign of live) {
        if (byCampaign.has(campaign.id)) continue;
        byCampaign.set(campaign.id, {
          key: campaign.id,
          bucket: group.bucket,
          account,
          campaign,
        });
      }
    }
  }

  return [...byCampaign.values()].sort(
    (a, b) => b.campaign.metrics.spend - a.campaign.metrics.spend
  );
}

type WriteFn = (
  level: EntityLevel,
  id: string,
  patch: { status?: EntityStatus; dailyBudget?: number; name?: string },
  label: string
) => Promise<void>;

type ZipFn = (ids: string[], label: string, key: string) => Promise<void>;

const adIdsOfAdset = (adset: AdsetNode) => adset.ads.map((ad) => ad.id);
const adIdsOfCampaign = (campaign: CampaignNode) => campaign.adsets.flatMap(adIdsOfAdset);

function DownloadBtn({
  busy,
  onClick,
  label = "Créa",
}: {
  busy?: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      title="Télécharger les créa"
      disabled={busy}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className="inline-flex h-6 items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 text-[9px] font-semibold text-emerald-700 disabled:opacity-50 dark:bg-emerald-500/15 dark:text-emerald-300"
    >
      {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ *
 * Sheet shell (full-screen on phone)
 * ------------------------------------------------------------------ */

function Sheet({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  layer = 80,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Higher for nested sheets (ad set over campaign). */
  layer?: number;
}) {
  const mounted = useMounted();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 flex flex-col justify-end bg-slate-950/40 lg:hidden"
      style={{ zIndex: layer }}
    >
      <button type="button" aria-label="Fermer" className="min-h-[12vh] shrink-0" onClick={onClose} />
      <div className="flex max-h-[88vh] min-h-0 flex-col rounded-t-2xl bg-white shadow-2xl dark:bg-slate-950">
        <div className="relative flex shrink-0 items-center gap-1.5 border-b border-slate-900/[0.06] px-2.5 pb-2 pt-3 dark:border-white/[0.08]">
          <div className="absolute left-1/2 top-1.5 h-0.5 w-8 -translate-x-1/2 rounded-full bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[13px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {title}
            </p>
            {subtitle ? (
              <p className="truncate text-[10px] text-slate-400">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 pt-1.5">{children}</div>
        {footer ? (
          <div className="shrink-0 border-t border-slate-900/[0.06] bg-white px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-white/[0.08] dark:bg-slate-950">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ *
 * Une créa : miniature, état Meta, stats lisibles, actions (comme sur ordinateur)
 * ------------------------------------------------------------------ */

/** Les 6 chiffres d'une créa, en 3 colonnes, avec leur nom au-dessus. */
function AdStats({ metrics }: { metrics: Metrics }) {
  const roasTone = useRoasTone();
  const lead = useContext(LeadViewContext);
  const dark = "text-slate-900 dark:text-slate-50";
  const cells: Array<{ label: string; value: string; className: string }> = lead
    ? [
        { label: "Dépensé", value: money(metrics.spend), className: dark },
        { label: "Leads", value: metrics.leads ? formatNumber(metrics.leads) : "0", className: dark },
        { label: "Coût / lead", value: cplOf(metrics) ? `${cplOf(metrics).toFixed(2)}$` : "—", className: dark },
        { label: "CTR", value: metrics.ctr ? `${metrics.ctr.toFixed(2)}%` : "—", className: dark },
        { label: "CPC", value: metrics.cpc ? `${metrics.cpc.toFixed(2)}$` : "—", className: dark },
        { label: "CPM", value: cpmOf(metrics) ? `${cpmOf(metrics).toFixed(2)}$` : "—", className: dark },
      ]
    : [
        { label: "Dépensé", value: money(metrics.spend), className: dark },
        { label: "Achats", value: metrics.purchases ? formatNumber(metrics.purchases) : "0", className: dark },
        { label: "ROAS", value: metrics.roas ? metrics.roas.toFixed(2) : "—", className: roasTone(metrics.roas) },
        { label: "CPA", value: metrics.purchases > 0 ? `${(metrics.spend / metrics.purchases).toFixed(2)}$` : "—", className: dark },
        { label: "CTR", value: metrics.ctr ? `${metrics.ctr.toFixed(2)}%` : "—", className: dark },
        { label: "CPC", value: metrics.cpc ? `${metrics.cpc.toFixed(2)}$` : "—", className: dark },
      ];
  return (
    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-slate-900/[0.06] tabular-nums dark:bg-white/[0.08]">
      {cells.map((cell) => (
        <div key={cell.label} className="bg-slate-50 px-2 py-1.5 dark:bg-slate-900">
          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{cell.label}</p>
          <p className={cn("text-[15px] font-semibold leading-tight", cell.className)}>{cell.value}</p>
        </div>
      ))}
    </div>
  );
}

function ActionButton({
  label,
  tone = "slate",
  busy,
  onClick,
  children,
}: {
  label: string;
  tone?: "slate" | "green" | "violet";
  busy?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={cn(
        "flex h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[10.5px] font-semibold transition-colors disabled:opacity-50",
        tone === "violet" && "bg-violet-50 text-violet-700 active:bg-violet-100 dark:bg-violet-500/15 dark:text-violet-300",
        tone === "green" && "bg-green-50 text-green-700 active:bg-green-100 dark:bg-green-500/15 dark:text-green-300",
        tone === "slate" && "bg-slate-100 text-slate-600 active:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
      <span className="max-w-full truncate px-0.5">{label}</span>
    </button>
  );
}

function AdCard({
  ad,
  busy,
  onWrite,
  onOpen,
  onZip,
}: {
  ad: AdNode;
  busy: Record<string, boolean>;
  onWrite: WriteFn;
  onOpen: (adId: string) => void;
  onZip: ZipFn;
}) {
  const zipKey = `dl-${ad.id}`;
  const paused = ad.status !== "ACTIVE";
  const delivery = adDelivery(ad);
  const reasons = deliveryReasons(ad);
  const blocked = delivery.kind === "rejected" || delivery.kind === "error" || delivery.kind === "billing";
  const created = formatCreatedFr(ad.createdTime);

  /** Ouvre le lien de la pub. L'onglet s'ouvre tout de suite (sinon Safari le bloque après l'attente). */
  const openLink = async () => {
    const tab = window.open("", "_blank");
    const creative = await loadCreative(ad.id);
    if (!creative?.link) {
      tab?.close();
      toast.error(creative ? "Pas de lien sur cette pub" : "Créa indisponible");
      return;
    }
    if (tab) tab.location.href = creative.link;
    else window.location.href = creative.link;
  };
  const copyPostId = async () => {
    const creative = await loadCreative(ad.id);
    if (!creative?.postId) {
      toast.error(creative ? "Pas de post ID" : "Créa indisponible");
      return;
    }
    void copyText(creative.postId, "Post ID copié");
  };

  return (
    <div
      className={cn(
        "rounded-xl bg-white p-2.5 ring-1 ring-slate-900/[0.07] dark:bg-slate-900 dark:ring-white/[0.08]",
        blocked && "bg-rose-50/80 ring-rose-500/30 dark:bg-rose-500/10 dark:ring-rose-400/30",
        paused && !blocked && "opacity-60"
      )}
    >
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={() => onOpen(ad.id)}
          aria-label="Voir la créa"
          className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-900/[0.06] dark:bg-slate-800"
        >
          {ad.thumbnailUrl ? (
            <img src={ad.thumbnailUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="m-auto h-5 w-5 text-slate-300" />
          )}
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-0.5 bg-slate-950/60 py-0.5 text-[9.5px] font-semibold text-white">
            <Play className="h-2.5 w-2.5" /> Voir
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <button type="button" onClick={() => onOpen(ad.id)} className="min-w-0 flex-1 text-left">
              <p className="break-words text-[14px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                {ad.name?.trim() || ad.id}
              </p>
            </button>
            <StatusToggle
              status={ad.status}
              disabled={busy[ad.id]}
              onToggle={(next) => void onWrite("ad", ad.id, { status: next }, next === "ACTIVE" ? "Pub activée" : "Pub en pause")}
            />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide", delivery.className)}>
              {delivery.label}
            </span>
            {created ? <span className="text-[11px] tabular-nums text-slate-400">créée {created}</span> : null}
          </div>
        </div>
      </div>

      {blocked || (reasons.length && delivery.kind !== "parent-off" && delivery.kind !== "off") ? (
        <div className="mt-2 space-y-0.5 rounded-lg bg-rose-100/70 px-2 py-1.5 text-[11.5px] leading-snug text-rose-800 dark:bg-rose-500/15 dark:text-rose-200">
          {reasons.length ? (
            reasons.slice(0, 3).map((reason) => <p key={reason}>{reason}</p>)
          ) : (
            <p>{delivery.kind === "rejected" ? "Rejetée par Meta (motif non donné) : ouvre la pub dans Meta pour faire appel." : "Ne tourne pas : vois le détail dans Meta."}</p>
          )}
        </div>
      ) : null}

      <div className="mt-2">
        <AdStats metrics={ad.metrics} />
      </div>

      <div className="mt-2 grid grid-cols-5 gap-1.5">
        <ActionButton label="Créa" tone="violet" onClick={() => onOpen(ad.id)}>
          <ImageIcon className="h-4 w-4" />
        </ActionButton>
        <ActionButton label="Lien" tone="green" onClick={() => void openLink()}>
          <ExternalLink className="h-4 w-4" />
        </ActionButton>
        <ActionButton label="Post ID" onClick={() => void copyPostId()}>
          <Copy className="h-4 w-4" />
        </ActionButton>
        <ActionButton label="Télécharger" busy={busy[zipKey]} onClick={() => void onZip([ad.id], ad.name || ad.id, zipKey)}>
          <Download className="h-4 w-4" />
        </ActionButton>
        <ActionButton
          label="Renommer"
          onClick={() =>
            void askName("Renommer la pub", ad.name).then((next) => {
              if (next) void onWrite("ad", ad.id, { name: next }, "Renommé sur Meta");
            })
          }
        >
          <Pencil className="h-4 w-4" />
        </ActionButton>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Ad set → ses créas (une fenêtre par-dessus la campagne)
 * ------------------------------------------------------------------ */

function AdsetSheet({
  adset,
  accountName,
  busy,
  onClose,
  onWrite,
  onOpenAd,
  onZip,
}: {
  adset: AdsetNode;
  accountName: string;
  busy: Record<string, boolean>;
  onClose: () => void;
  onWrite: WriteFn;
  onOpenAd: (adId: string) => void;
  onZip: ZipFn;
}) {
  const ads = useMemo(
    () =>
      [...adset.ads]
        .filter((ad) => Boolean(ad.id))
        // Les créas actives d'abord, les off tout en bas ; chaque groupe par dépense.
        .sort((a, b) => Number(b.status === "ACTIVE") - Number(a.status === "ACTIVE") || b.metrics.spend - a.metrics.spend),
    [adset.ads]
  );
  const created = formatCreatedFr(adset.createdTime);
  const zipKey = `zip-a:${adset.id}`;

  return (
    <Sheet
      open
      layer={90}
      title={adset.name}
      subtitle={`${accountName} · ${ads.length} créa${ads.length > 1 ? "s" : ""}${created ? ` · créé ${created}` : ""}`}
      onClose={onClose}
    >
      <div className="space-y-2">
        <div className="rounded-lg bg-slate-50 px-2 py-2 dark:bg-slate-900">
          <div className="mb-1.5 flex items-center gap-1.5">
            <StatusToggle
              status={adset.status}
              disabled={busy[adset.id]}
              onToggle={(next) => void onWrite("adset", adset.id, { status: next }, next === "ACTIVE" ? "Ad set activé" : "Ad set en pause")}
            />
            <span className="text-[11px] font-semibold text-slate-500">Ad set</span>
            <span className="ml-auto">
              <DownloadBtn label="Toutes les créas" busy={busy[zipKey]} onClick={() => void onZip(adIdsOfAdset(adset), adset.name, zipKey)} />
            </span>
          </div>
          <StatRow metrics={adset.metrics} large />
        </div>
        {ads.length ? (
          ads.map((ad) => <AdCard key={ad.id} ad={ad} busy={busy} onWrite={onWrite} onOpen={onOpenAd} onZip={onZip} />)
        ) : (
          <p className="py-6 text-center text-[12px] text-slate-400">Aucune créa</p>
        )}
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ *
 * Campaign sheet → ad sets (clickable)
 * ------------------------------------------------------------------ */

function AdsetPilotRow({
  adset,
  currency,
  cbo,
  busy,
  onWrite,
  onOpen,
}: {
  adset: AdsetNode;
  currency: string;
  cbo: boolean;
  busy: Record<string, boolean>;
  onWrite: WriteFn;
  onOpen: () => void;
}) {
  const roasTone = useRoasTone();
  const lead = useContext(LeadViewContext);
  const created = formatCreatedFr(adset.createdTime);
  const live = liveCreatives(adset);
  // Le refill créa ne vaut pas pour les campagnes de leads.
  const refill = lead ? false : needsRefill(adset);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-2.5 text-left transition-colors active:bg-emerald-50 dark:bg-slate-900/80 dark:active:bg-emerald-500/10"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <StatusToggle
          status={adset.status}
          disabled={busy[adset.id]}
          onToggle={(next) =>
            void onWrite(
              "adset",
              adset.id,
              { status: next },
              next === "ACTIVE" ? "Ad set activé" : "Ad set en pause"
            )
          }
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <p className="min-w-0 truncate text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">
            {adset.name}
          </p>
          {lead ? (
            <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200" title="Coût par lead">
              {cplOf(adset.metrics) ? `CPL ${cplOf(adset.metrics).toFixed(2)}` : "—"}
            </span>
          ) : (
            <span className={cn("shrink-0 text-[10px] font-semibold tabular-nums", roasTone(adset.metrics.roas))}>
              {adset.metrics.roas ? `${adset.metrics.roas.toFixed(2)}x` : "—"}
            </span>
          )}
        </div>
        <p className="mt-0.5 flex items-center gap-1 text-[10px] tabular-nums text-slate-400">
          {refill ? (
            <span className="rounded bg-amber-500 px-1 py-px font-bold uppercase tracking-wide text-white">
              Refill +{missingCreatives(adset)} créa{missingCreatives(adset) > 1 ? "s" : ""}
            </span>
          ) : (
            <span>{live} créa</span>
          )}
          {created ? <span>· {created}</span> : null}
        </p>
      </div>
      <span
        role="button"
        tabIndex={0}
        title="Renommer l'ad set"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 ring-1 ring-slate-200 dark:text-slate-300 dark:ring-slate-700"
        onClick={(event) => {
          event.stopPropagation();
          void askName("Renommer l'ad set", adset.name).then((next) => {
            if (next) void onWrite("adset", adset.id, { name: next }, "Renommé sur Meta");
          });
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <Pencil className="h-3 w-3" />
      </span>
      <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-800 dark:text-slate-100">
        {money(adset.metrics.spend)}
      </span>
      <div onClick={(event) => event.stopPropagation()}>
        <BudgetCell
          value={adset.dailyBudget}
          currency={currency}
          editable={!cbo}
          onSave={(next) => onWrite("adset", adset.id, { dailyBudget: next }, "Budget ad set OK")}
        />
      </div>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
    </button>
  );
}

function CampaignSheet({
  row,
  busy,
  onClose,
  onWrite,
  onOpenAd,
  onZip,
}: {
  row: FlatCampaign;
  busy: Record<string, boolean>;
  onClose: () => void;
  onWrite: WriteFn;
  onOpenAd: (adId: string) => void;
  onZip: ZipFn;
}) {
  const { campaign, account, bucket } = row;
  const lead = useContext(LeadViewContext);
  const [adsetId, setAdsetId] = useState<string | null>(null);
  const selectedAdset = adsetId
    ? campaign.adsets.find((item) => item.id === adsetId) || null
    : null;
  const zipKey = `zip-c:${campaign.id}`;

  return (
    <>
      <Sheet
        open
        title={campaign.name}
        subtitle={`${account.name}${formatCreatedFr(campaign.createdTime) ? ` · créé ${formatCreatedFr(campaign.createdTime)}` : ""}`}
        onClose={onClose}
      >
        <div className="space-y-1.5">
          <div className="rounded-lg bg-slate-50 px-2 py-1.5 dark:bg-slate-900">
            <div className="flex items-center gap-1.5">
              <StatusToggle
                status={campaign.status}
                disabled={busy[campaign.id]}
                onToggle={(next) =>
                  void onWrite(
                    "campaign",
                    campaign.id,
                    { status: next },
                    next === "ACTIVE" ? "Campagne activée" : "Campagne en pause"
                  )
                }
              />
              {lead ? (
                <span className="rounded bg-sky-50 px-1 py-px text-[9px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">Leads</span>
              ) : (
                <span className={cn("rounded px-1 py-px text-[9px] font-semibold", PHASE_CHIP[bucket])}>
                  {BUCKET_LABELS[bucket]}
                </span>
              )}
              <button
                type="button"
                title="Renommer la campagne"
                className="inline-flex h-6 items-center gap-0.5 rounded-md bg-white px-1.5 text-[9px] font-semibold uppercase text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
                onClick={() =>
                  void askName("Renommer la campagne", campaign.name).then((next) => {
                    if (next) void onWrite("campaign", campaign.id, { name: next }, "Renommé sur Meta");
                  })
                }
              >
                <Pencil className="h-2.5 w-2.5" />
                Renommer
              </button>
              <DownloadBtn
                busy={busy[zipKey]}
                onClick={() => void onZip(adIdsOfCampaign(campaign), campaign.name, zipKey)}
              />
              <span className="ml-auto">
                <BudgetCell
                  tone="quiet"
                  value={campaign.dailyBudget}
                  currency={account.currency}
                  editable={campaign.budgetLevel === "campaign"}
                  onSave={(next) =>
                    onWrite("campaign", campaign.id, { dailyBudget: next }, "Budget campagne OK")
                  }
                />
              </span>
            </div>
            <div className="mt-1.5">
              <StatRow metrics={campaign.metrics} large />
            </div>
          </div>

          {[...campaign.adsets]
            .sort(
              (a, b) =>
                Number(b.status === "ACTIVE" && b.effectiveStatus === "ACTIVE") - Number(a.status === "ACTIVE" && a.effectiveStatus === "ACTIVE") ||
                b.metrics.spend - a.metrics.spend
            )
            .map((adset) => (
            <AdsetPilotRow
              key={adset.id}
              adset={adset}
              currency={account.currency}
              cbo={campaign.budgetLevel === "campaign"}
              busy={busy}
              onWrite={onWrite}
              onOpen={() => setAdsetId(adset.id)}
            />
          ))}
        </div>
      </Sheet>

      {selectedAdset ? (
        <AdsetSheet
          adset={selectedAdset}
          accountName={account.name}
          busy={busy}
          onClose={() => setAdsetId(null)}
          onWrite={onWrite}
          onOpenAd={onOpenAd}
          onZip={onZip}
        />
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Main mobile surface
 * ------------------------------------------------------------------ */

/** Tri du téléphone : une pastille par KPI, comme les en-têtes de colonnes sur ordinateur. */
type MobileSortKey = "spend" | "purchases" | "cpa" | "cpc" | "ctr" | "roas" | "leads" | "cpl" | "cpm";
const MOBILE_SORTS: Record<"ecom" | "lead", Array<{ key: MobileSortKey; label: string }>> = {
  ecom: [
    { key: "spend", label: "Spend" },
    { key: "purchases", label: "Achats" },
    { key: "cpa", label: "CPA" },
    { key: "cpc", label: "CPC" },
    { key: "ctr", label: "CTR" },
    { key: "roas", label: "ROAS" },
  ],
  lead: [
    { key: "spend", label: "Spend" },
    { key: "leads", label: "Leads" },
    { key: "cpl", label: "CPL" },
    { key: "cpc", label: "CPC" },
    { key: "ctr", label: "CTR" },
    { key: "cpm", label: "CPM" },
  ],
};

function mobileSortValue(metrics: Metrics, key: MobileSortKey) {
  if (key === "cpa") return metrics.purchases > 0 ? metrics.spend / metrics.purchases : 0;
  if (key === "leads") return metrics.leads ?? 0;
  if (key === "cpl") return cplOf(metrics);
  if (key === "cpm") return cpmOf(metrics);
  return metrics[key];
}

export function MobilePilot(props: Parameters<typeof MobilePilotInner>[0] & { view?: "ecom" | "lead" }) {
  const { view = "ecom", ...rest } = props;
  return (
    <LeadViewContext.Provider value={view === "lead"}>
      <MobilePilotInner key={view} {...rest} />
    </LeadViewContext.Provider>
  );
}

function MobilePilotInner({
  groups,
  busy,
  onWrite,
  onOpenAd,
  onZip,
}: {
  groups: BucketGroup[];
  busy: Record<string, boolean>;
  onWrite: WriteFn;
  onOpenAd: (adId: string) => void;
  onZip: ZipFn;
  onHideAd?: (adId: string) => void;
}) {
  const lead = useContext(LeadViewContext);
  const campaigns = useMemo(() => flattenCampaigns(groups), [groups]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  // 1er appui = du plus grand au plus petit, 2e = l'inverse, 3e = ordre par compte.
  const [sort, setSort] = useState<{ key: MobileSortKey; dir: "desc" | "asc" } | null>(null);
  const changeSort = (key: MobileSortKey) =>
    setSort((current) => (current?.key !== key ? { key, dir: "desc" } : current.dir === "desc" ? { key, dir: "asc" } : null));
  // « Toutes » d'abord : chaque campagne active, quel que soit son nom (non catégorisées comprises).
  const [phaseTab, setPhaseTab] = useState<PhaseTab | "all">("all");

  const visible = useMemo(
    () => (phaseTab === "all" || lead ? campaigns : campaigns.filter((row) => row.bucket === phaseTab)),
    [campaigns, phaseTab, lead]
  );
  /** Sans tri : rangées par compte. Avec tri : de la meilleure à la pire sur ce KPI, les cases vides en bas. */
  const ordered = useMemo(() => {
    if (!sort) return byAccount(visible);
    return [...visible].sort((a, b) => {
      const va = mobileSortValue(a.campaign.metrics, sort.key);
      const vb = mobileSortValue(b.campaign.metrics, sort.key);
      if (!va || !vb) return (vb ? 1 : 0) - (va ? 1 : 0);
      return sort.dir === "desc" ? vb - va : va - vb;
    });
  }, [visible, sort]);

  const selected = selectedKey
    ? campaigns.find((row) => row.key === selectedKey) || null
    : null;

  const phaseCounts = useMemo(() => {
    const counts: Record<PhaseTab | "all", { camp: number; budget: number }> = {
      all: { camp: 0, budget: 0 },
      hyperscaling: { camp: 0, budget: 0 },
      scaling: { camp: 0, budget: 0 },
      testing: { camp: 0, budget: 0 },
    };
    for (const row of campaigns) {
      counts.all.camp += 1;
      counts.all.budget += row.campaign.dailyBudget || 0;
      if (row.bucket === "hyperscaling" || row.bucket === "scaling" || row.bucket === "testing") {
        counts[row.bucket].camp += 1;
        counts[row.bucket].budget += row.campaign.dailyBudget || 0;
      }
    }
    return counts;
  }, [campaigns]);

  return (
    <div className="space-y-2.5 lg:hidden">
      {lead ? null : (
      <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-slate-100/80 p-0.5 dark:bg-slate-800/70">
        {(["all", ...PHASE_TABS] as const).map((bucket) => (
          <button
            key={bucket}
            type="button"
            onClick={() => setPhaseTab(bucket)}
            className={cn(
              "flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-md px-1 py-1 whitespace-nowrap transition-colors",
              phaseTab === bucket
                ? "bg-white shadow-sm dark:bg-slate-900"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            )}
          >
            <span
              className={cn(
                "text-[10px] font-semibold",
                phaseTab === bucket ? "text-slate-900 dark:text-slate-50" : ""
              )}
            >
              {bucket === "all" ? "Toutes" : bucket === "hyperscaling" ? "Main/Hyper" : bucket === "scaling" ? "Scaling" : "Testing"}
            </span>
            <span
              className={cn(
                "text-[10px] tabular-nums",
                phaseTab === bucket ? "text-slate-600 dark:text-slate-300" : "text-slate-400"
              )}
            >
              {phaseCounts[bucket].camp}
            </span>
            <span
              className={cn(
                "text-[10px] font-semibold tabular-nums",
                phaseTab === bucket ? "text-slate-900 dark:text-slate-50" : "text-slate-400"
              )}
            >
              {phaseCounts[bucket].budget
                ? formatCurrency(phaseCounts[bucket].budget)
                : "—"}
            </span>
          </button>
        ))}
      </div>
      )}

      <div className="flex items-center gap-1 overflow-x-auto">
        <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wide text-slate-400">Trier</span>
        {MOBILE_SORTS[lead ? "lead" : "ecom"].map((item) => {
          const active = sort?.key === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => changeSort(item.key)}
              className={cn(
                "flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 transition-colors",
                active
                  ? "bg-emerald-600 text-white ring-emerald-600"
                  : "bg-white text-slate-600 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
              )}
            >
              {item.label}
              {active ? <span aria-hidden>{sort?.dir === "desc" ? "▼" : "▲"}</span> : null}
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]">
        {visible.length ? (
          ordered.map((row, index, rows) => {
            const header = !sort && (index === 0 || rows[index - 1].account.accountId !== row.account.accountId);
            return (
              <div key={row.key}>
              {header ? (
                <div className="flex items-center gap-1.5 border-b border-slate-900/[0.05] bg-slate-50/90 px-2.5 py-1 dark:border-white/[0.05] dark:bg-slate-800/60">
                  <span className="h-3 w-1 shrink-0 rounded-full bg-[#1877F2]" />
                  <p className="min-w-0 flex-1 truncate text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">{row.account.name}</p>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => setSelectedKey(row.key)}
                className="w-full border-b border-slate-900/[0.04] px-2.5 py-2 text-left last:border-0 transition-colors active:bg-emerald-50 hover:bg-emerald-50/90 dark:border-white/[0.04] dark:active:bg-emerald-500/15 dark:hover:bg-emerald-500/[0.12]"
              >
                <div className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-1.5">
                      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <p className="min-w-0 max-w-full truncate text-[13px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
                          {row.campaign.name}
                        </p>
                        {formatCreatedFr(row.campaign.createdTime) ? (
                          <span className="shrink-0 text-[9px] tabular-nums text-slate-400">
                            {formatCreatedFr(row.campaign.createdTime)}
                          </span>
                        ) : null}
                        {row.campaign.dailyBudget > 0 ? (
                          <span className="shrink-0 rounded-md bg-[#ecfdf5] px-1 py-px text-[9px] font-semibold tabular-nums text-emerald-700 ring-1 ring-emerald-400/50 dark:bg-emerald-500/10 dark:text-emerald-300">
                            ${Math.round(row.campaign.dailyBudget)}/j
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-0.5 max-w-[5.5rem] shrink-0 truncate rounded bg-slate-100 px-1 py-px text-[9px] font-semibold tabular-nums text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {row.account.name}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />
                </div>
                <div className="mt-1.5 pl-3.5">
                  <StatRow metrics={row.campaign.metrics} />
                </div>
              </button>
              </div>
            );
          })
        ) : (
          <p className="py-12 text-center text-xs text-slate-400">
            {lead ? "Aucune campagne de leads active" : `Aucune campagne active${phaseTab === "all" ? "" : ` — ${BUCKET_LABELS[phaseTab]}`}`}
          </p>
        )}
      </div>

      {selected ? (
        <CampaignSheet
          row={selected}
          busy={busy}
          onClose={() => setSelectedKey(null)}
          onWrite={onWrite}
          onOpenAd={onOpenAd}
          onZip={onZip}
        />
      ) : null}
    </div>
  );
}
