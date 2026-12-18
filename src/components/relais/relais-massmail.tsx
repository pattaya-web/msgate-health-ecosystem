"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Paperclip, Search, Send, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Surface } from "@/components/phoenix/ui";
import { RelaisEditor } from "@/components/relais/editor";
import { api, type AccountView, type Overview } from "@/components/relais/shared";
import { cn } from "@/lib/utils";
import { VARIABLES, estimateMinutes, formatDuration, type RelaisAttachment, type RelaisRecipient } from "@/lib/relais/types";

/**
 * Mass mail : la boîte qui envoie, tous les destinataires ou une sélection,
 * l'objet, le texte et les pièces jointes, puis « Envoyer ». Les mails partent
 * un par un avec le délai des réglages (tiré au hasard entre le mini et le maxi).
 */
export function RelaisMassMail({
  account,
  data,
  picker,
  onChange,
}: {
  account: AccountView;
  data: Overview;
  picker: React.ReactNode;
  onChange: () => void;
}) {
  const starter = data.templates.find((template) => template.isDefault) ?? data.templates[0];
  const [recipients, setRecipients] = useState<RelaisRecipient[]>([]);
  const [mode, setMode] = useState<"tous" | "choix">("tous");
  const [chosen, setChosen] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [subject, setSubject] = useState(starter?.subject ?? "");
  const [html, setHtml] = useState(starter?.bodyHtml ?? "");
  const [attachments, setAttachments] = useState<RelaisAttachment[]>(starter?.attachments ?? []);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<{ recipients: RelaisRecipient[] }>("/api/relais/recipients")
      .then((result) => setRecipients(result.recipients.filter((recipient) => recipient.status === "actif")))
      .catch((error) => toast.error(error instanceof Error ? error.message : "Destinataires illisibles"));
  }, []);

  const targets = mode === "tous" ? recipients.length : chosen.length;
  const settings = account.effective;
  const minutes = estimateMinutes(targets, settings);
  const paced = targets > settings.hourlyCap;
  const left = Math.max(0, settings.dailyCap - account.sentToday);
  const running = data.campaigns.find((campaign) => campaign.accountId === account.id && (campaign.status === "en_cours" || campaign.status === "en_pause"));

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    try {
      const result = await api<{ attachment: RelaisAttachment }>("/api/relais/upload", { method: "POST", body });
      setAttachments((list) => [...list, result.attachment]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Envoi du fichier impossible");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function send() {
    if (!targets) return toast.error("Aucun destinataire choisi.");
    if (!subject.trim()) return toast.error("L'objet est vide.");
    if (!html.replace(/<[^>]+>/g, "").trim()) return toast.error("Le message est vide.");
    if (
      !window.confirm(
        `Envoyer ce mail à ${targets} destinataire(s) depuis ${account.name} ?\nUn par un, toutes les ${settings.delayMin} à ${settings.delayMax} secondes` +
          (paced
            ? `, ${settings.hourlyCap} par heure au plus : environ ${formatDuration(minutes)} en tout.\nTout part automatiquement, heure après heure : pas besoin de revenir, la page peut être fermée.`
            : ` : environ ${formatDuration(minutes)}.`),
      )
    )
      return;
    setBusy(true);
    try {
      await api("/api/relais/campaigns", {
        method: "POST",
        body: JSON.stringify({
          accountIds: [account.id],
          subject,
          bodyHtml: html,
          attachments,
          recipientIds: mode === "choix" ? chosen : undefined,
        }),
      });
      toast.success(`C'est parti : ${targets} mail(s) depuis ${account.name}.`);
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Envoi impossible");
    } finally {
      setBusy(false);
    }
  }

  async function act(action: "pause" | "resume" | "cancel") {
    if (!running) return;
    if (action === "cancel" && !window.confirm("Arrêter cet envoi ? Les mails déjà partis restent partis.")) return;
    try {
      await api("/api/relais/campaigns", { method: "POST", body: JSON.stringify({ action, campaignId: running.id }) });
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible");
    }
  }

  return (
    <div className="space-y-4">
      {picker}

      {running ? (
        <Surface plain className="border-violet-200 bg-violet-50/60 p-4 dark:border-violet-900 dark:bg-violet-950/30">
          <div className="flex flex-wrap items-center gap-3">
            <Send className="h-4 w-4 text-violet-600" />
            <p className="min-w-0 flex-1 truncate text-[13px] text-slate-800 dark:text-slate-100">
              <strong>{running.status === "en_pause" ? "En pause" : "Envoi en cours"}</strong> · {running.subject}
            </p>
            <span className="text-[13px] font-semibold tabular-nums text-violet-700 dark:text-violet-300">
              {running.sent} / {running.total}
            </span>
            {running.status === "en_cours" ? (
              <Button size="sm" variant="outline" onClick={() => act("pause")}>
                Pause
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => act("resume")}>
                Reprendre
              </Button>
            )}
            <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => act("cancel")}>
              Arrêter
            </Button>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-violet-100 dark:bg-violet-900/50">
            <div className="h-full rounded-full bg-violet-600 transition-all" style={{ width: `${running.total ? Math.round(((running.sent + running.failed) / running.total) * 100) : 0}%` }} />
          </div>
          {running.waitNote ? (
            <p className="mt-2 text-[12px] text-violet-700 dark:text-violet-300">⏸ {running.waitNote}</p>
          ) : running.lastError ? (
            <p className="mt-2 text-[12px] text-rose-600">{running.lastError}</p>
          ) : null}
        </Surface>
      ) : null}

      <Surface plain className="space-y-4 p-5">
        <div>
          <Label>Destinataires</Label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("tous")}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition",
                mode === "tous" ? "bg-violet-600 text-white shadow-md shadow-violet-600/25" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
              )}
            >
              <Users className="h-4 w-4" /> Tous les destinataires ({recipients.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("choix");
                setPicking(true);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition",
                mode === "choix" ? "bg-violet-600 text-white shadow-md shadow-violet-600/25" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
              )}
            >
              Choisir des destinataires{mode === "choix" ? ` (${chosen.length})` : ""}
            </button>
            {mode === "choix" ? (
              <button type="button" onClick={() => setPicking(true)} className="text-[13px] text-violet-700 underline underline-offset-2 dark:text-violet-300">
                Modifier la sélection
              </button>
            ) : null}
          </div>
        </div>

        {data.templates.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] text-slate-400">Message prédéfini :</span>
            {data.templates.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => {
                  setSubject(template.subject);
                  setHtml(template.bodyHtml);
                  setAttachments(template.attachments);
                }}
                className="rounded-full bg-amber-50 px-2.5 py-1 text-[12px] text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900"
              >
                {template.name}
              </button>
            ))}
          </div>
        ) : null}

        <div>
          <Label>Objet</Label>
          <Input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Objet du mail" />
        </div>

        <RelaisEditor value={html} onChange={setHtml} variables={VARIABLES} placeholder="Écris ton mail…" minHeight={240} />

        <div className="flex flex-wrap items-center gap-2">
          {attachments.map((file) => (
            <span key={file.stored} className="inline-flex items-center gap-2 rounded-full bg-slate-100 py-1.5 pl-3 pr-2 text-[13px] dark:bg-slate-800">
              <Paperclip className="h-3.5 w-3.5" />
              {file.filename}
              <button type="button" onClick={() => setAttachments((list) => list.filter((item) => item.stored !== file.stored))} className="text-slate-400 hover:text-rose-600">
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900">
            <Paperclip className="h-3.5 w-3.5" /> Joindre un fichier
            <input ref={fileRef} type="file" className="hidden" onChange={upload} />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button onClick={send} disabled={busy || Boolean(running) || !targets} className="bg-violet-600 hover:bg-violet-700">
            <Send className="mr-1.5 h-4 w-4" /> {busy ? "…" : `Envoyer à ${targets}`}
          </Button>
          <p className="text-[12px] leading-relaxed text-slate-500">
            Un mail toutes les {settings.delayMin} à {settings.delayMax} s, {settings.hourlyCap} par heure au plus · ≈ {formatDuration(minutes)}
            {paced ? " (part tout seul heure après heure, rien à relancer)" : ""} · {left} envoi(s) encore possibles aujourd&apos;hui (max{" "}
            {settings.dailyCap}/jour). La signature de {account.name} est ajoutée en bas.
            {running ? " Un envoi tourne déjà sur cette boîte." : ""}
          </p>
        </div>
      </Surface>

      {picking ? (
        <PickRecipients
          recipients={recipients}
          initial={chosen}
          onClose={() => {
            setPicking(false);
            if (!chosen.length) setMode("tous");
          }}
          onDone={(ids) => {
            setChosen(ids);
            setMode(ids.length ? "choix" : "tous");
            setPicking(false);
          }}
        />
      ) : null}
    </div>
  );
}

/** La fenêtre de choix : recherche, tout cocher, ou cocher un par un. */
function PickRecipients({
  recipients,
  initial,
  onClose,
  onDone,
}: {
  recipients: RelaisRecipient[];
  initial: string[];
  onClose: () => void;
  onDone: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial));
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recipients;
    return recipients.filter((recipient) => [recipient.email, recipient.name, recipient.company].some((field) => (field ?? "").toLowerCase().includes(q)));
  }, [recipients, query]);

  const allShown = shown.length > 0 && shown.every((recipient) => selected.has(recipient.id));
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choisir les destinataires</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un nom, une adresse, une société…" />
            </div>
            <Button
              variant="outline"
              onClick={() =>
                setSelected((current) => {
                  const next = new Set(current);
                  for (const recipient of shown) {
                    if (allShown) next.delete(recipient.id);
                    else next.add(recipient.id);
                  }
                  return next;
                })
              }
            >
              {allShown ? "Tout décocher" : "Tout sélectionner"}
            </Button>
          </div>

          <div className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {shown.map((recipient) => (
              <label key={recipient.id} className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 hover:bg-violet-50/60 dark:hover:bg-violet-950/30">
                <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={selected.has(recipient.id)} onChange={() => toggle(recipient.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-slate-900 dark:text-slate-100">{recipient.name || recipient.email}</span>
                  {recipient.name ? <span className="block truncate text-[12px] text-slate-500">{recipient.email}</span> : null}
                </span>
                {recipient.company ? <span className="shrink-0 text-[12px] text-slate-400">{recipient.company}</span> : null}
              </label>
            ))}
            {!shown.length ? <p className="px-4 py-8 text-center text-[13px] text-slate-500">Aucun destinataire.</p> : null}
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] text-slate-600 dark:text-slate-300">
              <strong>{selected.size}</strong> sélectionné(s) sur {recipients.length}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>
                Annuler
              </Button>
              <Button className="bg-violet-600 hover:bg-violet-700" onClick={() => onDone([...selected])}>
                Valider
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
