/**
 * Journal d'équipe : ce que chacun a fait dans la journée (chiffres, notes,
 * to-do). Types partagés entre le serveur et la page.
 */

export type ColumnType = "number" | "text" | "check";

/** Une colonne du tableau du jour : choisie par l'admin, avec son libellé anglais pour Alexander. */
export type JournalColumn = { id: string; label: string; labelEn: string; type: ColumnType };

/** Une personne suivie : son nom et l'identifiant de connexion qui lui permet d'écrire sa ligne. */
export type JournalMember = { id: string; name: string; login: string };

export type CellValue = number | string | boolean | null;

/** Un jour (AAAA-MM-JJ) : les valeurs de chaque personne par colonne, et sa note « ce que j'ai fait ». */
export type JournalDay = { values: Record<string, Record<string, CellValue>>; notes: Record<string, string> };

export type JournalTodo = {
  id: string;
  memberId: string;
  text: string;
  done: boolean;
  doneAt: string | null;
  /** Jour (heure de Dubaï) où la tâche a été cochée : elle reste visible ce jour-là. */
  doneDay: string | null;
  createdAt: string;
  createdBy: string;
  /** La personne de l'équipe qui l'a ajoutée : elle peut la modifier, la cocher ou la supprimer, même chez un autre. */
  createdById?: string | null;
};

export type JournalState = {
  version: number;
  columns: JournalColumn[];
  members: JournalMember[];
  days: Record<string, JournalDay>;
  todos: JournalTodo[];
  /** Les personnes par défaut déjà ajoutées une fois à l'équipe : retirées ensuite par l'admin, elles ne reviennent pas. */
  seeded?: string[];
};

/** Les chiffres que le CRM compte tout seul pour un jour (heure de Dubaï). */
export type JournalAuto = {
  leads: number;
  qualified: number;
  booked: number;
  called: number;
  callsDone: number;
  noShow: number;
};

/** Le fuseau qui fixe où commence et finit un jour pour toute l'équipe. */
export const TEAM_TZ = "Asia/Dubai";

export function dayIn(date: Date, timeZone = TEAM_TZ) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function isDay(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
}

export function shiftDay(day: string, delta: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export const DEFAULT_COLUMNS: JournalColumn[] = [
  { id: "calls", label: "Calls passés", labelEn: "Calls made", type: "number" },
  { id: "applied", label: "Leads appliqués", labelEn: "Leads applied", type: "number" },
  { id: "booked", label: "Calls bookés", labelEn: "Calls booked", type: "number" },
  { id: "shows", label: "Shows", labelEn: "Shows", type: "number" },
  { id: "closed", label: "Closés", labelEn: "Closed", type: "number" },
  { id: "remark", label: "Remarque", labelEn: "Comment", type: "text" },
];

export const DEFAULT_MEMBERS: JournalMember[] = [
  { id: "mady", name: "Mady", login: "" },
  { id: "alexander", name: "Alexander", login: "alexander" },
  { id: "kelly", name: "Kelly", login: "kelly" },
  { id: "blair", name: "Blair", login: "blair" },
];
