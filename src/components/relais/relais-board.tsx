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

const TABS = [
  { id: "boite", label: "Boîte mail", icon: Inbox, tint: "bg-blue-600 text-white shadow-blue-600/25" },
  { id: "mass", label: "Mass mail", icon: Megaphone, tint: "bg-violet-600 text-white shadow-violet-600/25" },
  { id: "comptes", label: "Ajouter mail IBO", icon: Plus, tint: "bg-emerald-600 text-white shadow-emerald-600/25" },
  { id: "destinataires", label: "Destinataires", icon: Users, tint: "bg-sky-600 text-white shadow-sky-600/25" },
  { id: "message", label: "Message prédéfini", icon: FileText, tint: "bg-amber-500 text-white shadow-amber-500/25" },
  { id: "signature", label: "Signature", icon: Signature, tint: "bg-pink-600 text-white shadow-pink-600/25" },
  { id: "reglages", label: "Réglages", icon: Settings2, tint: "bg-slate-800 text-white shadow-slate-800/25" },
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
    const timer = setInterval(() => void load(), running ? 4000 : 30_000);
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
                active ? cn("shadow-md", item.tint) : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700",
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
          <p className="font-medium text-slate-900 dark:text-slate-100">Aucune boîte mail IBO connectée</p>
          <p className="mt-1 text-[13px] text-slate-500">Ajoute-la dans l&apos;onglet « Ajouter mail IBO ».</p>
          <Button className="mt-4" onClick={() => setTab("comptes")}>
            <Plus className="mr-1.5 h-4 w-4" /> Ajouter mail IBO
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
    delayMin: String(data.settings.delayMin),
    delayMax: String(data.settings.delayMax),
    syncInterval: String(data.settings.syncInterval),
  });
  const [busy, setBusy] = useState(false);

  const average = (Number(form.delayMin) + Number(form.delayMax)) / 2;
  const minutes = Math.round((Math.max(0, data.recipients - 1) * average) / 60);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/relais", {
        method: "PUT",
        body: JSON.stringify({
          dailyCap: Number(form.dailyCap),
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
      <Surface plain className="grid gap-5 p-5 sm:grid-cols-3">
        <div>
          <Label>Mails par jour (par boîte)</Label>
          <Input type="number" min={1} max={10000} value={form.dailyCap} onChange={(event) => setForm({ ...form, dailyCap: event.target.value })} />
        </div>
        <div>
          <Label>Délai entre 2 mails, mini (s)</Label>
          <Input type="number" min={1} value={form.delayMin} onChange={(event) => setForm({ ...form, delayMin: event.target.value })} />
        </div>
        <div>
          <Label>Délai maxi (s)</Label>
          <Input type="number" min={1} value={form.delayMax} onChange={(event) => setForm({ ...form, delayMax: event.target.value })} />
        </div>
        <p className="text-[12px] leading-relaxed text-slate-500 sm:col-span-3">
          Chaque délai est tiré au hasard entre le mini et le maxi, pour ne pas envoyer comme un robot. Quota atteint : l&apos;envoi attend et
          reprend tout seul.
          {data.recipients ? ` Toute la liste (${data.recipients} destinataires) part en environ ${minutes} min par boîte.` : ""}
        </p>
      </Surface>

      <Surface plain className="p-5">
        <Label>Relever les boîtes toutes les… (secondes)</Label>
        <Input className="max-w-44" type="number" min={30} value={form.syncInterval} onChange={(event) => setForm({ ...form, syncInterval: event.target.value })} />
        <p className="mt-1.5 text-[12px] text-slate-500">30 secondes au minimum. Plus c&apos;est court, plus les nouveaux mails arrivent vite.</p>
      </Surface>

      <Button disabled={busy}>{busy ? "…" : "Enregistrer"}</Button>
    </form>
  );
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
