"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Check, ChevronDown, Copy, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { PickerCampaign, UploadAccount } from "@/lib/meta/uploader-shared";

type Plan = {
  campaign: { id: string; name: string; accountId: string };
  adsets: number;
  ads: Array<{ id: string; name: string; adset: string; status: string }>;
  skipped: Array<{ id: string; name: string; reason: string }>;
  hasPixel: boolean;
};
type Target = { name: string; currency: string; status: number; blocked: string | null; pixels: Array<{ id: string; name: string }> };
type Step = { label: string; ok: boolean; message?: string };

const SAVE_KEY = "msgate-campaign-copier";
type Saved = { source?: string; target?: string; pixels?: Record<string, string> };

function readSaved(): Saved {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") as Saved;
  } catch {
    return {};
  }
}

function save(patch: Saved) {
  const current = readSaved();
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...current, ...patch, pixels: { ...current.pixels, ...patch.pixels } }));
}

/**
 * « Copier une campagne vers un autre compte » : campagne, ad sets, créas et
 * pubs reconstruits sur le compte cible avec le pixel choisi. Les choix
 * (comptes, pixel par compte) sont gardés sur l'appareil.
 */
export function CampaignCopier({ accounts }: { accounts: UploadAccount[] }) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const [campaigns, setCampaigns] = useState<PickerCampaign[]>([]);
  const [campaignId, setCampaignId] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planError, setPlanError] = useState("");
  const [target, setTarget] = useState("");
  const [targetInfo, setTargetInfo] = useState<Target | null>(null);
  const [pixelId, setPixelId] = useState("");
  const [name, setName] = useState("");
  const [activate, setActivate] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);

  // Les derniers comptes utilisés, au tick suivant (pas de setState synchrone dans l'effet).
  useEffect(() => {
    if (!open || source || !accounts.length) return;
    const timer = setTimeout(() => {
      const saved = readSaved();
      const known = (id?: string) => (id && accounts.some((account) => account.id === id) ? id : "");
      setSource(known(saved.source) || accounts[0].id);
      setTarget(known(saved.target));
    }, 0);
    return () => clearTimeout(timer);
  }, [open, source, accounts]);

  useEffect(() => {
    if (!source) return;
    let alive = true;
    const timer = setTimeout(async () => {
      setLoading("campaigns");
      try {
        const res = await fetch(`/api/meta/upload?accountId=${encodeURIComponent(source)}`);
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        if (alive) setCampaigns(body.campaigns || []);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Campagnes indisponibles");
      } finally {
        if (alive) setLoading(null);
      }
    }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [source]);

  useEffect(() => {
    if (!campaignId) return;
    let alive = true;
    const timer = setTimeout(async () => {
      setPlan(null);
      setPlanError("");
      setLoading("plan");
      try {
        const res = await fetch(`/api/meta/copy-campaign?campaignId=${encodeURIComponent(campaignId)}`);
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        if (alive) {
          setPlan(body.plan);
          setName(`${body.plan.campaign.name} · copie`);
        }
      } catch (error) {
        if (alive) setPlanError(error instanceof Error ? error.message : "Campagne illisible");
      } finally {
        if (alive) setLoading(null);
      }
    }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [campaignId]);

  useEffect(() => {
    if (!target) return;
    let alive = true;
    const timer = setTimeout(async () => {
      setTargetInfo(null);
      setLoading("target");
      try {
        const res = await fetch(`/api/meta/copy-campaign?accountId=${encodeURIComponent(target)}`);
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        if (!alive) return;
        const info = body.account as Target;
        setTargetInfo(info);
        const remembered = readSaved().pixels?.[target];
        setPixelId(info.pixels.some((pixel) => pixel.id === remembered) ? remembered! : "");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Compte cible illisible");
      } finally {
        if (alive) setLoading(null);
      }
    }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [target]);

  const copyable = plan ? plan.ads.length : 0;
  const ready = Boolean(plan && copyable && target && targetInfo && !targetInfo.blocked && (!plan.hasPixel || pixelId) && loading !== "copy");

  async function run() {
    if (!plan || !ready) return;
    save({ source, target, pixels: pixelId ? { [target]: pixelId } : {} });
    setLoading("copy");
    setSteps([]);
    setOutcome(null);
    try {
      const res = await fetch("/api/meta/copy-campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceCampaignId: plan.campaign.id, targetAccountId: target, pixelId: pixelId || undefined, name, activate }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Copie impossible");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.kind === "step") setSteps((list) => [...list, { label: event.label, ok: event.ok, message: event.message }]);
          if (event.kind === "error") setOutcome({ ok: false, text: event.message });
          if (event.kind === "done") {
            const text = `« ${event.campaignName} » créée sur ${event.targetAccount} : ${event.ads.length} pub${event.ads.length > 1 ? "s" : ""}, ${event.status === "ACTIVE" ? "active" : "en pause"}.${event.notes?.length ? ` ${event.notes.join(" ")}` : ""}`;
            setOutcome({ ok: true, text });
            toast.success("Campagne copiée");
          }
        }
      }
    } catch (error) {
      setOutcome({ ok: false, text: error instanceof Error ? error.message : "Copie impossible" });
    } finally {
      setLoading(null);
    }
  }

  const select = "mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13px] outline-none";

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left">
        <span className="flex items-center gap-2 text-[13px] font-semibold">
          <Copy className="h-4 w-4 text-[#1877F2]" />
          Copier une campagne vers un autre compte
        </span>
        <ChevronDown className={cn("h-4 w-4 text-slate-400 transition", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="space-y-3 border-t border-slate-100 px-4 py-3">
          <p className="text-[12px] text-slate-500">
            Campagne, ad sets, créas et pubs recréés sur le compte cible, avec le pixel que tu choisis. Les pubs rejetées par Meta ne sont pas
            copiées : pour elles, fais appel dans Account Quality.
          </p>
          <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
            <div className="space-y-2">
              <label className="block text-[12px] font-medium text-slate-600">
                Compte source
                <select
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setCampaignId("");
                    setPlan(null);
                  }}
                  className={select}
                >
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[12px] font-medium text-slate-600">
                Campagne à copier
                <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className={select} disabled={loading === "campaigns"}>
                  <option value="">{loading === "campaigns" ? "Chargement…" : "Choisis une campagne"}</option>
                  {campaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.status === "ACTIVE" ? "● " : "○ "}
                      {campaign.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <ArrowRight className="mx-auto hidden h-5 w-5 text-slate-300 md:block" />
            <div className="space-y-2">
              <label className="block text-[12px] font-medium text-slate-600">
                Compte cible
                <select value={target} onChange={(e) => setTarget(e.target.value)} className={select}>
                  <option value="">Choisis le compte</option>
                  {accounts
                    .filter((account) => account.id !== source)
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block text-[12px] font-medium text-slate-600">
                Pixel
                <select
                  value={pixelId}
                  onChange={(e) => setPixelId(e.target.value)}
                  className={select}
                  disabled={!targetInfo || loading === "target"}
                >
                  <option value="">{loading === "target" ? "Chargement…" : targetInfo ? "Choisis le pixel" : "Choisis d'abord le compte"}</option>
                  {targetInfo?.pixels.map((pixel) => (
                    <option key={pixel.id} value={pixel.id}>
                      {pixel.name} · {pixel.id}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {targetInfo?.blocked ? (
            <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {targetInfo.name} est {targetInfo.blocked}. La copie sera possible dès que Meta le repasse actif.
            </p>
          ) : null}

          {loading === "plan" ? (
            <p className="flex items-center gap-1.5 text-[12px] text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Lecture de la campagne…
            </p>
          ) : null}
          {planError ? <p className="text-[12px] text-rose-600">{planError}</p> : null}
          {plan ? (
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-[12px]">
              <p className="font-medium text-slate-700">
                {copyable
                  ? `${copyable} pub${copyable > 1 ? "s" : ""} copiée${copyable > 1 ? "s" : ""} dans ${plan.adsets} ad set${plan.adsets > 1 ? "s" : ""}`
                  : "Aucune pub copiable dans cette campagne"}
              </p>
              {plan.ads.length ? <p className="mt-0.5 text-slate-500">{plan.ads.map((ad) => ad.name).join(" · ")}</p> : null}
              {plan.skipped.length ? (
                <ul className="mt-1.5 space-y-0.5 text-rose-700">
                  {plan.skipped.map((ad) => (
                    <li key={ad.id}>
                      Non copiée : {ad.name} — {ad.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
              {plan.hasPixel && targetInfo && !pixelId ? <p className="mt-1.5 text-amber-700">Choisis le pixel du compte cible.</p> : null}
            </div>
          ) : null}

          {plan ? (
            <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
              <label className="block text-[12px] font-medium text-slate-600">
                Nom de la nouvelle campagne
                <input value={name} onChange={(e) => setName(e.target.value)} className={select} />
              </label>
              <label className="inline-flex h-10 items-center gap-2 text-[12px] font-medium text-slate-600">
                <input type="checkbox" checked={activate} onChange={(e) => setActivate(e.target.checked)} />
                Lancer directement (sinon en pause)
              </label>
            </div>
          ) : null}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!ready}
              onClick={() => void run()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1877F2] px-4 text-[13px] font-semibold text-white disabled:opacity-40"
            >
              {loading === "copy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
              Copier la campagne
            </button>
          </div>

          {steps.length || outcome ? (
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-100 p-2 text-[12px]">
              {steps.map((step, index) => (
                <p key={index} className={cn("flex items-start gap-1.5", step.ok ? "text-slate-600" : "text-rose-600")}>
                  {step.ok ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                  <span>
                    {step.label}
                    {step.message ? ` — ${step.message}` : ""}
                  </span>
                </p>
              ))}
              {outcome ? <p className={cn("pt-1 font-semibold", outcome.ok ? "text-emerald-700" : "text-rose-600")}>{outcome.text}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
