"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Download, ExternalLink, Loader2, Send, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

type Status = {
  connected: boolean;
  shop: string;
  clientId: string;
  scopes: string;
  lastPush: { at: string; shopName: string; counts: { products: number; collections: number; pages: number; policies: number }; warnings: string[] } | null;
  job: { running: boolean; label: string; done: number; total: number; error?: string } | null;
};

const field =
  "h-8 w-full rounded-lg bg-slate-50 px-2.5 text-[12px] text-slate-900 outline-none focus:ring-1 focus:ring-emerald-400 dark:bg-slate-800 dark:text-slate-100";

/** Envoyer la boutique sur un compte Shopify : on relie le compte une fois, puis c'est un clic. */
export function ShopifyPush({ siteId, dirty }: { siteId: string; dirty: boolean }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [editing, setEditing] = useState(false);
  const [shop, setShop] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [sending, setSending] = useState(false);
  const running = Boolean(status?.job?.running);
  const url = `/api/ecom-sites/${siteId}/shopify`;

  const load = useCallback(async () => {
    const res = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setStatus((await res.json()) as Status);
  }, [url]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => void load(), 1500);
    return () => clearInterval(timer);
  }, [running, load]);

  async function send(confirmed = false) {
    setSending(true);
    try {
      const form = !status?.connected || editing;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(form ? { shop, clientId, clientSecret } : {}), confirmed }),
      });
      const body = (await res.json()) as { error?: string; needsConfirm?: boolean; shopName?: string; products?: number };
      if (!res.ok) throw new Error(body.error || "Envoi impossible");
      setEditing(false);
      setClientSecret("");
      if (body.needsConfirm) {
        await load();
        const ok = window.confirm(
          `${body.shopName} contient déjà ${body.products} produit(s). L'envoi ajoute les tiens et remplace le menu, les politiques et les pages About et Contact. Continuer ?`
        );
        if (ok) {
          const again = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmed: true }) });
          const answer = (await again.json()) as { error?: string };
          if (!again.ok) throw new Error(answer.error || "Envoi impossible");
        }
      }
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Envoi impossible");
    } finally {
      setSending(false);
    }
  }

  if (!status) return <Loader2 className="h-4 w-4 animate-spin text-slate-400" />;
  const form = !status.connected || editing;
  const last = status.lastPush;
  const store = status.shop.replace(".myshopify.com", "");
  const missing = form && (!shop.trim() || !clientId.trim() || !clientSecret.trim());

  return (
    <div className="space-y-2.5 text-[12px]">
      {form ? (
        <>
          <ol className="list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-slate-500">
            <li>
              Connecté au nouveau compte Shopify, ouvre le{" "}
              <a href="https://dev.shopify.com/dashboard" target="_blank" rel="noreferrer" className="font-semibold underline">
                Dev Dashboard
              </a>{" "}
              et crée une app.
            </li>
            <li>
              Colle ces droits dans « Scopes », puis clique sur Release.
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(status.scopes);
                  toast.success("Copié");
                }}
                className="ml-1.5 inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Copy className="h-3 w-3" />
                Copier les droits
              </button>
            </li>
            <li>Installe l&apos;app sur la boutique, puis recopie ici le Client ID et le Client secret (Settings de l&apos;app).</li>
          </ol>
          <input value={shop} onChange={(e) => setShop(e.target.value)} placeholder="ma-boutique.myshopify.com" aria-label="Adresse Shopify" className={field} />
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="Client ID" aria-label="Client ID" autoComplete="off" className={field} />
            <input
              type="password"
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder="Client secret"
              aria-label="Client secret"
              autoComplete="new-password"
              className={field}
            />
          </div>
        </>
      ) : (
        <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          Compte relié : <strong className="text-slate-900 dark:text-slate-100">{status.shop}</strong>
          <button
            type="button"
            onClick={() => {
              setShop("");
              setClientId("");
              setEditing(true);
            }}
            disabled={running}
            className="underline-offset-2 hover:underline"
          >
            Changer de compte
          </button>
        </p>
      )}

      {running && status.job ? (
        <div>
          <p className="mb-1 flex items-center gap-2">
            <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
            <span className="min-w-0 flex-1 truncate">{status.job.label}</span>
            <span className="tabular-nums text-slate-400">
              {status.job.done}/{status.job.total}
            </span>
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${Math.round((status.job.done / status.job.total) * 100)}%` }} />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void send()}
            disabled={sending || missing || dirty}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 font-semibold text-white disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {last && !form ? "Renvoyer vers Shopify" : "Envoyer vers Shopify"}
          </button>
          {editing ? (
            <button type="button" onClick={() => setEditing(false)} className="text-[11px] text-slate-500">
              Annuler
            </button>
          ) : null}
          <a href={`${url}?format=csv`} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:underline">
            <Download className="h-3 w-3" />
            Produits en CSV
          </a>
        </div>
      )}
      {dirty ? <p className="text-[11px] text-amber-600">Enregistre d&apos;abord tes modifications.</p> : null}
      {status.job?.error ? <p className="text-[11px] text-rose-600">{status.job.error}</p> : null}

      {last && !running && !editing ? (
        <div className="space-y-1.5 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/60">
          <p className="font-semibold">
            {last.shopName} · {last.counts.products} produits, {last.counts.collections} collections, {last.counts.pages} pages, {last.counts.policies} politiques
          </p>
          {last.warnings.map((warning) => (
            <p key={warning} className="flex gap-1.5 text-amber-700 dark:text-amber-400">
              <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" />
              {warning}
            </p>
          ))}
          <a href={`https://admin.shopify.com/store/${store}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold underline">
            <ExternalLink className="h-3 w-3" />
            Ouvrir l&apos;admin Shopify
          </a>
        </div>
      ) : null}
      <p className="text-[11px] text-slate-400">
        Reste à faire dans Shopify : le logo et la page d&apos;accueil (thème), la livraison, les paiements et le domaine.
      </p>
    </div>
  );
}
