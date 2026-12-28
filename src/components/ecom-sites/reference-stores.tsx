"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { niches as benchmarks } from "@/lib/ecom-sites/portfolio";
import { MAX_PRICE, PRICE_POINTS } from "@/lib/ecom-sites/types";
import { cn } from "@/lib/utils";

/**
 * Reference Stores (demande de Mady, 10/12/2026), dans Bank pages : les
 * boutiques de référence par niche, à ouvrir, copier ou lancer dans le
 * générateur en un clic, et les consignes de prix. Compact : une ligne par
 * boutique.
 */

type Link = { id: string; name: string; url: string; note: string };
type Niche = { id: string; name: string; links: Link[] };

const PRICING_REFERENCE = "https://www.researchcathaven.com/";

const card = "rounded-2xl bg-white ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]";
const input = "h-8 w-full rounded-lg bg-slate-50 px-2.5 text-[12.5px] outline-none ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10";
const iconBtn = "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100";

const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Copie impossible");
  }
}

/** Les price points en petit, partout où l'on fixe un prix. */
export function PricePoints({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1 text-[11px]", className)}>
      <span className="mr-0.5 font-semibold text-slate-500">Price points</span>
      {PRICE_POINTS.map((point) => (
        <span key={point} className="rounded bg-slate-100 px-1.5 py-0.5 font-medium tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          ${point}
        </span>
      ))}
      <span className="ml-0.5 font-semibold text-rose-600">{`max $${MAX_PRICE}`}</span>
    </div>
  );
}

export function ReferenceStores({ onBuild }: { onBuild: (url: string) => void }) {
  const [niches, setNiches] = useState<Niche[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [newNiche, setNewNiche] = useState("");

  useEffect(() => {
    void fetch("/api/ecom-sites/reference-library", { cache: "no-store" })
      .then((res) => res.json())
      .then((body: { niches?: Niche[] }) => setNiches(body.niches ?? []))
      .catch(() => setNiches([]));
  }, []);

  /** Une modification ; la liste revient à jour du serveur. */
  async function change(body: Record<string, unknown>, key: string, done?: string) {
    setBusy(key);
    try {
      const res = await fetch("/api/ecom-sites/reference-library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const out = (await res.json()) as { niches?: Niche[]; error?: string };
      if (!res.ok || !out.niches) throw new Error(out.error || "Modification impossible");
      setNiches(out.niches);
      if (done) toast.success(done);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Modification impossible");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className={cn(card, "space-y-2 p-3")}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[14px] font-semibold">Pricing Guidelines</h2>
          <a href={PRICING_REFERENCE} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-sky-600 hover:underline">
            Structure de prix : researchcathaven.com <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <PricePoints />
        <p className="text-[12px] leading-snug text-slate-500">
          {`Aucun produit au-dessus de $${MAX_PRICE}. Produits génériques, non brandés, type dropshipping, qui se vendent vraiment. Un prix copié sur un site de référence est ramené au palier du dessous (32,95 → 29,99), automatiquement.`}
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <h2 className="font-semibold">12 niches · références de prix US</h2>
        <p className="text-xs text-slate-500">Prix relevés, parfois en promotion. Vérifie la disponibilité. Ces références ne remplacent pas tes catalogues fournisseurs.</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {benchmarks.map(n=><div key={n.id} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
            <strong className="text-sm">{n.label}</strong>
            {n.refs.map(([shop,url,price])=><a key={url} target="_blank" rel="noreferrer" className="mt-1 flex justify-between gap-2 text-xs text-sky-700 dark:text-sky-300" href={url}>{shop}<span>{price} ↗</span></a>)}
          </div>)}
        </div>
      </section>
      {niches === null ? (
        <div className="flex items-center gap-2 p-4 text-[13px] text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {niches.map((niche) => (
            <NicheCard key={niche.id} niche={niche} niches={niches} busy={busy} change={change} onBuild={onBuild} />
          ))}
        </div>
      )}

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!newNiche.trim()) return;
          void change({ action: "add-niche", name: newNiche }, "add-niche", "Niche ajoutée").then((ok) => ok && setNewNiche(""));
        }}
      >
        <input value={newNiche} onChange={(e) => setNewNiche(e.target.value)} placeholder="Nouvelle niche (ex. Baby Products)" className={cn(input, "max-w-xs")} />
        <button type="submit" disabled={busy === "add-niche" || !newNiche.trim()} className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-[12px] font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900">
          <Plus className="h-3.5 w-3.5" /> Ajouter la niche
        </button>
      </form>
    </div>
  );
}

type CardProps = {
  niche: Niche;
  niches: Niche[];
  busy: string | null;
  change: (body: Record<string, unknown>, key: string, done?: string) => Promise<boolean>;
  onBuild: (url: string) => void;
};

function NicheCard({ niche, niches, busy, change, onBuild }: CardProps) {
  const [url, setUrl] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className={cn(card, "p-3")}>
      <div className="mb-1.5 flex items-center gap-1">
        {renaming !== null ? (
          <form
            className="flex flex-1 gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              void change({ action: "rename-niche", nicheId: niche.id, name: renaming }, `niche-${niche.id}`).then((ok) => ok && setRenaming(null));
            }}
          >
            <input value={renaming} onChange={(e) => setRenaming(e.target.value)} className={input} autoFocus />
            <button type="submit" className={iconBtn} title="Enregistrer">
              <Check className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setRenaming(null)} className={iconBtn} title="Annuler">
              <X className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <>
            <h3 className="flex-1 truncate text-[13.5px] font-semibold">
              {niche.name} <span className="font-normal text-slate-400">{`· ${niche.links.length}`}</span>
            </h3>
            <button
              type="button"
              disabled={!niche.links.length}
              onClick={() => void copyText(niche.links.map((item) => item.url).join("\n"), `${niche.links.length} liens copiés`)}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-100 px-2 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" /> Copy All Links
            </button>
            <button type="button" onClick={() => setRenaming(niche.name)} className={iconBtn} title="Renommer la niche">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`Supprimer la niche « ${niche.name} » et ses ${niche.links.length} liens ?`)) return;
                void change({ action: "delete-niche", nicheId: niche.id }, `niche-${niche.id}`, "Niche supprimée");
              }}
              className={iconBtn}
              title="Supprimer la niche"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>

      <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
        {niche.links.map((item) =>
          editing === item.id ? (
            <LinkEditor key={item.id} item={item} niche={niche} niches={niches} busy={busy} change={change} onDone={() => setEditing(null)} />
          ) : (
            <li key={item.id} className="flex items-center gap-1 py-1">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-medium">{item.name}</p>
                <p className="truncate text-[11px] text-slate-400">{short(item.url)}</p>
              </div>
              <button type="button" onClick={() => void copyText(item.url, "Lien copié")} className={iconBtn} title="Copier le lien">
                <Copy className="h-3.5 w-3.5" />
              </button>
              <a href={item.url} target="_blank" rel="noreferrer" className={iconBtn} title="Ouvrir le site">
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button type="button" onClick={() => onBuild(item.url)} className={cn(iconBtn, "text-sky-600")} title="Créer une boutique à partir de ce site">
                <Sparkles className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setEditing(item.id)} className={iconBtn} title="Modifier">
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Retirer ${item.name} ?`)) return;
                  void change({ action: "delete-link", nicheId: niche.id, linkId: item.id }, `link-${item.id}`, "Lien retiré");
                }}
                className={iconBtn}
                title="Supprimer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          )
        )}
      </ul>

      <form
        className="mt-1.5 flex gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (!url.trim()) return;
          void change({ action: "add-link", nicheId: niche.id, url }, `add-${niche.id}`, "Lien ajouté").then((ok) => ok && setUrl(""));
        }}
      >
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Coller un lien de boutique…" className={input} />
        <button type="submit" disabled={busy === `add-${niche.id}` || !url.trim()} className={cn(iconBtn, "h-8 w-8 bg-slate-100 dark:bg-slate-800")} title="Ajouter">
          {busy === `add-${niche.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}

function LinkEditor({ item, niche, niches, busy, change, onDone }: { item: Link; niche: Niche; niches: Niche[]; busy: string | null; change: CardProps["change"]; onDone: () => void }) {
  const [name, setName] = useState(item.name);
  const [url, setUrl] = useState(item.url);
  const [moveTo, setMoveTo] = useState(niche.id);
  return (
    <li className="space-y-1 py-1.5">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom" className={input} autoFocus />
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className={input} />
      <div className="flex gap-1">
        <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className={input}>
          {niches.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy === `link-${item.id}`}
          onClick={() => void change({ action: "update-link", nicheId: niche.id, linkId: item.id, name, url, moveTo }, `link-${item.id}`, "Lien modifié").then((ok) => ok && onDone())}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 text-[12px] font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900"
        >
          <Check className="h-3.5 w-3.5" /> OK
        </button>
        <button type="button" onClick={onDone} className={iconBtn} title="Annuler">
          <X className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
