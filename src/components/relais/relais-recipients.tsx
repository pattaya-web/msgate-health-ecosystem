"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Surface } from "@/components/phoenix/ui";
import { api } from "@/components/relais/shared";
import { cn } from "@/lib/utils";
import type { RecipientStatus, RelaisRecipient } from "@/lib/relais/types";

const STATUS: Record<RecipientStatus, { label: string; className: string }> = {
  actif: { label: "Actif", className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  pause: { label: "En pause", className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  desabonne: { label: "Désabonné", className: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" },
};

const FILTERS: { value: "" | RecipientStatus; label: string }[] = [
  { value: "", label: "Tous" },
  { value: "actif", label: "Actifs" },
  { value: "pause", label: "En pause" },
  { value: "desabonne", label: "Désabonnés" },
];

export function RelaisRecipients({ onChange }: { onChange: () => void }) {
  const [rows, setRows] = useState<RelaisRecipient[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"" | RecipientStatus>("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api<{ recipients: RelaisRecipient[] }>("/api/relais/recipients");
      setRows(data.recipients);
      setSelected(new Set());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Lecture impossible");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement d'écran, même schéma que le SAV
    void load();
  }, [load]);

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter && row.status !== filter) return false;
      if (!needle) return true;
      return [row.email, row.name, row.company, row.website].some((field) => (field ?? "").toLowerCase().includes(needle));
    });
  }, [rows, search, filter]);

  const counts = useMemo(
    () => rows.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.status]: (acc[row.status] ?? 0) + 1 }), {}),
    [rows],
  );

  async function bulkStatus(status: RecipientStatus) {
    if (!selected.size) return;
    try {
      await api("/api/relais/recipients", { method: "PATCH", body: JSON.stringify({ ids: [...selected], status }) });
      toast.success("Destinataires mis à jour.");
      await load();
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Modification impossible");
    }
  }

  async function removeSelected() {
    if (!selected.size) return;
    if (!window.confirm(`Supprimer ${selected.size} destinataire(s) ?`)) return;
    try {
      await api("/api/relais/recipients", { method: "DELETE", body: JSON.stringify({ ids: [...selected] }) });
      toast.success("Destinataires supprimés.");
      await load();
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible");
    }
  }

  function exportCsv() {
    const lines = ["email,nom,societe,site,statut", ...shown.map((row) => [row.email, row.name ?? "", row.company ?? "", row.website ?? "", row.status].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "destinataires.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          {counts.actif ?? 0} actif(s) sur {rows.length} — seuls les actifs reçoivent quand tu lances un envoi.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={!shown.length}>
            <Download className="mr-1.5 h-4 w-4" /> Exporter
          </Button>
          <Button onClick={() => setAdding(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Ajouter
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input className="max-w-xs" placeholder="Chercher un mail, un nom, une société, un site…" value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="flex gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={cn(
                "rounded-full px-3 py-1.5 text-[13px] transition",
                filter === item.value ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-900/60">
          <span className="text-[13px] font-medium">{selected.size} sélectionné(s)</span>
          <Button size="sm" variant="outline" onClick={() => bulkStatus("actif")}>
            Rendre actif
          </Button>
          <Button size="sm" variant="outline" onClick={() => bulkStatus("pause")}>
            Mettre en pause
          </Button>
          <Button size="sm" variant="outline" onClick={() => bulkStatus("desabonne")}>
            Désabonner
          </Button>
          <Button size="sm" variant="ghost" className="ml-auto text-rose-600" onClick={removeSelected}>
            Supprimer
          </Button>
        </div>
      ) : null}

      {loading ? (
        <p className="text-[13px] text-slate-500">Chargement…</p>
      ) : !shown.length ? (
        <Surface plain className="p-10 text-center">
          <p className="font-medium text-slate-900 dark:text-slate-100">{search || filter ? "Rien ne correspond" : "Aucun destinataire"}</p>
          {!search && !filter ? <p className="mt-1 text-[13px] text-slate-500">Colle ta liste d&apos;un coup : les adresses sont repérées toutes seules.</p> : null}
        </Surface>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-900/60">
              <tr>
                <th className="w-10 px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={shown.length > 0 && selected.size === shown.length}
                    onChange={(event) => setSelected(event.target.checked ? new Set(shown.map((row) => row.id)) : new Set())}
                  />
                </th>
                {["Adresse", "Nom", "Site", "Société", "Statut"].map((head) => (
                  <th key={head} className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shown.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(row.id)}
                      onChange={(event) => {
                        const next = new Set(selected);
                        if (event.target.checked) next.add(row.id);
                        else next.delete(row.id);
                        setSelected(next);
                      }}
                    />
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">{row.email}</td>
                  <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">{row.name || "—"}</td>
                  <td className="px-4 py-3 text-sm">
                    {row.website ? (
                      <a
                        href={row.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
                        title={row.website}
                      >
                        {siteLabel(row.website)}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">{row.company || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium", STATUS[row.status].className)}>
                      {STATUS[row.status].label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding ? (
        <AddRecipients
          onClose={() => setAdding(false)}
          onDone={async () => {
            await load();
            onChange();
          }}
        />
      ) : null}
    </div>
  );
}

/* Monté à l'ouverture : le collage repart vide à chaque fois. */
function AddRecipients({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [bulk, setBulk] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await api<{ added: number; skipped: number; completed?: number }>("/api/relais/recipients", { method: "POST", body: JSON.stringify({ bulk }) });
      toast.success(
        `${result.added} ajouté(s)${result.completed ? `, ${result.completed} complété(s)` : ""}${result.skipped ? `, ${result.skipped} doublon(s) ignoré(s)` : ""}.`,
      );
      onDone();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Ajout impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Ajouter des destinataires</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="relais-collage">Colle ta liste</Label>
            <Textarea
              id="relais-collage"
              className="min-h-56 font-mono text-[13px]"
              value={bulk}
              onChange={(event) => setBulk(event.target.value)}
              placeholder={'jean@exemple.com\nmarie@boite.fr;Marie Dupont;Boîte SARL;https://boite.fr\n"Paul Durand" <paul@societe.com>'}
            />
            <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">
              Une adresse par ligne, trouvée où qu&apos;elle soit, puis le nom et la société s&apos;ils suivent, séparés
              par <code>;</code> ou <code>,</code>, et le site (https://… ou www.…). Une adresse déjà dans la liste n&apos;est pas
              recréée : ses cases vides (nom, société, site) sont complétées.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900">
              Importer un CSV
              <input
                type="file"
                accept=".csv,.txt"
                className="hidden"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (file) setBulk(await file.text());
                }}
              />
            </label>
            <span className="text-[12px] text-slate-400">{bulk.split(/\r?\n/).filter((line) => line.includes("@")).length} ligne(s) avec une adresse</span>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button disabled={busy || !bulk.trim()}>{busy ? "…" : "Ajouter"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** « https://www.evolvepayment.com/ » → « evolvepayment.com ». */
function siteLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
