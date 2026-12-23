"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Landmark, Loader2, Lock, Pencil, Plus, Repeat, Scale, Square, Trash2, Wallet, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { reportToday } from "@/lib/report-tz";
import {
  balanceOf,
  CATEGORIES,
  CURRENCIES,
  expandRecurring,
  groupByMonth,
  PARTNER_LABEL,
  PARTNERS,
  totalsOf,
  type Currency,
  type Expense,
  type Frequency,
  type Partner,
  type PartnerTotals,
  type TotalsByCurrency,
} from "@/lib/tresorerie-ma/types";

/**
 * Comptabilité › Trésorerie M & A : les dépenses de tous les jours entre Mady
 * et Alexander. Chacun note ce qu'il a payé ; totaux par personne, par jour,
 * par mois, et l'écart entre les deux. Réservée à eux deux (le serveur refuse
 * tout autre compte).
 */

const inputClass = "h-10 w-full rounded-xl border bg-transparent px-3 text-[13px] outline-none transition-shadow focus:ring-2";
const inputStyle = { borderColor: "var(--line)", color: "var(--ink)" } as const;
const CURRENCY_KEY = "msgate-tresorerie-ma-currency";

function money(amount: number, currency: Currency) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(amount);
}

function monthLabel(month: string) {
  const text = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function dayLabel(date: string) {
  const text = new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

type Draft = { date: string; who: Partner; amount: string; currency: Currency; category: string; label: string; note: string; frequency: Frequency };

function emptyDraft(who: Partner, currency: Currency): Draft {
  return { date: reportToday(), who, amount: "", currency, category: "", label: "", note: "", frequency: "once" };
}

type Payload = { expenses?: Expense[]; version?: number; me?: Partner; unchanged?: boolean; error?: string };

/** Les totaux d'une devise, sur une ligne : Mady · Alexander · total. */
function TotalsLine({ totals, currency, small }: { totals: PartnerTotals; currency: Currency; small?: boolean }) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums", small ? "text-[11.5px]" : "text-[12.5px]")} style={{ color: "var(--ink-2)" }}>
      <span>
        <span style={{ color: "var(--ink-3)" }}>Mady</span> {money(totals.mady, currency)}
      </span>
      <span>
        <span style={{ color: "var(--ink-3)" }}>Alexander</span> {money(totals.alexander, currency)}
      </span>
      <span className="font-semibold" style={{ color: "var(--ink)" }}>
        <span style={{ color: "var(--ink-3)", fontWeight: 400 }}>Total</span> {money(totals.total, currency)}
      </span>
    </span>
  );
}

function AllTotals({ totals, small }: { totals: TotalsByCurrency; small?: boolean }) {
  return (
    <span className="flex flex-col items-end gap-0.5">
      {CURRENCIES.filter((currency) => totals[currency]).map((currency) => (
        <TotalsLine key={currency} totals={totals[currency]!} currency={currency} small={small} />
      ))}
    </span>
  );
}

export default function TresorerieMAPage() {
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [me, setMe] = useState<Partner | null>(null);
  const [denied, setDenied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft("mady", "USD"));
  const [editing, setEditing] = useState<string | null>(null);
  const [period, setPeriod] = useState<string>("all");
  const version = useRef<number | null>(null);
  const meKnown = useRef(false);
  const formRef = useRef<HTMLDivElement | null>(null);

  const apply = useCallback((json: Payload) => {
    if (json.expenses) setExpenses(json.expenses);
    if (typeof json.version === "number") version.current = json.version;
    if (json.me) {
      setMe(json.me);
      // Au premier chargement, « Qui a payé » part sur la personne connectée.
      // La devise reprend la dernière utilisée sur ce navigateur.
      if (!meKnown.current) {
        meKnown.current = true;
        let saved: string | null = null;
        try {
          saved = localStorage.getItem(CURRENCY_KEY);
        } catch {
          /* stockage indisponible */
        }
        setDraft((current) => ({ ...current, who: json.me!, currency: saved === "USD" || saved === "EUR" ? saved : current.currency }));
      }
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const query = version.current === null ? "" : `?v=${version.current}`;
      const res = await fetch(`/api/tresorerie-ma${query}`, { cache: "no-store" });
      const json = (await res.json()) as Payload;
      if (res.status === 403 || res.status === 401) {
        setDenied(json.error ?? "Réservé à Mady et Alexander");
        return;
      }
      if (!res.ok) throw new Error(json.error ?? "Trésorerie indisponible");
      if (!json.unchanged) apply(json);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Trésorerie indisponible");
    }
  }, [apply]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    // L'autre note de son côté : la liste se relit toute seule (et au retour sur l'onglet).
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), 10_000);
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  async function send(payload: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/tresorerie-ma", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = (await res.json()) as Payload;
      if (!res.ok) throw new Error(json.error ?? "Enregistrement impossible");
      apply(json);
      toast.success(done);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    const expense = { date: draft.date, who: draft.who, amount: draft.amount, currency: draft.currency, category: draft.category, label: draft.label, note: draft.note, frequency: draft.frequency };
    try {
      localStorage.setItem(CURRENCY_KEY, draft.currency);
    } catch {
      /* stockage indisponible */
    }
    const ok = editing
      ? await send({ action: "update", id: editing, expense }, "Dépense modifiée")
      : await send({ action: "add", expense }, "Dépense ajoutée");
    if (!ok) return;
    setEditing(null);
    // On garde la date, la personne et la devise : on enchaîne souvent plusieurs dépenses du même jour.
    setDraft((current) => ({ ...emptyDraft(current.who, current.currency), date: current.date }));
  }

  function startEdit(expense: Expense) {
    setEditing(expense.id);
    setDraft({
      date: expense.date,
      who: expense.who,
      amount: String(expense.amount).replace(".", ","),
      currency: expense.currency,
      category: expense.category,
      label: expense.label,
      note: expense.note,
      frequency: expense.frequency === "monthly" ? "monthly" : "once",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /** La ligne enregistrée derrière une échéance d'abonnement (date de départ comprise). */
  function source(expense: Expense) {
    return (expenses ?? []).find((item) => item.id === (expense.sourceId ?? expense.id)) ?? expense;
  }

  function cancelEdit() {
    setEditing(null);
    setDraft((current) => emptyDraft(current.who, current.currency));
  }

  // Un abonnement compte une fois par mois depuis sa date : on déroule ses échéances.
  const all = useMemo(() => expandRecurring(expenses ?? [], reportToday()), [expenses]);
  const months = useMemo(() => [...new Set(all.map((expense) => expense.date.slice(0, 7)))].sort().reverse(), [all]);
  // Un mois choisi qui n'a plus de dépense retombe sur « Tout ».
  const activePeriod = period !== "all" && !months.includes(period) ? "all" : period;
  const shown = useMemo(() => all.filter((expense) => activePeriod === "all" || expense.date.startsWith(activePeriod)), [all, activePeriod]);
  const totals = useMemo(() => totalsOf(shown), [shown]);
  const groups = useMemo(() => groupByMonth(shown), [shown]);
  const categories = useMemo(() => [...new Set([...CATEGORIES, ...(expenses ?? []).map((expense) => expense.category).filter(Boolean)])], [expenses]);

  if (denied) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 py-24 text-center">
        <Lock className="h-6 w-6" style={{ color: "var(--ink-3)" }} />
        <p className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
          Réservé à Mady et Alexander
        </p>
        <p className="r-sub">Cette page n&apos;est pas ouverte à ce compte.</p>
      </div>
    );
  }

  const currencies = CURRENCIES.filter((currency) => totals[currency]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="r-chip">
            <Landmark className="h-3.5 w-3.5" />
            Comptabilité
          </span>
          <span className="r-chip">
            <Lock className="h-3.5 w-3.5" />
            Mady et Alexander seulement
          </span>
        </div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight" style={{ color: "var(--ink)" }}>
          Trésorerie M & A
        </h1>
        <p className="mt-0.5 text-[12.5px]" style={{ color: "var(--ink-3)" }}>
          Les dépenses de tous les jours entre Mady et Alexander : chacun note ce qu&apos;il a payé, l&apos;écran fait les comptes.
        </p>
      </div>

      {/* Période */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="r-label">Période</span>
        <select value={activePeriod} onChange={(event) => setPeriod(event.target.value)} className="h-9 rounded-xl border bg-transparent px-3 text-[13px] outline-none" style={inputStyle}>
          <option value="all">Tout</option>
          {months.map((month) => (
            <option key={month} value={month}>
              {monthLabel(month)}
            </option>
          ))}
        </select>
      </div>

      {/* Totaux et écart, par devise */}
      {currencies.length ? (
        currencies.map((currency) => {
          const entry = totals[currency]!;
          const balance = balanceOf(entry);
          return (
            <div key={currency} className="grid gap-3 md:grid-cols-3">
              {PARTNERS.map((partner) => (
                <div key={partner.id} className="r-card p-4">
                  <p className="r-label flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5" /> {partner.label}
                    {currencies.length > 1 ? <span className="ml-auto">{currency}</span> : null}
                  </p>
                  <p className="mt-1 text-[24px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
                    {money(entry[partner.id], currency)}
                  </p>
                  <p className="r-sub mt-0.5">
                    {`${shown.filter((expense) => expense.who === partner.id && expense.currency === currency).length} dépense(s)`}
                  </p>
                </div>
              ))}
              <div className="r-card p-4">
                <p className="r-label flex items-center gap-1.5">
                  <Scale className="h-3.5 w-3.5" /> Écart
                </p>
                {balance ? (
                  <>
                    <p className="mt-1 text-[24px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
                      {money(balance.diff, currency)}
                    </p>
                    <p className="r-sub mt-0.5">
                      <span>{PARTNER_LABEL[balance.ahead]}</span> <span>a dépensé plus.</span>{" "}
                      <span>À 50/50 :</span> <span>{PARTNER_LABEL[balance.behind]}</span> <span>doit</span> <span className="tabular-nums">{money(balance.settle, currency)}</span>{" "}
                      <span>à</span> <span>{PARTNER_LABEL[balance.ahead]}</span>.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-[24px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
                      {money(0, currency)}
                    </p>
                    <p className="r-sub mt-0.5">À égalité.</p>
                  </>
                )}
              </div>
            </div>
          );
        })
      ) : expenses ? null : (
        <p className="r-sub flex items-center justify-center gap-2 py-8">
          <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
        </p>
      )}

      {/* Ajouter / modifier */}
      <div ref={formRef} className="r-card space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <p className="text-[14px] font-semibold" style={{ color: "var(--ink)" }}>
            {editing ? "Modifier la dépense" : "Nouvelle dépense"}
          </p>
          {editing ? (
            <button type="button" onClick={cancelEdit} className="ml-auto inline-flex items-center gap-1 text-[12px]" style={{ color: "var(--ink-3)" }}>
              <X className="h-3.5 w-3.5" /> Annuler
            </button>
          ) : null}
        </div>
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[9rem_auto_8rem_6rem_1fr]"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label className="block space-y-1.5">
            <span className="r-label">Date</span>
            <input type="date" required value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} className={inputClass} style={inputStyle} />
          </label>
          <div className="block space-y-1.5">
            <span className="r-label">Qui a payé</span>
            <div className="flex h-10 overflow-hidden rounded-xl border" style={{ borderColor: "var(--line)" }}>
              {PARTNERS.map((partner) => (
                <button
                  key={partner.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, who: partner.id })}
                  className="flex-1 px-3 text-[13px] font-medium transition-colors"
                  style={draft.who === partner.id ? { background: "var(--r-accent, #233137)", color: "white" } : { color: "var(--ink-2)" }}
                >
                  {partner.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block space-y-1.5">
            <span className="r-label">Montant</span>
            <input inputMode="decimal" required placeholder="0,00" value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: event.target.value })} className={inputClass} style={inputStyle} />
          </label>
          <label className="block space-y-1.5">
            <span className="r-label">Devise</span>
            <select value={draft.currency} onChange={(event) => setDraft({ ...draft, currency: event.target.value as Currency })} className={inputClass} style={inputStyle}>
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="r-label">Libellé</span>
            <input required placeholder="ex. Shopify, billet d'avion, LLC…" value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} className={inputClass} style={inputStyle} />
          </label>
          <div className="block space-y-1.5 sm:col-span-2 lg:col-span-5">
            <span className="r-label">Paiement</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex h-10 overflow-hidden rounded-xl border" style={{ borderColor: "var(--line)" }}>
                {(
                  [
                    { id: "once", label: "Paiement unique" },
                    { id: "monthly", label: "Par mois" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, frequency: option.id })}
                    className="px-4 text-[13px] font-medium transition-colors"
                    style={draft.frequency === option.id ? { background: "var(--r-accent, #233137)", color: "white" } : { color: "var(--ink-2)" }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {draft.frequency === "monthly" ? <span className="r-sub">Abonnement : compté tous les mois à partir de la date, jusqu&apos;à ce qu&apos;on l&apos;arrête.</span> : null}
            </div>
          </div>
          <label className="block space-y-1.5 sm:col-span-1 lg:col-span-2">
            <span className="r-label">Catégorie</span>
            <input list="tresorerie-ma-categories" placeholder="Pub, Logiciels…" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} className={inputClass} style={inputStyle} />
            <datalist id="tresorerie-ma-categories">
              {categories.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
          <label className="block space-y-1.5 sm:col-span-1 lg:col-span-2">
            <span className="r-label">Note</span>
            <input placeholder="facultatif" value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} className={inputClass} style={inputStyle} />
          </label>
          <button
            type="submit"
            disabled={busy || !draft.amount.trim() || !draft.label.trim()}
            className="inline-flex h-10 items-center justify-center gap-1.5 self-end rounded-xl px-4 text-[13px] font-semibold text-white disabled:opacity-50"
            style={{ background: "var(--r-accent, #233137)" }}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editing ? "Enregistrer" : "Ajouter"}
          </button>
        </form>
      </div>

      {/* Mois par mois, jour par jour */}
      <div className="space-y-3">
        {groups.map((group) => (
          <div key={group.month} className="r-card p-4">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <p className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
                {monthLabel(group.month)}
              </p>
              <AllTotals totals={group.totals} />
            </div>
            <div className="space-y-3">
              {group.days.map((day) => (
                <div key={day.date}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-1" style={{ borderColor: "var(--line)" }}>
                    <p className="text-[12.5px] font-semibold" style={{ color: "var(--ink-2)" }}>
                      {dayLabel(day.date)}
                    </p>
                    <AllTotals totals={day.totals} small />
                  </div>
                  <ul className="divide-y" style={{ borderColor: "var(--line)" }}>
                    {day.expenses.map((expense) => (
                      <li key={expense.id} className={cn("flex items-center gap-3 py-2", editing === (expense.sourceId ?? expense.id) && "opacity-60")}>
                        <span
                          className="w-20 shrink-0 rounded-full px-2 py-0.5 text-center text-[11px] font-semibold"
                          style={expense.who === "mady" ? { background: "rgba(35,49,55,0.10)", color: "var(--ink)" } : { background: "rgba(196,120,40,0.14)", color: "var(--ink)" }}
                        >
                          {PARTNER_LABEL[expense.who]}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px]" style={{ color: "var(--ink)" }}>
                          {expense.label}
                          {expense.frequency === "monthly" ? (
                            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 align-middle text-[10.5px] font-semibold" style={{ background: "rgba(35,49,55,0.08)", color: "var(--ink-2)" }}>
                              <Repeat className="h-3 w-3" />
                              <span>{expense.until ? "Abonnement arrêté" : "Par mois"}</span>
                            </span>
                          ) : null}
                          {expense.category ? <span style={{ color: "var(--ink-3)" }}> · {expense.category}</span> : null}
                          {expense.note ? <span style={{ color: "var(--ink-3)" }}> · {expense.note}</span> : null}
                        </span>
                        <span className="shrink-0 text-[14px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
                          {money(expense.amount, expense.currency)}
                        </span>
                        <button type="button" disabled={busy} title="Modifier" onClick={() => startEdit(source(expense))} className="r-icon h-8 w-8 shrink-0 rounded-full">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {expense.frequency === "monthly" && !expense.until ? (
                          <button
                            type="button"
                            disabled={busy}
                            title="Arrêter l'abonnement"
                            onClick={() => window.confirm("Arrêter cet abonnement ? Les mois déjà comptés restent.") && void send({ action: "stop", id: expense.sourceId ?? expense.id }, "Abonnement arrêté")}
                            className="r-icon h-8 w-8 shrink-0 rounded-full"
                          >
                            <Square className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={busy}
                          title="Supprimer"
                          onClick={() =>
                            window.confirm(expense.frequency === "monthly" ? "Supprimer cet abonnement ? Tous ses mois disparaissent des comptes." : "Supprimer cette dépense ?") &&
                            void send({ action: "delete", id: expense.sourceId ?? expense.id }, "Dépense supprimée").then((ok) => ok && editing === (expense.sourceId ?? expense.id) && cancelEdit())
                          }
                          className="r-icon h-8 w-8 shrink-0 rounded-full"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ))}
        {expenses && !groups.length ? (
          <p className="r-sub py-6 text-center">Aucune dépense notée. Ajoute la première au-dessus.</p>
        ) : null}
      </div>
      {me ? (
        <p className="r-sub text-center text-[11px]">
          <span>Connecté en tant que</span> <span>{PARTNER_LABEL[me]}</span>
        </p>
      ) : null}
    </div>
  );
}
