"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Surface } from "@/components/phoenix/ui";
import { api, shortDate, type AccountView } from "@/components/relais/shared";
import type { MailConfig } from "@/lib/relais/providers";

const STATUS: Record<string, { label: string; dot: string }> = {
  ok: { label: "Connectée", dot: "bg-emerald-500" },
  erreur: { label: "Erreur", dot: "bg-rose-500" },
  inconnu: { label: "Jamais testée", dot: "bg-slate-300" },
};

export function RelaisAccounts({ accounts, onChange }: { accounts: AccountView[]; onChange: () => void }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AccountView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function act(account: AccountView, action: "test" | "sync") {
    setBusy(account.id);
    try {
      const result = await api<{ connected?: boolean; messages?: number; error?: string | null }>(
        `/api/relais/accounts/${account.id}`,
        { method: "POST", body: JSON.stringify({ action }) },
      );
      if (result.error) toast.error(result.error);
      else if (action === "test") toast.success("Connexion réussie.");
      else toast.success(`${result.messages ?? 0} message(s) relevé(s).`);
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible");
    } finally {
      setBusy(null);
    }
  }

  async function toggle(account: AccountView) {
    try {
      await api("/api/relais/accounts", { method: "PATCH", body: JSON.stringify({ id: account.id, active: !account.active }) });
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Modification impossible");
    }
  }

  async function remove(account: AccountView) {
    if (!window.confirm(`Retirer ${account.address} de Relais ? La boîte mail elle-même n'est pas touchée.`)) return;
    try {
      await api("/api/relais/accounts", { method: "DELETE", body: JSON.stringify({ id: account.id }) });
      toast.success("Boîte retirée.");
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          Adresse et mot de passe suffisent : les serveurs sont trouvés d&apos;après les MX du domaine.
        </p>
        <Button onClick={() => setAdding(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Ajouter une boîte
        </Button>
      </div>

      {!accounts.length ? (
        <Surface plain className="p-10 text-center">
          <p className="font-medium text-slate-900 dark:text-slate-100">Aucune boîte pour l&apos;instant</p>
          <p className="mt-1 text-[13px] text-slate-500">Ajoute la première adresse : Relais la lit en IMAP et envoie en SMTP.</p>
        </Surface>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => {
            const status = STATUS[account.status] ?? STATUS.inconnu;
            return (
              <Surface key={account.id} plain className="p-4">
                <div className="flex items-start gap-3">
                  <span
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                    style={{ background: account.color }}
                  >
                    {account.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900 dark:text-slate-100">{account.name}</p>
                    <p className="truncate text-[13px] text-slate-500">{account.address}</p>
                  </div>
                  {!account.active ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800">En pause</span>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${status.dot}`} /> {status.label}
                  </span>
                  <span>
                    {account.sentToday} / {account.effective.dailyCap} envoyés aujourd&apos;hui
                  </span>
                  {account.unread > 0 ? <span className="font-medium text-slate-700 dark:text-slate-300">{account.unread} non lus</span> : null}
                </div>

                {account.lastError ? (
                  <p className="mt-2.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[12px] leading-relaxed text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                    {account.lastError}
                  </p>
                ) : account.lastSyncAt ? (
                  <p className="mt-2.5 text-[11px] text-slate-400">Relevée à {shortDate(account.lastSyncAt)}</p>
                ) : null}

                <div className="mt-3.5 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <Button size="sm" variant="outline" disabled={busy === account.id} onClick={() => act(account, "sync")}>
                    {busy === account.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    <span className="ml-1.5">Relever</span>
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy === account.id} onClick={() => act(account, "test")}>
                    Tester
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(account)}>
                    Modifier
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => toggle(account)}>
                    {account.active ? "Mettre en pause" : "Réactiver"}
                  </Button>
                  <Button size="sm" variant="ghost" className="ml-auto text-rose-600" onClick={() => remove(account)}>
                    Retirer
                  </Button>
                </div>
              </Surface>
            );
          })}
        </div>
      )}

      {adding ? <AddAccount onClose={() => setAdding(false)} onDone={onChange} /> : null}
      {editing ? <EditAccount key={editing.id} account={editing} onClose={() => setEditing(null)} onDone={onChange} /> : null}
    </div>
  );
}

/* Monté seulement quand la fenêtre s'ouvre : chaque ouverture repart d'un
   formulaire vide, sans remise à zéro dans un effet. */
function AddAccount({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [fromName, setFromName] = useState("");
  const [config, setConfig] = useState<MailConfig | null>(null);
  const [custom, setCustom] = useState(false);
  const [busy, setBusy] = useState(false);

  // La détection coûte une résolution DNS : on attend que la frappe se calme.
  useEffect(() => {
    if (!address.includes("@") || !address.split("@")[1]) return;
    const timer = setTimeout(() => {
      api<MailConfig>(`/api/relais/accounts?guess=${encodeURIComponent(address)}`)
        .then(setConfig)
        .catch(() => undefined);
    }, 400);
    return () => clearTimeout(timer);
  }, [address]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await api<{ connected: boolean; error?: string | null }>("/api/relais/accounts", {
        method: "POST",
        body: JSON.stringify({ address, password, name: name || undefined, fromName: fromName || undefined, ...config }),
      });
      if (result.connected) toast.success("Boîte connectée, les messages arrivent.");
      else toast.error(result.error ?? "Boîte ajoutée, mais la connexion a échoué.");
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Ajouter une boîte</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="relais-adresse">Adresse e-mail</Label>
            <Input
              id="relais-adresse"
              type="email"
              required
              name="relais-boite-adresse"
              autoComplete="off"
              data-1p-ignore
              data-lpignore="true"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="contact@mondomaine.com"
            />
          </div>
          <div>
            <Label htmlFor="relais-mdp">Mot de passe de la boîte</Label>
            <Input
              id="relais-mdp"
              type="password"
              required
              name="relais-boite-motdepasse"
              autoComplete="new-password"
              data-1p-ignore
              data-lpignore="true"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
            />
            {config?.hint ? <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">{config.hint}</p> : null}
          </div>

          {config ? (
            <div className="rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-900/60">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-slate-900 dark:text-slate-100">{config.provider}</p>
                <button type="button" className="text-[12px] text-slate-500 underline" onClick={() => setCustom((value) => !value)}>
                  {custom ? "Masquer" : "Modifier les serveurs"}
                </button>
              </div>
              {custom ? (
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div>
                    <Label>Serveur IMAP</Label>
                    <Input value={config.imapHost} onChange={(event) => setConfig({ ...config, imapHost: event.target.value })} />
                  </div>
                  <div>
                    <Label>Port</Label>
                    <Input value={config.imapPort} onChange={(event) => setConfig({ ...config, imapPort: Number(event.target.value) })} />
                  </div>
                  <div>
                    <Label>Serveur SMTP</Label>
                    <Input value={config.smtpHost} onChange={(event) => setConfig({ ...config, smtpHost: event.target.value })} />
                  </div>
                  <div>
                    <Label>Port</Label>
                    <Input value={config.smtpPort} onChange={(event) => setConfig({ ...config, smtpPort: Number(event.target.value) })} />
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[12px] text-slate-500">
                  IMAP {config.imapHost}:{config.imapPort} · SMTP {config.smtpHost}:{config.smtpPort}
                </p>
              )}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="relais-etiquette">Étiquette (facultatif)</Label>
              <Input id="relais-etiquette" value={name} onChange={(event) => setName(event.target.value)} placeholder="Adam Caron" />
            </div>
            <div>
              <Label htmlFor="relais-expediteur">Nom affiché aux destinataires</Label>
              <Input id="relais-expediteur" value={fromName} onChange={(event) => setFromName(event.target.value)} placeholder="Adam Caron" />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button disabled={busy}>{busy ? "Connexion…" : "Connecter"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Monté avec une `key` par boîte : le formulaire part des valeurs de la
   boîte choisie, sans effet qui recopie les props dans l'état. */
function EditAccount({ account, onClose, onDone }: { account: AccountView; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState<Record<string, string>>(() => ({
    name: account.name,
    fromName: account.fromName ?? "",
    signature: account.signature ?? "",
    imapHost: account.imapHost,
    imapPort: String(account.imapPort),
    smtpHost: account.smtpHost,
    smtpPort: String(account.smtpPort),
    dailyCap: account.dailyCap == null ? "" : String(account.dailyCap),
    delayMin: account.delayMin == null ? "" : String(account.delayMin),
    delayMax: account.delayMax == null ? "" : String(account.delayMax),
    password: "",
  }));
  const [busy, setBusy] = useState(false);

  const set = (key: string) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await api<{ connected: boolean; error?: string | null }>("/api/relais/accounts", {
        method: "PATCH",
        body: JSON.stringify({
          id: account.id,
          name: form.name,
          fromName: form.fromName,
          signature: form.signature,
          imapHost: form.imapHost,
          imapPort: Number(form.imapPort),
          smtpHost: form.smtpHost,
          smtpPort: Number(form.smtpPort),
          dailyCap: form.dailyCap === "" ? null : Number(form.dailyCap),
          delayMin: form.delayMin === "" ? null : Number(form.delayMin),
          delayMax: form.delayMax === "" ? null : Number(form.delayMax),
          ...(form.password ? { password: form.password } : {}),
        }),
      });
      if (result.connected === false && result.error) toast.error(result.error);
      else toast.success("Boîte mise à jour.");
      onDone();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Modification impossible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{account.address}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Étiquette</Label>
              <Input value={form.name ?? ""} onChange={set("name")} />
            </div>
            <div>
              <Label>Nom affiché aux destinataires</Label>
              <Input value={form.fromName ?? ""} onChange={set("fromName")} placeholder={form.name} />
            </div>
          </div>

          <div>
            <Label>Nouveau mot de passe</Label>
            <Input
              type="password"
              name="relais-boite-motdepasse-2"
              autoComplete="new-password"
              data-1p-ignore
              data-lpignore="true"
              value={form.password ?? ""}
              onChange={set("password")}
              placeholder="Laisse vide pour garder l'actuel"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <Label>Serveur IMAP</Label>
              <Input value={form.imapHost ?? ""} onChange={set("imapHost")} />
            </div>
            <div>
              <Label>Port</Label>
              <Input value={form.imapPort ?? ""} onChange={set("imapPort")} />
            </div>
            <div className="sm:col-span-3">
              <Label>Serveur SMTP</Label>
              <Input value={form.smtpHost ?? ""} onChange={set("smtpHost")} />
            </div>
            <div>
              <Label>Port</Label>
              <Input value={form.smtpPort ?? ""} onChange={set("smtpPort")} />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-900/60">
            <p className="mb-2.5 text-[13px] font-medium text-slate-900 dark:text-slate-100">Réglages propres à cette boîte</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label>Mails par jour</Label>
                <Input value={form.dailyCap ?? ""} onChange={set("dailyCap")} placeholder="par défaut" />
              </div>
              <div>
                <Label>Délai min (s)</Label>
                <Input value={form.delayMin ?? ""} onChange={set("delayMin")} placeholder="par défaut" />
              </div>
              <div>
                <Label>Délai max (s)</Label>
                <Input value={form.delayMax ?? ""} onChange={set("delayMax")} placeholder="par défaut" />
              </div>
            </div>
            <p className="mt-1.5 text-[12px] text-slate-500">Vide : la boîte suit les réglages généraux.</p>
          </div>

          <div>
            <Label>Signature ajoutée à chaque envoi (HTML)</Label>
            <Textarea
              className="min-h-20 font-mono text-[12px]"
              value={form.signature ?? ""}
              onChange={set("signature")}
              placeholder="<p>— Adam, SageResearch OKH</p>"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button disabled={busy}>{busy ? "…" : "Enregistrer"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
