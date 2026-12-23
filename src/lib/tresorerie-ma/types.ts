/**
 * Trésorerie M & A : les dépenses de tous les jours entre Mady et Alexander.
 * Chacun note ce qu'il a payé ; l'écran fait les totaux par personne, par jour
 * et par mois, et dit qui a dépensé combien de plus. Partagé par le serveur
 * (store, API) et l'écran.
 */

export type Partner = "mady" | "alexander";

export const PARTNERS: Array<{ id: Partner; label: string }> = [
  { id: "mady", label: "Mady" },
  { id: "alexander", label: "Alexander" },
];

export const PARTNER_LABEL: Record<Partner, string> = { mady: "Mady", alexander: "Alexander" };

export const CURRENCIES = ["USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Les catégories proposées (le champ reste libre). */
export const CATEGORIES = ["Pub", "Logiciels / abonnements", "Fournisseurs", "LLC / administratif", "Banque / frais", "Déplacements", "Repas", "Autre"];

/** Paiement unique, ou abonnement payé tous les mois. */
export type Frequency = "once" | "monthly";

export type Expense = {
  id: string;
  /** Absent sur les anciennes lignes = paiement unique. */
  frequency?: Frequency;
  /** Abonnement arrêté : dernier mois compté, AAAA-MM. */
  until?: string;
  /** Sur une échéance d'abonnement affichée : l'id de la ligne enregistrée. */
  sourceId?: string;
  /** Jour de la dépense, AAAA-MM-JJ. */
  date: string;
  /** Qui a payé. */
  who: Partner;
  amount: number;
  currency: Currency;
  category: string;
  label: string;
  note: string;
  createdBy: Partner;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseInput = Pick<Expense, "date" | "who" | "amount" | "currency" | "category" | "label" | "note"> & { frequency: Frequency };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 10_000_000;

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** « 12,50 », « 1 200.5 », 12.5 → 12.5 ; null si ce n'est pas un montant positif. */
export function parseAmount(value: unknown): number | null {
  const raw = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(/[\s  ]/g, "").replace(",", ".")) : NaN;
  if (!Number.isFinite(raw) || raw <= 0 || raw > MAX_AMOUNT) return null;
  return Math.round(raw * 100) / 100;
}

/** Une saisie propre, ou un message d'erreur en français. */
export function sanitizeInput(input: unknown): { ok: true; value: ExpenseInput } | { ok: false; error: string } {
  const body = (input ?? {}) as Record<string, unknown>;
  const date = typeof body.date === "string" && DATE_RE.test(body.date) && !Number.isNaN(Date.parse(`${body.date}T12:00:00Z`)) ? body.date : null;
  if (!date) return { ok: false, error: "Date invalide" };
  const who = body.who === "mady" || body.who === "alexander" ? body.who : null;
  if (!who) return { ok: false, error: "Choisis qui a payé" };
  const amount = parseAmount(body.amount);
  if (amount === null) return { ok: false, error: "Montant invalide" };
  const currency = (CURRENCIES as readonly string[]).includes(body.currency as string) ? (body.currency as Currency) : null;
  if (!currency) return { ok: false, error: "Devise invalide" };
  const label = text(body.label, 140);
  if (!label) return { ok: false, error: "Indique ce qui a été payé" };
  const frequency: Frequency = body.frequency === "monthly" ? "monthly" : "once";
  return { ok: true, value: { date, who, amount, currency, frequency, category: text(body.category, 60), label, note: text(body.note, 500) } };
}

/** Le jour d'un mois, ramené au dernier jour quand le mois est plus court (31 → 30, 28). */
function dayInMonth(month: string, day: number) {
  const [year, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

function nextMonth(month: string) {
  const [year, m] = month.split("-").map(Number);
  return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, "0")}`;
}

/**
 * Un abonnement compte une fois par mois, le même jour, depuis sa date jusqu'à
 * aujourd'hui (ou jusqu'au mois où il a été arrêté). Les paiements uniques
 * passent tels quels. Chaque échéance garde l'id de sa ligne dans sourceId.
 */
export function expandRecurring(expenses: Expense[], today: string): Expense[] {
  const out: Expense[] = [];
  for (const expense of expenses) {
    if (expense.frequency !== "monthly") {
      out.push(expense);
      continue;
    }
    const day = Number(expense.date.slice(8, 10));
    let month = expense.date.slice(0, 7);
    for (let guard = 0; guard < 600; guard += 1) {
      const date = month === expense.date.slice(0, 7) ? expense.date : dayInMonth(month, day);
      if (date > today || (expense.until && month > expense.until)) break;
      out.push({ ...expense, id: `${expense.id}@${month}`, sourceId: expense.id, date });
      month = nextMonth(month);
    }
    // Un abonnement daté dans le futur reste visible à sa date de départ.
    if (expense.date > today) out.push({ ...expense, sourceId: expense.id });
  }
  return out;
}

export type PartnerTotals = { mady: number; alexander: number; total: number };
/** Totaux par devise : on n'additionne jamais des dollars et des euros. */
export type TotalsByCurrency = Partial<Record<Currency, PartnerTotals>>;

const round = (value: number) => Math.round(value * 100) / 100;

export function totalsOf(expenses: Expense[]): TotalsByCurrency {
  const totals: TotalsByCurrency = {};
  for (const expense of expenses) {
    const entry = (totals[expense.currency] ??= { mady: 0, alexander: 0, total: 0 });
    entry[expense.who] = round(entry[expense.who] + expense.amount);
    entry.total = round(entry.total + expense.amount);
  }
  return totals;
}

export type DayGroup = { date: string; expenses: Expense[]; totals: TotalsByCurrency };
export type MonthGroup = { month: string; days: DayGroup[]; totals: TotalsByCurrency; count: number };

/** Les dépenses rangées par mois puis par jour, du plus récent au plus ancien. */
export function groupByMonth(expenses: Expense[]): MonthGroup[] {
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const months: MonthGroup[] = [];
  for (const expense of sorted) {
    const month = expense.date.slice(0, 7);
    let group = months[months.length - 1];
    if (!group || group.month !== month) {
      group = { month, days: [], totals: {}, count: 0 };
      months.push(group);
    }
    let dayGroup = group.days[group.days.length - 1];
    if (!dayGroup || dayGroup.date !== expense.date) {
      dayGroup = { date: expense.date, expenses: [], totals: {} };
      group.days.push(dayGroup);
    }
    dayGroup.expenses.push(expense);
    group.count += 1;
  }
  for (const group of months) {
    for (const dayGroup of group.days) dayGroup.totals = totalsOf(dayGroup.expenses);
    group.totals = totalsOf(group.days.flatMap((dayGroup) => dayGroup.expenses));
  }
  return months;
}

/**
 * L'écart entre les deux : qui a payé plus, de combien, et ce que l'autre lui
 * doit pour revenir à 50/50 (la moitié de l'écart). null quand ils sont à égalité.
 */
export function balanceOf(totals: PartnerTotals) {
  const diff = round(totals.mady - totals.alexander);
  if (Math.abs(diff) < 0.005) return null;
  const ahead: Partner = diff > 0 ? "mady" : "alexander";
  const behind: Partner = ahead === "mady" ? "alexander" : "mady";
  return { ahead, behind, diff: Math.abs(diff), settle: round(Math.abs(diff) / 2) };
}
