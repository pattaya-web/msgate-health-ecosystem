"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Paperclip, PenSquare, RefreshCw, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RelaisEditor } from "@/components/relais/editor";
import { api, shortDate, type AccountView } from "@/components/relais/shared";
import { cn } from "@/lib/utils";
import type { RelaisAttachment, RelaisFolder, RelaisMessage, RelaisTemplate } from "@/lib/relais/types";

type ListMessage = Omit<RelaisMessage, "bodyHtml" | "bodyText">;

const FOLDER_LABEL: Record<string, string> = {
  inbox: "Boîte de réception",
  sent: "Envoyés",
  drafts: "Brouillons",
  trash: "Corbeille",
  spam: "Indésirables",
};

type Draft = {
  to: string;
  subject: string;
  html: string;
  attachments: RelaisAttachment[];
  replyToId?: string;
  quote?: string;
};

/** L'onglet « Boîte » : les mails de toutes les boîtes, une bascule par clic. */
export function RelaisInbox({ accounts, templates }: { accounts: AccountView[]; templates: RelaisTemplate[] }) {
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? "");
  const [folder, setFolder] = useState("");
  const [folders, setFolders] = useState<RelaisFolder[]>([]);
  const [messages, setMessages] = useState<ListMessage[]>([]);
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [opened, setOpened] = useState<RelaisMessage | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const load = useCallback(
    async (options: { force?: boolean } = {}) => {
      if (!accountId) return;
      try {
        const params = new URLSearchParams({ account: accountId });
        if (folder) params.set("folder", folder);
        if (search.trim()) params.set("q", search.trim());
        if (unreadOnly) params.set("unread", "1");
        if (options.force) params.set("force", "1");
        const data = await api<{ folders: RelaisFolder[]; folder?: string; messages: ListMessage[]; error: string | null }>(
          `/api/relais/messages?${params}`,
        );
        setFolders(data.folders);
        setMessages(data.messages);
        if (!folder && data.folder) setFolder(data.folder);
        if (data.error) toast.error(data.error);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Lecture impossible");
      } finally {
        setLoading(false);
      }
    },
    [accountId, folder, search, unreadOnly],
  );

  useEffect(() => {
    // La frappe dans la recherche ne déclenche qu'une lecture, une fois calmée.
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!openId || !accountId) return;
    void (async () => {
      try {
        const data = await api<{ message: RelaisMessage }>(`/api/relais/messages?account=${accountId}&id=${encodeURIComponent(openId)}`);
        setOpened(data.message);
        if (!data.message.seen) {
          await api("/api/relais/messages", { method: "PATCH", body: JSON.stringify({ accountId, id: openId, seen: true }) });
          setMessages((list) => list.map((item) => (item.id === openId ? { ...item, seen: true } : item)));
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Message illisible");
      }
    })();
  }, [openId, accountId]);

  async function sync() {
    setSyncing(true);
    await load({ force: true });
    setSyncing(false);
  }

  async function flag(message: RelaisMessage) {
    try {
      await api("/api/relais/messages", { method: "PATCH", body: JSON.stringify({ accountId, id: message.id, flagged: !message.flagged }) });
      setOpened({ ...message, flagged: !message.flagged });
      setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, flagged: !message.flagged } : item)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible");
    }
  }

  async function markUnread(message: RelaisMessage) {
    try {
      await api("/api/relais/messages", { method: "PATCH", body: JSON.stringify({ accountId, id: message.id, seen: false }) });
      setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, seen: false } : item)));
      setOpened(null);
      setOpenId(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible");
    }
  }

  async function remove(message: RelaisMessage) {
    if (!window.confirm("Mettre ce message à la corbeille de la boîte ?")) return;
    try {
      await api("/api/relais/messages", { method: "DELETE", body: JSON.stringify({ accountId, id: message.id }) });
      setMessages((list) => list.filter((item) => item.id !== message.id));
      setOpened(null);
      setOpenId(null);
      toast.success("Message supprimé.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible");
    }
  }

  if (!accounts.length) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-[13px] text-slate-500 dark:border-slate-700">
        Ajoute une boîte dans l&apos;onglet « Boîtes mail » pour voir les messages ici.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {accounts.map((account) => (
            <button
              key={account.id}
              onClick={() => {
                setAccountId(account.id);
                setFolder("");
                setOpened(null);
                setOpenId(null);
                setLoading(true);
              }}
              className={cn(
                "flex items-center gap-2 rounded-full py-1.5 pl-2.5 pr-3.5 text-[13px] transition",
                accountId === account.id ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: account.color }} />
              {account.name}
              {account.unread > 0 ? (
                <span className={cn("rounded-full px-1.5 text-[11px] font-semibold", accountId === account.id ? "bg-white/20" : "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900")}>
                  {account.unread}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={sync} disabled={syncing}>
            {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span className="ml-1.5">Relever</span>
          </Button>
          <Button size="sm" onClick={() => setDraft({ to: "", subject: "", html: "", attachments: [] })}>
            <PenSquare className="mr-1.5 h-3.5 w-3.5" /> Écrire
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[180px_320px_1fr]">
        <aside className="space-y-1">
          {folders.map((item) => (
            <button
              key={item.path}
              onClick={() => {
                setFolder(item.path);
                setOpened(null);
                setOpenId(null);
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] transition",
                folder === item.path ? "bg-slate-100 font-medium dark:bg-slate-800" : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900",
              )}
            >
              <span className="truncate">{(item.role && FOLDER_LABEL[item.role]) || item.name}</span>
            </button>
          ))}
          {!folders.length ? <p className="px-3 text-[12px] text-slate-400">Relève la boîte pour voir les dossiers.</p> : null}
        </aside>

        <div className="min-w-0">
          <div className="mb-2.5 flex items-center gap-2">
            <Input className="h-9 text-[13px]" placeholder="Rechercher…" value={search} onChange={(event) => setSearch(event.target.value)} />
            <button
              onClick={() => setUnreadOnly((value) => !value)}
              title="Non lus seulement"
              className={cn(
                "shrink-0 rounded-lg border px-3 py-2 text-[12px]",
                unreadOnly ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900" : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300",
              )}
            >
              Non lus
            </button>
          </div>

          <div className="max-h-[calc(100vh-20rem)] space-y-1 overflow-y-auto pr-1">
            {loading ? (
              <p className="px-2 text-[13px] text-slate-500">Chargement…</p>
            ) : !messages.length ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-[13px] text-slate-500 dark:border-slate-700">
                {search || unreadOnly ? "Rien ne correspond." : "Aucun message ici."}
              </p>
            ) : (
              messages.map((message) => (
                <button
                  key={message.id}
                  onClick={() => {
                    setOpened(null);
                    setOpenId(message.id);
                  }}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-3 text-left transition",
                    openId === message.id ? "border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-900" : "border-transparent hover:border-slate-200 hover:bg-slate-50/70 dark:hover:border-slate-800 dark:hover:bg-slate-900/50",
                  )}
                >
                  <div className="flex items-baseline gap-2">
                    <span className={cn("min-w-0 flex-1 truncate text-[13px]", message.seen ? "text-slate-600 dark:text-slate-300" : "font-semibold text-slate-900 dark:text-slate-100")}>
                      {message.fromName || message.fromEmail || "(inconnu)"}
                    </span>
                    {message.flagged ? <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" /> : null}
                    <span className="shrink-0 text-[11px] text-slate-400">{shortDate(message.date)}</span>
                  </div>
                  <p className={cn("mt-0.5 truncate text-[13px]", message.seen ? "text-slate-600 dark:text-slate-400" : "font-medium text-slate-900 dark:text-slate-100")}>
                    {message.subject}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-slate-400">{message.snippet}</p>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="min-w-0">
          {!opened ? (
            <div className="flex h-full min-h-80 items-center justify-center rounded-xl border border-dashed border-slate-200 text-[13px] text-slate-400 dark:border-slate-700">
              Choisis un message à lire.
            </div>
          ) : (
            <article className="rounded-xl border border-slate-200 dark:border-slate-800">
              <header className="border-b border-slate-100 p-4 dark:border-slate-800">
                <div className="flex flex-wrap items-start gap-2">
                  <h2 className="min-w-0 flex-1 text-[17px] font-semibold leading-snug text-slate-900 dark:text-slate-100">{opened.subject}</h2>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => flag(opened)}>
                      <Star className={cn("h-3.5 w-3.5", opened.flagged && "fill-amber-400 text-amber-400")} />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => markUnread(opened)}>
                      Non lu
                    </Button>
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => remove(opened)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <p className="mt-2 text-[13px] text-slate-700 dark:text-slate-300">
                  <strong>{opened.fromName || opened.fromEmail}</strong> <span className="text-slate-400">&lt;{opened.fromEmail}&gt;</span>
                </p>
                <p className="mt-0.5 text-[12px] text-slate-400">
                  à {opened.to.join(", ") || accounts.find((item) => item.id === accountId)?.address} ·{" "}
                  {new Date(opened.date).toLocaleString("fr-FR")}
                </p>
                {opened.attachments.length ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-slate-500">
                    <Paperclip className="h-3.5 w-3.5" />
                    {opened.attachments.map((file) => file.filename).join(", ")}
                  </p>
                ) : null}
              </header>

              <div
                className="relais-body max-h-[calc(100vh-28rem)] overflow-y-auto p-4 text-[14px] leading-relaxed"
                dangerouslySetInnerHTML={{ __html: opened.bodyHtml || `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(opened.bodyText ?? "")}</pre>` }}
              />

              <footer className="flex gap-2 border-t border-slate-100 p-4 dark:border-slate-800">
                <Button
                  size="sm"
                  onClick={() =>
                    setDraft({
                      to: opened.fromEmail ?? "",
                      subject: opened.subject.startsWith("Re:") ? opened.subject : `Re: ${opened.subject}`,
                      html: "",
                      attachments: [],
                      replyToId: opened.id,
                      quote: opened.bodyHtml || escapeHtml(opened.bodyText ?? ""),
                    })
                  }
                >
                  Répondre
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft({
                      to: "",
                      subject: `Tr: ${opened.subject}`,
                      html: `<br><br>---------- Message transféré ----------<br>${opened.bodyHtml || escapeHtml(opened.bodyText ?? "")}`,
                      attachments: [],
                    })
                  }
                >
                  Transférer
                </Button>
              </footer>
            </article>
          )}
        </div>
      </div>

      {draft ? (
        <Compose
          draft={draft}
          accountId={accountId}
          accounts={accounts}
          templates={templates}
          onClose={() => setDraft(null)}
          onSent={() => {
            setDraft(null);
            toast.success("Message envoyé.");
            void load({ force: true });
          }}
        />
      ) : null}
    </div>
  );
}

/* Monté avec le brouillon : réponse, transfert ou message neuf partent
   directement des bonnes valeurs. */
function Compose({
  draft,
  accountId,
  accounts,
  templates,
  onClose,
  onSent,
}: {
  draft: Draft;
  accountId: string;
  accounts: AccountView[];
  templates: RelaisTemplate[];
  onClose: () => void;
  onSent: () => void;
}) {
  const [form, setForm] = useState<Draft & { accountId: string }>(() => ({ ...draft, accountId }));
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = (changes: Partial<Draft & { accountId: string }>) => setForm((current) => ({ ...current, ...changes }));

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    try {
      const result = await api<{ attachment: RelaisAttachment }>("/api/relais/upload", { method: "POST", body });
      patch({ attachments: [...form.attachments, result.attachment] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Envoi du fichier impossible");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function send() {
    setBusy(true);
    try {
      await api("/api/relais/messages", {
        method: "POST",
        body: JSON.stringify({
          accountId: form.accountId,
          to: form.to,
          subject: form.subject,
          html: form.html + (form.quote ? `<br><br><blockquote>${form.quote}</blockquote>` : ""),
          attachments: form.attachments,
          replyToId: form.replyToId,
        }),
      });
      onSent();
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
          <DialogTitle>{form.replyToId ? "Répondre" : "Nouveau message"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Depuis</Label>
              <select
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                value={form.accountId}
                onChange={(event) => patch({ accountId: event.target.value })}
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.address}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>À</Label>
              <Input value={form.to} onChange={(event) => patch({ to: event.target.value })} placeholder="destinataire@exemple.com" />
            </div>
          </div>

          <div>
            <Label>Objet</Label>
            <Input value={form.subject} onChange={(event) => patch({ subject: event.target.value })} />
          </div>

          {templates.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] text-slate-400">Message prédéfini :</span>
              {templates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => patch({ subject: form.subject || template.subject, html: template.bodyHtml })}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-[12px] text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  {template.name}
                </button>
              ))}
            </div>
          ) : null}

          <RelaisEditor value={form.html} onChange={(html) => patch({ html })} placeholder="Écris ton message…" minHeight={220} />

          <div className="flex flex-wrap items-center gap-2">
            {form.attachments.map((file) => (
              <span key={file.stored} className="inline-flex items-center gap-2 rounded-full bg-slate-100 py-1.5 pl-3 pr-2 text-[13px] dark:bg-slate-800">
                <Paperclip className="h-3.5 w-3.5" />
                {file.filename}
              </span>
            ))}
            <label className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900">
              Joindre un fichier
              <input ref={fileRef} type="file" className="hidden" onChange={upload} />
            </label>
          </div>

          {form.quote ? <p className="text-[12px] text-slate-400">Le message d&apos;origine sera cité en dessous.</p> : null}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button disabled={busy || !form.to} onClick={send}>
              {busy ? "Envoi…" : "Envoyer"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
