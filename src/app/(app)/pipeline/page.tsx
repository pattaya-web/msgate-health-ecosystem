"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { ArrowRight, Check, ChevronRight, ExternalLink, History, Kanban, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/auth-context";
import {
  applyPatch,
  nextStage,
  PHASES,
  PLATFORMS,
  PRIORITIES,
  REFILLS,
  STAGE_BY_ID,
  STAGES,
  STATUSES,
  VIDEO_STATUSES,
  type PipelineProduct,
  type PlatformId,
  type PriorityId,
  type ProductPatch,
  type StageId,
  type StatusId,
  type TextField,
  type ColumnKey,
  type RefillId,
  type VideoStatusId,
  COLUMNS,
  VIEW_COLUMNS,
} from "@/lib/product-pipeline/types";

/**
 * Pipeline produits (Mainsheet US) : la base Airtable « US / MAINSHEET / TODO »
 * dans le CRM. Une vue par étape (comme les vues 1.1 → 5.1 d'Airtable), le
 * statut et la priorité modifiables d'un clic, et la fiche complète du produit
 * dans un panneau. Passer un produit en DONE-OK l'envoie à l'étape suivante ;
 * FAIL-CUT l'envoie en Flop (fait par le serveur, pour tout le monde).
 * La liste est relue toutes les 6 s : Mady et Alexander voient la même chose.
 */

const POLL_MS = 6_000;
const VIEW_KEY = "msgate-pipeline-view";

type ViewId = "all" | StageId;
type SortId = "priority" | "updated" | "oldest" | "name";
type ApiResponse = { products?: PipelineProduct[]; version?: number; unchanged?: boolean; movedTo?: string | null; message?: string | null; id?: string | null; error?: string };

const PRIORITY_RANK = new Map<string, number>(PRIORITIES.map((p, i) => [p.id, i]));
const STATUS_BY_ID = new Map(STATUSES.map((s) => [s.id, s]));
const PHASE_BY_ID = new Map(PHASES.map((p) => [p.id, p]));

const inputClass = "w-full rounded-xl border bg-transparent px-3 py-2 text-[13px] outline-none transition-shadow focus:ring-2";
const inputStyle = { borderColor: "var(--line)", color: "var(--ink)" } as const;

function tint(color: string, amount = 14) {
  return `color-mix(in oklab, ${color} ${amount}%, transparent)`;
}

function host(url: string) {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function firstUrl(text: string) {
  const match = /https?:\/\/\S+/i.exec(text);
  if (match) return match[0];
  const bare = text.trim();
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(bare) ? `https://${bare}` : null;
}

function daysSince(iso: string) {
  return Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
}

function ago(iso: string) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.floor(hours / 24)} j`;
}

function price(value: string) {
  const v = value.trim();
  if (!v) return "";
  return /^[\d.,]+$/.test(v) ? `$${v}` : v;
}

/* ------------------------------------------------------------------ */
/* Données : lecture, relecture, écritures optimistes                  */
/* ------------------------------------------------------------------ */

function usePipeline(me: string) {
  const [products, setProducts] = useState<PipelineProduct[] | null>(null);
  const version = useRef<number | null>(null);
  const pending = useRef(0);

  const load = useCallback(async () => {
    if (pending.current > 0) return;
    try {
      const res = await fetch(`/api/product-pipeline${version.current !== null ? `?v=${version.current}` : ""}`, { cache: "no-store" });
      const json = (await res.json()) as ApiResponse;
      if (pending.current > 0 || json.unchanged || !json.products) return;
      version.current = json.version ?? null;
      setProducts(json.products);
    } catch {
      // Le prochain passage réessaiera.
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), POLL_MS);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const send = useCallback(
    async (body: Record<string, unknown>, optimistic?: (list: PipelineProduct[]) => PipelineProduct[]) => {
      pending.current += 1;
      if (optimistic) setProducts((list) => (list ? optimistic(list) : list));
      let failed = false;
      try {
        const res = await fetch("/api/product-pipeline", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        const json = (await res.json()) as ApiResponse;
        if (!res.ok || !json.products) throw new Error(json.error ?? "Enregistrement impossible");
        version.current = json.version ?? null;
        setProducts(json.products);
        return json;
      } catch (error) {
        failed = true;
        toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
        return null;
      } finally {
        pending.current -= 1;
        // Échec : on relit la liste du serveur pour effacer le changement affiché trop tôt.
        if (failed) {
          version.current = null;
          void load();
        }
      }
    },
    [load],
  );

  const update = useCallback((id: string, patch: ProductPatch) => send({ action: "update", id, patch }, (list) => list.map((p) => (p.id === id ? applyPatch(p, patch, me).product : p))), [me, send]);

  return { products, send, update };
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function PipelinePage() {
  const { user } = useAuth();
  const me = user?.full_name ?? "";
  const { products, send, update } = usePipeline(me);
  const [view, setViewState] = useState<ViewId>("all");
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<"all" | PlatformId>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | StatusId>("all");
  const [sort, setSort] = useState<SortId>("priority");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(VIEW_KEY);
    if (saved && (saved === "all" || STAGE_BY_ID.has(saved as StageId))) {
      const timer = window.setTimeout(() => setViewState(saved as ViewId), 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const setView = useCallback((next: ViewId) => {
    setViewState(next);
    window.localStorage.setItem(VIEW_KEY, next);
  }, []);

  /** Recherche et filtres, sans l'étape : sert aussi aux compteurs de la barre des vues. */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter((p) => {
      if (platform !== "all" && !p.platforms.includes(platform)) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return [p.name, p.originalLink, p.outputLink, p.notes].some((v) => v.toLowerCase().includes(q));
    });
  }, [products, query, platform, statusFilter]);

  const counts = useMemo(() => {
    const map = new Map<string, { total: number; todo: number }>();
    for (const p of filtered) {
      const c = map.get(p.stage) ?? { total: 0, todo: 0 };
      c.total += 1;
      if (p.status === "todo" || p.status === "update") c.todo += 1;
      map.set(p.stage, c);
    }
    return map;
  }, [filtered]);

  const rows = useMemo(() => {
    const list = view === "all" ? filtered : filtered.filter((p) => p.stage === view);
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "updated") return b.updatedAt.localeCompare(a.updatedAt);
      if (sort === "oldest") return a.stageSince.localeCompare(b.stageSince);
      const pa = PRIORITY_RANK.get(a.priority) ?? 99;
      const pb = PRIORITY_RANK.get(b.priority) ?? 99;
      return pa - pb || b.updatedAt.localeCompare(a.updatedAt);
    });
    return sorted;
  }, [filtered, view, sort]);

  const totals = useMemo(() => {
    const list = products ?? [];
    return {
      all: list.length,
      running: list.filter((p) => STAGE_BY_ID.get(p.stage)?.running).length,
      todo: list.filter((p) => p.stage !== "flop" && (p.status === "todo" || p.status === "update")).length,
      flop: list.filter((p) => p.stage === "flop").length,
    };
  }, [products]);

  const markDone = useCallback(
    async (product: PipelineProduct) => {
      const json = await update(product.id, { status: "done" });
      if (json?.movedTo) {
        toast.success(`${product.name} → ${json.movedTo}`, {
          action: { label: "Annuler", onClick: () => void update(product.id, { stage: product.stage, status: product.status === "done" ? "todo" : product.status }) },
        });
      }
    },
    [update],
  );

  const changeStatus = useCallback(
    async (product: PipelineProduct, status: StatusId) => {
      if (status === "done") return markDone(product);
      const json = await update(product.id, { status });
      if (json?.movedTo) {
        toast(`${product.name} → ${json.movedTo}`, {
          action: { label: "Annuler", onClick: () => void update(product.id, { stage: product.stage, status: product.status === "done" ? "todo" : product.status }) },
        });
      }
    },
    [markDone, update],
  );

  const open = openId ? ((products ?? []).find((p) => p.id === openId) ?? null) : null;
  const currentStage = view === "all" ? null : STAGE_BY_ID.get(view);

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4">
      {/* En-tête */}
      <div className="r-rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="r-chip">
              <Kanban className="h-3.5 w-3.5" />
              Mainsheet US
            </span>
            <span className="r-chip">
              <span className="r-live-dot" />
              Partagé en direct
            </span>
          </div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-tight" style={{ color: "var(--ink)" }}>
            Pipeline produits
          </h1>
          <p className="mt-0.5 text-[12.5px]" style={{ color: "var(--ink-3)" }}>
            DONE-OK envoie le produit à l&apos;étape suivante, FAIL-CUT l&apos;envoie en Flop.
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <Stat label="Produits" value={totals.all} />
          <Stat label="À faire" value={totals.todo} color="#4f8fd6" />
          <Stat label="Ads en cours" value={totals.running} color="#2f9e75" />
          <Stat label="Flop" value={totals.flop} color="#d65f5f" />
        </div>
      </div>

      <QuickAdd stage={currentStage?.id ?? "input"} onAdd={(patch) => send({ action: "add", patch })} />

      <div className="grid gap-4 lg:grid-cols-[230px_minmax(0,1fr)]">
        <StageRail view={view} onView={setView} counts={counts} total={filtered.length} />

        <section className="r-card r-rise min-w-0 overflow-hidden" style={{ animationDelay: "120ms" }}>
          {/* Barre d'outils de la vue */}
          <div className="flex flex-wrap items-center gap-2 border-b px-3 py-3 sm:px-4" style={{ borderColor: "var(--line)" }}>
            <div className="mr-auto flex min-w-0 items-center gap-2">
              {currentStage ? (
                <span
                  className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                  style={{ background: tint(PHASE_BY_ID.get(currentStage.phase)!.color, 16), color: PHASE_BY_ID.get(currentStage.phase)!.color }}
                >
                  {currentStage.code}
                </span>
              ) : null}
              <h2 className="truncate text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
                {currentStage ? currentStage.label : "All Products"}
              </h2>
              <span className="r-sub text-[12px] tabular-nums">{rows.length}</span>
            </div>
            <label className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: "var(--ink-4)" }} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher un produit…" className={cn(inputClass, "h-9 py-0 pl-8")} style={inputStyle} />
            </label>
            <select value={platform} onChange={(e) => setPlatform(e.target.value as typeof platform)} className={cn(inputClass, "h-9 w-auto py-0")} style={inputStyle} aria-label="Plateforme">
              <option value="all">Toutes plateformes</option>
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className={cn(inputClass, "h-9 w-auto py-0")} style={inputStyle} aria-label="Statut">
              <option value="all">Tous statuts</option>
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortId)} className={cn(inputClass, "h-9 w-auto py-0")} style={inputStyle} aria-label="Tri">
              <option value="priority">Tri : priorité</option>
              <option value="updated">Tri : dernière modif</option>
              <option value="oldest">Tri : plus ancien dans l&apos;étape</option>
              <option value="name">Tri : nom</option>
            </select>
          </div>

          {!products ? (
            <p className="r-sub flex items-center justify-center gap-2 py-16 text-center text-[13px]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Chargement…
            </p>
          ) : (
            <>
              {/* Ordinateur : la grille de la vue, avec ses colonnes Airtable */}
              <div className="hidden md:block">
                <AirtableGrid
                  key={view}
                  rows={rows}
                  columns={VIEW_COLUMNS[view]}
                  empty={products.length ? "Aucun produit dans cette vue." : "Pas encore de produit. Ajoute le premier au-dessus."}
                  onOpen={(p) => setOpenId(p.id)}
                  onStatus={(p, s) => void changeStatus(p, s)}
                  onPatch={(p, patch) => void update(p.id, patch)}
                  onDone={(p) => void markDone(p)}
                />
              </div>
              {rows.length === 0 ? (
                <p className="r-sub px-4 py-16 text-center text-[13px] md:hidden">{products.length ? "Aucun produit dans cette vue." : "Pas encore de produit. Ajoute le premier au-dessus."}</p>
              ) : null}
              {/* Téléphone : des cartes */}
              <div className="space-y-2 p-2.5 md:hidden">
                {rows.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    showStage={view === "all"}
                    onOpen={() => setOpenId(p.id)}
                    onStatus={(s) => void changeStatus(p, s)}
                    onPatch={(patch) => void update(p.id, patch)}
                    onDone={() => void markDone(p)}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <ProductSheet
        product={open}
        onClose={() => setOpenId(null)}
        onPatch={(patch) => open && void update(open.id, patch)}
        onStatus={(s) => open && void changeStatus(open, s)}
        onDelete={async () => {
          if (!open || !window.confirm("Supprimer ce produit pour vous deux ?")) return;
          const id = open.id;
          setOpenId(null);
          if (await send({ action: "delete", id }, (list) => list.filter((p) => p.id !== id))) toast.success("Produit supprimé");
        }}
      />
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="r-card min-w-[78px] px-3 py-2">
      <div className="text-[20px] font-semibold leading-none tabular-nums" style={{ color: color ?? "var(--ink)" }}>
        {value}
      </div>
      <div className="r-label mt-1 text-[10.5px]">{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ajout rapide                                                       */
/* ------------------------------------------------------------------ */

function QuickAdd({ stage, onAdd }: { stage: StageId; onAdd: (patch: ProductPatch) => Promise<ApiResponse | null> }) {
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [priority, setPriority] = useState<PriorityId | "">("");
  const [platforms, setPlatforms] = useState<PlatformId[]>(["facebook"]);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const target = stage === "flop" ? "input" : stage;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const json = await onAdd({ name: name.trim(), originalLink: link.trim(), priority, platforms, stage: target });
    setBusy(false);
    if (json) {
      toast.success("Produit ajouté");
      setName("");
      setLink("");
    }
  }

  if (!expanded) {
    // Sur téléphone, le formulaire reste replié derrière un bouton : la liste passe d'abord.
    return (
      <>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="r-card inline-flex h-11 w-full items-center justify-center gap-1.5 text-[13px] font-semibold md:hidden"
          style={{ color: "var(--ink)" }}
        >
          <Plus className="h-4 w-4" />
          Ajouter un produit
        </button>
        <div className="hidden md:block">{renderForm()}</div>
      </>
    );
  }
  return renderForm();

  function renderForm() {
    return (
      <form onSubmit={submit} className="r-card r-rise grid gap-2.5 p-3 sm:p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_150px_auto_auto]" style={{ animationDelay: "60ms" }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom du produit" className={inputClass} style={inputStyle} aria-label="Nom du produit" />
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Lien du produit d'origine (https://…)"
          className={inputClass}
          style={inputStyle}
          inputMode="url"
          aria-label="Lien du produit d'origine"
        />
        <select value={priority} onChange={(e) => setPriority(e.target.value as PriorityId | "")} className={inputClass} style={inputStyle} aria-label="Priorité">
          <option value="">Priorité…</option>
          {PRIORITIES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <PlatformToggles value={platforms} onChange={setPlatforms} />
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold transition-opacity disabled:opacity-50"
          style={{ background: "var(--ink)", color: "var(--background)" }}
          title={`Ajouté dans ${STAGE_BY_ID.get(target)?.label}`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Ajouter
        </button>
      </form>
    );
  }
}

function PlatformToggles({ value, onChange, compact }: { value: PlatformId[]; onChange: (next: PlatformId[]) => void; compact?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      {PLATFORMS.map((p) => {
        const on = value.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(on ? value.filter((v) => v !== p.id) : [...value, p.id])}
            className={cn("inline-flex items-center justify-center rounded-full border font-semibold transition-colors", compact ? "h-6 px-2 text-[10.5px]" : "h-10 px-3 text-[12px]")}
            style={on ? { background: p.color, borderColor: p.color, color: "white" } : { borderColor: "var(--line)", color: "var(--ink-3)" }}
            aria-pressed={on}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Barre des vues (étapes)                                            */
/* ------------------------------------------------------------------ */

function StageRail({ view, onView, counts, total }: { view: ViewId; onView: (v: ViewId) => void; counts: Map<string, { total: number; todo: number }>; total: number }) {
  return (
    <>
      {/* Téléphone / tablette : une rangée qui défile */}
      <nav className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
        <RailChip active={view === "all"} onClick={() => onView("all")} code="0.0" label="All Products" count={total} color="var(--ink)" />
        {STAGES.map((s) => (
          <RailChip
            key={s.id}
            active={view === s.id}
            onClick={() => onView(s.id)}
            code={s.code}
            label={s.label}
            count={counts.get(s.id)?.total ?? 0}
            color={PHASE_BY_ID.get(s.phase)!.color}
            running={s.running}
          />
        ))}
      </nav>

      {/* Ordinateur : la colonne des vues, comme dans Airtable */}
      <nav className="r-card r-rise hidden self-start p-2 lg:sticky lg:top-4 lg:block" style={{ animationDelay: "90ms" }}>
        <RailItem active={view === "all"} onClick={() => onView("all")} code="0.0" label="All Products" count={total} color="var(--ink-3)" />
        {PHASES.map((phase) => (
          <div key={phase.id} className="mt-2">
            <div className="flex items-center gap-1.5 px-2.5 pb-1 pt-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: phase.color }} />
              <span className="r-label text-[10.5px]">{phase.label}</span>
            </div>
            {STAGES.filter((s) => s.phase === phase.id).map((s) => (
              <RailItem
                key={s.id}
                active={view === s.id}
                onClick={() => onView(s.id)}
                code={s.code}
                label={s.label}
                count={counts.get(s.id)?.total ?? 0}
                todo={counts.get(s.id)?.todo ?? 0}
                color={phase.color}
                running={s.running}
              />
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}

function RailItem({
  active,
  onClick,
  code,
  label,
  count,
  todo,
  color,
  running,
}: {
  active: boolean;
  onClick: () => void;
  code: string;
  label: string;
  count: number;
  todo?: number;
  color: string;
  running?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors", !active && "hover:bg-[color-mix(in_oklab,var(--ink)_5%,transparent)]")}
      style={active ? { background: tint(color, 14), color: "var(--ink)" } : { color: "var(--ink-2)" }}
    >
      <span className="w-6 shrink-0 text-[10.5px] tabular-nums" style={{ color: "var(--ink-4)" }}>
        {code}
      </span>
      <span className={cn("min-w-0 flex-1 truncate", active && "font-semibold")}>{label}</span>
      {running ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" title="Ads en cours" /> : null}
      {todo ? (
        <span className="shrink-0 rounded-full px-1.5 text-[10.5px] font-semibold tabular-nums" style={{ background: tint("#4f8fd6", 16), color: "#4f8fd6" }} title="À faire">
          {todo}
        </span>
      ) : null}
      <span className="w-6 shrink-0 text-right text-[11px] tabular-nums" style={{ color: count ? "var(--ink-3)" : "var(--ink-4)" }}>
        {count}
      </span>
    </button>
  );
}

function RailChip({ active, onClick, code, label, count, color, running }: { active: boolean; onClick: () => void; code: string; label: string; count: number; color: string; running?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[12px] font-medium"
      style={active ? { background: tint(color, 16), borderColor: color, color: "var(--ink)" } : { borderColor: "var(--line)", color: "var(--ink-2)" }}
    >
      <span className="text-[10.5px] tabular-nums" style={{ color: "var(--ink-4)" }}>
        {code}
      </span>
      {label}
      {running ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> : null}
      <span className="tabular-nums" style={{ color: "var(--ink-3)" }}>
        {count}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Lignes et cartes                                                   */
/* ------------------------------------------------------------------ */

function ChoicePill<T extends string>({
  value,
  options,
  onChange,
  placeholder,
  label,
  small,
}: {
  value: T | "";
  options: { id: T; label: string; color: string }[];
  onChange: (v: T) => void;
  placeholder?: string;
  label: string;
  small?: boolean;
}) {
  const current = options.find((o) => o.id === value);
  const color = current?.color ?? "var(--ink-4)";
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      aria-label={label}
      className={cn("cursor-pointer appearance-none rounded-full border-0 text-center font-semibold outline-none focus:ring-2", small ? "h-7 px-2.5 text-[11px]" : "h-8 px-3 text-[11.5px]")}
      style={{ background: current ? tint(color, 16) : "color-mix(in oklab, var(--ink) 5%, transparent)", color: current ? color : "var(--ink-3)" }}
    >
      {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function StageBadge({ stage }: { stage: StageId }) {
  const s = STAGE_BY_ID.get(stage)!;
  const color = PHASE_BY_ID.get(s.phase)!.color;
  return (
    <span className="inline-flex max-w-[170px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium" style={{ background: tint(color, 13), color: "var(--ink)" }}>
      <span className="text-[10px] tabular-nums" style={{ color }}>
        {s.code}
      </span>
      <span className="truncate">{s.label}</span>
      {s.running ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" /> : null}
    </span>
  );
}

function DoneButton({ product, onDone, wide }: { product: PipelineProduct; onDone: () => void; wide?: boolean }) {
  const next = nextStage(product.stage);
  if (!next) return null;
  return (
    <button
      type="button"
      onClick={onDone}
      className={cn("inline-flex h-8 items-center justify-center gap-1 rounded-full border px-3 text-[11.5px] font-semibold transition-colors hover:text-white", wide && "flex-1")}
      style={{ borderColor: "#2f9e75", color: "#2f9e75" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#2f9e75")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
      title={`DONE-OK → ${STAGE_BY_ID.get(next)?.label}`}
    >
      <Check className="h-3.5 w-3.5" />
      Done
      <ArrowRight className="h-3 w-3 opacity-70" />
    </button>
  );
}

type RowProps = { product: PipelineProduct; showStage: boolean; onOpen: () => void; onStatus: (s: StatusId) => void; onPatch: (patch: ProductPatch) => void; onDone: () => void };

function ProductName({ product, onOpen }: { product: PipelineProduct; onOpen: () => void }) {
  const link = firstUrl(product.outputLink) ?? firstUrl(product.originalLink);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <button type="button" onClick={onOpen} className="min-w-0 truncate text-left font-semibold hover:underline" style={{ color: "var(--ink)" }} title={product.name}>
        {product.name}
      </button>
      {product.platforms.map((id) => {
        const p = PLATFORMS.find((x) => x.id === id)!;
        return (
          <span key={id} className="shrink-0 rounded px-1 text-[9.5px] font-bold" style={{ background: tint(p.color, 15), color: p.color === "#1f2b30" ? "var(--ink-2)" : p.color }}>
            {id === "facebook" ? "FB" : "TT"}
          </span>
        );
      })}
      {link ? (
        <a href={link} target="_blank" rel="noreferrer noopener" className="shrink-0 opacity-50 hover:opacity-100" title={link} style={{ color: "var(--ink-3)" }}>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ) : null}
    </div>
  );
}

function ProductCard({ product, showStage, onOpen, onStatus, onPatch, onDone }: RowProps) {
  return (
    <div className="r-card space-y-2.5 p-3 text-[12.5px]" style={{ color: "var(--ink-2)" }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <ProductName product={product} onOpen={onOpen} />
          <div className="r-sub mt-0.5 truncate text-[11px]">
            {product.updatedBy} · {ago(product.updatedAt)}
          </div>
        </div>
        <button type="button" onClick={onOpen} className="r-icon h-8 w-8 shrink-0 rounded-full" title="Ouvrir la fiche">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      {showStage ? <StageBadge stage={product.stage} /> : null}
      <div className="flex flex-wrap items-center gap-1.5">
        <ChoicePill value={product.status} options={STATUSES} onChange={onStatus} label="Statut" small />
        <ChoicePill value={product.priority} options={PRIORITIES} onChange={(priority) => onPatch({ priority })} placeholder="Priorité" label="Priorité" small />
        <span className="r-sub ml-auto tabular-nums">{daysSince(product.stageSince)} j</span>
      </div>
      <div className="flex">
        <DoneButton product={product} onDone={onDone} wide />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Grille façon Airtable : les colonnes de la vue, modifiables sur place */
/* ------------------------------------------------------------------ */

const STAGE_OPTIONS = STAGES.map((s) => ({ id: s.id, label: `${s.code} ${s.label}`, color: PHASE_BY_ID.get(s.phase)!.color }));

function AirtableGrid({
  rows,
  columns,
  empty,
  onOpen,
  onStatus,
  onPatch,
  onDone,
}: {
  rows: PipelineProduct[];
  columns: ColumnKey[];
  empty: string;
  onOpen: (p: PipelineProduct) => void;
  onStatus: (p: PipelineProduct, s: StatusId) => void;
  onPatch: (p: PipelineProduct, patch: ProductPatch) => void;
  onDone: (p: PipelineProduct) => void;
}) {
  const width = columns.reduce((sum, key) => sum + COLUMNS[key].width, 0) + 150;
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-0 text-[12.5px]" style={{ minWidth: "100%", width }}>
        <colgroup>
          {columns.map((key) => (
            <col key={key} style={{ width: COLUMNS[key].width }} />
          ))}
          <col style={{ width: 150 }} />
        </colgroup>
        <thead>
          <tr className="text-left">
            {columns.map((key, index) => (
              <th
                key={key}
                className={cn("r-label whitespace-nowrap border-b border-r px-3 py-2.5 text-[11px] font-semibold", index === 0 && "sticky left-0 z-[2]")}
                style={{ borderColor: "var(--line)", background: index === 0 ? "var(--card)" : undefined }}
              >
                {COLUMNS[key].label}
              </th>
            ))}
            <th className="border-b px-3 py-2.5" style={{ borderColor: "var(--line)" }} />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
              <tr key={p.id} className="group r-row-in align-middle" style={{ color: "var(--ink-2)" }}>
                {columns.map((key, index) => (
                  <td
                    key={key}
                    className={cn("h-11 border-b border-r px-2 transition-colors group-hover:bg-[color-mix(in_oklab,var(--ink)_3%,transparent)]", index === 0 && "sticky left-0 z-[1]")}
                    style={{ borderColor: "var(--line)", background: index === 0 ? "var(--card)" : undefined }}
                  >
                    <GridCell column={key} product={p} onOpen={() => onOpen(p)} onStatus={(s) => onStatus(p, s)} onPatch={(patch) => onPatch(p, patch)} />
                  </td>
                ))}
                <td className="border-b px-2 transition-colors group-hover:bg-[color-mix(in_oklab,var(--ink)_3%,transparent)]" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-center justify-end gap-1.5">
                    <DoneButton product={p} onDone={() => onDone(p)} />
                    <button type="button" onClick={() => onOpen(p)} className="r-icon h-8 w-8 rounded-full" title="Ouvrir la fiche">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      {/* Hors du tableau : sinon le message se centre sur toute la largeur des colonnes, hors de l'écran. */}
      {rows.length === 0 ? <p className="r-sub sticky left-0 px-4 py-14 text-center text-[13px]">{empty}</p> : null}
    </div>
  );
}

function GridCell({ column, product, onOpen, onStatus, onPatch }: { column: ColumnKey; product: PipelineProduct; onOpen: () => void; onStatus: (s: StatusId) => void; onPatch: (patch: ProductPatch) => void }) {
  if (column === "name") {
    return (
      <div className="min-w-0 px-1">
        <button type="button" onClick={onOpen} className="block w-full truncate text-left font-semibold hover:underline" style={{ color: "var(--ink)" }} title={product.name}>
          {product.name}
        </button>
        <div className="r-sub truncate text-[10.5px]">
          {product.updatedBy} · {ago(product.updatedAt)} · {daysSince(product.stageSince)} j
        </div>
      </div>
    );
  }
  if (column === "stage") return <ChoicePill value={product.stage} options={STAGE_OPTIONS} onChange={(stage) => onPatch({ stage })} label="Stage" small />;
  if (column === "status") return <ChoicePill value={product.status} options={STATUSES} onChange={onStatus} label="Status" small />;
  if (column === "priority") return <ChoicePill value={product.priority} options={PRIORITIES} onChange={(priority) => onPatch({ priority })} placeholder="—" label="Priority" small />;
  if (column === "videoStatus") return <ChoicePill value={product.videoStatus} options={VIDEO_STATUSES} onChange={(v) => onPatch({ videoStatus: v as VideoStatusId })} placeholder="—" label="Video Statut" small />;
  if (column === "refill") return <ChoicePill value={product.refill} options={REFILLS} onChange={(v) => onPatch({ refill: v as RefillId })} placeholder="—" label="Refill Static" small />;
  if (column === "refill2") return <ChoicePill value={product.refill2} options={REFILLS} onChange={(v) => onPatch({ refill2: v as RefillId })} placeholder="—" label="Refill Static 2" small />;
  if (column === "platforms") return <PlatformToggles value={product.platforms} onChange={(platforms) => onPatch({ platforms })} compact />;
  const kind = COLUMNS[column].kind;
  return <TextCell value={product[column]} kind={kind} label={COLUMNS[column].label} onSave={(value) => onPatch({ [column]: value } as ProductPatch)} />;
}

/** Une case texte : affichée en clair (lien cliquable, prix), modifiable d'un clic comme dans Airtable. */
function TextCell({ value, kind, label, onSave }: { value: string; kind: string; label: string; onSave: (value: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const long = kind === "long";

  function start() {
    setDraft(value);
    setEditing(true);
  }
  function commit() {
    setEditing(false);
    if (draft.trim() !== value.trim()) onSave(draft.trim());
  }

  if (editing) {
    const common = {
      autoFocus: true,
      value: draft,
      "aria-label": label,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
      onBlur: commit,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
        } else if (e.key === "Enter" && (!long || e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          commit();
        }
      },
      className: "w-full rounded-lg border px-2 py-1 text-[12.5px] outline-none focus:ring-2",
      style: { borderColor: "var(--r-accent, var(--line))", background: "var(--card)", color: "var(--ink)" },
    };
    return long ? <textarea {...common} rows={4} className={cn(common.className, "relative z-[3] min-h-[90px] shadow-lg")} /> : <input {...common} />;
  }

  const url = kind === "link" ? firstUrl(value) : null;
  return (
    <div className="flex min-w-0 items-center gap-1">
      <button type="button" onClick={start} className="min-w-0 flex-1 truncate rounded-md px-1 py-1 text-left hover:bg-[color-mix(in_oklab,var(--ink)_5%,transparent)]" title={value || `Ajouter ${label}`}>
        {value ? (
          kind === "price" ? (
            <span className="tabular-nums" style={{ color: "var(--ink)" }}>
              {price(value)}
            </span>
          ) : url ? (
            <span style={{ color: "var(--ink)" }}>{host(url) || value}</span>
          ) : (
            value
          )
        ) : (
          <span className="r-sub opacity-0 transition-opacity group-hover:opacity-100">+</span>
        )}
      </button>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer noopener" className="shrink-0 opacity-50 hover:opacity-100" title={url} style={{ color: "var(--ink-3)" }}>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fiche produit (panneau latéral)                                    */
/* ------------------------------------------------------------------ */

const SECTIONS: { title: string; fields: { key: TextField; label: string; link?: boolean; long?: boolean; half?: boolean }[] }[] = [
  {
    title: "Produit",
    fields: [
      { key: "originalLink", label: "Lien du produit d'origine", link: true },
      { key: "outputLink", label: "Lien de notre page produit", link: true },
      { key: "spyLink", label: "Lien créas / SpyTool", link: true },
      { key: "originalPrice", label: "Prix d'origine", half: true },
      { key: "salePrice", label: "Prix de vente", half: true },
    ],
  },
  {
    title: "Créas testing",
    fields: [
      { key: "drivePictures", label: "Drive images", link: true },
      { key: "driveVideos", label: "Drive vidéos", link: true },
      { key: "script", label: "Script vidéo", long: true },
      { key: "refillNotes", label: "Notes refill" },
    ],
  },
  {
    title: "Créas scaling",
    fields: [
      { key: "scalingTestingLink", label: "Créas Scaling-Testing", link: true },
      { key: "hyperScalingLink", label: "Créas Hyper-Scaling", link: true },
      { key: "scalingPictures", label: "Images scaling", link: true },
    ],
  },
  {
    title: "Comptes pub",
    fields: [
      { key: "facebookAccounts", label: "Compte(s) pub Facebook", half: true },
      { key: "tiktokAccounts", label: "Compte(s) pub TikTok", half: true },
    ],
  },
];

function ProductSheet({
  product,
  onClose,
  onPatch,
  onStatus,
  onDelete,
}: {
  product: PipelineProduct | null;
  onClose: () => void;
  onPatch: (patch: ProductPatch) => void;
  onStatus: (s: StatusId) => void;
  onDelete: () => void;
}) {
  return (
    <DialogPrimitive.Root open={Boolean(product)} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col border-l shadow-2xl outline-none sm:inset-y-2 sm:right-2 sm:rounded-2xl sm:border"
          style={{ background: "var(--background, white)", borderColor: "var(--line)" }}
          aria-describedby={undefined}
        >
          {product ? <SheetBody key={product.id} product={product} onClose={onClose} onPatch={onPatch} onStatus={onStatus} onDelete={onDelete} /> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function SheetBody({
  product,
  onClose,
  onPatch,
  onStatus,
  onDelete,
}: {
  product: PipelineProduct;
  onClose: () => void;
  onPatch: (patch: ProductPatch) => void;
  onStatus: (s: StatusId) => void;
  onDelete: () => void;
}) {
  const stage = STAGE_BY_ID.get(product.stage)!;
  const next = nextStage(product.stage);
  return (
    <>
      <div className="border-b px-4 pb-3 pt-4 sm:px-5" style={{ borderColor: "var(--line)" }}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <StageBadge stage={product.stage} />
          <DialogPrimitive.Close className="r-icon h-8 w-8 rounded-full" aria-label="Fermer">
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
        </div>
        <DialogPrimitive.Title className="sr-only">{product.name}</DialogPrimitive.Title>
        <FieldInput
          value={product.name}
          onSave={(name) => name.trim() && onPatch({ name: name.trim() })}
          className="!border-transparent !px-0 text-[19px] font-semibold"
          placeholder="Nom du produit"
        />
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Labeled label="Étape" className="col-span-2">
            <select value={product.stage} onChange={(e) => onPatch({ stage: e.target.value as StageId })} className={cn(inputClass, "h-9 py-0")} style={inputStyle}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.label}
                </option>
              ))}
            </select>
          </Labeled>
          <Labeled label="Statut">
            <ChoicePill value={product.status} options={STATUSES} onChange={onStatus} label="Statut" />
          </Labeled>
          <Labeled label="Priorité">
            <ChoicePill value={product.priority} options={PRIORITIES} onChange={(priority) => onPatch({ priority })} placeholder="—" label="Priorité" />
          </Labeled>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PlatformToggles value={product.platforms} onChange={(platforms) => onPatch({ platforms })} compact />
          <span className="r-sub ml-auto text-[11px]">
            {stage.label} · {daysSince(product.stageSince)} j
          </span>
        </div>
        {next ? (
          <button
            type="button"
            onClick={() => onStatus("done")}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold text-white"
            style={{ background: "#2f9e75" }}
          >
            <Check className="h-4 w-4" />
            DONE-OK → {STAGE_BY_ID.get(next)?.label}
          </button>
        ) : null}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h3 className="r-label mb-2 text-[11px]">{section.title}</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {section.fields.map((f) => (
                <Labeled key={f.key} label={f.label} className={f.half ? "" : "col-span-2"}>
                  <FieldInput value={product[f.key]} onSave={(v) => onPatch({ [f.key]: v })} link={f.link} long={f.long} />
                </Labeled>
              ))}
              {section.title === "Créas testing" ? (
                <>
                  <Labeled label="Vidéo (monteur)">
                    <ChoicePill value={product.videoStatus} options={VIDEO_STATUSES} onChange={(videoStatus) => onPatch({ videoStatus })} placeholder="—" label="Vidéo" small />
                  </Labeled>
                  <div className="flex gap-2">
                    <Labeled label="Refill static">
                      <ChoicePill value={product.refill} options={REFILLS} onChange={(refill) => onPatch({ refill })} placeholder="—" label="Refill static" small />
                    </Labeled>
                    <Labeled label="Refill 2">
                      <ChoicePill value={product.refill2} options={REFILLS} onChange={(refill2) => onPatch({ refill2 })} placeholder="—" label="Refill static 2" small />
                    </Labeled>
                  </div>
                </>
              ) : null}
            </div>
          </section>
        ))}

        <section>
          <h3 className="r-label mb-2 text-[11px]">Notes</h3>
          <FieldInput value={product.notes} onSave={(notes) => onPatch({ notes })} long placeholder="Ce qu'il faut savoir sur ce produit…" />
        </section>

        <section>
          <h3 className="r-label mb-2 flex items-center gap-1.5 text-[11px]">
            <History className="h-3.5 w-3.5" />
            Historique
          </h3>
          <ol className="space-y-1.5 text-[12px]">
            {[...product.history]
              .reverse()
              .slice(0, 40)
              .map((h, i) => (
                <li key={`${h.at}-${i}`} className="flex gap-2" style={{ color: "var(--ink-2)" }}>
                  <span className="r-sub w-[92px] shrink-0 tabular-nums">{new Date(h.at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                  <span className="min-w-0">
                    <span style={{ color: "var(--ink)" }}>{h.who}</span> <HistoryText entry={h} />
                  </span>
                </li>
              ))}
          </ol>
        </section>
      </div>

      <div className="flex items-center justify-between gap-2 border-t px-4 py-3 sm:px-5" style={{ borderColor: "var(--line)" }}>
        <span className="r-sub text-[11px]">
          Ajouté par {product.createdBy} · {new Date(product.createdAt).toLocaleDateString("fr-FR")}
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={onDelete} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-red-500 hover:bg-red-500/10">
            <Trash2 className="h-3.5 w-3.5" />
            Supprimer
          </button>
          <button type="button" onClick={onClose} className="inline-flex h-8 items-center rounded-full px-4 text-[12px] font-semibold" style={{ background: "var(--ink)", color: "var(--background)" }}>
            OK
          </button>
        </div>
      </div>
    </>
  );
}

function HistoryText({ entry }: { entry: PipelineProduct["history"][number] }) {
  if (entry.kind === "create") return <span>a ajouté le produit ({STAGE_BY_ID.get(entry.to as StageId)?.label ?? entry.to})</span>;
  if (entry.kind === "status") {
    return (
      <span>
        statut <b>{STATUS_BY_ID.get(entry.to as StatusId)?.label ?? entry.to}</b>
      </span>
    );
  }
  return (
    <span>
      {entry.auto ? "auto" : "étape"} → <b>{STAGE_BY_ID.get(entry.to as StageId)?.label ?? entry.to}</b>
    </span>
  );
}

function Labeled({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block min-w-0 space-y-1", className)}>
      <span className="r-label block text-[10.5px]">{label}</span>
      {children}
    </label>
  );
}

/** Un champ texte enregistré quand on le quitte (ou Entrée) ; suit les changements de l'autre tant qu'on n'y tape pas. */
function FieldInput({ value, onSave, link, long, className, placeholder }: { value: string; onSave: (v: string) => void; link?: boolean; long?: boolean; className?: string; placeholder?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  const url = link ? firstUrl(value) : null;

  function commit() {
    if (draft !== null && draft !== value) onSave(draft);
    setDraft(null);
  }

  const common = {
    value: shown,
    placeholder,
    onFocus: () => setDraft(value),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
    onBlur: commit,
    className: cn(inputClass, className),
    style: inputStyle,
  };

  if (long) return <textarea {...common} rows={Math.min(10, Math.max(3, shown.split("\n").length + 1))} className={cn(common.className, "resize-y leading-relaxed")} />;
  return (
    <div className="relative">
      <input {...common} onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()} className={cn(common.className, url && "pr-9")} inputMode={link ? "url" : undefined} />
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 opacity-60 hover:opacity-100"
          style={{ color: "var(--ink-2)" }}
          title={url}
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ) : null}
    </div>
  );
}
