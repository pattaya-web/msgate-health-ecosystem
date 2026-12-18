"use client";

import { useCallback, useEffect, useState } from "react";
import { Inbox, Megaphone, PenLine, Plus, Settings2, Signature, Users, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Surface } from "@/components/phoenix/ui";
import { MailboxSelect } from "@/components/relais/mailbox-select";
import { RelaisAccounts } from "@/components/relais/relais-accounts";
import { RelaisEditor } from "@/components/relais/editor";
import { RelaisInbox } from "@/components/relais/relais-inbox";
import { RelaisMassMail } from "@/components/relais/relais-massmail";
import { RelaisMessage } from "@/components/relais/relais-message";
import { RelaisRecipients } from "@/components/relais/relais-recipients";
import { api, type AccountView, type Overview } from "@/components/relais/shared";
import { cn } from "@/lib/utils";
import { estimateMinutes, formatDuration } from "@/lib/relais/types";

const TABS = [
  { id: "boite", label: "Boîte mail", icon: Inbox, tint: "bg-blue-50 text-blue-700 ring-blue-200" },
  { id: "mass", label: "Mass mail", icon: Megaphone, tint: "bg-violet-50 text-violet-700 ring-violet-200" },
  { id: "comptes", label: "Ajouter mail LLC", icon: Plus, tint: "bg-green-50 text-green-700 ring-green-200" },
  { id: "destinataires", label: "Destinataires", icon: Users, tint: "bg-sky-50 text-sky-700 ring-sky-200" },
  { id: "message", label: "Message prédéfini", icon: FileText, tint: "bg-amber-50 text-amber-700 ring-amber-200" },
  { id: "signature", label: "Signature", icon: Signature, tint: "bg-pink-50 text-pink-700 ring-pink-200" },
  { id: "reglages", label: "Réglages", icon: Settings2, tint: "bg-slate-100 text-slate-800 ring-slate-300" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const BOX_KEY = "msgate-relais-box";

export function RelaisBoard() {
  const [tab, setTab] = useState<TabId>("boite");
  const [data, setData] = useState<Overview | null>(null);
  // La boîte choisie suit d'un onglet à l'autre et d'une visite à l'autre.
  const [boxId, setBoxId] = useState<string>(() => (typeof window === "undefined" ? "" : (localStorage.getItem(BOX_KEY) ?? "")));

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>("/api/relais"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Lecture impossible");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement d'écran, même schéma que le SAV
    void load();
  }, [load]);

  // Un mass mail qui tourne : on suit son avancée.
  useEffect(() => {
    if (tab !== "mass") return;
    const running = data?.campaigns.some((campaign) => campaign.status === "en_cours");
    const timer = setInterval(() => void load(), running ? 4000 : 10_000);
    return () => clearInterval(timer);
  }, [tab, data, load]);

  const pickBox = (id: string) => {
    setBoxId(id);
    localStorage.setItem(BOX_KEY, id);
  };

  if (!data) return <p className="px-6 py-6 text-[13px] text-slate-500">Chargement…</p>;

  const current = data.accounts.find((account) => account.id === boxId) ?? data.accounts[0] ?? null;
  const needsBox = tab === "boite" || tab === "mass" || tab === "signature";

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6">
      {!data.ready ? (
        <Surface accent="rose" className="mb-4 p-4">
          <p className="text-[13px] text-rose-700 dark:text-rose-300">
            Le chiffrement des mots de passe est indisponible : <code>AUTH_SECRET</code> n&apos;est pas posée sur ce serveur.
          </p>
        </Surface>
      ) : null}

      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition",
                active ? cn("ring-1", item.tint) : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {needsBox && !current ? (
        <Surface plain className="p-10 text-center">
          <p className="font-medium text-slate-900 dark:text-slate-100">Aucune boîte mail LLC connectée</p>
          <p className="mt-1 text-[13px] text-slate-500">Ajoute-la dans l&apos;onglet « Ajouter mail LLC ».</p>
          <Button className="mt-4" onClick={() => setTab("comptes")}>
            <Plus className="mr-1.5 h-4 w-4" /> Ajouter mail LLC
          </Button>
        </Surface>
      ) : null}

      {tab === "boite" && current ? (
        <RelaisInbox
          key={current.id}
          account={current}
          accounts={data.accounts}
          templates={data.templates}
          picker={<MailboxSelect accounts={data.accounts} value={current.id} onChange={pickBox} />}
          onChange={load}
        />
      ) : null}
      {tab === "mass" && current ? (
        <RelaisMassMail
          account={current}
          data={data}
          picker={<MailboxSelect accounts={data.accounts} value={current.id} onChange={pickBox} />}
          onChange={load}
        />
      ) : null}
      {tab === "comptes" ? <RelaisAccounts accounts={data.accounts} onChange={load} /> : null}
      {tab === "destinataires" ? <RelaisRecipients onChange={load} /> : null}
      {tab === "message" ? <RelaisMessage templates={data.templates} onChange={load} /> : null}
      {tab === "signature" && current ? (
        <div className="space-y-4">
          <MailboxSelect accounts={data.accounts} value={current.id} onChange={pickBox} />
          <SignatureEditor key={current.id} account={current} onChange={load} />
        </div>
      ) : null}
      {tab === "reglages" ? <Reglages data={data} onChange={load} /> : null}
    </div>
  );
}

/** La signature d'une boîte, ajoutée sous chaque mail qu'elle envoie (réponses et mass mail). */
function SignatureEditor({ account, onChange }: { account: AccountView; onChange: () => void }) {
  const suggested = `<p>--<br><strong>${escapeHtml(account.fromName || account.name)}</strong><br>${escapeHtml(account.address)}</p>`;
  const [html, setHtml] = useState(account.signature || suggested);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await api("/api/relais/accounts", { method: "PATCH", body: JSON.stringify({ id: account.id, signature: html }) });
      toast.success(`Signature de ${account.name} enregistrée.`);
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
      <Surface plain className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">Signature de {account.name}</p>
          <Button size="sm" variant="outline" onClick={() => setHtml(suggested)}>
            <PenLine className="mr-1.5 h-3.5 w-3.5" /> Avec son nom
          </Button>
        </div>
        <RelaisEditor value={html} onChange={setHtml} minHeight={160} placeholder="Prénom Nom, téléphone…" />
        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={busy}>
            {busy ? "…" : "Enregistrer"}
          </Button>
          <p className="text-[12px] text-slate-500">Ajoutée toute seule sous chaque mail envoyé depuis cette boîte.</p>
        </div>
      </Surface>
      <Surface plain className="p-4">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Aperçu</p>
        <div className="relais-body rounded-xl bg-slate-50 p-4 text-[14px] leading-relaxed dark:bg-slate-900/60">
          <p>Bonjour Marie,</p>
          <p className="text-slate-400">…</p>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </Surface>
    </div>
  );
}

function Reglages({ data, onChange }: { data: Overview; onChange: () => void }) {
  const [form, setForm] = useState({
    dailyCap: String(data.settings.dailyCap),
    hourlyCap: String(data.settings.hourlyCap ?? 20),
    delayMin: String(data.settings.delayMin),
    delayMax: String(data.settings.delayMax),
    syncInterval: String(data.settings.syncInterval),
  });
  const [busy, setBusy] = useState(false);

  const minutes = estimateMinutes(data.recipients, {
    delayMin: Number(form.delayMin) || 1,
    delayMax: Number(form.delayMax) || 1,
    hourlyCap: Number(form.hourlyCap) || 20,
  });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/relais", {
        method: "PUT",
        body: JSON.stringify({
          dailyCap: Number(form.dailyCap),
          hourlyCap: Number(form.hourlyCap),
          delayMin: Number(form.delayMin),
          delayMax: Number(form.delayMax),
          syncInterval: Number(form.syncInterval),
        }),
      });
      toast.success("Réglages enregistrés.");
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="max-w-3xl space-y-5">
      <Surface plain className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label>Mails par jour (par boîte)</Label>
          <Input type="number" min={1} max={10000} value={form.dailyCap} onChange={(event) => setForm({ ...form, dailyCap: event.target.value })} />
        </div>
        <div>
          <Label>Mails par heure (par boîte)</Label>
          <Input type="number" min={1} max={10000} value={form.hourlyCap} onChange={(event) => setForm({ ...form, hourlyCap: event.target.value })} />
        </div>
        <div>
          <Label>Délai entre 2 mails, mini (s)</Label>
          <Input type="number" min={1} value={form.delayMin} onChange={(event) => setForm({ ...form, delayMin: event.target.value })} />
        </div>
        <div>
          <Label>Délai maxi (s)</Label>
          <Input type="number" min={1} value={form.delayMax} onChange={(event) => setForm({ ...form, delayMax: event.target.value })} />
        </div>
        <p className="text-[12px] leading-relaxed text-slate-500 sm:col-span-2 lg:col-span-4">
          Chaque délai est tiré au hasard entre le mini et le maxi, pour ne pas envoyer comme un robot. Private Email (Namecheap) en essai
          accepte 20 mails par heure et par boîte, 500 une fois la boîte payée. Limite atteinte : l&apos;envoi attend et reprend tout seul,
          heure après heure.
          {data.recipients ? ` Toute la liste (${data.recipients} destinataires) part en environ ${formatDuration(minutes)} par boîte.` : ""}
        </p>
      </Surface>

      <Surface plain className="p-5">
        <Label>Synchronisation</Label>
        <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">
          En continu : chaque boîte garde une connexion ouverte avec son serveur, un mail reçu apparaît en quelques secondes. Une vérification
          complète repasse toutes les 30 secondes, et le bouton « Actualiser » force une lecture tout de suite.
        </p>
      </Surface>

      <Button disabled={busy}>{busy ? "…" : "Enregistrer"}</Button>
    </form>
  );
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
