import { NextResponse } from "next/server";
import { appUserFor } from "@/lib/auth/session";
import { sessionFromRequest } from "@/lib/auth/request";
import {
  autoCounts,
  cellFor,
  changeJournal,
  cleanText,
  dayOf,
  newTodo,
  readJournal,
  sanitizeColumns,
  sanitizeMembers,
  trimTodos,
} from "@/lib/team-journal/store";
import { dayIn, isDay, shiftDay, type JournalState } from "@/lib/team-journal/types";

export const dynamic = "force-dynamic";

/** Combien de jours d'historique la page reçoit (avant le jour affiché). */
const HISTORY_DAYS = 30;

type Session = NonNullable<ReturnType<typeof sessionFromRequest>>;

function meFor(state: JournalState, session: Session) {
  return state.members.find((member) => member.login && member.login === session.email.toLowerCase())?.id ?? null;
}

/** L'admin écrit partout ; les autres seulement dans leur ligne, leur note et leurs to-do. */
function canEdit(state: JournalState, session: Session, memberId: string) {
  if (!state.members.some((member) => member.id === memberId)) return false;
  return session.role === "admin" || meFor(state, session) === memberId;
}

async function payload(session: Session, day: string) {
  const state = await readJournal();
  const days: JournalState["days"] = {};
  for (let i = 0; i <= HISTORY_DAYS; i += 1) {
    const key = shiftDay(day, -i);
    if (state.days[key]) days[key] = state.days[key];
  }
  // To-do : toutes les ouvertes, et les faites des 30 derniers jours.
  const oldest = shiftDay(day, -HISTORY_DAYS);
  const todos = state.todos.filter((todo) => !todo.done || (todo.doneDay ?? "") >= oldest);
  return {
    version: state.version,
    day,
    today: dayIn(new Date()),
    columns: state.columns,
    members: state.members,
    days,
    todos,
    auto: await autoCounts(day),
    me: meFor(state, session),
    login: session.email,
    isAdmin: session.role === "admin",
  };
}

export async function GET(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const day = params.get("day");
  return NextResponse.json(await payload(session, isDay(day) ? day : dayIn(new Date())));
}

type Body = {
  action?: unknown;
  day?: unknown;
  memberId?: unknown;
  columnId?: unknown;
  value?: unknown;
  text?: unknown;
  id?: unknown;
  columns?: unknown;
  members?: unknown;
};

export async function POST(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const who = appUserFor(session).full_name;
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  }
  const day = isDay(body.day) ? body.day : dayIn(new Date());
  const memberId = typeof body.memberId === "string" ? body.memberId : "";
  const state = await readJournal();
  const deny = (message: string, status = 403) => NextResponse.json({ error: message }, { status });

  switch (body.action) {
    case "set-value": {
      const column = state.columns.find((col) => col.id === body.columnId);
      if (!column) return deny("Colonne introuvable", 404);
      if (!canEdit(state, session, memberId)) return deny("Tu ne peux remplir que ta ligne");
      await changeJournal((next) => {
        const entry = dayOf(next, day);
        (entry.values[memberId] ??= {})[column.id] = cellFor(column.type, body.value);
      });
      break;
    }
    case "set-note": {
      if (!canEdit(state, session, memberId)) return deny("Tu ne peux écrire que ta note");
      await changeJournal((next) => {
        dayOf(next, day).notes[memberId] = cleanText(body.text);
      });
      break;
    }
    case "todo-add": {
      const text = cleanText(body.text, 500).trim();
      if (!text) return deny("Écris la tâche", 400);
      // Chacun peut ajouter une tâche à n'importe qui (« ajoutée par ») : c'est ainsi qu'on se passe le travail.
      if (!state.members.some((member) => member.id === memberId)) return deny("Personne introuvable", 404);
      await changeJournal((next) => {
        next.todos.push(newTodo(memberId, text, who));
        trimTodos(next);
      });
      break;
    }
    case "todo-toggle":
    case "todo-edit":
    case "todo-delete": {
      const todo = state.todos.find((item) => item.id === body.id);
      if (!todo) return deny("Tâche introuvable (supprimée ?)", 404);
      if (!canEdit(state, session, todo.memberId)) return deny("Ce n'est pas ta liste");
      const text = cleanText(body.text, 500).trim();
      if (body.action === "todo-edit" && !text) return deny("La tâche ne peut pas être vide", 400);
      await changeJournal((next) => {
        const index = next.todos.findIndex((item) => item.id === todo.id);
        if (index < 0) return;
        if (body.action === "todo-delete") {
          next.todos.splice(index, 1);
          return;
        }
        const item = next.todos[index];
        if (body.action === "todo-edit") {
          item.text = text;
          return;
        }
        item.done = !item.done;
        item.doneAt = item.done ? new Date().toISOString() : null;
        // Cochée en regardant un autre jour, elle compte pour ce jour-là.
        item.doneDay = item.done ? day : null;
      });
      break;
    }
    case "columns": {
      if (session.role !== "admin") return deny("Les colonnes se règlent par l'admin");
      const columns = sanitizeColumns(body.columns);
      if (!columns) return deny("Colonnes illisibles", 400);
      await changeJournal((next) => {
        next.columns = columns;
      });
      break;
    }
    case "members": {
      if (session.role !== "admin") return deny("L'équipe se règle par l'admin");
      const members = sanitizeMembers(body.members);
      if (!members?.length) return deny("Garde au moins une personne", 400);
      await changeJournal((next) => {
        next.members = members;
      });
      break;
    }
    default:
      return deny("Action inconnue", 400);
  }

  return NextResponse.json(await payload(session, day));
}
