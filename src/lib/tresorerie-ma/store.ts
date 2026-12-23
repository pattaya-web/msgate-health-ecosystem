import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";
import type { Expense, ExpenseInput, Partner } from "@/lib/tresorerie-ma/types";

/**
 * Les dépenses Mady / Alexander, gardées sur le disque du serveur (un seul
 * fichier JSON, comme le pipeline produits). Les écritures passent une par
 * une ; un numéro de version monte à chaque écriture, pour que l'écran ne
 * relise la liste que si elle a changé.
 */

const FILE = path.join(STORAGE_ROOT, "data", "tresorerie-ma.json");
const MAX_EXPENSES = 20000;

type State = { expenses: Expense[] | null; queue: Promise<unknown>; version: number };
const state = ((globalThis as typeof globalThis & { __msgateTresorerieMA?: State }).__msgateTresorerieMA ??= {
  expenses: null,
  queue: Promise.resolve(),
  version: 0,
});

export async function listExpenses(): Promise<Expense[]> {
  if (state.expenses) return state.expenses;
  try {
    const parsed = JSON.parse(await readFile(FILE, "utf8")) as { expenses?: Expense[]; version?: number };
    state.expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];
    state.version = typeof parsed.version === "number" ? parsed.version : 0;
  } catch {
    state.expenses = [];
  }
  return state.expenses;
}

export async function expensesVersion() {
  await listExpenses();
  return state.version;
}

async function persist(expenses: Expense[]) {
  const version = state.version + 1;
  await mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify({ version, expenses }, null, 1));
  await rename(tmp, FILE);
  state.expenses = expenses;
  state.version = version;
}

function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = state.queue.then(task, task);
  state.queue = run.catch(() => undefined);
  return run;
}

export function addExpense(input: ExpenseInput, by: Partner) {
  return serial(async () => {
    const expenses = await listExpenses();
    if (expenses.length >= MAX_EXPENSES) throw new Error("Trop de dépenses enregistrées");
    const now = new Date().toISOString();
    const expense: Expense = { id: randomUUID(), ...input, createdBy: by, createdAt: now, updatedAt: now };
    await persist([...expenses, expense]);
    return expense;
  });
}

export function updateExpense(id: string, input: ExpenseInput) {
  return serial(async () => {
    const expenses = await listExpenses();
    const index = expenses.findIndex((expense) => expense.id === id);
    if (index < 0) return null;
    const next = { ...expenses[index], ...input, updatedAt: new Date().toISOString() };
    await persist(expenses.map((expense, i) => (i === index ? next : expense)));
    return next;
  });
}

/** Arrête un abonnement : il ne compte plus après le mois donné (AAAA-MM). */
export function stopExpense(id: string, until: string) {
  return serial(async () => {
    const expenses = await listExpenses();
    const index = expenses.findIndex((expense) => expense.id === id);
    if (index < 0 || expenses[index].frequency !== "monthly") return null;
    const next = { ...expenses[index], until, updatedAt: new Date().toISOString() };
    await persist(expenses.map((expense, i) => (i === index ? next : expense)));
    return next;
  });
}

export function deleteExpense(id: string) {
  return serial(async () => {
    const expenses = await listExpenses();
    if (!expenses.some((expense) => expense.id === id)) return false;
    await persist(expenses.filter((expense) => expense.id !== id));
    return true;
  });
}
