"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, ImageIcon, Loader2, RefreshCw, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { fastImage } from "@/lib/ecom-sites/fast-image";
import { BANK_IMAGE_SLOTS, BANK_TEMPLATES, templateOf, themeOf, type BankImageSlot, type BankPage, type BankTemplateId, type BankThemeId } from "@/lib/bank-pages/types";
import { cn } from "@/lib/utils";

/** Crédits Kie d'une photo Nano Banana Pro en 2K. */
const CREDITS_PER_IMAGE = 36;

/* Une vignette abstraite par gabarit : on reconnaît la mise en page d'un coup d'œil. */
function Thumb({ id, accent }: { id: BankTemplateId; accent: string }) {
  const bar = (className: string, style?: React.CSSProperties) => <span className={cn("block rounded-[2px]", className)} style={style} />;
  if (id === "editorial")
    return (
      <div className="flex h-full flex-col gap-1 bg-[#f3eee5] p-2">
        <span className="font-serif text-[15px] leading-none text-[#191714]">Aa</span>
        {bar("h-[3px] w-3/4 bg-[#191714]/70")}
        <span className="mt-auto block h-5 w-full bg-[#b9ad98]" />
      </div>
    );
  if (id === "noir")
    return (
      <div className="relative flex h-full flex-col items-center justify-center gap-1 overflow-hidden bg-[#07080a] p-2">
        <span className="absolute -top-4 h-10 w-16 rounded-full opacity-60 blur-md" style={{ background: accent }} />
        {bar("relative h-[3px] w-3/4 bg-white/90")}
        {bar("relative h-[3px] w-1/2 bg-white/40")}
        <span className="relative mt-1 block h-3 w-8 rounded-full" style={{ background: accent }} />
      </div>
    );
  if (id === "bento")
    return (
      <div className="grid h-full grid-cols-3 grid-rows-2 gap-[3px] bg-[#f2f2ef] p-[5px]">
        <span className="col-span-2 row-span-2 rounded-[4px] bg-white" />
        <span className="rounded-[4px]" style={{ background: accent }} />
        <span className="rounded-[4px] bg-[#111214]" />
      </div>
    );
  if (id === "bold")
    return (
      <div className="flex h-full flex-col justify-between bg-[#f1efe8] p-2">
        <span className="text-[13px] font-black uppercase leading-none tracking-tight text-[#0c0c0c]">BIG</span>
        <span className="block h-3 border border-[#0c0c0c]" style={{ background: accent, boxShadow: "2px 2px 0 #0c0c0c" }} />
      </div>
    );
  if (id === "atlas")
    return (
      <div className="flex h-full flex-col justify-end gap-1 bg-gradient-to-t from-[#0d1b2a] to-[#53657a] p-2">
        {bar("h-[3px] w-3/4 bg-white")}
        {bar("h-[3px] w-1/2 bg-white/60")}
        <span className="mt-0.5 block h-2 w-full rounded-[2px] bg-white/25" />
      </div>
    );
  return (
    <div className="flex h-full flex-col gap-1 bg-white p-2">
      {bar("h-[3px] w-3/4 bg-slate-800")}
      {bar("h-[3px] w-1/2 bg-slate-300")}
      <span className="mt-auto block h-3 w-8 rounded-[3px]" style={{ background: accent }} />
    </div>
  );
}

/** Le choix du gabarit, en vignettes. */
export function TemplatePicker({ value, themeId, onChange }: { value?: string; themeId: BankThemeId; onChange: (id: BankTemplateId) => void }) {
  const current = templateOf({ templateId: value });
  const accent = themeOf(themeId).blue;
  return (
    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
      {BANK_TEMPLATES.map((template) => (
        <button
          key={template.id}
          type="button"
          title={template.hint}
          onClick={() => onChange(template.id)}
          className={cn(
            "group overflow-hidden rounded-lg text-left ring-1 transition",
            current === template.id ? "ring-2 ring-slate-900 dark:ring-white" : "ring-slate-900/[0.08] hover:ring-slate-900/30 dark:ring-white/10"
          )}
        >
          <div className="h-12 overflow-hidden">
            <Thumb id={template.id} accent={accent} />
          </div>
          <p className={cn("px-1.5 py-1 text-[10.5px] font-semibold", current === template.id ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300")}>
            {template.label}
          </p>
        </button>
      ))}
    </div>
  );
}

const BRIEF_IDEAS = [
  "Équipe jeune (25-35 ans), bureau lumineux type loft avec briques et plantes, ambiance startup détendue.",
  "Bureau haut de gamme en étage avec vue sur la ville, équipe plus senior, tenues smart casual sobres.",
  "Petite équipe soudée dans un espace de coworking chaleureux, bois clair, beaucoup de lumière naturelle.",
];

/**
 * Les photos IA d'une page : une consigne, les six emplacements, et la
 * génération au Studio IA (Kie). Les générations en cours sont suivies
 * toutes les 4 secondes et reprennent si le panneau est rouvert.
 */
export function ImagesPanel({ page: initial, onChange, onClose }: { page: BankPage; onChange: (page: BankPage) => void; onClose: () => void }) {
  const [page, setPage] = useState(initial);
  const [brief, setBrief] = useState(initial.imageBrief ?? "");
  const [starting, setStarting] = useState<BankImageSlot[] | null>(null);
  const [errors, setErrors] = useState<Partial<Record<BankImageSlot, string>>>({});
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const pending = Object.keys(page.imageTasks ?? {}).length;

  const apply = useCallback((next: BankPage | null | undefined, nextErrors?: Partial<Record<BankImageSlot, string>>) => {
    if (next) {
      setPage(next);
      onChangeRef.current(next);
    }
    if (nextErrors && Object.keys(nextErrors).length) {
      setErrors((current) => ({ ...current, ...nextErrors }));
      toast.error(Object.values(nextErrors)[0]);
    }
  }, []);

  const call = useCallback(async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/bank-pages/images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageId: initial.id, ...payload }),
    });
    const body = (await res.json()) as { page?: BankPage; errors?: Partial<Record<BankImageSlot, string>>; error?: string };
    if (!res.ok && !body.page) throw new Error(body.error || "Erreur");
    return body;
  }, [initial.id]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // Relève des générations en cours, tant qu'il y en a.
  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    const tick = async () => {
      try {
        const body = await call({ action: "status" });
        if (!stopped) apply(body.page, body.errors);
      } catch {
        // Réseau capricieux : on retentera au prochain tour.
      }
    };
    const first = setTimeout(() => void tick(), 1500);
    const timer = setInterval(() => void tick(), 4000);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [pending, call, apply]);

  async function generate(slots?: BankImageSlot[]) {
    const targets = slots ?? BANK_IMAGE_SLOTS.map((slot) => slot.id);
    setStarting(targets);
    setErrors((current) => {
      const next = { ...current };
      targets.forEach((slot) => delete next[slot]);
      return next;
    });
    try {
      const body = await call({ action: "generate", slots: targets, brief });
      apply(body.page, body.errors);
      if (!body.error) toast.success(targets.length > 1 ? `${targets.length} photos lancées · environ 1 à 2 minutes` : "Photo relancée");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Génération impossible");
    } finally {
      setStarting(null);
    }
  }

  async function removeImage(slot: BankImageSlot) {
    try {
      const body = await call({ action: "remove", slot });
      apply(body.page);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible");
    }
  }

  const filled = BANK_IMAGE_SLOTS.filter((slot) => page.images?.[slot.id]).length;

  return (
    <div className="fixed inset-0 z-[85] flex items-stretch justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="flex max-h-full w-full max-w-[1100px] flex-col overflow-hidden bg-white shadow-2xl sm:rounded-2xl dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-900/[0.06] px-4 py-3 dark:border-white/10">
          <Sparkles className="h-4 w-4 text-violet-500" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold">Photos IA · <span translate="no">{page.brandName}</span></p>
            <p className="text-[11px] text-slate-500">
              {`Studio IA (Kie) · Nano Banana Pro 2K · photos candid façon iPhone 15 · ${filled}/${BANK_IMAGE_SLOTS.length} posées${pending ? ` · ${pending} en cours` : ""}`}
            </p>
          </div>
          <a href={`/p/${page.slug}`} target="_blank" rel="noreferrer" className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-[12px] font-semibold hover:bg-slate-200 dark:bg-slate-800">
            <ExternalLink className="h-3.5 w-3.5" />
            Voir la page
          </a>
          <button type="button" onClick={onClose} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[12px] font-semibold text-white dark:bg-white dark:text-slate-900">
            <X className="h-3.5 w-3.5" />
            Fermer
          </button>
        </div>

        <div className="grid min-h-0 flex-1 overflow-auto lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="space-y-3 border-b border-slate-900/[0.06] p-4 lg:border-b-0 lg:border-r dark:border-white/10">
            <div>
              <p className="text-[12px] font-semibold">Ce que tu veux voir sur les photos</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Équipe, âge, style, lieu, ambiance… en français. Les 6 photos gardent la même équipe et le même bureau.</p>
            </div>
            <textarea
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
              rows={6}
              placeholder="Ex. : équipe de 5 personnes, 28-40 ans, bureau moderne à Miami avec grandes baies vitrées, ambiance concentrée mais détendue…"
              className="w-full rounded-lg bg-slate-50 px-2.5 py-2 text-[12px] leading-relaxed outline-none ring-1 ring-slate-900/[0.06] focus:ring-slate-900/20 dark:bg-slate-800"
            />
            <div className="flex flex-wrap gap-1.5">
              {BRIEF_IDEAS.map((idea) => (
                <button key={idea} type="button" onClick={() => setBrief(idea)} className="rounded-md bg-slate-100 px-2 py-1 text-left text-[10.5px] text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300">
                  {idea.split(",")[0]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void generate()}
              disabled={Boolean(starting)}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 text-[12.5px] font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
            >
              {starting && starting.length > 1 ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {filled ? "Régénérer les 6 photos" : "Générer les 6 photos"}
            </button>
            <p className="text-center text-[10.5px] text-slate-400">{`≈ ${CREDITS_PER_IMAGE * BANK_IMAGE_SLOTS.length} crédits Kie les 6 · ${CREDITS_PER_IMAGE} par photo`}</p>
          </div>

          <div className="grid content-start items-start gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {BANK_IMAGE_SLOTS.map((slot) => {
              const src = page.images?.[slot.id];
              const running = Boolean(page.imageTasks?.[slot.id]) || Boolean(starting?.includes(slot.id));
              const [w, h] = slot.ratio.split(":").map(Number);
              return (
                <div key={slot.id} className="overflow-hidden rounded-xl ring-1 ring-slate-900/[0.07] dark:ring-white/10">
                  <div className="relative bg-slate-100 dark:bg-slate-800" style={{ aspectRatio: `${w} / ${h}` }}>
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fastImage(src, 800)} alt={slot.label} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-300 dark:text-slate-600">
                        <ImageIcon className="h-7 w-7" />
                      </div>
                    )}
                    {running ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/55 text-[11px] font-medium text-white backdrop-blur-[2px]">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Génération…
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-semibold">{slot.label}</p>
                      <p className={cn("truncate text-[10.5px]", errors[slot.id] ? "text-rose-600" : "text-slate-400")}>{errors[slot.id] ?? slot.ratio}</p>
                    </div>
                    <button
                      type="button"
                      title={src ? "Régénérer cette photo" : "Générer cette photo"}
                      disabled={running}
                      onClick={() => void generate([slot.id])}
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-100 px-2 text-[11px] font-medium hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800"
                    >
                      <RefreshCw className="h-3 w-3" />
                      {src ? "Refaire" : "Générer"}
                    </button>
                    {src && !running ? (
                      <button type="button" title="Retirer la photo" onClick={() => void removeImage(slot.id)} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
