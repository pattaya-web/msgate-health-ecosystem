"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Forward, Loader2, Mail, MailOpen, Paperclip, PenSquare, RefreshCw, Reply, Send, Star, Trash2, Hourglass, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RelaisEditor } from "@/components/relais/editor";
import {
  DropOverlay,
  FileChip,
  FilePreview,
  UploadingChip,
  receivedView,
  storedView,
  useFileDrop,
  useNoNavigateOnDrop,
  type FileView,
  type RelaisFileDrag,
} from "@/components/relais/attachments";
import { api, shortDate, type AccountView } from "@/components/relais/shared";
import { cn } from "@/lib/utils";
import type { RelaisAttachment, RelaisFolder, RelaisMessage, RelaisTemplate } from "@/lib/relais/types";

type ListMessage = Omit<RelaisMessage, "bodyHtml" | "bodyText"> & { toAnswer?: boolean; fromContact?: boolean };
type OutboxView = { id: string; to: string; subject: string; nextAt: string; status: "en_attente" | "echec"; lastError: string | null };

type Counts = { unread: number; sent: number; awaiting: number; replied: number };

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
  /** Fichiers à joindre dès l'ouverture : déposés, ou repris d'un mail reçu (transfert). */
  pending?: { files?: File[]; received?: RelaisFileDrag[] };
};

type Menu = { x: number; y: number; message: ListMessage };

/** La boîte mail d'un IBO : ses dossiers, ses mails, répondre en un clic. */
export function RelaisInbox({
  account,
  accounts,
  templates,
  picker,
  onChange,
}: {
  account: AccountView;
  accounts: AccountView[];
  templates: RelaisTemplate[];
  picker: React.ReactNode;
  onChange: () => void;
}) {
  const accountId = account.id;
  const [folder, setFolder] = useState("");
  const [folders, setFolders] = useState<RelaisFolder[]>([]);
  const [messages, setMessages] = useState<ListMessage[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  /** Les mails écrits à la main gardés pour cadence : ils partent seuls. */
  const [outbox, setOutbox] = useState<OutboxView[]>([]);
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [repliesOnly, setRepliesOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [opened, setOpened] = useState<RelaisMessage | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [preview, setPreview] = useState<FileView | null>(null);
  const [again, setAgain] = useState(0);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** Les corps déjà lus, pour rouvrir un mail sans attendre. */
  const bodies = useRef(new Map<string, RelaisMessage>());
  const lastError = useRef<string | null>(null);

  const load = useCallback(
    async (options: { force?: boolean; quiet?: boolean } = {}) => {
      try {
        const params = new URLSearchParams({ account: accountId });
        if (folder) params.set("folder", folder);
        if (search.trim()) params.set("q", search.trim());
        if (unreadOnly) params.set("unread", "1");
        if (options.force) params.set("force", "1");
        const data = await api<{
          folders: RelaisFolder[];
          folder?: string;
          messages: ListMessage[];
          counts?: Counts;
          outbox?: OutboxView[];
          error: string | null;
          refreshing?: boolean;
          syncedAt?: number | null;
        }>(
          `/api/relais/messages?${params}`,
        );
        setFolders(data.folders);
        setMessages(data.messages);
        if (data.counts) setCounts(data.counts);
        setOutbox(data.outbox ?? []);
        if (!folder && data.folder) setFolder(data.folder);
        if (data.syncedAt) setSyncedAt(data.syncedAt);
        // Une erreur de serveur ne s'affiche qu'une fois, pas à chaque passage automatique.
        if (data.error && (data.error !== lastError.current || !options.quiet)) toast.error(data.error);
        lastError.current = data.error;
        // Une relève tourne derrière : on repasse prendre les nouveautés dans quelques secondes.
        if (data.refreshing) setAgain((value) => value + 1);
      } catch (error) {
        if (!options.quiet) toast.error(error instanceof Error ? error.message : "Lecture impossible");
      } finally {
        setLoading(false);
      }
    },
    [accountId, folder, search, unreadOnly],
  );

  useEffect(() => {
    // La frappe dans la recherche ne déclenche qu'une lecture, une fois calmée ; le reste (ouverture, changement de boîte ou de dossier) part tout de suite.
    const timer = setTimeout(() => void load(), search.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!again) return;
    const timer = setTimeout(() => void load({ quiet: true }), 1_500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [again]);

  /*
   * Synchronisé en continu : le serveur garde une connexion ouverte sur chaque
   * boîte et relit tout seul ; l'écran repasse prendre la liste (en mémoire,
   * instantané) toutes les 4 s tant que l'onglet est visible, et dès qu'on y revient.
   */
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && void load({ quiet: true });
    const timer = setInterval(tick, 4_000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  // « Synchronisé il y a 3 s » avance tout seul.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  /** Lit le corps d'un mail en avance (survol de la ligne) : l'ouverture devient instantanée. */
  const prefetchBody = useCallback(
    async (id: string) => {
      if (bodies.current.has(id)) return bodies.current.get(id)!;
      const data = await api<{ message: RelaisMessage }>(`/api/relais/messages?account=${accountId}&id=${encodeURIComponent(id)}`);
      if (data.message.bodyHtml !== undefined || data.message.bodyText !== undefined) bodies.current.set(id, data.message);
      return data.message;
    },
    [accountId],
  );

  useEffect(() => {
    if (!openId) return;
    let cancelled = false;
    const cached = bodies.current.get(openId);
    void (async () => {
      setBodyLoading(!cached);
      try {
        const message = cached ?? (await prefetchBody(openId));
        if (cancelled) return;
        setOpened((current) => (current && current.id === openId ? { ...message, seen: true, flagged: current.flagged } : current));
        setBodyLoading(false);
      } catch (error) {
        if (!cancelled) setBodyLoading(false);
        toast.error(error instanceof Error ? error.message : "Message illisible");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [openId, accountId, prefetchBody]);

  // Le menu du clic droit se ferme au clic ailleurs, au défilement ou avec Échap.
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  async function sync() {
    setSyncing(true);
    await load({ force: true });
    setSyncing(false);
    onChange();
  }

  /** Ouvre un mail : tout s'affiche tout de suite, le « lu » part au serveur derrière. */
  function open(message: ListMessage) {
    const cached = bodies.current.get(message.id);
    setOpened(cached ? { ...cached, seen: true, flagged: message.flagged } : { ...message, bodyHtml: undefined, bodyText: undefined });
    setOpenId(message.id);
    if (!message.seen) void setSeen(message, true, { quiet: true });
  }

  function goFolder(path: string) {
    setRepliesOnly(false);
    setFolder(path);
    setOpened(null);
    setOpenId(null);
  }

  function reply(message: ListMessage, pending?: Draft["pending"]) {
    setDraft({
      to: message.fromEmail ?? "",
      subject: /^re\s*:/i.test(message.subject) ? message.subject : `Re: ${message.subject}`,
      html: "",
      attachments: [],
      replyToId: message.id,
      pending,
    });
  }

  /** Transférer : le mail cité, et ses pièces jointes reprises telles quelles. */
  function forward(message: RelaisMessage) {
    setDraft({
      to: "",
      subject: /^(tr|fwd?)\s*:/i.test(message.subject) ? message.subject : `Tr: ${message.subject}`,
      html: `<br><br>---------- Message transféré ----------<br>De : ${escapeHtml(message.fromName || "")} &lt;${escapeHtml(message.fromEmail || "")}&gt;<br>Date : ${new Date(message.date).toLocaleString("fr-FR")}<br>Objet : ${escapeHtml(message.subject)}<br><br>${message.bodyHtml || escapeHtml(message.bodyText ?? "")}`,
      attachments: [],
      pending: {
        received: message.attachments
          .map((file, position) => ({ file, position }))
          .filter(({ file }) => !file.inline)
          .map(({ file, position }) => ({ accountId, id: message.id, index: file.index ?? position, filename: file.filename, size: file.size })),
      },
    });
  }

  /* Des fichiers lâchés sur la boîte : sur un mail ouvert, on y répond avec ; ailleurs, nouveau message. */
  useNoNavigateOnDrop();
  const listDrop = useFileDrop((files) => {
    if (!files.length) return;
    setDraft({ to: "", subject: "", html: "", attachments: [], pending: { files } });
  });
  const openedDrop = useFileDrop((files) => {
    if (!files.length || !opened) return;
    reply(opened, { files });
  });

  /* Les actions s'affichent tout de suite ; le serveur suit derrière, et on revient en arrière s'il refuse. */
  async function setSeen(message: ListMessage, seen: boolean, options: { quiet?: boolean } = {}) {
    const before = messages;
    setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, seen, toAnswer: seen ? item.toAnswer && item.fromContact : !item.answered } : item)));
    if (message.seen !== seen) setCounts((current) => (current ? { ...current, unread: Math.max(0, current.unread + (seen ? -1 : 1)) } : current));
    if (!seen && openId === message.id) {
      setOpened(null);
      setOpenId(null);
    }
    try {
      await api("/api/relais/messages", { method: "PATCH", body: JSON.stringify({ accountId, id: message.id, seen }) });
      onChange();
    } catch (error) {
      setMessages(before);
      if (!options.quiet) toast.error(error instanceof Error ? error.message : "Action impossible");
    }
  }

  async function flag(message: ListMessage) {
    const flagged = !message.flagged;
    setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, flagged } : item)));
    setOpened((current) => (current?.id === message.id ? { ...current, flagged } : current));
    try {
      await api("/api/relais/messages", { method: "PATCH", body: JSON.stringify({ accountId, id: message.id, flagged }) });
    } catch (error) {
      setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, flagged: !flagged } : item)));
      toast.error(error instanceof Error ? error.message : "Action impossible");
    }
  }

  async function remove(message: ListMessage) {
    if (!window.confirm("Mettre ce message à la corbeille ?")) return;
    const before = messages;
    setMessages((list) => list.filter((item) => item.id !== message.id));
    if (openId === message.id) {
      setOpened(null);
      setOpenId(null);
    }
    try {
      await api("/api/relais/messages", { method: "DELETE", body: JSON.stringify({ accountId, id: message.id }) });
      toast.success("Message supprimé.");
    } catch (error) {
      setMessages(before);
      toast.error(error instanceof Error ? error.message : "Suppression impossible");
    }
  }

  /** Envoi : la fenêtre se ferme tout de suite, l'envoi part derrière ; s'il échoue, le brouillon revient. */
  async function sendDraft(form: Draft & { accountId: string }) {
    setDraft(null);
    const pending = toast.loading("Envoi…");
    if (form.replyToId) {
      setMessages((list) => list.map((item) => (item.id === form.replyToId ? { ...item, seen: true, answered: true, toAnswer: false } : item)));
    }
    try {
      const result = await api<{ queued?: boolean; note?: string }>("/api/relais/messages", {
        method: "POST",
        body: JSON.stringify({
          accountId: form.accountId,
          to: form.to,
          subject: form.subject,
          html: form.html,
          attachments: form.attachments,
          replyToId: form.replyToId,
          quote: Boolean(form.replyToId),
        }),
      });
      if (result.queued) toast.success(result.note ?? "Message gardé : il partira tout seul.", { id: pending, duration: 12_000 });
      else toast.success("Message envoyé.", { id: pending });
      void load({ quiet: true });
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Envoi impossible", {
        id: pending,
        action: { label: "Rouvrir", onClick: () => setDraft(form) },
        duration: 15_000,
      });
    }
  }

  const ago = syncedAt ? Math.max(0, Math.round((now - syncedAt) / 1000)) : null;
  const agoLabel = ago === null ? "Synchronisation…" : ago < 5 ? "Synchronisé à l'instant" : ago < 60 ? `Synchronisé il y a ${ago} s` : `Synchronisé il y a ${Math.round(ago / 60)} min`;

  const inboxPath = folders.find((item) => item.role === "inbox")?.path;
  const sentPath = folders.find((item) => item.role === "sent")?.path;
  // « Ont répondu » : les mails reçus des personnes contactées.
  const shown = repliesOnly ? messages.filter((message) => message.fromContact) : messages;
  /** Les vraies pièces jointes du mail ouvert (sans les logos collés dans le corps). */
  const shownFiles = (opened?.attachments ?? []).map((file, position) => ({ file, position })).filter(({ file }) => !file.inline);

  const row = (message: ListMessage) => (
    <div
      key={message.id}
      role="button"
      tabIndex={0}
      onClick={() => open(message)}
      onMouseEnter={() => void prefetchBody(message.id).catch(() => undefined)}
      onKeyDown={(event) => event.key === "Enter" && open(message)}
      onContextMenu={(event) => {
        event.preventDefault();
        setMenu({ x: Math.min(event.clientX, window.innerWidth - 220), y: Math.min(event.clientY, window.innerHeight - 260), message });
      }}
      className={cn(
        "group relative w-full cursor-pointer rounded-xl border px-3.5 py-3 text-left transition",
        openId === message.id
          ? "border-slate-200 bg-slate-100/80 dark:border-slate-700 dark:bg-slate-900"
          : "border-transparent hover:border-slate-200 hover:bg-slate-50/70 dark:hover:border-slate-800 dark:hover:bg-slate-900/50",
      )}
    >
      <div className="flex items-center gap-2">
        <span className={cn("h-2 w-2 shrink-0 rounded-full", message.seen ? "bg-transparent" : "bg-blue-500")} title={message.seen ? undefined : "Non lu"} />
        <span className={cn("min-w-0 flex-1 truncate text-[13.5px]", message.seen ? "text-slate-600 dark:text-slate-300" : "font-semibold text-slate-900 dark:text-slate-50")}>
          {message.fromName || message.fromEmail || "(inconnu)"}
        </span>
        {message.flagged ? <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" /> : null}
        {message.answered ? <Reply className="h-3.5 w-3.5 shrink-0 text-green-600" aria-label="Répondu" /> : null}
        <span className={cn("shrink-0 text-[11px]", message.seen ? "text-slate-400" : "font-medium text-slate-600 dark:text-slate-300")}>{shortDate(message.date)}</span>
      </div>
      <p className={cn("mt-0.5 truncate pl-4 text-[13px]", message.seen ? "text-slate-600 dark:text-slate-400" : "font-medium text-slate-900 dark:text-slate-100")}>
        {message.subject}
      </p>
      <div className="flex items-center gap-2 pl-4 pr-8">
        <p className="mt-0.5 min-w-0 flex-1 truncate text-[12px] text-slate-400">{message.snippet}</p>
        {message.attachments.length ? <Paperclip className="h-3 w-3 shrink-0 text-slate-400" /> : null}
      </div>
      <button
        type="button"
        title="Répondre"
        onClick={(event) => {
          event.stopPropagation();
          reply(message);
        }}
        className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 opacity-0 transition hover:text-slate-900 group-hover:opacity-100 dark:border-slate-700 dark:bg-slate-900"
      >
        <Reply className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {picker}
        <div className="ml-auto flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500" title="La boîte se synchronise toute seule, en continu">
            <span className={cn("h-2 w-2 rounded-full", ago !== null && ago < 90 ? "bg-green-500" : "bg-amber-400")} />
            {agoLabel}
          </span>
          <Button variant="outline" onClick={sync} disabled={syncing} title="Actualiser maintenant">
            <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
            <span className="ml-1.5">Actualiser</span>
          </Button>
          <Button onClick={() => setDraft({ to: "", subject: "", html: "", attachments: [] })}>
            <PenSquare className="mr-1.5 h-4 w-4" /> Écrire
          </Button>
        </div>
      </div>

      {outbox.length ? (
        <div className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-[13px] text-violet-900">
          <div className="font-medium">
            {outbox.filter((item) => item.status === "en_attente").length} message(s) en file : limite d&apos;envoi de la boîte atteinte pour l&apos;heure, ils partent tout seuls.
          </div>
          <ul className="mt-1 space-y-0.5">
            {outbox.map((item) => (
              <li key={item.id} className={cn(item.status === "echec" && "text-red-700")}>
                {item.to} · {item.subject} ·{" "}
                {item.status === "echec"
                  ? `non parti : ${item.lastError ?? "erreur"}`
                  : `part vers ${new Date(item.nextAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}`}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Counter
          icon={Send}
          label="Envoyés"
          value={counts?.sent}
          tone="text-violet-600"
          active={Boolean(sentPath) && folder === sentPath}
          onClick={() => sentPath && goFolder(sentPath)}
        />
        <Counter icon={Hourglass} label="En attente de réponse" value={counts?.awaiting} tone="text-amber-500" />
        <Counter
          icon={CheckCheck}
          label="Ont répondu"
          value={counts?.replied}
          tone="text-green-600"
          active={repliesOnly}
          onClick={() => {
            if (repliesOnly) return setRepliesOnly(false);
            if (inboxPath && folder !== inboxPath) goFolder(inboxPath);
            setUnreadOnly(false);
            setRepliesOnly(true);
          }}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[170px_360px_1fr]">
        <aside className="space-y-1">
          {folders.map((item) => (
            <button
              key={item.path}
              onClick={() => goFolder(item.path)}
              className={cn(
                "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] transition",
                folder === item.path ? "bg-slate-100 font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-100" : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900",
              )}
            >
              <span className="min-w-0 flex-1 truncate">{(item.role && FOLDER_LABEL[item.role]) || item.name}</span>
              {item.role === "inbox" && counts?.unread ? <span className="text-[12px] font-semibold text-blue-600">{counts.unread}</span> : null}
            </button>
          ))}
          {!folders.length ? <p className="px-3 text-[12px] text-slate-400">Relève la boîte pour voir les dossiers.</p> : null}
        </aside>

        <div className="relative min-w-0 rounded-xl" {...listDrop.bind}>
          <DropOverlay show={listDrop.over} label="Dépose : nouveau message avec ces fichiers" />
          <div className="mb-2.5 flex items-center gap-2">
            <Input className="h-9 text-[13px]" placeholder="Rechercher…" value={search} onChange={(event) => setSearch(event.target.value)} />
            <button
              onClick={() => {
                setRepliesOnly(false);
                setUnreadOnly((value) => !value);
              }}
              title={unreadOnly ? "Revoir tous les mails" : "Voir uniquement les non lus"}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] transition",
                unreadOnly
                  ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                  : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400",
              )}
            >
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              Non lus
            </button>
          </div>

          <div className="max-h-[calc(100vh-22rem)] space-y-1 overflow-y-auto pr-1">
            {loading ? (
              <p className="px-2 text-[13px] text-slate-500">Chargement…</p>
            ) : !shown.length ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-[13px] text-slate-500 dark:border-slate-700">
                {repliesOnly ? "Pas encore de réponse." : search || unreadOnly ? "Rien ne correspond." : "Aucun message ici."}
              </p>
            ) : (
              shown.map(row)
            )}
          </div>
        </div>

        <div className="min-w-0">
          {!opened ? (
            <div className="flex h-full min-h-80 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 text-[13px] text-slate-400 dark:border-slate-700">
              <Mail className="h-6 w-6" />
              Choisis un message à lire.
              <span className="text-[12px]">Clic droit sur un mail : répondre, lu / non lu, supprimer.</span>
            </div>
          ) : (
            <article className="relative overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" {...openedDrop.bind}>
              <DropOverlay show={openedDrop.over} label="Dépose : répondre avec ces fichiers" />
              <header className="border-b border-slate-100 p-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={() => reply(opened)}>
                    <Reply className="mr-1.5 h-3.5 w-3.5" /> Répondre
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => forward(opened)}>
                    <Forward className="mr-1.5 h-3.5 w-3.5" /> Transférer
                  </Button>
                  <div className="ml-auto flex gap-1.5">
                    <Button size="sm" variant="outline" title="Suivi" onClick={() => flag(opened)}>
                      <Star className={cn("h-3.5 w-3.5", opened.flagged && "fill-amber-400 text-amber-400")} />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setSeen(opened, false)}>
                      Non lu
                    </Button>
                    <Button size="sm" variant="ghost" className="text-rose-600" title="Supprimer" onClick={() => remove(opened)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <h2 className="mt-3 text-[18px] font-semibold leading-snug text-slate-900 dark:text-slate-100">{opened.subject}</h2>
                <p className="mt-2 text-[13px] text-slate-700 dark:text-slate-300">
                  <strong>{opened.fromName || opened.fromEmail}</strong> <span className="text-slate-400">&lt;{opened.fromEmail}&gt;</span>
                </p>
                <p className="mt-0.5 text-[12px] text-slate-400">
                  à {opened.to.join(", ") || account.address} · {new Date(opened.date).toLocaleString("fr-FR")}
                </p>
                {shownFiles.length ? (
                  <div className="mt-3">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[12px] text-slate-500">
                      <Paperclip className="h-3.5 w-3.5" />
                      {shownFiles.length} pièce{shownFiles.length > 1 ? "s" : ""} jointe{shownFiles.length > 1 ? "s" : ""} · clic pour l&apos;aperçu, glisser pour joindre à un mail
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {shownFiles.map(({ file, position }) => (
                        <FileChip
                          key={`${opened.id}-${position}`}
                          file={receivedView(accountId, opened.id, file, position)}
                          onOpen={setPreview}
                          drag={{ accountId, id: opened.id, index: file.index ?? position, filename: file.filename, size: file.size }}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}
              </header>

              {bodyLoading ? (
                <p className="flex items-center gap-2 p-4 text-[13px] text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Chargement du message…
                </p>
              ) : (
                <div
                  className="relais-body max-h-[calc(100vh-30rem)] overflow-y-auto p-4 text-[14px] leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: withInlineImages(opened, accountId) || `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(opened.bodyText ?? "")}</pre>` }}
                />
              )}
            </article>
          )}
        </div>
      </div>

      <FilePreview file={preview} onClose={() => setPreview(null)} />

      {menu ? (
        <div
          className="fixed z-50 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-[13px] shadow-xl dark:border-slate-700 dark:bg-slate-900"
          style={{ left: menu.x, top: menu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <MenuItem icon={Reply} label="Répondre" onClick={() => (reply(menu.message), setMenu(null))} />
          {menu.message.seen ? (
            <MenuItem icon={Mail} label="Marquer comme non lu" onClick={() => (void setSeen(menu.message, false), setMenu(null))} />
          ) : (
            <MenuItem icon={MailOpen} label="Marquer comme lu" onClick={() => (void setSeen(menu.message, true), setMenu(null))} />
          )}
          <MenuItem icon={Star} label={menu.message.flagged ? "Retirer le suivi" : "Suivre"} onClick={() => (void flag(menu.message), setMenu(null))} />
          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
          <MenuItem icon={Trash2} label="Supprimer" danger onClick={() => (void remove(menu.message), setMenu(null))} />
        </div>
      ) : null}

      {draft ? (
        <Compose
          draft={draft}
          account={account}
          accounts={accounts}
          templates={templates}
          onClose={() => setDraft(null)}
          onSend={(form) => void sendDraft(form)}
        />
      ) : null}
    </div>
  );
}

/** Un petit compteur cliquable (Envoyés, En attente de réponse, Ont répondu). */
function Counter({
  icon: Icon,
  label,
  value,
  tone,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: number;
  tone: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] transition disabled:cursor-default",
        active
          ? "border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300",
        onClick && !active && "hover:bg-slate-50 dark:hover:bg-slate-900",
      )}
    >
      <Icon className={cn("h-3.5 w-3.5", tone)} />
      {label}
      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">{value ?? "–"}</span>
    </button>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800",
        danger ? "text-rose-600" : "text-slate-700 dark:text-slate-200",
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

/* Monté avec le brouillon : réponse, transfert ou message neuf partent
   directement des bonnes valeurs. */
function Compose({
  draft,
  account,
  accounts,
  templates,
  onClose,
  onSend,
}: {
  draft: Draft;
  account: AccountView;
  accounts: AccountView[];
  templates: RelaisTemplate[];
  onClose: () => void;
  onSend: (form: Draft & { accountId: string }) => void;
}) {
  const [form, setForm] = useState<Draft & { accountId: string }>(() => ({ ...draft, pending: undefined, accountId: account.id }));
  const fileRef = useRef<HTMLInputElement>(null);
  const isReply = Boolean(form.replyToId);
  /** Les fichiers en train de monter au serveur : l'envoi attend qu'ils soient là. */
  const [uploading, setUploading] = useState<{ key: string; name: string }[]>([]);
  const [preview, setPreview] = useState<FileView | null>(null);

  const patch = (changes: Partial<Draft & { accountId: string }>) => setForm((current) => ({ ...current, ...changes }));

  async function attach(files: File[], received: RelaisFileDrag[] = []) {
    const jobs = [
      ...files.map((file) => ({
        key: `${file.name}-${file.size}-${Math.random()}`,
        name: file.name || "fichier",
        run: () => {
          const body = new FormData();
          body.append("file", file);
          return api<{ attachment: RelaisAttachment }>("/api/relais/upload", { method: "POST", body });
        },
      })),
      ...received.map((item) => ({
        key: `${item.id}-${item.index}-${Math.random()}`,
        name: item.filename,
        run: () => api<{ attachment: RelaisAttachment }>("/api/relais/attachment", { method: "POST", body: JSON.stringify(item) }),
      })),
    ];
    if (!jobs.length) return;
    setUploading((current) => [...current, ...jobs.map(({ key, name }) => ({ key, name }))]);
    await Promise.all(
      jobs.map(async (job) => {
        try {
          const result = await job.run();
          setForm((current) => ({ ...current, attachments: [...current.attachments, result.attachment] }));
        } catch (error) {
          toast.error(`${job.name} : ${error instanceof Error ? error.message : "envoi du fichier impossible"}`);
        } finally {
          setUploading((current) => current.filter((item) => item.key !== job.key));
        }
      }),
    );
  }

  // Les fichiers déposés avant l'ouverture, ou les pièces jointes d'un transfert.
  useEffect(() => {
    const pending = draft.pending;
    if (!pending) return;
    // Hors du rendu ; annulé puis relancé une seule fois si React remonte la fenêtre.
    const timer = setTimeout(() => void attach(pending.files ?? [], pending.received ?? []), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drop = useFileDrop((files, received) => void attach(files, received));

  function upload(event: React.ChangeEvent<HTMLInputElement>) {
    void attach(Array.from(event.target.files ?? []));
    if (fileRef.current) fileRef.current.value = "";
  }

  /** Coller une capture ou un fichier (Ctrl+V) le joint, au lieu de le coller dans le texte. */
  function paste(event: React.ClipboardEvent) {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (!files.length) return;
    event.preventDefault();
    void attach(files);
  }

  function send() {
    onSend(form);
  }

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl" {...drop.bind} onPaste={paste}>
        <DropOverlay show={drop.over} label="Dépose pour joindre au mail" />
        <DialogHeader>
          <DialogTitle>{isReply ? `Répondre à ${form.to}` : "Nouveau message"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Depuis</Label>
              <select
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                value={form.accountId}
                disabled={isReply}
                onChange={(event) => patch({ accountId: event.target.value })}
              >
                {accounts.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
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
                  type="button"
                  onClick={() => patch({ subject: isReply ? form.subject : form.subject || template.subject, html: template.bodyHtml })}
                  className="rounded-full bg-amber-50 px-2.5 py-1 text-[12px] text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900"
                >
                  {template.name}
                </button>
              ))}
            </div>
          ) : null}

          <RelaisEditor value={form.html} onChange={(html) => patch({ html })} placeholder="Écris ton message…" minHeight={220} />

          <div className="flex flex-wrap items-center gap-2">
            {form.attachments.map((file) => (
              <FileChip
                key={file.stored}
                file={storedView(file)}
                onOpen={setPreview}
                onRemove={() => patch({ attachments: form.attachments.filter((item) => item.stored !== file.stored) })}
              />
            ))}
            {uploading.map((item) => (
              <UploadingChip key={item.key} name={item.name} />
            ))}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900">
              <Paperclip className="h-3.5 w-3.5" /> Joindre des fichiers
              <input ref={fileRef} type="file" multiple className="hidden" onChange={upload} />
            </label>
            <span className="text-[11px] text-slate-400">ou glisse-les ici · Ctrl+V pour coller · 20 Mo max par fichier</span>
          </div>

          <p className="text-[12px] text-slate-400">
            La signature de la boîte est ajoutée en bas{isReply ? ", et le message d'origine cité en dessous" : ""}.
          </p>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button disabled={!form.to || uploading.length > 0} onClick={send}>
              {uploading.length ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Send className="mr-1.5 h-4 w-4" />}
              {uploading.length ? "Fichiers en cours…" : "Envoyer"}
            </Button>
          </div>
        </div>
        <FilePreview file={preview} onClose={() => setPreview(null)} />
      </DialogContent>
    </Dialog>
  );
}

/** Les images collées dans le corps (`cid:`) pointent vers leur pièce jointe. */
function withInlineImages(message: RelaisMessage, accountId: string) {
  const html = message.bodyHtml;
  if (!html || !/cid:/i.test(html)) return html;
  return html.replace(/(["'(])cid:([^"')\s>]+)/gi, (whole, open: string, cid: string) => {
    const wanted = decodeURIComponent(cid).replace(/^<|>$/g, "");
    const position = message.attachments.findIndex((file) => file.cid === wanted);
    if (position < 0) return whole;
    const file = message.attachments[position];
    return `${open}${receivedView(accountId, message.id, file, position).href}`;
  });
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
