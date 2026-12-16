"use client";

import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KpiCard, PanelTitle, Surface } from "@/components/phoenix/ui";
import { PageHeader } from "@/components/shared/page-states";
import { RelaisAccounts } from "@/components/relais/relais-accounts";
import { RelaisInbox } from "@/components/relais/relais-inbox";
import { RelaisMessage } from "@/components/relais/relais-message";
import { RelaisRecipients } from "@/components/relais/relais-recipients";
import { api, previewOf, shortDate, type AccountView, type CampaignView, type Overview } from "@/components/relais/shared";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "envois", label: "Envois" },
  { id: "boite", label: "Boîte" },
  { id: "boites", label: "Boîtes mail" },
  { id: "destinataires", label: "Destinataires" },
  { id: "message", label: "Message" },
  { id: "reglages", label: "Réglages" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function RelaisBoard() {
  const [tab, setTab] = useState<TabId>("envois");
  const [data, setData] = useState<Overview | null>(null);
  const [sendOpen, setSendOpen] = useState(false);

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

  // Les envois bougent tout seuls : on rafraîchit tant qu'une file tourne.
  useEffect(() => {
    if (tab !== "envois") return;
    const running = data?.campaigns.some((campaign) => campaign.status === "en_cours");
    const timer = setInterval(() => void load(), running ? 3000 : 20_000);
    return () => clearInterval(timer);
  }, [tab, data, load]);

  if (!data) return <p className="text-[13px] text-slate-500">Chargement…</p>;

  const usable = data.accounts.filter((account) => account.active && account.status !== "erreur");
  const running = data.campaigns.filter((campaign) => campaign.status === "en_cours" || campaign.status === "en_pause");

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6">
      <PageHeader
        title="Boîte mail IBOs"
        description="Les boîtes mail des IBOs, la liste de destinataires et les envois, au même endroit."
        actions={
          tab === "envois" ? (
            <Button onClick={() => setSendOpen(true)} disabled={!usable.length || !data.recipients}>
              <Send className="mr-1.5 h-4 w-4" /> Envoyer à toute la liste
            </Button>
          ) : null
        }
      />

      {!data.ready ? (
        <Surface accent="rose" className="mb-5 p-4">
          <p className="text-[13px] text-rose-700 dark:text-rose-300">
            Le chiffrement des mots de passe est indisponible : <code>AUTH_SECRET</code> n&apos;est pas posée sur ce serveur.
            Aucune boîte ne peut être ajoutée tant que c&apos;est le cas.
          </p>
        </Surface>
      ) : null}

      <div className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "rounded-full px-4 py-1.5 text-[13px] transition",
              tab === item.id ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "envois" ? <Envois data={data} running={running} onChange={load} /> : null}
      {tab === "boite" ? <RelaisInbox accounts={data.accounts} templates={data.templates} /> : null}
      {tab === "boites" ? <RelaisAccounts accounts={data.accounts} onChange={load} /> : null}
      {tab === "destinataires" ? <RelaisRecipients onChange={load} /> : null}
      {tab === "message" ? <RelaisMessage templates={data.templates} onChange={load} /> : null}
      {tab === "reglages" ? <Reglages data={data} onChange={load} /> : null}

      {sendOpen ? <SendDialog onClose={() => setSendOpen(false)} data={data} accounts={usable} onDone={load} /> : null}
    </div>
  );
}

function Envois({ data, running, onChange }: { data: Overview; running: CampaignView[]; onChange: () => void }) {
  const past = data.campaigns.filter((campaign) => campaign.status === "termine" || campaign.status === "erreur").slice(0, 6);
  const sentToday = data.accounts.reduce((total, account) => total + account.sentToday, 0);
  const connected = data.accounts.filter((account) => account.status === "ok" && account.active).length;

  async function act(campaignId: string, action: "pause" | "resume" | "cancel") {
    try {
      await api("/api/relais/campaigns", { method: "POST", body: JSON.stringify({ action, campaignId }) });
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Boîtes connectées" value={String(connected)} sub={`${data.accounts.length} au total`} accent="sky" />
        <KpiCard label="Destinataires actifs" value={String(data.recipients)} sub={`≈ ${data.estimate} min par boîte`} accent="violet" />
        <KpiCard label="Envoyés aujourd'hui" value={String(sentToday)} accent="emerald" />
        <KpiCard label="Envois en cours" value={String(running.length)} accent="amber" />
      </div>

      {!data.accounts.length ? (
        <Surface plain className="p-10 text-center">
          <p className="font-medium text-slate-900 dark:text-slate-100">Commence par connecter une boîte mail</p>
          <p className="mt-1 text-[13px] text-slate-500">Onglet « Boîtes mail » : adresse et mot de passe, le reste est trouvé tout seul.</p>
        </Surface>
      ) : null}

      {running.length ? (
        <section className="space-y-3">
          <PanelTitle accent="amber">En cours</PanelTitle>
          {running.map((campaign) => {
            const account = data.accounts.find((item) => item.id === campaign.accountId);
            const done = campaign.sent + campaign.failed;
            const percent = campaign.total ? Math.round((done / campaign.total) * 100) : 0;
            return (
              <Surface key={campaign.id} plain className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: account?.color ?? "#64748b" }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{account?.address ?? "Boîte supprimée"}</p>
                    <p className="truncate text-[12px] text-slate-500">{campaign.subject}</p>
                  </div>
                  <span className="text-[13px] tabular-nums text-slate-600 dark:text-slate-300">
                    {campaign.sent}/{campaign.total}
                    {campaign.failed > 0 ? <span className="text-rose-600"> · {campaign.failed} échec(s)</span> : null}
                  </span>
                  {campaign.status === "en_cours" ? (
                    <Button size="sm" variant="outline" onClick={() => act(campaign.id, "pause")}>
                      Pause
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => act(campaign.id, "resume")}>
                      Reprendre
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => act(campaign.id, "cancel")}>
                    Arrêter
                  </Button>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${percent}%`, background: account?.color ?? "#64748b" }} />
                </div>
                {campaign.lastError ? <p className="mt-2 text-[12px] text-rose-600">{campaign.lastError}</p> : null}
                {campaign.status === "en_pause" ? <p className="mt-2 text-[12px] text-slate-500">En pause — {campaign.pending} restant(s).</p> : null}
              </Surface>
            );
          })}
        </section>
      ) : null}

      {data.accounts.length ? (
        <section className="space-y-3">
          <PanelTitle accent="sky">Boîtes</PanelTitle>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.accounts.map((account) => {
              const percent = Math.min(100, Math.round((account.sentToday / account.effective.dailyCap) * 100));
              return (
                <Surface key={account.id} plain className="p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: account.color }} />
                    <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">{account.address}</p>
                    {!account.active ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800">Pause</span> : null}
                    {account.status === "erreur" ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] text-rose-600 dark:bg-rose-950/40">Erreur</span> : null}
                  </div>
                  <p className="mt-2.5 text-[12px] text-slate-500">
                    {account.sentToday} / {account.effective.dailyCap} aujourd&apos;hui · délai {account.effective.delayMin}–{account.effective.delayMax} s
                  </p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-slate-300 dark:bg-slate-600" style={{ width: `${percent}%` }} />
                  </div>
                </Surface>
              );
            })}
          </div>
        </section>
      ) : null}

      {past.length ? (
        <section className="space-y-3">
          <PanelTitle>Derniers envois</PanelTitle>
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-900/60">
                <tr>
                  {["Boîte", "Objet", "Résultat", "Terminé"].map((head) => (
                    <th key={head} className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {past.map((campaign) => (
                  <tr key={campaign.id}>
                    <td className="px-4 py-3 text-sm">{data.accounts.find((item) => item.id === campaign.accountId)?.address ?? "—"}</td>
                    <td className="max-w-64 truncate px-4 py-3 text-sm text-slate-600 dark:text-slate-300">{campaign.subject}</td>
                    <td className="px-4 py-3 text-sm">
                      {campaign.sent} envoyé(s)
                      {campaign.failed > 0 ? <span className="text-rose-600"> · {campaign.failed} échec(s)</span> : null}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">{shortDate(campaign.finishedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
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
    <form onSubmit={save} className="max-w-3xl space-y-6">
      <p className="text-[13px] text-slate-500 dark:text-slate-400">
        {data.recipients
          ? `Avec ces réglages, une boîte envoie à toute la liste (${data.recipients} destinataires) en environ ${minutes} minutes.`
          : "Ajoute des destinataires pour voir la durée d'un envoi complet."}
      </p>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label>Mails par jour et par boîte, au plus</Label>
          <Input className="max-w-44" type="number" min={1} max={10000} value={form.dailyCap} onChange={(event) => setForm({ ...form, dailyCap: event.target.value })} />
          <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">
            Private Email autorise environ 500 mails par heure, Gmail 500 par jour (2 000 avec Workspace). Réglable aussi boîte par boîte.
          </p>
        </div>

        <div>
          <div className="flex gap-3">
            <div>
              <Label>Délai entre deux mails, minimum (s)</Label>
              <Input className="max-w-36" type="number" min={1} value={form.delayMin} onChange={(event) => setForm({ ...form, delayMin: event.target.value })} />
            </div>
            <div>
              <Label>Maximum (s)</Label>
              <Input className="max-w-36" type="number" min={1} value={form.delayMax} onChange={(event) => setForm({ ...form, delayMax: event.target.value })} />
            </div>
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">
            Chaque délai est tiré au hasard entre les deux, pour ne pas envoyer comme un robot.
          </p>
        </div>
      </div>

      <div>
        <Label>Relever les boîtes toutes les… (secondes)</Label>
        <Input className="max-w-44" type="number" min={30} value={form.syncInterval} onChange={(event) => setForm({ ...form, syncInterval: event.target.value })} />
        <p className="mt-1.5 text-[12px] text-slate-500">30 secondes au minimum. Plus c&apos;est court, plus les nouveaux mails arrivent vite.</p>
      </div>

      <Button disabled={busy}>{busy ? "…" : "Enregistrer"}</Button>

      <Surface plain className="p-5">
        <PanelTitle>Mots de passe des boîtes</PanelTitle>
        <div className="mt-2.5 space-y-2.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            Pour Private Email et la plupart des hébergeurs, le mot de passe de la boîte suffit. Gmail, Outlook et iCloud
            exigent un <strong>mot de passe d&apos;application</strong> créé dans le compte.
          </p>
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-900/60">
            Les mots de passe sont chiffrés (AES-256-GCM) avec une clé dérivée d&apos;<code>AUTH_SECRET</code>, jamais
            écrits en clair et jamais renvoyés à l&apos;écran. Changer <code>AUTH_SECRET</code> oblige à les retaper.
          </p>
        </div>
      </Surface>
    </form>
  );
}

/* Monté à l'ouverture : toutes les boîtes cochées et le message par défaut
   choisi d'entrée, sans effet qui remet le formulaire à zéro. */
function SendDialog({
  onClose,
  data,
  accounts,
  onDone,
}: {
  onClose: () => void;
  data: Overview;
  accounts: AccountView[];
  onDone: () => void;
}) {
  const [selected, setSelected] = useState<string[]>(() => accounts.map((account) => account.id));
  const [templateId, setTemplateId] = useState<string>(
    () => (data.templates.find((template) => template.isDefault) ?? data.templates[0])?.id ?? "",
  );
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const template = data.templates.find((item) => item.id === templateId);
  const perAccount = accounts[0]?.effective ?? data.settings;
  const minutes = Math.round((Math.max(0, data.recipients - 1) * ((perAccount.delayMin + perAccount.delayMax) / 2)) / 60);

  async function send() {
    setBusy(true);
    try {
      const result = await api<{ started: string[]; errors?: string[] }>("/api/relais/campaigns", {
        method: "POST",
        body: JSON.stringify({ accountIds: selected, templateId }),
      });
      toast.success(`Envoi lancé depuis ${result.started.length} boîte(s).${result.errors?.length ? ` ${result.errors[0]}` : ""}`);
      onDone();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Envoi impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Envoyer à toute la liste</DialogTitle>
        </DialogHeader>
        <div className="space-y-5">
          <div>
            <Label>Message envoyé</Label>
            <select
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              {data.templates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {item.subject || "(objet vide)"}
                </option>
              ))}
            </select>
            {template ? (
              <div
                className="relais-body mt-2.5 max-h-36 overflow-y-auto rounded-xl bg-slate-50 px-3.5 py-3 text-[13px] leading-relaxed dark:bg-slate-900/60"
                dangerouslySetInnerHTML={{ __html: previewOf(template.bodyHtml) || "<p>(vide)</p>" }}
              />
            ) : null}
          </div>

          <div>
            <Label>Boîtes expéditrices</Label>
            <div className="space-y-1.5">
              {accounts.map((account) => (
                <label
                  key={account.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(account.id)}
                    onChange={(event) => setSelected(event.target.checked ? [...selected, account.id] : selected.filter((id) => id !== account.id))}
                  />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: account.color }} />
                  <span className="min-w-0 flex-1 truncate text-sm">{account.address}</span>
                  <span className="text-[12px] text-slate-500">
                    {account.sentToday}/{account.effective.dailyCap} aujourd&apos;hui
                  </span>
                </label>
              ))}
              {!accounts.length ? <p className="text-sm text-rose-600">Aucune boîte disponible : vérifie l&apos;onglet « Boîtes mail ».</p> : null}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 px-4 py-3.5 text-[13px] leading-relaxed dark:bg-slate-900/60">
            <p className="text-slate-900 dark:text-slate-100">
              <strong>{selected.length * data.recipients}</strong> mail(s) au total — {data.recipients} destinataire(s) depuis chacune
              des {selected.length} boîte(s) cochée(s).
            </p>
            <p className="mt-1 text-slate-500">
              Chaque boîte envoie en parallèle, un mail à la fois, avec un délai tiré au hasard : environ{" "}
              <strong>{minutes} minutes</strong> par boîte. Tu peux mettre en pause à tout moment.
            </p>
          </div>

          <div>
            <Label>
              Écris <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">envoyer</code> pour confirmer
            </Label>
            <Input className="max-w-52" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="envoyer" />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button disabled={busy || !selected.length || !template || confirm.trim().toLowerCase() !== "envoyer"} onClick={send}>
              {busy ? "…" : "Lancer l'envoi"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
