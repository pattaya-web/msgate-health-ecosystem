"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Send, Trash2, UserRound, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUiLang } from "@/components/i18n/dom-translator";
import { shiftDay, type JournalDay, type JournalMember, type JournalTodo } from "@/lib/team-journal/types";

/**
 * Journal d'équipe : une case par personne (ce qu'elle a fait ce jour-là et sa
 * to-do), gardée jour par jour, avec l'historique des jours écrits. La page
 * relit le serveur toutes les 8 s : Mady, Alexander et Kelly voient la même
 * chose. En anglais pour Alexander (et pour qui choisit EN), en français sinon.
 */

const POLL_MS = 8_000;

type Data = {
  version: number;
  day: string;
  today: string;
  members: JournalMember[];
  days: Record<string, JournalDay>;
  todos: JournalTodo[];
  me: string | null;
  login: string;
  isAdmin: boolean;
  error?: string;
};

const FR = {
  title: "Journal d'équipe",
  subtitle: "Ce que chacun a fait dans la journée et sa to-do. Tout est gardé jour par jour.",
  today: "Aujourd'hui",
  team: "Équipe",
  you: "toi",
  did: "Ce que j'ai fait",
  didOther: "Ce qu'il/elle a fait",
  didPlaceholder: "Une chose faite… (Entrée = puce suivante)",
  nothing: "Rien d'écrit.",
  todo: "To-do",
  doneToday: "Fait ce jour",
  addTodo: "Ajouter une tâche…",
  addedBy: "ajoutée par",
  noTodo: "Aucune tâche.",
  history: "Historique",
  noHistory: "Rien d'écrit sur les 30 derniers jours.",
  doneShort: "tâche(s) faite(s)",
  everyone: "Toute l'équipe",
  saveTeam: "Enregistrer l'équipe",
  addMember: "Ajouter une personne",
  name: "Prénom",
  login: "Identifiant de connexion",
  itsMe: "C'est moi",
  cancel: "Annuler",
  saved: "Enregistré",
  saving: "Enregistrement…",
  teamHint: "Chacun remplit sa ligne en étant connecté avec son identifiant. L'admin peut tout remplir.",
  readOnly: "Lecture seule",
  error: "Action impossible",
};

const EN: typeof FR = {
  title: "Team journal",
  subtitle: "What everyone did today and their to-do. Everything is kept day by day.",
  today: "Today",
  team: "Team",
  you: "you",
  did: "What I worked on",
  didOther: "What they worked on",
  didPlaceholder: "One thing done… (Enter = next bullet)",
  nothing: "Nothing written.",
  todo: "To-do",
  doneToday: "Done that day",
  addTodo: "Add a task…",
  addedBy: "added by",
  noTodo: "No tasks.",
  history: "History",
  noHistory: "Nothing written in the last 30 days.",
  doneShort: "task(s) done",
  everyone: "Whole team",
  saveTeam: "Save team",
  addMember: "Add a person",
  name: "First name",
  login: "Login ID",
  itsMe: "That's me",
  cancel: "Cancel",
  saved: "Saved",
  saving: "Saving…",
  teamHint: "Everyone fills in their own row while logged in with their ID. The admin can fill in everything.",
  readOnly: "Read only",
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
  // Ce qui est en train d'être tapé : la relecture du serveur ne l'écrase pas.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editTeam, setEditTeam] = useState<JournalMember[] | null>(null);
  const [botOpen, setBotOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [historyOf, setHistoryOf] = useState("all");
  const [newTodo, setNewTodo] = useState<Record<string, string>>({});
  const noteTimers = useRef<Record<string, number>>({});
  // Par personne : « saving » pendant l'envoi de sa note, « saved » une fois le serveur à jour.
  const [noteState, setNoteState] = useState<Record<string, "saving" | "saved">>({});
  // Notes tapées mais pas encore envoyées : envoyées quand même si on quitte la page ou change d'appli
  // (sur téléphone, le minuteur ne tourne plus une fois l'appli en arrière-plan, et une suppression se perdait).
  const pendingNotes = useRef<Record<string, { day: string; text: string }>>({});

  useEffect(() => {
    const flush = () => {
      for (const [memberId, note] of Object.entries(pendingNotes.current)) {
        void fetch("/api/team-journal", {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "set-note", memberId, day: note.day, text: note.text }),
        }).catch(() => undefined);
      }
      pendingNotes.current = {};
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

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

  function setDraft(key: string, value: string | null) {
    setDrafts((current) => {
      const next = { ...current };
      if (value === null) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  function typeNote(memberId: string, text: string) {
    const key = `n:${memberId}`;
    setDraft(key, text);
    window.clearTimeout(noteTimers.current[key]);
    pendingNotes.current[memberId] = { day, text };
    setNoteState((current) => ({ ...current, [memberId]: "saving" }));
    noteTimers.current[key] = window.setTimeout(() => void saveNote(memberId, text), 600);
  }

  async function saveNote(memberId: string, text: string) {
    const ok = await send({ action: "set-note", memberId, text });
    if (ok && pendingNotes.current[memberId]?.text === text) delete pendingNotes.current[memberId];
    setNoteState((current) => ({ ...current, [memberId]: ok ? "saved" : "saving" }));
  }

  async function commitNote(memberId: string) {
    const key = `n:${memberId}`;
    const text = drafts[key];
    if (text === undefined) return;
    window.clearTimeout(noteTimers.current[key]);
    await saveNote(memberId, text);
    setDraft(key, null);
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

  const entry: JournalDay = data.days[day] ?? { values: {}, notes: {} };
  const canEdit = (memberId: string) => data.isAdmin || data.me === memberId;
  // Une tâche qu'on a ajoutée chez quelqu'un d'autre reste à soi : on peut la modifier, la cocher, la supprimer.
  const myName = data.members.find((member) => member.id === data.me)?.name ?? "";
  const firstWord = (value: string | null | undefined) => (value ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const createdByMe = (todo: JournalTodo) => (todo.createdById ? todo.createdById === data.me : Boolean(myName) && firstWord(todo.createdBy) === firstWord(myName));
  const historyMembers = historyOf === "all" ? data.members : data.members.filter((member) => member.id === historyOf);
  // Les 30 derniers jours où quelqu'un a écrit ou coché une tâche, du plus récent au plus ancien.
  const historyDays = Array.from({ length: 31 }, (_, index) => shiftDay(day, -index))
    .map((key) => ({
      key,
      items: historyMembers
        .map((member) => ({
          member,
          note: (data.days[key]?.notes[member.id] ?? "").trim(),
          done: data.todos.filter((todo) => todo.memberId === member.id && todo.done && todo.doneDay === key).length,
        }))
        .filter((item) => item.note || item.done),
    }))
    .filter((entry) => entry.items.length > 0);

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

      {/* Une case par personne (la sienne en premier) : ce qu'elle a fait, en puces, et sa to-do */}
      <div className="space-y-3">
        {[...data.members].sort((a, b) => Number(b.id === data.me) - Number(a.id === data.me)).map((member) => {
          const editable = canEdit(member.id);
          const mine = data.me === member.id;
          const noteKey = `n:${member.id}`;
          const note = drafts[noteKey] ?? entry.notes[member.id] ?? "";
          const open = data.todos.filter((todo) => todo.memberId === member.id && !todo.done);
          const done = data.todos.filter((todo) => todo.memberId === member.id && todo.done && todo.doneDay === day);
          return (
            <section key={member.id} className={cn("rounded-2xl bg-white px-3.5 py-3 ring-1 ring-slate-900/[0.06] sm:px-4 dark:bg-slate-900/70 dark:ring-white/[0.06]", mine && "ring-2 ring-amber-400/70")}>
              <header className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold">
                  {member.name}
                  {mine && <span className="ml-1.5 text-[12px] font-normal text-slate-400">({t.you})</span>}
                </h2>
                {!editable ? (
                  <span className="text-[11px] text-slate-400">{t.readOnly}</span>
                ) : noteState[member.id] === "saving" ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Loader2 className="h-3 w-3 animate-spin" /> {t.saving}
                  </span>
                ) : noteState[member.id] === "saved" ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-green-600">
                    <Check className="h-3 w-3" /> {t.saved}
                  </span>
                ) : null}
              </header>

              <div className="grid gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-5">
                <div className="min-w-0">
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">{mine ? t.did : t.didOther}</div>
                  {editable ? (
                    <BulletEditor value={note} placeholder={t.didPlaceholder} onChange={(text) => typeNote(member.id, text)} onDone={() => void commitNote(member.id)} />
                  ) : (
                    <BulletView text={note} empty={t.nothing} />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {t.todo} · {open.length}
                  </div>
                  <ul className="space-y-0.5">
                    {open.length === 0 && <li className="text-[13px] text-slate-400">{t.noTodo}</li>}
                    {open.map((todo) => (
                      <TodoRow key={todo.id} todo={todo} editable={editable || createdByMe(todo)} addedBy={t.addedBy} memberName={member.name} onToggle={() => void send({ action: "todo-toggle", id: todo.id })} onDelete={() => void send({ action: "todo-delete", id: todo.id })} onEdit={(text) => void send({ action: "todo-edit", id: todo.id, text })} />
                    ))}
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
                      <ul className="space-y-0.5">
                        {done.map((todo) => (
                          <TodoRow key={todo.id} todo={todo} editable={editable || createdByMe(todo)} addedBy={t.addedBy} memberName={member.name} onToggle={() => void send({ action: "todo-toggle", id: todo.id })} onDelete={() => void send({ action: "todo-delete", id: todo.id })} onEdit={(text) => void send({ action: "todo-edit", id: todo.id, text })} />
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Historique : chaque jour écrit, avec ce que chacun a noté */}
      <div className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold">{t.history}</span>
          <select className={cn(field, "w-full sm:w-48")} value={historyOf} onChange={(event) => setHistoryOf(event.target.value)}>
            <option value="all">{t.everyone}</option>
            {data.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>
        {historyDays.length === 0 ? (
          <p className="text-[12px] text-slate-400">{t.noHistory}</p>
        ) : (
          <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
            {historyDays.map(({ key, items }) => (
              <li key={key}>
                <button type="button" onClick={() => { setDay(key); setNoteState({}); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={cn("block w-full rounded-lg px-2 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50", key === day && "bg-slate-50 dark:bg-slate-800/50")}>
                  <div className="text-[12px] font-semibold capitalize text-slate-600 dark:text-slate-300">{dayLabel(key, lang)}</div>
                  {items.map(({ member, note, done }) => (
                    <div key={member.id} className="mt-1 text-[13px] leading-snug">
                      <span className="font-medium">{member.name}</span>
                      {note && <span className="text-slate-600 dark:text-slate-300"> · {clip(bullets(note).join(" · "), 180)}</span>}
                      {done > 0 && <span className="text-[11px] text-green-700 dark:text-green-400"> · {done} {t.doneShort}</span>}
                    </div>
                  ))}
                </button>
              </li>
            ))}
          </ul>
        )}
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
  intro: "Il ne lit pas la conversation. Il poste la to-do le matin, un point le soir, le bilan du jour à 23 h 59 (heure de Dubaï), et un rappel à 23 h pour chacun, dans son fuseau, en le taguant.",
  noToken: "Pas encore branché : le jeton du bot (TEAM_TELEGRAM_BOT_TOKEN) manque sur le serveur.",
  bot: "Bot",
  group: "Groupe",
  noGroup: "pas encore trouvé : ajoute le bot au groupe, écris /start dedans, puis « Chercher le groupe ».",
  find: "Chercher le groupe",
  testMorning: "Tester le matin",
  testEvening: "Tester le soir",
  testFinal: "Tester son rappel",
  testRecap: "Tester le bilan",
  language: "Langue du groupe",
  morning: "Matin",
  evening: "Soir",
  people: "Chacun",
  tag: "@pseudo ou compte",
  tagHint: "Sans @ : la personne écrit /start@{bot} dans le groupe, puis choisis son compte dans la liste.",
  pick: "Choisir un compte vu…",
  final: "Rappel",
  sent: "Envoyé dans le groupe",
  saved: "Enregistré",
  last: "Dernier envoi",
  lastError: "Dernière erreur",
};

const BOT_EN: typeof BOT_FR = {
  title: "Team Telegram bot",
  intro: "It doesn't read the chat. It posts the to-do in the morning, an evening check, the daily recap at 11:59 pm (Dubai time), and an 11 pm reminder for each person, in their time zone, with a tag.",
  noToken: "Not connected yet: the bot token (TEAM_TELEGRAM_BOT_TOKEN) is missing on the server.",
  bot: "Bot",
  group: "Group",
  noGroup: "not found yet: add the bot to the group, type /start in it, then “Find the group”.",
  find: "Find the group",
  testMorning: "Test morning",
  testEvening: "Test evening",
  testFinal: "Test their reminder",
  testRecap: "Test the recap",
  language: "Group language",
  morning: "Morning",
  evening: "Evening",
  people: "Each person",
  tag: "@username or account",
  tagHint: "No @: have them type /start@{bot} in the group, then pick their account from the list.",
  pick: "Pick a seen account…",
  final: "Reminder",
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
  const zoneName = (id: string) => status.timezones.find((zone) => zone.id === id)?.[lang] ?? id;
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
          <button type="button" className={button} disabled={busy !== null || !status.hasChat} onClick={() => void act({ action: "send-evening" }, t.sent)}>
            {spin("send-evening:") || <Send className="h-4 w-4" />} {t.testEvening}
          </button>
          <button type="button" className={button} disabled={busy !== null || !status.hasChat} onClick={() => void act({ action: "send-recap" }, t.sent)}>
            {spin("send-recap:") || <Send className="h-4 w-4" />} {t.testRecap}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
        <label className="text-[12px] text-slate-500">
          {t.evening} ({lang === "en" ? "Dubai" : "Dubaï"})
          <div className="mt-1">
            <HourSelect value={status.eveningHour} onChange={(hour) => void act({ action: "settings", eveningHour: hour }, t.saved)} />
          </div>
        </label>
      </div>

      <div className="space-y-2">
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{t.people}</div>
        {status.people.map((person) => (
          <div key={person.id} className="space-y-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-semibold">{person.name}</span>
              <button type="button" className={button} disabled={busy !== null || !ready || !status.hasChat} onClick={() => void act({ action: "send-final", memberId: person.id }, t.sent)}>
                {spin(`send-final:${person.id}`) || <Send className="h-4 w-4" />} {t.testFinal}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <input
                className={cn(field, "col-span-3 sm:col-span-1")}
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
              <select className={field} value={person.tz} onChange={(event) => void act({ action: "person", memberId: person.id, tz: event.target.value }, t.saved)} aria-label="timezone">
                {status.timezones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone[lang]}
                  </option>
                ))}
              </select>
              <HourSelect value={person.finalHour} onChange={(hour) => void act({ action: "person", memberId: person.id, finalHour: hour }, t.saved)} />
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
            <div className="text-[11px] text-slate-500">
              {t.final} : {String(person.finalHour).padStart(2, "0")}:00 · {zoneName(person.tz)}
              {person.tg ? ` · ${/^\d+$/.test(person.tg) ? (status.seen.find((user) => String(user.id) === person.tg)?.name ?? person.tg) : person.tg}` : ""}
            </div>
          </div>
        ))}
        <p className="text-[11px] text-slate-500">{t.tagHint.replace("{bot}", (status.bot ?? "@bot").replace(/^@/, ""))}</p>
      </div>
    </div>
  );
}

/** Les puces d'une note : une ligne = une puce, lignes vides ignorées. */
function bullets(text: string) {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*[•\-*]\s*/, "").trim())
    .filter(Boolean);
}

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

const bulletText = "text-[15px] leading-6 text-slate-800 dark:text-slate-100";

function BulletView({ text, empty }: { text: string; empty: string }) {
  const items = bullets(text);
  if (!items.length) return <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-[14px] text-slate-400 dark:bg-slate-800/60">{empty}</p>;
  return (
    <ul className="space-y-1 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
      {items.map((item, index) => (
        <li key={index} className={cn("flex gap-2", bulletText)}>
          <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
          <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Hauteur d'une zone de texte = son contenu : le texte revient à la ligne et la puce grandit. */
function fit(element: HTMLTextAreaElement) {
  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}

/**
 * Saisie en puces : une zone par puce. Entrée crée la puce suivante (coupée au
 * curseur), Retour arrière sur une puce vide la supprime, un collage de
 * plusieurs lignes donne plusieurs puces. La note reste une ligne par puce.
 */
function BulletEditor({ value, placeholder, onChange, onDone }: { value: string; placeholder: string; onChange: (text: string) => void; onDone: () => void }) {
  const items = value.split("\n").map((line) => line.replace(/^\s*•\s*/, ""));
  const focusAt = useRef<{ index: number; caret: number } | null>(null);

  function commit(next: string[], focus?: { index: number; caret: number }) {
    if (focus) focusAt.current = focus;
    onChange(next.join("\n"));
  }

  return (
    <div
      className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-900/10 focus-within:bg-white focus-within:ring-slate-900/30 dark:bg-slate-800 dark:ring-white/10"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onDone();
      }}
    >
      <ul className="space-y-1">
        {items.map((item, index) => (
          <li key={index} className="flex gap-2">
            <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
            <textarea
              rows={1}
              value={item}
              placeholder={index === 0 ? placeholder : ""}
              enterKeyHint="enter"
              className={cn("block min-h-6 w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-slate-400", bulletText, "max-sm:text-base")}
              ref={(element) => {
                if (!element) return;
                fit(element);
                const want = focusAt.current;
                if (want && want.index === index) {
                  focusAt.current = null;
                  element.focus();
                  element.setSelectionRange(want.caret, want.caret);
                }
              }}
              onChange={(event) => {
                const lines = event.target.value.split(/\r?\n/);
                const next = [...items];
                next.splice(index, 1, ...lines);
                commit(next, lines.length > 1 ? { index: index + lines.length - 1, caret: lines[lines.length - 1].length } : undefined);
              }}
              onInput={(event) => fit(event.currentTarget)}
              onKeyDown={(event) => {
                const el = event.currentTarget;
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  const before = item.slice(0, el.selectionStart);
                  const after = item.slice(el.selectionEnd);
                  const next = [...items];
                  next.splice(index, 1, before, after);
                  commit(next, { index: index + 1, caret: 0 });
                } else if (event.key === "Backspace" && el.selectionStart === 0 && el.selectionEnd === 0 && index > 0) {
                  event.preventDefault();
                  const previous = items[index - 1];
                  const next = [...items];
                  next.splice(index - 1, 2, previous + item);
                  commit(next, { index: index - 1, caret: previous.length });
                } else if ((event.key === "ArrowUp" && el.selectionStart === 0 && index > 0) || (event.key === "ArrowDown" && el.selectionEnd === item.length && index < items.length - 1)) {
                  event.preventDefault();
                  const target = el.closest("ul")?.querySelectorAll("textarea")[event.key === "ArrowUp" ? index - 1 : index + 1];
                  if (target) {
                    target.focus();
                    const caret = event.key === "ArrowUp" ? target.value.length : 0;
                    target.setSelectionRange(caret, caret);
                  }
                }
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
