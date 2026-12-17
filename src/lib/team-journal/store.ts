import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";
import { readClosers } from "@/lib/closer/store";
import {
  dayIn,
  DEFAULT_COLUMNS,
  DEFAULT_MEMBERS,
  type CellValue,
  type ColumnType,
  type JournalAuto,
  type JournalColumn,
  type JournalDay,
  type JournalMember,
  type JournalState,
  type JournalTodo,
} from "@/lib/team-journal/types";

/**
 * Le journal d'équipe, gardé sur le disque du serveur (un seul fichier JSON) :
 * Mady, Alexander et Kelly lisent et écrivent le même. Les écritures passent
 * une par une, et chacune ne touche qu'une case : deux personnes qui écrivent
 * en même temps ne s'écrasent pas.
 */

const FILE = path.join(STORAGE_ROOT, "data", "team-journal.json");
const MAX_TODOS = 3000;
const MAX_TEXT = 5000;

type Holder = { data: JournalState | null; queue: Promise<unknown> };
const holder = ((globalThis as typeof globalThis & { __msgateTeamJournal?: Holder }).__msgateTeamJournal ??= { data: null, queue: Promise.resolve() });

function normalize(raw: Partial<JournalState> | null): JournalState {
  const members = Array.isArray(raw?.members) ? raw.members : structuredClone(DEFAULT_MEMBERS);
  // Une personne par défaut arrivée après coup (Blair, 17/12/2026) rejoint l'équipe une seule fois.
  const seeded = new Set(Array.isArray(raw?.seeded) ? raw.seeded : Array.isArray(raw?.members) ? ["mady", "alexander", "kelly"] : []);
  for (const member of DEFAULT_MEMBERS) {
    if (seeded.has(member.id)) continue;
    seeded.add(member.id);
    if (!members.some((m) => m.id === member.id || (member.login && m.login === member.login))) members.push({ ...member });
  }
  return {
    version: typeof raw?.version === "number" ? raw.version : 0,
    columns: Array.isArray(raw?.columns) ? raw.columns : structuredClone(DEFAULT_COLUMNS),
    members,
    days: raw?.days && typeof raw.days === "object" ? raw.days : {},
    todos: Array.isArray(raw?.todos) ? raw.todos : [],
    seeded: [...seeded],
  };
}

export async function readJournal(): Promise<JournalState> {
  if (holder.data) return holder.data;
  try {
    holder.data = normalize(JSON.parse(await readFile(FILE, "utf8")) as Partial<JournalState>);
  } catch {
    holder.data = normalize(null);
  }
  return holder.data;
}

/** Applique un changement et l'écrit ; le numéro de version monte, la page relit. */
export function changeJournal<T>(change: (state: JournalState) => T): Promise<T> {
  const run = holder.queue.then(async () => {
    const current = await readJournal();
    const next = structuredClone(current);
    const result = change(next);
    next.version = current.version + 1;
    await mkdir(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(next, null, 1));
    await rename(tmp, FILE);
    holder.data = next;
    return result;
  });
  holder.queue = run.catch(() => undefined);
  return run;
}

export function dayOf(state: JournalState, day: string): JournalDay {
  return (state.days[day] ??= { values: {}, notes: {} });
}

export function cleanText(value: unknown, max = MAX_TEXT) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** La valeur d'une case, ramenée au type de sa colonne. */
export function cellFor(type: ColumnType, value: unknown): CellValue {
  if (type === "check") return value === true;
  if (type === "number") {
    if (value === null || value === "" || value === undefined) return null;
    const n = typeof value === "number" ? value : Number(String(value).replace(",", "."));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
  }
  return cleanText(value, 500);
}

const TYPES: ColumnType[] = ["number", "text", "check"];

function slug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
}

/** Les colonnes envoyées par la page, nettoyées. Une colonne gardée garde son id (ses valeurs passées restent). */
export function sanitizeColumns(input: unknown): JournalColumn[] | null {
  if (!Array.isArray(input)) return null;
  const seen = new Set<string>();
  const out: JournalColumn[] = [];
  for (const raw of input.slice(0, 40)) {
    const entry = raw as Partial<JournalColumn>;
    const label = cleanText(entry?.label, 60).trim();
    if (!label) continue;
    const type = TYPES.includes(entry.type as ColumnType) ? (entry.type as ColumnType) : "number";
    let id = typeof entry.id === "string" && /^[a-z0-9-]{1,40}$/.test(entry.id) ? entry.id : slug(label) || "col";
    while (seen.has(id)) id = `${id}-${randomUUID().slice(0, 4)}`;
    seen.add(id);
    out.push({ id, label, labelEn: cleanText(entry.labelEn, 60).trim(), type });
  }
  return out;
}

export function sanitizeMembers(input: unknown): JournalMember[] | null {
  if (!Array.isArray(input)) return null;
  const seen = new Set<string>();
  const out: JournalMember[] = [];
  for (const raw of input.slice(0, 30)) {
    const entry = raw as Partial<JournalMember>;
    const name = cleanText(entry?.name, 40).trim();
    if (!name) continue;
    let id = typeof entry.id === "string" && /^[a-z0-9-]{1,40}$/.test(entry.id) ? entry.id : slug(name) || "membre";
    while (seen.has(id)) id = `${id}-${randomUUID().slice(0, 4)}`;
    seen.add(id);
    out.push({ id, name, login: cleanText(entry.login, 120).trim().toLowerCase() });
  }
  return out;
}

export function newTodo(memberId: string, text: string, who: string, whoId: string | null = null): JournalTodo {
  return { id: randomUUID(), memberId, text, done: false, doneAt: null, doneDay: null, createdAt: new Date().toISOString(), createdBy: who, createdById: whoId };
}

export function trimTodos(state: JournalState) {
  if (state.todos.length <= MAX_TODOS) return;
  // On garde toutes les tâches ouvertes et les plus récentes des tâches faites.
  const open = state.todos.filter((todo) => !todo.done);
  const done = state.todos.filter((todo) => todo.done).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
  state.todos = [...open, ...done.slice(0, Math.max(0, MAX_TODOS - open.length))];
}

/** Ce que le CRM sait compter tout seul pour ce jour : les leads IBOState et les calls du poste closer. */
export async function autoCounts(day: string): Promise<JournalAuto> {
  const store = await readClosers();
  const on = (iso: string | null | undefined) => Boolean(iso) && dayIn(new Date(iso as string)) === day;
  const leadsToday = store.leads.filter((lead) => on(lead.receivedAt));
  return {
    leads: leadsToday.length,
    qualified: leadsToday.filter((lead) => lead.eligibility === "qualified").length,
    booked: store.calls.filter((call) => call.status !== "cancelled" && on(call.createdAt)).length,
    called: store.leads.filter((lead) => on(lead.lastCallAt)).length,
    callsDone: store.calls.filter((call) => call.status === "done" && on(call.startAt)).length,
    noShow: store.calls.filter((call) => call.status === "no-show" && on(call.startAt)).length,
  };
}
