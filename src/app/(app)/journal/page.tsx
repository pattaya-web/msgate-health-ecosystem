"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronLeft, ChevronRight, ListChecks, Loader2, Pencil, Plus, Send, Trash2, UserRound, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUiLang } from "@/components/i18n/dom-translator";
import { shiftDay, type JournalMember, type JournalTodo } from "@/lib/team-journal/types";

/**
 * Journal d'équipe : la to-do de chacun (Mady, Alexander, Kelly), rien d'autre
 * depuis le 15/12/2026. Une tâche cochée reste visible le jour où elle l'a été,
 * et le bot Telegram en fait le bilan à 23 h (Dubaï). La page relit le serveur
 * toutes les 8 s : tout le monde voit la même chose. En anglais pour Alexander
 * (et pour qui choisit EN), en français sinon.
 */

const POLL_MS = 8_000;

type Data = {
  version: number;
  day: string;
  today: string;
  members: JournalMember[];
  todos: JournalTodo[];
  me: string | null;
  login: string;
  isAdmin: boolean;
  canSendRecap?: boolean;
  error?: string;
};

const FR = {
  recap: "Récap to-do",
  recapHint: "Envoie dans le groupe Telegram la to-do de chacun, tagué",
  recapConfirm: "Envoyer le récap des to-do au groupe Telegram (chacun tagué) ?",
  recapSent: "Récap envoyé dans le groupe.",
  nudge: (name: string) => `Envoyer à ${name} sa to-do dans le groupe Telegram (taguée)`,
  nudgeSent: (name: string) => `To-do de ${name} envoyée dans le groupe.`,
  title: "Journal d'équipe",
  subtitle: "La to-do de chacun. Les tâches cochées partent dans le bilan Telegram de 23 h.",
  today: "Aujourd'hui",
  team: "Équipe",
  you: "toi",
  todo: "To-do",
  doneToday: "Coché ce jour",
  addTodo: "Ajouter une tâche…",
  addedBy: "ajoutée par",
  noTodo: "Aucune tâche.",
  saveTeam: "Enregistrer l'équipe",
  addMember: "Ajouter une personne",
  name: "Prénom",
  login: "Identifiant de connexion",
  itsMe: "C'est moi",
  cancel: "Annuler",
  saved: "Enregistré",
  teamHint: "Chacun remplit sa ligne en étant connecté avec son identifiant. L'admin peut tout remplir.",
  error: "Action impossible",
};

const EN: typeof FR = {
  recap: "To-do recap",
  recapHint: "Sends everyone's to-do to the Telegram group, tagged",
  recapConfirm: "Send the to-do recap to the Telegram group (everyone tagged)?",
  recapSent: "Recap sent to the group.",
  nudge: (name: string) => `Send ${name} their to-do in the Telegram group (tagged)`,
  nudgeSent: (name: string) => `${name}'s to-do sent to the group.`,
  title: "Team journal",
  subtitle: "Everyone's to-do. Checked tasks go into the 11 pm Telegram recap.",
  today: "Today",
  team: "Team",
  you: "you",
  todo: "To-do",
  doneToday: "Checked that day",
  addTodo: "Add a task…",
  addedBy: "added by",
  noTodo: "No tasks.",
  saveTeam: "Save team",
  addMember: "Add a person",
  name: "First name",
  login: "Login ID",
  itsMe: "That's me",
  cancel: "Cancel",
  saved: "Saved",
  teamHint: "Everyone fills in their own row while logged in with their ID. The admin can fill in everything.",
  error: "Action failed",
};

const card = "rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]";
const field = "h-11 w-full rounded-lg bg-slate-50 px-3 text-base outline-none sm:h-9 sm:text-[13px] ring-1 ring-slate-900/10 focus:bg-white focus:ring-slate-900/30 dark:bg-slate-800 dark:ring-white/10";
const button = "inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-[14px] sm:h-9 sm:min-w-9 sm:text-[13px] font-medium ring-1 ring-slate-900/10 hover:bg-slate-50 disabled:opacity-50 dark:ring-white/10 dark:hover:bg-slate-800";
const primary = "inline-flex h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[14px] sm:h-9 sm:text-[13px] font-medium text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900";

function dayLabel(day: string, lang: "fr" | "en", long = true) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", {
    timeZone: "UTC",
    weekday: long ? "long" : "short",
    day: "numeric",
    month: long ? "long" : "short",
  });
}

export default function JournalPage() {
  const lang = useUiLang();
  const t = lang === "en" ? EN : FR;
  const [day, setDay] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [editTeam, setEditTeam] = useState<JournalMember[] | null>(null);
  const [botOpen, setBotOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recapBusy, setRecapBusy] = useState(false);
  const [nudgeBusy, setNudgeBusy] = useState<string | null>(null);
  const [newTodo, setNewTodo] = useState<Record<string, string>>({});
  const load = useCallback(async (target: string) => {
    const res = await fetch(`/api/team-journal${target ? `?day=${target}` : ""}`, { cache: "no-store" });
    const json = (await res.json()) as Data;
    if (!res.ok) throw new Error(json.error || "Lecture impossible");
    return json;
  }, []);

  useEffect(() => {
    let alive = true;
    const run = () =>
      // Un lien du bot (/journal?day=…) ouvre directement ce jour-là.
      load(day || new URLSearchParams(window.location.search).get("day") || "")
        .then((json) => {
          if (!alive) return;
          setData(json);
          if (!day) setDay(json.day);
        })
        .catch(() => undefined);
    void run();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void run();
    }, POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [day, load]);

  async function send(body: Record<string, unknown>) {
    try {
      const res = await fetch("/api/team-journal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day, ...body }) });
      const json = (await res.json()) as Data;
      if (!res.ok) throw new Error(json.error || t.error);
      setData(json);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.error);
      return false;
    }
  }

  async function addTodo(memberId: string) {
    const text = (newTodo[memberId] ?? "").trim();
    if (!text) return;
    if (await send({ action: "todo-add", memberId, text })) setNewTodo((current) => ({ ...current, [memberId]: "" }));
  }

  async function saveTeam() {
    if (!editTeam) return;
    setBusy(true);
    if (await send({ action: "members", members: editTeam })) {
      setEditTeam(null);
      toast.success(t.saved);
    }
    setBusy(false);
  }

  if (!data || !day) {
    return (
      <div className="flex h-60 items-center justify-center text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const canEdit = (memberId: string) => data.isAdmin || data.me === memberId;

  /** Le récap des to-do de chacun, tagué, dans le groupe Telegram (Mady seulement). */
  async function sendRecap() {
    if (!window.confirm(t.recapConfirm)) return;
    setRecapBusy(true);
    try {
      const res = await fetch("/api/team-journal/todo-recap", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || t.error);
      toast.success(t.recapSent);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.error);
    } finally {
      setRecapBusy(false);
    }
  }
  /** La to-do d'une seule personne, taguée, dans le groupe Telegram (Mady seulement). */
  async function sendNudge(member: JournalMember) {
    setNudgeBusy(member.id);
    try {
      const res = await fetch("/api/team-journal/todo-recap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId: member.id }) });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || t.error);
      toast.success(t.nudgeSent(member.name));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.error);
    } finally {
      setNudgeBusy(null);
    }
  }
  // Une tâche qu'on a ajoutée chez quelqu'un d'autre reste à soi : on peut la modifier, la cocher, la supprimer.
  const myName = data.members.find((member) => member.id === data.me)?.name ?? "";
  const firstWord = (value: string | null | undefined) => (value ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const createdByMe = (todo: JournalTodo) => (todo.createdById ? todo.createdById === data.me : Boolean(myName) && firstWord(todo.createdBy) === firstWord(myName));
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-[13px] text-slate-500">{t.subtitle}</p>
        </div>
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <button type="button" className={button} onClick={() => setDay(shiftDay(day, -1))} aria-label="-1">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input type="date" value={day} max={data.today} onChange={(event) => event.target.value && setDay(event.target.value)} className={cn(field, "min-w-0 flex-1 sm:w-40 sm:flex-none")} />
          <button type="button" className={button} onClick={() => setDay(shiftDay(day, 1))} disabled={day >= data.today} aria-label="+1">
            <ChevronRight className="h-4 w-4" />
          </button>
          {day !== data.today && (
            <button type="button" className={button} onClick={() => setDay(data.today)}>
              {t.today}
            </button>
          )}
          {data.canSendRecap && (
            <button type="button" className={cn(button, "gap-1.5 whitespace-nowrap px-3")} onClick={() => void sendRecap()} disabled={recapBusy} title={t.recapHint}>
              {recapBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ListChecks className="h-4 w-4" />}
              <span className="hidden sm:inline">{t.recap}</span>
            </button>
          )}
          {data.isAdmin && (
            <>
              <button type="button" className={cn(button, botOpen && "bg-slate-100 dark:bg-slate-800")} onClick={() => setBotOpen(!botOpen)} aria-label="Telegram" title="Telegram">
                <Send className="h-4 w-4" />
              </button>
              <button type="button" className={button} onClick={() => setEditTeam(editTeam ? null : structuredClone(data.members))} aria-label={t.team} title={t.team}>
                <Users className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="text-[15px] font-medium capitalize">{dayLabel(day, lang)}</div>

      {botOpen && data.isAdmin && <TelegramPanel lang={lang} />}

      {editTeam && (
          <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
            {editTeam.map((member, index) => (
              <div key={member.id || index} className="flex flex-wrap items-center gap-2 border-b border-slate-900/[0.06] pb-2 last:border-0 sm:border-0 sm:pb-0 dark:border-white/[0.06]">
                <input className={cn(field, "w-full sm:w-40")} placeholder={t.name} value={member.name} onChange={(event) => setEditTeam(editTeam.map((m, i) => (i === index ? { ...m, name: event.target.value } : m)))} />
                <input className={cn(field, "w-full sm:w-56 sm:flex-1")} placeholder={t.login} value={member.login} onChange={(event) => setEditTeam(editTeam.map((m, i) => (i === index ? { ...m, login: event.target.value } : m)))} />
                <button type="button" className={button} onClick={() => setEditTeam(editTeam.map((m, i) => (i === index ? { ...m, login: data.login } : m.login === data.login ? { ...m, login: "" } : m)))}>
                  <UserRound className="h-4 w-4" /> {t.itsMe}
                </button>
                <button type="button" className={button} onClick={() => setEditTeam(editTeam.filter((_, i) => i !== index))} aria-label="delete">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <p className="text-[11px] text-slate-500">{t.teamHint}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => setEditTeam([...editTeam, { id: "", name: "", login: "" }])}>
                <Plus className="h-4 w-4" /> {t.addMember}
              </button>
              <button type="button" className={primary} disabled={busy} onClick={() => void saveTeam()}>
                <Check className="h-4 w-4" /> {t.saveTeam}
              </button>
              <button type="button" className={button} onClick={() => setEditTeam(null)}>
                {t.cancel}
              </button>
            </div>
          </div>
        )}

      {/* Une to-do par personne, côte à côte (la sienne en premier) */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[...data.members].sort((a, b) => Number(b.id === data.me) - Number(a.id === data.me)).map((member) => {
          const editable = canEdit(member.id);
          const mine = data.me === member.id;
          const open = data.todos.filter((todo) => todo.memberId === member.id && !todo.done);
          const done = data.todos.filter((todo) => todo.memberId === member.id && todo.done && todo.doneDay === day);
          const row = (todo: JournalTodo) => (
            <TodoRow key={todo.id} todo={todo} editable={editable || createdByMe(todo)} addedBy={t.addedBy} memberName={member.name} onToggle={() => void send({ action: "todo-toggle", id: todo.id })} onDelete={() => void send({ action: "todo-delete", id: todo.id })} onEdit={(text) => void send({ action: "todo-edit", id: todo.id, text })} />
          );
          return (
            <section key={member.id} className={cn("min-w-0 rounded-2xl bg-white px-3.5 py-3 ring-1 ring-slate-900/[0.06] sm:px-4 dark:bg-slate-900/70 dark:ring-white/[0.06]", mine && "ring-2 ring-amber-400/70")}>
              <header className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="text-[15px] font-semibold">
                  {member.name}
                  {mine && <span className="ml-1.5 text-[12px] font-normal text-slate-400">({t.you})</span>}
                </h2>
                <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t.todo} · {open.length}
                  {data.canSendRecap && !mine && (
                    <button
                      type="button"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 ring-1 ring-slate-900/10 transition hover:bg-amber-50 hover:text-amber-600 disabled:opacity-50 dark:ring-white/10 dark:hover:bg-amber-500/10"
                      onClick={() => void sendNudge(member)}
                      disabled={nudgeBusy !== null}
                      title={t.nudge(member.name)}
                      aria-label={t.nudge(member.name)}
                    >
                      {nudgeBusy === member.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </span>
              </header>
              <ul className="space-y-0.5">
                {open.length === 0 && <li className="text-[13px] text-slate-400">{t.noTodo}</li>}
                {open.map(row)}
              </ul>
              <div className="mt-1.5 flex gap-1.5">
                <input
                  className={field}
                  placeholder={t.addTodo}
                  enterKeyHint="done"
                  value={newTodo[member.id] ?? ""}
                  onChange={(event) => setNewTodo((current) => ({ ...current, [member.id]: event.target.value }))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void addTodo(member.id);
                  }}
                />
                <button type="button" className={button} onClick={() => void addTodo(member.id)} aria-label="add">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {done.length > 0 && (
                <div className="mt-2">
                  <div className="mb-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {t.doneToday} · {done.length}
                  </div>
                  <ul className="space-y-0.5">{done.map(row)}</ul>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TodoRow({ todo, editable, addedBy, memberName, onToggle, onDelete, onEdit }: { todo: JournalTodo; editable: boolean; addedBy: string; memberName: string; onToggle: () => void; onDelete: () => void; onEdit: (text: string) => void }) {
  // « ajoutée par » seulement quand quelqu'un d'autre l'a mise dans la liste.
  const byOther = todo.createdBy && todo.createdBy.split(" ")[0].toLowerCase() !== memberName.split(" ")[0].toLowerCase();
  const [draft, setDraft] = useState<string | null>(null);

  function save() {
    const text = (draft ?? "").trim();
    setDraft(null);
    if (text && text !== todo.text) onEdit(text);
  }

  return (
    <li className="group flex items-start gap-2 rounded-lg px-1 py-1.5 hover:bg-slate-50 sm:py-0.5 dark:hover:bg-slate-800/50">
      <button
        type="button"
        disabled={!editable}
        onClick={onToggle}
        className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border sm:h-4 sm:w-4", todo.done ? "border-green-600 bg-green-600 text-white" : "border-slate-300 dark:border-slate-600")}
        aria-label="toggle"
      >
        {todo.done && <Check className="h-3 w-3" />}
      </button>
      {draft !== null ? (
        <input
          autoFocus
          className="min-w-0 flex-1 rounded-md bg-white px-1.5 py-0.5 text-base outline-none ring-1 ring-slate-900/30 sm:text-[13px] dark:bg-slate-800 dark:ring-white/20"
          value={draft}
          enterKeyHint="done"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") setDraft(null);
          }}
        />
      ) : (
        <span
          className={cn("min-w-0 flex-1 break-words text-[14px] leading-snug sm:text-[13px]", todo.done && "text-slate-400 line-through", editable && !todo.done && "cursor-text")}
          onClick={() => editable && !todo.done && setDraft(todo.text)}
          title={editable && !todo.done ? "Modifier" : undefined}
        >
          {todo.text}
          {byOther && (
            <span className="ml-1.5 text-[11px] text-slate-400">
              · {addedBy} {todo.createdBy}
            </span>
          )}
        </span>
      )}
      {editable && draft === null && (
        <>
          {!todo.done && (
            <button type="button" onClick={() => setDraft(todo.text)} className="-m-2 p-2 opacity-50 transition-opacity hover:opacity-100 lg:opacity-0 lg:group-hover:opacity-100" aria-label="edit">
              <Pencil className="h-4 w-4 text-slate-400 sm:h-3.5 sm:w-3.5" />
            </button>
          )}
          <button type="button" onClick={onDelete} className="-m-2 p-2 opacity-50 transition-opacity hover:opacity-100 lg:opacity-0 lg:group-hover:opacity-100" aria-label="delete">
            <X className="h-4 w-4 text-slate-400 sm:h-3.5 sm:w-3.5" />
          </button>
        </>
      )}
    </li>
  );
}

type BotPerson = { id: string; name: string; tg: string; tz: string; finalHour: number; lang: "fr" | "en" };

type BotStatus = {
  configured: boolean;
  bot: string | null;
  botError: string | null;
  chatTitle: string | null;
  hasChat: boolean;
  lang: "fr" | "en";
  morningHour: number;
  eveningHour: number;
  people: BotPerson[];
  seen: Array<{ id: number; name: string; username: string | null }>;
  timezones: Array<{ id: string; fr: string; en: string }>;
  lastError: string | null;
  lastSent: [string, string] | null;
  error?: string;
};

const BOT_FR = {
  title: "Bot Telegram de l'équipe",
  intro: "Il ne lit pas la conversation. Il annonce chaque tâche ajoutée, poste la to-do le matin et, à 23 h (heure de Dubaï), le bilan des tâches cochées dans la journée.",
  noToken: "Pas encore branché : le jeton du bot (TEAM_TELEGRAM_BOT_TOKEN) manque sur le serveur.",
  bot: "Bot",
  group: "Groupe",
  noGroup: "pas encore trouvé : ajoute le bot au groupe, écris /start dedans, puis « Chercher le groupe ».",
  find: "Chercher le groupe",
  testMorning: "Tester le matin",
  testRecap: "Tester le bilan",
  language: "Langue du groupe",
  morning: "Matin",
  people: "Chacun",
  tag: "@pseudo ou compte",
  tagHint: "Sans @ : la personne écrit /start@{bot} dans le groupe, puis choisis son compte dans la liste.",
  pick: "Choisir un compte vu…",
  sent: "Envoyé dans le groupe",
  saved: "Enregistré",
  last: "Dernier envoi",
  lastError: "Dernière erreur",
};

const BOT_EN: typeof BOT_FR = {
  title: "Team Telegram bot",
  intro: "It doesn't read the chat. It announces every new task, posts the to-do in the morning and, at 11 pm (Dubai time), the recap of the tasks checked off that day.",
  noToken: "Not connected yet: the bot token (TEAM_TELEGRAM_BOT_TOKEN) is missing on the server.",
  bot: "Bot",
  group: "Group",
  noGroup: "not found yet: add the bot to the group, type /start in it, then “Find the group”.",
  find: "Find the group",
  testMorning: "Test morning",
  testRecap: "Test the recap",
  language: "Group language",
  morning: "Morning",
  people: "Each person",
  tag: "@username or account",
  tagHint: "No @: have them type /start@{bot} in the group, then pick their account from the list.",
  pick: "Pick a seen account…",
  sent: "Sent to the group",
  saved: "Saved",
  last: "Last sent",
  lastError: "Last error",
};

const hourOptions = Array.from({ length: 24 }, (_, h) => h);

function HourSelect({ value, onChange }: { value: number; onChange: (hour: number) => void }) {
  return (
    <select className={field} value={value} onChange={(event) => onChange(Number(event.target.value))}>
      {hourOptions.map((h) => (
        <option key={h} value={h}>
          {String(h).padStart(2, "0")}:00
        </option>
      ))}
    </select>
  );
}

function TelegramPanel({ lang }: { lang: "fr" | "en" }) {
  const t = lang === "en" ? BOT_EN : BOT_FR;
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [tags, setTags] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      void fetch("/api/team-journal/telegram", { cache: "no-store" })
        .then((res) => res.json() as Promise<BotStatus>)
        .then((json) => alive && setStatus(json))
        .catch(() => undefined);
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  async function act(body: Record<string, unknown>, success?: string) {
    const key = `${String(body.action)}:${String(body.memberId ?? "")}`;
    setBusy(key);
    try {
      const res = await fetch("/api/team-journal/telegram", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = (await res.json()) as BotStatus;
      if (!res.ok) throw new Error(json.error || "Erreur");
      setStatus(json);
      if (success) toast.success(success);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur");
      return false;
    } finally {
      setBusy(null);
    }
  }

  if (!status) {
    return (
      <div className={cn(card, "flex justify-center")}>
        <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
      </div>
    );
  }

  const ready = status.configured && !status.botError;
  const spin = (key: string) => busy === key && <Loader2 className="h-4 w-4 animate-spin" />;
  return (
    <div className={cn(card, "space-y-3")}>
      <div>
        <div className="flex items-center gap-2 text-[14px] font-semibold">
          <Send className="h-4 w-4" /> {t.title}
        </div>
        <p className="mt-0.5 text-[12px] text-slate-500">{t.intro}</p>
      </div>

      {!status.configured ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">{t.noToken}</p>
      ) : (
        <div className="space-y-1 text-[13px]">
          <div>
            <span className="text-slate-500">{t.bot} : </span>
            {status.botError ? <span className="text-red-600">{status.botError}</span> : <span className="font-medium">{status.bot}</span>}
          </div>
          <div>
            <span className="text-slate-500">{t.group} : </span>
            {status.hasChat ? <span className="font-medium">{status.chatTitle ?? "OK"}</span> : <span className="text-amber-700 dark:text-amber-300">{t.noGroup}</span>}
          </div>
          {status.lastSent && (
            <div className="text-[12px] text-slate-500">
              {t.last} : {new Date(status.lastSent[1]).toLocaleString(lang === "en" ? "en-US" : "fr-FR", { timeZone: "Asia/Dubai", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} ({lang === "en" ? "Dubai" : "Dubaï"})
            </div>
          )}
          {status.lastError && (
            <div className="text-[12px] text-red-600">
              {t.lastError} : {status.lastError}
            </div>
          )}
        </div>
      )}

      {ready && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button type="button" className={status.hasChat ? button : primary} disabled={busy !== null} onClick={() => void act({ action: "poll" })}>
            {spin("poll:") || <Users className="h-4 w-4" />} {t.find}
          </button>
          <button type="button" className={button} disabled={busy !== null || !status.hasChat} onClick={() => void act({ action: "send-morning" }, t.sent)}>
            {spin("send-morning:") || <Send className="h-4 w-4" />} {t.testMorning}
          </button>
          <button type="button" className={button} disabled={busy !== null || !status.hasChat} onClick={() => void act({ action: "send-recap" }, t.sent)}>
            {spin("send-recap:") || <Send className="h-4 w-4" />} {t.testRecap}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="text-[12px] text-slate-500">
          {t.language}
          <select className={cn(field, "mt-1")} value={status.lang} onChange={(event) => void act({ action: "settings", lang: event.target.value }, t.saved)}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="text-[12px] text-slate-500">
          {t.morning} ({lang === "en" ? "Dubai" : "Dubaï"})
          <div className="mt-1">
            <HourSelect value={status.morningHour} onChange={(hour) => void act({ action: "settings", morningHour: hour }, t.saved)} />
          </div>
        </label>
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{t.people}</div>
        {status.people.map((person) => (
          <div key={person.id} className="space-y-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50">
            <span className="text-[14px] font-semibold">{person.name}</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <input
                className={cn(field, "col-span-2 sm:col-span-1")}
                placeholder={t.tag}
                value={tags[person.id] ?? person.tg}
                onChange={(event) => setTags((current) => ({ ...current, [person.id]: event.target.value }))}
                onBlur={() => {
                  const value = tags[person.id];
                  if (value === undefined || value === person.tg) return;
                  void act({ action: "person", memberId: person.id, tg: value }, t.saved).then(() =>
                    setTags((current) => {
                      const next = { ...current };
                      delete next[person.id];
                      return next;
                    })
                  );
                }}
              />
              <select className={field} value={person.lang} onChange={(event) => void act({ action: "person", memberId: person.id, lang: event.target.value }, t.saved)} aria-label="language">
                <option value="fr">FR</option>
                <option value="en">EN</option>
              </select>
            </div>
            {!person.tg.startsWith("@") && status.seen.length > 0 && (
              <select className={field} value="" onChange={(event) => event.target.value && void act({ action: "person", memberId: person.id, tg: event.target.value }, t.saved)}>
                <option value="">{t.pick}</option>
                {status.seen.map((user) => (
                  <option key={user.id} value={user.username ? `@${user.username}` : String(user.id)}>
                    {user.name}
                    {user.username ? ` (@${user.username})` : ""}
                  </option>
                ))}
              </select>
            )}
            {person.tg && /^\d+$/.test(person.tg) && <div className="text-[11px] text-slate-500">{status.seen.find((user) => String(user.id) === person.tg)?.name ?? person.tg}</div>}
          </div>
        ))}
        <p className="text-[11px] text-slate-500">{t.tagHint.replace("{bot}", (status.bot ?? "@bot").replace(/^@/, ""))}</p>
      </div>
    </div>
  );
}
