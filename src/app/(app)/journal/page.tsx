"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Columns3, Loader2, Plus, Trash2, UserRound, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUiLang } from "@/components/i18n/dom-translator";
import { shiftDay, type CellValue, type ColumnType, type JournalAuto, type JournalColumn, type JournalDay, type JournalMember, type JournalTodo } from "@/lib/team-journal/types";

/**
 * Journal d'équipe : chaque jour, les chiffres de chacun (colonnes choisies par
 * l'admin), ce que chacun a fait, et les to-do de tout le monde, visibles par
 * tous. Ce que le CRM compte seul (leads, calls) s'affiche au-dessus. La page
 * relit le serveur toutes les 8 s : Mady, Alexander et Kelly voient la même
 * chose. En anglais pour Alexander (et pour qui choisit EN), en français sinon.
 */

const POLL_MS = 8_000;

type Data = {
  version: number;
  day: string;
  today: string;
  columns: JournalColumn[];
  members: JournalMember[];
  days: Record<string, JournalDay>;
  todos: JournalTodo[];
  auto: JournalAuto;
  me: string | null;
  login: string;
  isAdmin: boolean;
  error?: string;
};

const FR = {
  title: "Journal d'équipe",
  subtitle: "Ce que chacun a fait dans la journée : les chiffres, les notes et les to-do de toute l'équipe.",
  today: "Aujourd'hui",
  auto: "Compté par le CRM",
  autoHint: "jour à l'heure de Dubaï",
  autoLabels: { leads: "Leads reçus", qualified: "Qualifiés", booked: "Calls réservés", called: "Leads appelés", callsDone: "Calls faits", noShow: "No-show" },
  table: "Le tableau du jour",
  person: "Personne",
  total: "Total",
  columns: "Colonnes",
  team: "Équipe",
  you: "toi",
  did: "Ce que j'ai fait",
  didOther: "Ce qu'il/elle a fait",
  didPlaceholder: "Ce que j'ai fait aujourd'hui…",
  nothing: "Rien d'écrit.",
  todo: "To-do",
  doneToday: "Fait ce jour",
  addTodo: "Ajouter une tâche…",
  addedBy: "ajoutée par",
  noTodo: "Aucune tâche.",
  history: "Historique",
  everyone: "Toute l'équipe",
  date: "Jour",
  notes: "Notes",
  saveCols: "Enregistrer les colonnes",
  saveTeam: "Enregistrer l'équipe",
  addCol: "Ajouter une colonne",
  addMember: "Ajouter une personne",
  labelFr: "Nom (français)",
  labelEn: "Nom (anglais)",
  types: { number: "Nombre", text: "Texte", check: "Case à cocher" } as Record<ColumnType, string>,
  name: "Prénom",
  login: "Identifiant de connexion",
  itsMe: "C'est moi",
  cancel: "Annuler",
  saved: "Enregistré",
  colsHint: "Les colonnes retirées gardent leurs anciennes valeurs : remets la même colonne et elles reviennent.",
  teamHint: "Chacun remplit sa ligne en étant connecté avec son identifiant. L'admin peut tout remplir.",
  readOnly: "Lecture seule",
  error: "Action impossible",
};

const EN: typeof FR = {
  title: "Team journal",
  subtitle: "What everyone did today: numbers, notes and to-dos for the whole team.",
  today: "Today",
  auto: "Counted by the CRM",
  autoHint: "day in Dubai time",
  autoLabels: { leads: "Leads received", qualified: "Qualified", booked: "Calls booked", called: "Leads called", callsDone: "Calls done", noShow: "No-shows" },
  table: "Today's board",
  person: "Person",
  total: "Total",
  columns: "Columns",
  team: "Team",
  you: "you",
  did: "What I worked on",
  didOther: "What they worked on",
  didPlaceholder: "What I worked on today…",
  nothing: "Nothing written.",
  todo: "To-do",
  doneToday: "Done that day",
  addTodo: "Add a task…",
  addedBy: "added by",
  noTodo: "No tasks.",
  history: "History",
  everyone: "Whole team",
  date: "Day",
  notes: "Notes",
  saveCols: "Save columns",
  saveTeam: "Save team",
  addCol: "Add a column",
  addMember: "Add a person",
  labelFr: "Name (French)",
  labelEn: "Name (English)",
  types: { number: "Number", text: "Text", check: "Checkbox" },
  name: "First name",
  login: "Login ID",
  itsMe: "That's me",
  cancel: "Cancel",
  saved: "Saved",
  colsHint: "Removed columns keep their past values: add the same column back and they return.",
  teamHint: "Everyone fills in their own row while logged in with their ID. The admin can fill in everything.",
  readOnly: "Read only",
  error: "Action failed",
};

const card = "rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]";
const field = "h-9 w-full rounded-lg bg-slate-50 px-3 text-[13px] outline-none ring-1 ring-slate-900/10 focus:bg-white focus:ring-slate-900/30 dark:bg-slate-800 dark:ring-white/10";
const button = "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium ring-1 ring-slate-900/10 hover:bg-slate-50 disabled:opacity-50 dark:ring-white/10 dark:hover:bg-slate-800";
const primary = "inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[13px] font-medium text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900";

function dayLabel(day: string, lang: "fr" | "en", long = true) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", {
    timeZone: "UTC",
    weekday: long ? "long" : "short",
    day: "numeric",
    month: long ? "long" : "short",
  });
}

function show(value: CellValue | undefined) {
  if (value === null || value === undefined || value === false) return "";
  return String(value);
}

/** Total d'une colonne pour une liste de lignes : somme des nombres, nombre de cases cochées, nombre de textes remplis. */
function total(column: JournalColumn, rows: Array<Record<string, CellValue> | undefined>) {
  let sum = 0;
  let filled = 0;
  for (const row of rows) {
    const value = row?.[column.id];
    if (column.type === "number" && typeof value === "number") {
      sum += value;
      filled += 1;
    } else if (column.type === "check" && value === true) sum += 1;
    else if (column.type === "text" && typeof value === "string" && value.trim()) filled += 1;
  }
  if (column.type === "text") return filled ? String(filled) : "";
  if (column.type === "number" && !filled) return "";
  return String(Math.round(sum * 100) / 100);
}

export default function JournalPage() {
  const lang = useUiLang();
  const t = lang === "en" ? EN : FR;
  const [day, setDay] = useState("");
  const [data, setData] = useState<Data | null>(null);
  // Ce qui est en train d'être tapé : la relecture du serveur ne l'écrase pas.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editCols, setEditCols] = useState<JournalColumn[] | null>(null);
  const [editTeam, setEditTeam] = useState<JournalMember[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [historyOf, setHistoryOf] = useState("all");
  const [newTodo, setNewTodo] = useState<Record<string, string>>({});
  const noteTimers = useRef<Record<string, number>>({});

  const load = useCallback(async (target: string) => {
    const res = await fetch(`/api/team-journal${target ? `?day=${target}` : ""}`, { cache: "no-store" });
    const json = (await res.json()) as Data;
    if (!res.ok) throw new Error(json.error || "Lecture impossible");
    return json;
  }, []);

  useEffect(() => {
    let alive = true;
    const run = () =>
      load(day)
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

  async function commitCell(memberId: string, column: JournalColumn) {
    const key = `v:${memberId}:${column.id}`;
    const value = drafts[key];
    if (value === undefined) return;
    await send({ action: "set-value", memberId, columnId: column.id, value });
    setDraft(key, null);
  }

  function typeNote(memberId: string, text: string) {
    const key = `n:${memberId}`;
    setDraft(key, text);
    window.clearTimeout(noteTimers.current[key]);
    noteTimers.current[key] = window.setTimeout(() => void send({ action: "set-note", memberId, text }), 1200);
  }

  async function commitNote(memberId: string) {
    const key = `n:${memberId}`;
    const text = drafts[key];
    if (text === undefined) return;
    window.clearTimeout(noteTimers.current[key]);
    await send({ action: "set-note", memberId, text });
    setDraft(key, null);
  }

  async function addTodo(memberId: string) {
    const text = (newTodo[memberId] ?? "").trim();
    if (!text) return;
    if (await send({ action: "todo-add", memberId, text })) setNewTodo((current) => ({ ...current, [memberId]: "" }));
  }

  async function saveColumns() {
    if (!editCols) return;
    setBusy(true);
    if (await send({ action: "columns", columns: editCols })) {
      setEditCols(null);
      toast.success(t.saved);
    }
    setBusy(false);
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
  const colLabel = (column: JournalColumn) => (lang === "en" && column.labelEn ? column.labelEn : column.label);
  const historyDays = Array.from({ length: 14 }, (_, index) => shiftDay(day, -index));
  const historyMembers = historyOf === "all" ? data.members : data.members.filter((member) => member.id === historyOf);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-[13px] text-slate-500">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className={button} onClick={() => setDay(shiftDay(day, -1))} aria-label="-1">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input type="date" value={day} max={data.today} onChange={(event) => event.target.value && setDay(event.target.value)} className={cn(field, "w-40")} />
          <button type="button" className={button} onClick={() => setDay(shiftDay(day, 1))} disabled={day >= data.today} aria-label="+1">
            <ChevronRight className="h-4 w-4" />
          </button>
          {day !== data.today && (
            <button type="button" className={button} onClick={() => setDay(data.today)}>
              {t.today}
            </button>
          )}
        </div>
      </div>

      <div className="text-[15px] font-medium capitalize">{dayLabel(day, lang)}</div>

      {/* Ce que le CRM compte tout seul */}
      <div className={card}>
        <div className="mb-2 flex items-baseline gap-2">
          <span className="text-[13px] font-semibold">{t.auto}</span>
          <span className="text-[11px] text-slate-400">{t.autoHint}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {(Object.keys(t.autoLabels) as Array<keyof JournalAuto>).map((key) => (
            <div key={key} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              <div className="text-xl font-semibold tabular-nums">{data.auto[key]}</div>
              <div className="text-[11px] text-slate-500">{t.autoLabels[key]}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Le tableau du jour : une ligne par personne */}
      <div className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold">{t.table}</span>
          {data.isAdmin && (
            <div className="flex gap-1.5">
              <button type="button" className={button} onClick={() => setEditCols(editCols ? null : structuredClone(data.columns))}>
                <Columns3 className="h-4 w-4" /> {t.columns}
              </button>
              <button type="button" className={button} onClick={() => setEditTeam(editTeam ? null : structuredClone(data.members))}>
                <Users className="h-4 w-4" /> {t.team}
              </button>
            </div>
          )}
        </div>

        {editCols && (
          <div className="mb-4 space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
            {editCols.map((column, index) => (
              <div key={column.id || index} className="flex flex-wrap items-center gap-2">
                <input className={cn(field, "w-44 flex-1")} placeholder={t.labelFr} value={column.label} onChange={(event) => setEditCols(editCols.map((col, i) => (i === index ? { ...col, label: event.target.value } : col)))} />
                <input className={cn(field, "w-44 flex-1")} placeholder={t.labelEn} value={column.labelEn} onChange={(event) => setEditCols(editCols.map((col, i) => (i === index ? { ...col, labelEn: event.target.value } : col)))} />
                <select className={cn(field, "w-36")} value={column.type} onChange={(event) => setEditCols(editCols.map((col, i) => (i === index ? { ...col, type: event.target.value as ColumnType } : col)))}>
                  {(Object.keys(t.types) as ColumnType[]).map((type) => (
                    <option key={type} value={type}>
                      {t.types[type]}
                    </option>
                  ))}
                </select>
                <button type="button" className={button} disabled={index === 0} onClick={() => setEditCols(editCols.map((col, i) => (i === index - 1 ? editCols[index] : i === index ? editCols[index - 1] : col)))} aria-label="up">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" className={button} disabled={index === editCols.length - 1} onClick={() => setEditCols(editCols.map((col, i) => (i === index + 1 ? editCols[index] : i === index ? editCols[index + 1] : col)))} aria-label="down">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" className={button} onClick={() => setEditCols(editCols.filter((_, i) => i !== index))} aria-label="delete">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <p className="text-[11px] text-slate-500">{t.colsHint}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => setEditCols([...editCols, { id: "", label: "", labelEn: "", type: "number" }])}>
                <Plus className="h-4 w-4" /> {t.addCol}
              </button>
              <button type="button" className={primary} disabled={busy} onClick={() => void saveColumns()}>
                <Check className="h-4 w-4" /> {t.saveCols}
              </button>
              <button type="button" className={button} onClick={() => setEditCols(null)}>
                {t.cancel}
              </button>
            </div>
          </div>
        )}

        {editTeam && (
          <div className="mb-4 space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
            {editTeam.map((member, index) => (
              <div key={member.id || index} className="flex flex-wrap items-center gap-2">
                <input className={cn(field, "w-40")} placeholder={t.name} value={member.name} onChange={(event) => setEditTeam(editTeam.map((m, i) => (i === index ? { ...m, name: event.target.value } : m)))} />
                <input className={cn(field, "w-56 flex-1")} placeholder={t.login} value={member.login} onChange={(event) => setEditTeam(editTeam.map((m, i) => (i === index ? { ...m, login: event.target.value } : m)))} />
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

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-0 text-[13px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3 font-medium">{t.person}</th>
                {data.columns.map((column) => (
                  <th key={column.id} className="px-1.5 py-2 font-medium">
                    {colLabel(column)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.members.map((member) => {
                const editable = canEdit(member.id);
                const row = entry.values[member.id] ?? {};
                return (
                  <tr key={member.id} className={cn(data.me === member.id && "bg-amber-50/60 dark:bg-amber-500/5")}>
                    <td className="whitespace-nowrap border-t border-slate-900/[0.06] py-1.5 pr-3 font-medium dark:border-white/[0.06]">
                      {member.name}
                      {data.me === member.id && <span className="ml-1.5 text-[11px] font-normal text-slate-400">({t.you})</span>}
                    </td>
                    {data.columns.map((column) => {
                      const key = `v:${member.id}:${column.id}`;
                      const value = row[column.id];
                      return (
                        <td key={column.id} className="border-t border-slate-900/[0.06] px-1.5 py-1.5 dark:border-white/[0.06]">
                          {column.type === "check" ? (
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-slate-900"
                              checked={value === true}
                              disabled={!editable}
                              onChange={(event) => void send({ action: "set-value", memberId: member.id, columnId: column.id, value: event.target.checked })}
                            />
                          ) : editable ? (
                            <input
                              className={cn(field, column.type === "number" ? "w-20 text-right tabular-nums" : "min-w-40")}
                              inputMode={column.type === "number" ? "decimal" : undefined}
                              value={drafts[key] ?? show(value)}
                              onChange={(event) => setDraft(key, event.target.value)}
                              onBlur={() => void commitCell(member.id, column)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") (event.target as HTMLInputElement).blur();
                              }}
                            />
                          ) : (
                            <span className={cn("inline-block px-1", column.type === "number" && "tabular-nums")}>{show(value) || "—"}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr className="font-semibold">
                <td className="border-t-2 border-slate-900/10 py-2 pr-3 dark:border-white/10">{t.total}</td>
                {data.columns.map((column) => (
                  <td key={column.id} className={cn("border-t-2 border-slate-900/10 px-2.5 py-2 dark:border-white/10", column.type === "number" && "text-right tabular-nums")}>
                    {total(
                      column,
                      data.members.map((member) => entry.values[member.id])
                    ) || "—"}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Une carte par personne : ce qu'elle a fait, et sa to-do */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.members.map((member) => {
          const editable = canEdit(member.id);
          const noteKey = `n:${member.id}`;
          const note = drafts[noteKey] ?? entry.notes[member.id] ?? "";
          const open = data.todos.filter((todo) => todo.memberId === member.id && !todo.done);
          const done = data.todos.filter((todo) => todo.memberId === member.id && todo.done && todo.doneDay === day);
          return (
            <div key={member.id} className={cn(card, "flex flex-col gap-3", data.me === member.id && "ring-2 ring-amber-400/60")}>
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-semibold">
                  {member.name}
                  {data.me === member.id && <span className="ml-1.5 text-[11px] font-normal text-slate-400">({t.you})</span>}
                </span>
                {!editable && <span className="text-[11px] text-slate-400">{t.readOnly}</span>}
              </div>

              <div>
                <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">{editable && data.me === member.id ? t.did : t.didOther}</div>
                {editable ? (
                  <textarea
                    className="min-h-28 w-full resize-y rounded-lg bg-slate-50 px-3 py-2 text-[13px] leading-relaxed outline-none ring-1 ring-slate-900/10 focus:bg-white focus:ring-slate-900/30 dark:bg-slate-800 dark:ring-white/10"
                    placeholder={t.didPlaceholder}
                    value={note}
                    onChange={(event) => typeNote(member.id, event.target.value)}
                    onBlur={() => void commitNote(member.id)}
                  />
                ) : (
                  <p className="whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 text-[13px] leading-relaxed dark:bg-slate-800/60">{note || <span className="text-slate-400">{t.nothing}</span>}</p>
                )}
              </div>

              <div>
                <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  {t.todo} · {open.length}
                </div>
                <ul className="space-y-1">
                  {open.length === 0 && <li className="text-[12px] text-slate-400">{t.noTodo}</li>}
                  {open.map((todo) => (
                    <TodoRow key={todo.id} todo={todo} editable={editable} addedBy={t.addedBy} memberName={member.name} onToggle={() => void send({ action: "todo-toggle", id: todo.id })} onDelete={() => void send({ action: "todo-delete", id: todo.id })} />
                  ))}
                </ul>
                <div className="mt-2 flex gap-1.5">
                  <input
                    className={field}
                    placeholder={t.addTodo}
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
              </div>

              {done.length > 0 && (
                <div>
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    {t.doneToday} · {done.length}
                  </div>
                  <ul className="space-y-1">
                    {done.map((todo) => (
                      <TodoRow key={todo.id} todo={todo} editable={editable} addedBy={t.addedBy} memberName={member.name} onToggle={() => void send({ action: "todo-toggle", id: todo.id })} onDelete={() => void send({ action: "todo-delete", id: todo.id })} />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Historique : les 14 derniers jours */}
      <div className={card}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold">{t.history}</span>
          <select className={cn(field, "w-48")} value={historyOf} onChange={(event) => setHistoryOf(event.target.value)}>
            <option value="all">{t.everyone}</option>
            {data.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3 font-medium">{t.date}</th>
                {data.columns.map((column) => (
                  <th key={column.id} className={cn("px-2 py-2 font-medium", column.type === "number" && "text-right")}>
                    {colLabel(column)}
                  </th>
                ))}
                <th className="px-2 py-2 text-right font-medium">{t.notes}</th>
              </tr>
            </thead>
            <tbody>
              {historyDays.map((key) => {
                const past = data.days[key];
                const notes = historyMembers.filter((member) => (past?.notes[member.id] ?? "").trim()).length;
                return (
                  <tr key={key} onClick={() => setDay(key)} className={cn("cursor-pointer border-t border-slate-900/[0.06] hover:bg-slate-50 dark:border-white/[0.06] dark:hover:bg-slate-800/50", key === day && "bg-slate-50 font-medium dark:bg-slate-800/50")}>
                    <td className="whitespace-nowrap py-1.5 pr-3 capitalize">{dayLabel(key, lang, false)}</td>
                    {data.columns.map((column) => (
                      <td key={column.id} className={cn("px-2 py-1.5", column.type === "number" && "text-right tabular-nums")}>
                        {column.type === "text" && historyOf !== "all"
                          ? show(past?.values[historyOf]?.[column.id]) || "—"
                          : total(
                              column,
                              historyMembers.map((member) => past?.values[member.id])
                            ) || "—"}
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-right tabular-nums">{notes || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TodoRow({ todo, editable, addedBy, memberName, onToggle, onDelete }: { todo: JournalTodo; editable: boolean; addedBy: string; memberName: string; onToggle: () => void; onDelete: () => void }) {
  // « ajoutée par » seulement quand quelqu'un d'autre l'a mise dans la liste.
  const byOther = todo.createdBy && todo.createdBy.split(" ")[0].toLowerCase() !== memberName.split(" ")[0].toLowerCase();
  return (
    <li className="group flex items-start gap-2 rounded-lg px-1 py-0.5 hover:bg-slate-50 dark:hover:bg-slate-800/50">
      <button
        type="button"
        disabled={!editable}
        onClick={onToggle}
        className={cn("mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border", todo.done ? "border-green-600 bg-green-600 text-white" : "border-slate-300 dark:border-slate-600")}
        aria-label="toggle"
      >
        {todo.done && <Check className="h-3 w-3" />}
      </button>
      <span className={cn("flex-1 text-[13px] leading-snug", todo.done && "text-slate-400 line-through")}>
        {todo.text}
        {byOther && (
          <span className="ml-1.5 text-[11px] text-slate-400">
            · {addedBy} {todo.createdBy}
          </span>
        )}
      </span>
      {editable && (
        <button type="button" onClick={onDelete} className="opacity-40 transition-opacity hover:opacity-100 lg:opacity-0 lg:group-hover:opacity-100" aria-label="delete">
          <X className="h-3.5 w-3.5 text-slate-400" />
        </button>
      )}
    </li>
  );
}
