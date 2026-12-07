"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BellRing, CalendarClock, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleHelp, CircleX, ClipboardList, Copy, ExternalLink, Loader2, MessageCircle, MessageSquare, Phone, Plus, RefreshCw, Trash2, UserRound, Video, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth/auth-context";
import type { CallView, CloserPayload, CloserView } from "@/app/api/closer/route";
import type { Answer, CallStatus } from "@/lib/closer/store";
import { CRITERIA, evaluateCriteria, overallVerdict, type CriterionState } from "@/lib/closer/criteria";
import { cn } from "@/lib/utils";
import { CLOSING_SCRIPT } from "@/lib/closer/scripts";
import { usStates, zoneLabel } from "@/lib/closer/leads";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AdminMailForm, CloserMailCard } from "./mail-card";
import { BookingLinkButton } from "./booking-link";
import { AddCallModal, BookForm, ContractCard, GoalCard, LeadSheet, LeadsCard, ObjectionsCard, ScriptView, ScriptsSection, TasksCard, isCalled } from "./lead-tasks";

/** Les pages du closer (une entrée chacune dans le menu) : /closer, /closer/leads, /closer/mail, /closer/scripts, /closer/contrat, /closer/ressources. */
export type CloserTab = "agenda" | "leads" | "mail" | "scripts" | "contrat" | "ressources";
const PAGES: Array<{ id: CloserTab; href: string; title: string }> = [
  { id: "agenda", href: "/closer", title: "Agenda" },
  { id: "leads", href: "/closer/leads", title: "Leads" },
  { id: "mail", href: "/closer/mail", title: "Mail" },
  { id: "scripts", href: "/closer/scripts", title: "Scripts" },
  { id: "contrat", href: "/closer/contrat", title: "Contrat" },
  { id: "ressources", href: "/closer/ressources", title: "Ressources" },
];

/**
 * Le poste de closer : son agenda de calls, à SON heure, un bouton pour
 * rejoindre le call, et une petite fiche du prospect. L'admin voit tous les
 * agendas, ajoute les closers (accès par lien, sans mot de passe) et peut
 * poser un call à la main. Les calls d'IBOState arrivent tout seuls.
 */

const card = "rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]";
const field = "h-9 w-full rounded-lg bg-slate-50 px-3 text-[13px] outline-none ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10";
const label = "text-[11px] font-semibold uppercase tracking-wide text-slate-500";

const TIMEZONES = [
  "Asia/Dubai",
  "Europe/Paris",
  "Europe/London",
  "Africa/Casablanca",
  "Africa/Algiers",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Australia/Sydney",
];

const STATUS_LABEL: Record<CallStatus, string> = { booked: "Prévu", done: "Show up", "no-show": "No show", cancelled: "Annulé" };
const STATUS_TONE: Record<CallStatus, string> = {
  booked: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  done: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  "no-show": "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  cancelled: "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
};

function fmt(iso: string | number, tz: string, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: tz, ...options }).format(new Date(iso));
  } catch {
    return "—";
  }
}

/** Le jour (AAAA-MM-JJ) d'un instant, dans un fuseau donné. */
function dayKey(iso: string | number, tz: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return new Date(iso).toISOString().slice(0, 10);
  }
}

function dayTitle(key: string, now: number, tz: string) {
  const today = dayKey(now, tz);
  const tomorrow = dayKey(now + 86_400_000, tz);
  const yesterday = dayKey(now - 86_400_000, tz);
  const date = fmt(`${key}T12:00:00Z`, "UTC", { weekday: "long", day: "numeric", month: "long" });
  if (key === today) return `Aujourd'hui · ${date}`;
  if (key === tomorrow) return `Demain · ${date}`;
  if (key === yesterday) return `Hier · ${date}`;
  return date.charAt(0).toUpperCase() + date.slice(1);
}

function until(ms: number) {
  const min = Math.round(ms / 60_000);
  if (min <= 0) return "maintenant";
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `dans ${h} h ${String(min % 60).padStart(2, "0")}`;
  return `dans ${Math.round(h / 24)} j`;
}

/** « Dubai », « Est (ET) », « Centre (CT) »… */
function tzLabel(tz: string) {
  return zoneLabel(tz);
}

/** « heure de Paris 🇫🇷 » : le fuseau dit en clair, avec son drapeau. */
function tzName(tz: string) {
  const flag: Record<string, string> = {
    "Europe/Paris": "🇫🇷",
    "Asia/Dubai": "🇦🇪",
    "Europe/London": "🇬🇧",
    "Africa/Casablanca": "🇲🇦",
    "Africa/Algiers": "🇩🇿",
    "Asia/Bangkok": "🇹🇭",
    "Asia/Singapore": "🇸🇬",
    "Australia/Sydney": "🇦🇺",
  };
  const icon = flag[tz] ?? (tz.startsWith("America/") ? "🇺🇸" : "🕒");
  return `heure de ${tzLabel(tz)} ${icon}`;
}

function digits(phone: string) {
  return phone.replace(/\D/g, "");
}

/** Le call est « en direct » de 10 min avant son début jusqu'à sa fin. */
function isLive(call: CallView, now: number) {
  const start = Date.parse(call.startAt);
  return now >= start - 10 * 60_000 && now <= start + call.durationMin * 60_000;
}

/** Les réponses du call (avant réservation) puis celles du formulaire, sans doublon. */
function allAnswers(call: CallView): Answer[] {
  return [...call.answers, ...(call.lead?.answers ?? []).filter((item) => !call.answers.some((own) => own.label === item.label))];
}

const CRITERION_ICON: Record<CriterionState, { icon: typeof CircleCheck; tone: string; text: string }> = {
  ok: { icon: CircleCheck, tone: "text-green-600", text: "OK" },
  ko: { icon: CircleX, tone: "text-rose-600", text: "Non sélectionné" },
  check: { icon: CircleAlert, tone: "text-amber-600", text: "À vérifier" },
  ask: { icon: CircleHelp, tone: "text-slate-400", text: "À demander" },
};

/** Un call terminé encore « Prévu » : le closer doit dire si le prospect est venu (Show up) ou non (No show). */
function needsOutcome(call: CallView, now: number) {
  return call.status === "booked" && now > Date.parse(call.startAt) + call.durationMin * 60_000;
}

/** Un call prévu, pas encore passé, dont la confirmation n'a pas été envoyée au prospect. */
function needsConfirm(call: CallView, now: number) {
  return call.status === "booked" && !call.confirmedAt && Date.parse(call.startAt) > now;
}

/** Le message de confirmation, en anglais, à l'heure du prospect, avec le lien du call. */
function confirmText(call: CallView) {
  const first = call.name.trim().split(/\s+/)[0] || "there";
  let when = "";
  try {
    when = new Intl.DateTimeFormat("en-US", { timeZone: call.prospectTz, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(call.startAt));
  } catch {
    when = new Date(call.startAt).toUTCString();
  }
  const host = call.host || "Kelly";
  const join = call.joinUrl ? `Join here at that time:\n${call.joinUrl}` : "I'll call you at this number.";
  return `Hi ${first}, this is ${host} from IBOState 👋\nJust confirming our call on ${when}.\n${join}\n\nCan you reply YES to confirm? Talk soon!`;
}

function confirmLinks(call: CallView) {
  const phone = digits(call.phone);
  const text = encodeURIComponent(confirmText(call));
  return phone ? { whatsapp: `https://wa.me/${phone}?text=${text}`, sms: `sms:+${phone}?&body=${text}` } : null;
}

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/closer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as CloserPayload & { error?: string };
  if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
  return json;
}

export default function CloserApp({ tab }: { tab: CloserTab }) {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<CloserPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<string>("all");
  const [mode, setMode] = useState<"cal" | "next" | "past">("cal");
  const past = mode === "past";
  // Pop-up « à confirmer » : s'ouvre tout seul pour le closer tant qu'un call attend sa confirmation ; « Plus tard » le ferme jusqu'au prochain chargement.
  const [confirmDismissed, setConfirmDismissed] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(() => {
    fetch("/api/closer")
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as CloserPayload & { error?: string };
        if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
        setData(json);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    // Un call réservé arrive à tout moment : l'agenda se relit toute la minute.
    const poll = setInterval(load, 60_000);
    const tick = setInterval(() => setNow(Date.now()), 20_000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [load]);

  const isAdmin = data?.role === "admin";
  const selected = isAdmin && view !== "all" && view !== "none" ? data?.closers.find((closer) => closer.id === view) ?? null : null;
  // L'agenda s'affiche à l'heure du closer ; « Tous » à l'heure des closers actifs
  // s'ils sont tous dans le même fuseau (Kelly à Dubaï), sinon à celle de ce navigateur.
  const browserTz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris", []);
  const teamZones = [...new Set((data?.closers ?? []).filter((closer) => closer.active).map((closer) => closer.timezone))];
  const tz = data?.me?.timezone ?? selected?.timezone ?? (teamZones.length === 1 ? teamZones[0] : browserTz);

  const all = data?.calls ?? [];
  const calls = !isAdmin || view === "all" ? all : view === "none" ? all.filter((call) => !call.closerId) : all.filter((call) => call.closerId === view);

  const upcoming = calls.filter((call) => Date.parse(call.startAt) + call.durationMin * 60_000 >= now);
  const shown = past ? calls.filter((call) => Date.parse(call.startAt) + call.durationMin * 60_000 < now).reverse() : upcoming;
  const next = upcoming.find((call) => call.status === "booked") ?? null;
  const groups = new Map<string, CallView[]>();
  for (const call of shown) {
    const key = dayKey(call.startAt, tz);
    groups.set(key, [...(groups.get(key) ?? []), call]);
  }
  const byDay = [...groups.entries()];
  const todayCount = upcoming.filter((call) => dayKey(call.startAt, tz) === dayKey(now, tz) && call.status !== "cancelled").length;
  const unassigned = (data?.calls ?? []).filter((call) => !call.closerId && Date.parse(call.startAt) >= now - 3_600_000).length;
  const open = data?.calls.find((call) => call.id === openId) ?? null;
  const toConfirm = calls.filter((call) => needsConfirm(call, now));
  // Les calls passés des 14 derniers jours encore « Prévu » : show up ou no show à dire.
  const toStatue = calls.filter((call) => needsOutcome(call, now) && Date.parse(call.startAt) > now - 14 * 86_400_000);
  const allLeads = data?.leads ?? [];
  const leads = !isAdmin || view === "all" ? allLeads : view === "none" ? allLeads.filter((lead) => !lead.ownerId) : allLeads.filter((lead) => lead.ownerId === view);
  const openLead = allLeads.find((lead) => lead.id === leadId) ?? null;
  const closerNames = new Map((data?.closers ?? []).map((closer) => [closer.id, closer.name]));
  const toCall = leads.filter((lead) => lead.reason && !isCalled(lead)).length;

  const act = async (body: Record<string, unknown>, done?: string) => {
    try {
      setData(await post(body));
      if (done) toast.success(done);
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    }
  };

  if (error && !data) return <div className={cn(card, "text-[13px] text-rose-600")}>{error}</div>;
  if (!data) {
    return (
      <div className="flex items-center gap-2 text-[13px] text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Chargement de l&apos;agenda…
      </div>
    );
  }
  if (!isAdmin && !data.me) return <div className={card}>Ton accès closer n&apos;est plus actif. Demande un nouveau lien à Mady.</div>;

  const name = data.me?.name ?? user?.full_name ?? "";

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">
            {tab !== "agenda" ? PAGES.find((page) => page.id === tab)?.title : isAdmin ? "Closers · Agenda" : `Bonjour ${name} 👋`}
          </h1>
          {isAdmin && tab === "agenda" && (
            <p className="text-[13px] text-slate-500">
              Les calls réservés sur IBOState arrivent ici tout seuls, dans l&apos;agenda du bon closer. Heure affichée : <b>{fmt(now, tz, { hour: "2-digit", minute: "2-digit" })}</b> ({tzLabel(tz)})
              {todayCount ? ` · ${todayCount} call${todayCount > 1 ? "s" : ""} aujourd'hui` : " · aucun call aujourd'hui"}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={load} className="rounded-xl bg-slate-100 p-2.5 dark:bg-slate-800" aria-label="Actualiser">
            <RefreshCw className="h-4 w-4" />
          </button>
          <BookingLinkButton />
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2.5 text-[14px] font-bold text-white">
            <Plus className="h-4 w-4" /> Rendez-vous
          </button>
        </div>
      </div>

      {isAdmin && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[{ id: "all", name: "Tous" }, ...data.closers, ...(unassigned ? [{ id: "none", name: `Sans closer (${unassigned})` }] : [])].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={cn(
                "rounded-full px-3 py-1 text-[12px] font-semibold ring-1",
                view === item.id ? "bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900" : "bg-white ring-slate-900/10 dark:bg-slate-900 dark:ring-white/10",
                item.id === "none" && view !== "none" && "text-amber-700"
              )}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}

      {isAdmin && (
        <div className="flex flex-wrap gap-1.5">
          {PAGES.map((page) => (
            <Link
              key={page.id}
              href={page.href}
              className={cn("rounded-lg px-3 py-1.5 text-[12px] font-semibold", tab === page.id ? "bg-sky-600 text-white" : "bg-slate-100 dark:bg-slate-800")}
            >
              {page.title}
            </Link>
          ))}
        </div>
      )}

      {tab === "agenda" && (
        <>
      {next ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-4 shadow-sm",
            isLive(next, now) ? "border-green-500 bg-green-50 dark:bg-green-500/10" : "border-sky-500 bg-sky-50 dark:bg-sky-500/10"
          )}
        >
          <div className="min-w-0">
            <p className={cn("flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide", isLive(next, now) ? "text-green-700 dark:text-green-300" : "text-sky-700 dark:text-sky-300")}>
              <CalendarClock className="h-4 w-4" /> {isLive(next, now) ? "C'est l'heure !" : "Prochain call"}
            </p>
            <p className="mt-0.5 truncate text-[20px] font-bold">{next.name}</p>
            <p className="text-[14px] font-semibold">
              {fmt(next.startAt, tz, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} ({tzName(tz)})
            </p>
            <p className="text-[12px] text-slate-600 dark:text-slate-400">
              {next.durationMin} min · <b>{until(Date.parse(next.startAt) - now)}</b> · chez lui {fmt(next.startAt, next.prospectTz, { hour: "2-digit", minute: "2-digit" })} ({tzLabel(next.prospectTz)})
              {isAdmin && next.closerName ? ` · ${next.closerName}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <JoinButton call={next} big />
            <button type="button" onClick={() => setOpenId(next.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2.5 text-[13px] font-semibold dark:bg-slate-800">
              <UserRound className="h-4 w-4" /> Fiche
            </button>
          </div>
        </div>
      ) : (
        !isAdmin && (
          <div className="rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/60 p-4 dark:border-sky-500/40 dark:bg-sky-500/5">
            <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
              <CalendarClock className="h-4 w-4" /> Prochain call
            </p>
            <p className="mt-1 text-[14px] text-slate-600 dark:text-slate-400">Aucun call prévu pour l&apos;instant.</p>
          </div>
        )
      )}

      {toConfirm.length > 0 && (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-left ring-1 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30"
        >
          <span className="flex items-center gap-2 text-[14px] font-bold text-amber-800 dark:text-amber-300">
            <BellRing className="h-4 w-4" /> {toConfirm.length} rendez-vous à confirmer
          </span>
          <span className="rounded-lg bg-amber-500 px-3 py-1.5 text-[12px] font-bold text-white">Confirmer</span>
        </button>
      )}

      {toStatue.length > 0 && (
        <div className="rounded-2xl bg-violet-50 px-4 py-3 ring-1 ring-violet-200 dark:bg-violet-500/10 dark:ring-violet-500/30">
          <p className="text-[14px] font-bold text-violet-900 dark:text-violet-200">
            {toStatue.length > 1 ? `${toStatue.length} calls à statuer` : "1 call à statuer"} : le prospect est-il venu ?
          </p>
          <p className="mb-2 text-[12px] text-violet-800/80 dark:text-violet-300/80">Ouvre la fiche et touche « Show up » ou « No show ».</p>
          <div className="flex flex-wrap gap-1.5">
            {toStatue.map((call) => (
              <button key={call.id} type="button" onClick={() => setOpenId(call.id)} className="rounded-lg bg-white px-2.5 py-1.5 text-[12px] font-semibold ring-1 ring-violet-200 dark:bg-slate-900 dark:ring-violet-500/30">
                {call.name} · {fmt(call.startAt, tz, { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </button>
            ))}
          </div>
        </div>
      )}

      <div id="planning" className={cn(card, "scroll-mt-20")}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[15px] font-bold">
            <CalendarClock className="h-4 w-4" /> Planning
          </h2>
          <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5 text-[12px] font-semibold dark:bg-slate-800">
            {(
              [
                ["cal", "Calendrier"],
                ["next", "À venir"],
                ["past", "Passés"],
              ] as const
            ).map(([id, text]) => (
              <button key={id} type="button" onClick={() => setMode(id)} className={cn("rounded-md px-2.5 py-1", mode === id && "bg-white shadow-sm dark:bg-slate-700")}>
                {text}
              </button>
            ))}
          </div>
        </div>
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1 text-[12px] font-bold text-sky-800 dark:bg-sky-500/10 dark:text-sky-300">
          🕒 Horaires des calls en {tzName(tz)}
        </p>
        {mode === "cal" ? (
          <CalendarView calls={calls} now={now} tz={tz} isAdmin={isAdmin} onOpen={setOpenId} />
        ) : byDay.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-slate-500">
            {past ? "Aucun call passé." : "Aucun call prévu pour l'instant. Dès qu'un prospect réserve, il apparaît ici."}
          </p>
        ) : (
          <div className="space-y-4">
            {byDay.map(([key, items]) => (
              <div key={key}>
                <p className="mb-1.5 text-[12px] font-bold text-slate-500">{dayTitle(key, now, tz)}</p>
                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-900/[0.06] dark:divide-white/5 dark:ring-white/[0.06]">
                  {items.map((call) => (
                    <div
                      key={call.id}
                      className={cn("flex items-center gap-2 px-3 py-2.5 sm:gap-3", isLive(call, now) && call.status === "booked" && "bg-green-50 dark:bg-green-500/10")}
                    >
                      <div className="w-14 shrink-0 sm:w-[92px]">
                        <p className="text-[15px] font-bold tabular-nums">{fmt(call.startAt, tz, { hour: "2-digit", minute: "2-digit" })}</p>
                        <p className="text-[11px] text-slate-500">{call.durationMin} min</p>
                      </div>
                      <button type="button" onClick={() => setOpenId(call.id)} className="min-w-0 flex-1 text-left">
                        <p className="flex items-center gap-1.5 truncate text-[14px] font-semibold">
                          {call.name}
                          {needsConfirm(call, now) && (
                            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-px text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">À confirmer</span>
                          )}
                          {call.confirmedAt && call.status === "booked" && (
                            <span className="shrink-0 rounded bg-green-100 px-1.5 py-px text-[10px] font-bold text-green-700 dark:bg-green-500/15 dark:text-green-300">Confirmé</span>
                          )}
                          {overallVerdict(evaluateCriteria(allAnswers(call))) === "ko" && (
                            <span className="shrink-0 rounded bg-rose-100 px-1.5 py-px text-[10px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">Non éligible</span>
                          )}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          Prospect : {fmt(call.startAt, call.prospectTz, { hour: "2-digit", minute: "2-digit" })} ({tzLabel(call.prospectTz)})
                          {call.lead?.place ? ` · ${call.lead.place}` : ""}
                          {isAdmin ? ` · ${call.closerName || "sans closer"}` : ""}
                        </p>
                      </button>
                      <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-bold", STATUS_TONE[call.status], call.status === "booked" && !past && "hidden sm:inline")}>{STATUS_LABEL[call.status]}</span>
                      {call.status === "booked" && !past && <JoinButton call={call} compact />}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <TasksCard toCall={toCall} toConfirm={toConfirm.length} todayCalls={todayCount} onLeads={() => router.push("/closer/leads")} onConfirm={() => setConfirmOpen(true)} />

      {isAdmin && <AdminPanel data={data} onAct={act} />}
        </>
      )}

      {tab === "leads" && (
        <>
          <LeadsCard leads={leads} now={now} tz={tz} onOpen={setLeadId} onAct={act} showOwner={isAdmin ? (lead) => (lead.ownerId && closerNames.get(lead.ownerId)) || "sans closer" : undefined} />
        </>
      )}

      {tab === "mail" && (
        <>
          <CloserMailCard mail={data.mail} />
          {isAdmin && <AdminMailForm mail={data.mail} onAct={act} />}
        </>
      )}

      {tab === "scripts" && <ScriptsSection />}

      {tab === "contrat" && <ContractCard />}

      {tab === "ressources" && (
        <>
          <ObjectionsCard />
          <GoalCard />
          <CriteriaCard open />
        </>
      )}

      {(confirmOpen || (!isAdmin && !confirmDismissed && tab === "agenda")) && toConfirm.length > 0 && (
        <ConfirmModal
          calls={toConfirm}
          tz={tz}
          onAct={act}
          onClose={() => {
            setConfirmOpen(false);
            setConfirmDismissed(true);
          }}
        />
      )}

      {adding && <AddCallModal leads={leads} myTz={tz} now={now} onAct={act} onClose={() => setAdding(false)} />}

      {openLead && <LeadSheet key={openLead.id} lead={openLead} now={now} tz={tz} onClose={() => setLeadId(null)} onAct={act} />}

      {open && <ProspectSheet call={open} now={now} tz={tz} isAdmin={isAdmin} closers={data.closers} onClose={() => setOpenId(null)} onAct={act} />}
    </div>
  );
}

/* ---------- Agenda en calendrier (semaine) ---------- */

const WEEKDAYS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

/** AAAA-MM-JJ décalé de n jours (calcul en UTC à midi : pas de souci d'heure d'été). */
function shiftDay(key: string, n: number) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10);
}

/** Le lundi de la semaine d'un jour donné. */
function mondayOf(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay() + 6) % 7; // 0 = lundi
  return shiftDay(key, -dow);
}

/** La couleur d'un call dans le calendrier : confirmé, à confirmer, fait, no-show, annulé. */
function chipTone(call: CallView, now: number) {
  if (call.status === "cancelled") return ["bg-slate-50 text-slate-400 line-through dark:bg-slate-800/60", "bg-slate-300"] as const;
  if (call.status === "done") return ["bg-green-600 text-white", "bg-green-800"] as const;
  if (call.status === "no-show") return ["bg-rose-600 text-white", "bg-rose-800"] as const;
  if (needsOutcome(call, now)) return ["bg-violet-50 text-violet-900 dark:bg-violet-500/10 dark:text-violet-200", "bg-violet-500"] as const;
  if (isLive(call, now)) return ["bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200", "bg-green-600"] as const;
  if (needsConfirm(call, now)) return ["bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200", "bg-amber-500"] as const;
  if (call.confirmedAt) return ["bg-green-50 text-green-900 dark:bg-green-500/10 dark:text-green-200", "bg-green-500"] as const;
  return ["bg-sky-50 text-sky-900 dark:bg-sky-500/10 dark:text-sky-200", "bg-sky-500"] as const;
}

function CalendarView({ calls, now, tz, isAdmin, onOpen }: { calls: CallView[]; now: number; tz: string; isAdmin: boolean; onOpen: (id: string) => void }) {
  const today = dayKey(now, tz);
  const [week, setWeek] = useState(() => mondayOf(today));
  const [picked, setPicked] = useState(today);
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(week, i));
  const byDay = new Map<string, CallView[]>(days.map((key) => [key, []]));
  for (const call of calls) byDay.get(dayKey(call.startAt, tz))?.push(call);
  for (const list of byDay.values()) list.sort((a, b) => a.startAt.localeCompare(b.startAt));
  const day = days.includes(picked) ? picked : days[0];
  const label = (key: string, options: Intl.DateTimeFormatOptions) => fmt(`${key}T12:00:00Z`, "UTC", options);
  const move = (n: number) => {
    const next = shiftDay(week, 7 * n);
    setWeek(next);
    setPicked(next === mondayOf(today) ? today : next);
  };
  const total = days.reduce((sum, key) => sum + (byDay.get(key)?.filter((call) => call.status !== "cancelled").length ?? 0), 0);

  const chip = (call: CallView, wide?: boolean) => (
    <button
      key={call.id}
      type="button"
      onClick={() => onOpen(call.id)}
      className={cn("relative w-full overflow-hidden rounded-lg py-1.5 pl-3 pr-2 text-left", chipTone(call, now)[0], wide && "py-2 pl-4 pr-3")}
    >
      <span className={cn("absolute inset-y-0 left-0 w-1", chipTone(call, now)[1])} />
      <p className={cn("font-bold tabular-nums", wide ? "text-[14px]" : "text-[12px]")}>
        {fmt(call.startAt, tz, { hour: "2-digit", minute: "2-digit" })}
        {wide && (
          <span className="ml-2 font-medium opacity-70">
            · chez lui {fmt(call.startAt, call.prospectTz, { hour: "2-digit", minute: "2-digit" })} ({tzLabel(call.prospectTz)})
          </span>
        )}
      </p>
      <p className={cn("truncate font-semibold", wide ? "text-[14px]" : "text-[12px]")}>{call.name}</p>
      {!wide && (call.status === "done" || call.status === "no-show" || needsOutcome(call, now)) && (
        <p className="truncate text-[10px] font-bold uppercase opacity-90">{needsOutcome(call, now) ? "À statuer" : STATUS_LABEL[call.status]}</p>
      )}
      {wide && (
        <p className="truncate text-[11px] font-medium opacity-75">
          {needsOutcome(call, now) ? "À statuer : show up ou no show ?" : needsConfirm(call, now) ? "À confirmer" : call.status === "booked" ? (call.confirmedAt ? "Confirmé" : "Prévu") : STATUS_LABEL[call.status]}
          {call.lead?.place ? ` · ${call.lead.place}` : ""}
          {isAdmin ? ` · ${call.closerName || "sans closer"}` : ""}
        </p>
      )}
    </button>
  );

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => move(-1)} className="rounded-lg bg-slate-100 p-1.5 dark:bg-slate-800" aria-label="Semaine précédente">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => move(1)} className="rounded-lg bg-slate-100 p-1.5 dark:bg-slate-800" aria-label="Semaine suivante">
            <ChevronRight className="h-4 w-4" />
          </button>
          {week !== mondayOf(today) && (
            <button
              type="button"
              onClick={() => {
                setWeek(mondayOf(today));
                setPicked(today);
              }}
              className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[12px] font-semibold dark:bg-slate-800"
            >
              Aujourd&apos;hui
            </button>
          )}
        </div>
        <p className="text-[13px] font-bold">
          {label(days[0], { day: "numeric", month: "short" })} – {label(days[6], { day: "numeric", month: "short" })}
          <span className="ml-1.5 font-semibold text-slate-500">· {total} call{total > 1 ? "s" : ""}</span>
        </p>
      </div>

      {/* Téléphone : la semaine en bandeau, puis les calls du jour choisi */}
      <div className="sm:hidden">
        <div className="grid grid-cols-7 gap-1">
          {days.map((key, i) => {
            const count = byDay.get(key)?.filter((call) => call.status !== "cancelled").length ?? 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setPicked(key)}
                className={cn(
                  "flex flex-col items-center rounded-xl py-1.5 text-[11px] font-semibold ring-1",
                  key === day ? "bg-sky-600 text-white ring-sky-600" : "bg-white ring-slate-900/10 dark:bg-slate-900 dark:ring-white/10",
                  key === today && key !== day && "ring-2 ring-sky-500"
                )}
              >
                <span className="opacity-80">{WEEKDAYS[i]}</span>
                <span className="text-[16px] font-bold">{Number(key.slice(8))}</span>
                <span className={cn("mt-0.5 h-4 min-w-4 rounded-full px-1 text-[10px] leading-4", count ? (key === day ? "bg-white text-sky-700" : "bg-sky-600 text-white") : "opacity-0")}>
                  {count || 0}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mb-1.5 mt-3 text-[12px] font-bold text-slate-500">{dayTitle(day, now, tz)}</p>
        <div className="space-y-1.5">
          {(byDay.get(day) ?? []).length === 0 ? (
            <p className="rounded-xl bg-slate-50 py-5 text-center text-[13px] text-slate-500 dark:bg-slate-800/50">Aucun call ce jour-là.</p>
          ) : (
            (byDay.get(day) ?? []).map((call) => chip(call, true))
          )}
        </div>
      </div>

      {/* Ordinateur : la semaine en colonnes */}
      <div className="hidden grid-cols-7 gap-1.5 sm:grid">
        {days.map((key, i) => (
          <div key={key} className={cn("min-h-40 rounded-xl p-1.5 ring-1", key === today ? "bg-sky-50/70 ring-sky-300 dark:bg-sky-500/5 dark:ring-sky-500/40" : "ring-slate-900/[0.06] dark:ring-white/[0.06]")}>
            <p className={cn("mb-1.5 text-center text-[12px] font-bold", key === today ? "text-sky-700 dark:text-sky-300" : "text-slate-500")}>
              {WEEKDAYS[i]} <span className="text-[14px]">{Number(key.slice(8))}</span>
            </p>
            <div className="space-y-1">{(byDay.get(key) ?? []).map((call) => chip(call))}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-500">
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> À confirmer</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-green-500" /> Confirmé</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Prévu</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-violet-500" /> À statuer</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-green-600" /> Show up</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-rose-600" /> No show</span>
      </div>
    </div>
  );
}

function JoinButton({ call, big, compact }: { call: CallView; big?: boolean; compact?: boolean }) {
  const size = big ? "px-4 py-2.5 text-[13px]" : "px-3 py-1.5 text-[12px]";
  // Dans la liste, sur téléphone : l'icône seule, le nom du prospect garde la place.
  const text = compact ? "hidden sm:inline" : "";
  if (call.joinUrl) {
    return (
      <a href={call.joinUrl} target="_blank" rel="noreferrer" className={cn("inline-flex items-center gap-1.5 rounded-xl bg-green-600 font-semibold text-white hover:bg-green-700", size)}>
        <Video className="h-4 w-4" /> <span className={text}>Rejoindre</span>
      </a>
    );
  }
  return (
    <a href={`tel:+${digits(call.phone)}`} className={cn("inline-flex items-center gap-1.5 rounded-xl bg-sky-600 font-semibold text-white hover:bg-sky-700", size)}>
      <Phone className="h-4 w-4" /> <span className={text}>Appeler</span>
    </a>
  );
}

function ProspectSheet({
  call,
  now,
  tz,
  isAdmin,
  closers,
  onClose,
  onAct,
}: {
  call: CallView;
  now: number;
  tz: string;
  isAdmin: boolean;
  closers: CloserView[];
  onClose: () => void;
  onAct: (body: Record<string, unknown>, done?: string) => Promise<boolean>;
}) {
  const [note, setNote] = useState(call.closerNote);
  const [moving, setMoving] = useState(false);
  const lead = call.lead;
  const phone = digits(call.phone);
  const rows: Array<[string, string]> = [
    ["Heure du call", `${fmt(call.startAt, tz, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} (${tzLabel(tz)})`],
    ["Heure du prospect", `${fmt(call.startAt, call.prospectTz, { hour: "2-digit", minute: "2-digit" })} (${tzLabel(call.prospectTz)})`],
    ["Durée", `${call.durationMin} min`],
    ...(call.email || lead?.email ? [["E-mail", call.email || lead?.email || ""] as [string, string]] : []),
    ...(lead?.place ? [["Lieu", lead.place] as [string, string]] : []),
    ...(lead?.preferredContact ? [["Contact préféré", lead.preferredContact] as [string, string]] : []),
    ...(lead?.telegram ? [["Telegram", `@${lead.telegram.replace(/^@/, "")}`] as [string, string]] : []),
  ];
  const answers = allAnswers(call);
  const results = evaluateCriteria(answers);
  const verdict = overallVerdict(results);
  const usedLabels = new Set(CRITERIA.flatMap((criterion) => criterion.labels));
  const others = answers.filter((item) => !usedLabels.has(item.label));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={onClose}>
      <div className="h-full w-full max-w-md overflow-y-auto overscroll-contain bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] shadow-xl dark:bg-slate-900" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className={label}>Fiche prospect</p>
            <h2 className="text-[20px] font-bold">{call.name}</h2>
            {lead && (
              <span
                className={cn(
                  "mt-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold",
                  lead.eligibility === "qualified" ? "bg-green-100 text-green-700" : lead.eligibility === "disqualified" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"
                )}
              >
                {lead.eligibility === "qualified" ? "✅ Qualifié" : lead.eligibility === "disqualified" ? "❌ Non qualifié" : "⚠️ À vérifier"}
              </span>
            )}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          <JoinButton call={call} big />
          {phone && (
            <>
              <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2.5 text-[13px] font-semibold dark:bg-slate-800">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
              <a href={`tel:+${phone}`} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2.5 text-[13px] font-semibold dark:bg-slate-800">
                <Phone className="h-4 w-4" /> {call.phone}
              </a>
            </>
          )}
        </div>

        {call.status !== "cancelled" && Date.parse(call.startAt) <= now && (
          <div className={cn("mb-4 rounded-xl p-3", call.status === "done" ? "bg-green-50 dark:bg-green-500/10" : call.status === "no-show" ? "bg-rose-50 dark:bg-rose-500/10" : "bg-violet-50 dark:bg-violet-500/10")}>
            <p className="mb-2 text-[14px] font-bold">{call.status === "booked" ? "Le prospect est venu ?" : "Résultat du call"}</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["done", "✅ Show up", "bg-green-600 text-white"],
                  ["no-show", "❌ No show", "bg-rose-600 text-white"],
                ] as const
              ).map(([status, text, on]) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => void onAct({ action: "update-call", id: call.id, status: call.status === status ? "booked" : status }, call.status === status ? "Résultat retiré" : `${call.name} : ${STATUS_LABEL[status]}`)}
                  className={cn("rounded-xl py-3 text-[15px] font-bold ring-1 ring-slate-900/10 dark:ring-white/10", call.status === status ? on : "bg-white dark:bg-slate-900")}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}

        <dl className="mb-4 space-y-1.5 text-[13px]">
          {rows.map(([key, value]) => (
            <div key={key} className="flex gap-3">
              <dt className="w-32 shrink-0 text-slate-500">{key}</dt>
              <dd className="min-w-0 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mb-4">
          <div className="flex flex-wrap gap-2">
            {call.status !== "done" && (
              <button
                type="button"
                onClick={() => setMoving((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-[13px] font-semibold dark:bg-slate-800"
              >
                <CalendarClock className="h-4 w-4" /> {moving ? "Annuler" : "Changer l'heure"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Supprimer le call de ${call.name} ? Il disparaît de l'agenda.`))
                  void onAct({ action: "delete-call", id: call.id }, "Call supprimé").then((ok) => ok && onClose());
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-[13px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" /> Supprimer le call
            </button>
          </div>
          {moving && call.status !== "done" && (
              <div className="mt-3 rounded-xl p-3 ring-1 ring-slate-900/10 dark:ring-white/10">
                <BookForm
                  leadTz={call.prospectTz}
                  myTz={tz}
                  submitLabel="Enregistrer la nouvelle heure"
                  onBook={(startAt, prospectTz) =>
                    onAct({ action: "update-call", id: call.id, startAt, prospectTz }, "Nouvelle heure enregistrée").then((ok) => {
                      if (ok) setMoving(false);
                      return ok;
                    })
                  }
                />
              </div>
            )}
        </div>

        {call.status === "booked" && Date.parse(call.startAt) > now - 3_600_000 && (
          <div className={cn("mb-4 rounded-xl p-3", call.confirmedAt ? "bg-green-50 dark:bg-green-500/10" : "bg-amber-50 dark:bg-amber-500/10")}>
            <p className={cn(label, "mb-1")}>Confirmation du rendez-vous</p>
            {call.confirmedAt ? (
              <p className="text-[13px]">
                ✅ Confirmation envoyée le {fmt(call.confirmedAt, tz, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.{" "}
                <button type="button" onClick={() => void onAct({ action: "update-call", id: call.id, confirmed: false })} className="font-semibold text-slate-500 underline">
                  Annuler
                </button>
              </p>
            ) : (
              <>
                <p className="mb-2 text-[13px]">Envoie-lui le message de confirmation (déjà écrit, avec l&apos;heure chez lui et le lien du call).</p>
                <ConfirmButtons call={call} onAct={onAct} />
              </>
            )}
          </div>
        )}

        <div
          className={cn(
            "mb-4 rounded-xl p-3",
            verdict === "ko" ? "bg-rose-50 dark:bg-rose-500/10" : verdict === "check" ? "bg-amber-50 dark:bg-amber-500/10" : "bg-slate-50 dark:bg-slate-800/60"
          )}
        >
          <p className={cn(label, "mb-1")}>Critères IBOState</p>
          <p className="mb-2 text-[13px] font-bold">
            {verdict === "ko"
              ? "❌ Ne remplit pas les critères : ne pas valider le dossier."
              : verdict === "check"
                ? "⚠️ Des points à vérifier pendant le call."
                : "✅ Rien d'éliminatoire dans ses réponses : vérifie ce qui reste « à demander »."}
          </p>
          <ul className="space-y-1.5 text-[13px]">
            {results.map(({ criterion, state, value }) => {
              const look = CRITERION_ICON[state];
              const Icon = look.icon;
              return (
                <li key={criterion.key} className="flex gap-2">
                  <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", look.tone)} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{criterion.title}</p>
                    <p className="text-[11px] text-slate-500">
                      <b className={look.tone}>{look.text}</b>
                      {value ? ` · réponse : ${value}` : ""}
                      {state !== "ok" ? ` · ${criterion.rule}` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {others.length > 0 && (
          <div className="mb-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className={cn(label, "mb-1.5")}>Autres réponses</p>
            <ul className="space-y-1 text-[13px]">
              {others.map((item) => (
                <li key={item.label} className="flex justify-between gap-3">
                  <span className="text-slate-500">{item.label}</span>
                  <b className="text-right">{item.value}</b>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(call.notes || lead?.notes) && (
          <div className="mb-4 rounded-xl bg-amber-50 p-3 text-[13px] dark:bg-amber-500/10">
            <p className={cn(label, "mb-1")}>Notes</p>
            {call.notes || lead?.notes}
          </div>
        )}

        <div className="mb-4 space-y-3">
          <ScriptView script={CLOSING_SCRIPT} name={call.name} />
          <ContractCard />
        </div>

        <p className={cn(label, "mb-1.5")}>Résultat du call</p>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(Object.keys(STATUS_LABEL) as CallStatus[]).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => void onAct({ action: "update-call", id: call.id, status }, `Call : ${STATUS_LABEL[status]}`)}
              className={cn("rounded-lg px-3 py-1.5 text-[12px] font-semibold ring-1 ring-slate-900/10 dark:ring-white/10", call.status === status ? STATUS_TONE[status] : "bg-white dark:bg-slate-900")}
            >
              {call.status === status && <Check className="mr-1 inline h-3.5 w-3.5" />}
              {STATUS_LABEL[status]}
            </button>
          ))}
        </div>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={4}
          placeholder="Ta note sur le call (objections, suite, montant…)"
          className="mb-2 w-full rounded-lg bg-slate-50 p-3 text-[16px] outline-none sm:text-[13px] ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10"
        />
        <button
          type="button"
          disabled={note === call.closerNote}
          onClick={() => void onAct({ action: "update-call", id: call.id, closerNote: note }, "Note enregistrée")}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
        >
          Enregistrer la note
        </button>

        {isAdmin && (
          <div className="mt-6 space-y-2 border-t border-slate-100 pt-4 dark:border-white/10">
            <p className={label}>Admin</p>
            <select
              value={call.closerId ?? ""}
              onChange={(event) => void onAct({ action: "assign-call", id: call.id, closerId: event.target.value || null }, "Closer mis à jour")}
              className={field}
            >
              <option value="">Sans closer</option>
              {closers.map((closer) => (
                <option key={closer.id} value={closer.id}>
                  {closer.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500">
              Source : {call.source === "ibostate" ? `IBOState (réservé au nom de « ${call.host} »)` : "ajouté à la main"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ConfirmButtons({ call, onAct }: { call: CallView; onAct: (body: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const links = confirmLinks(call);
  const mark = () => void onAct({ action: "update-call", id: call.id, confirmed: true }, `Rendez-vous de ${call.name} confirmé`);
  if (!links) return <p className="text-[12px] text-rose-600">Pas de numéro pour ce prospect.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      <a href={links.whatsapp} target="_blank" rel="noreferrer" onClick={mark} className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-[13px] font-bold text-white">
        <MessageCircle className="h-4 w-4" /> WhatsApp
      </a>
      <a href={links.sms} onClick={mark} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-[13px] font-bold text-white dark:bg-white dark:text-slate-900">
        <MessageSquare className="h-4 w-4" /> SMS
      </a>
      <button type="button" onClick={mark} className="rounded-xl bg-slate-100 px-3 py-2 text-[12px] font-semibold dark:bg-slate-800">
        Déjà confirmé
      </button>
    </div>
  );
}

function ConfirmModal({
  calls,
  tz,
  onAct,
  onClose,
}: {
  calls: CallView[];
  tz: string;
  onAct: (body: Record<string, unknown>, done?: string) => Promise<boolean>;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center" onClick={onClose}>
      <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl dark:bg-slate-900" onClick={(event) => event.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[18px] font-bold">
            <BellRing className="h-5 w-5 text-amber-500" /> {calls.length > 1 ? `${calls.length} rendez-vous à confirmer` : "Rendez-vous à confirmer"}
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-4 text-[13px] text-slate-500">Un clic ouvre WhatsApp (ou tes SMS) avec le message déjà écrit : l&apos;heure chez le prospect et le lien du call. Tu n&apos;as plus qu&apos;à envoyer.</p>
        <div className="space-y-3">
          {calls.map((call) => (
            <div key={call.id} className="rounded-xl p-3 ring-1 ring-slate-900/[0.08] dark:ring-white/10">
              <p className="text-[15px] font-bold">{call.name}</p>
              <p className="mb-2 text-[12px] text-slate-500">
                {fmt(call.startAt, tz, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} ({tzLabel(tz)}) · chez lui {fmt(call.startAt, call.prospectTz, { hour: "2-digit", minute: "2-digit" })} ({tzLabel(call.prospectTz)})
              </p>
              <ConfirmButtons call={call} onAct={onAct} />
            </div>
          ))}
        </div>
        <button type="button" onClick={onClose} className="mt-4 w-full rounded-xl bg-slate-100 py-2.5 text-[13px] font-semibold dark:bg-slate-800">
          Plus tard
        </button>
      </div>
    </div>
  );
}

function CriteriaCard({ open }: { open?: boolean }) {
  return (
    <details className={cn(card, "group")} open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-bold">
        <span className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4" /> Critères de sélection IBOState
        </span>
        <span className="text-[12px] font-semibold text-slate-500 group-open:hidden">Voir</span>
        <span className="hidden text-[12px] font-semibold text-slate-500 group-open:inline">Masquer</span>
      </summary>
      <p className="mt-2 text-[12px] text-slate-500">
        À connaître par cœur : un seul critère non tenu = prospect non sélectionné (sauf les dettes fiscales, à noter seulement). Chaque fiche prospect les coche d&apos;après ses réponses ; ce qui reste « à demander », tu le vérifies pendant le call.
      </p>
      <ul className="mt-3 space-y-2 text-[13px]">
        {CRITERIA.map((criterion) => (
          <li key={criterion.key} className="flex gap-2">
            {criterion.soft ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> : <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />}
            <div>
              <p className="font-semibold">{criterion.title}</p>
              <p className="text-[12px] text-slate-500">{criterion.rule}</p>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

const US_STATES = usStates();

function AdminPanel({ data, onAct }: { data: CloserPayload; onAct: (body: Record<string, unknown>, done?: string) => Promise<boolean> }) {
  const [form, setForm] = useState({ name: "", identifier: "", timezone: "Europe/Paris", aliases: "" });
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [meets, setMeets] = useState<Record<string, string>>({});
  const [call, setCall] = useState({ name: "", phone: "", state: "", round: 0 });
  const [tz] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);

  const copy = (text: string, what: string) => void navigator.clipboard.writeText(text).then(() => toast.success(`${what} copié`));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={card}>
        <h2 className="mb-1 text-[15px] font-bold">Closers</h2>
        <p className="mb-3 text-[12px] text-slate-500">
          Pas de mot de passe : chaque closer se connecte avec son lien personnel. « Nouveau lien » rend l&apos;ancien inutilisable ; « Couper » retire l&apos;accès tout de suite.
        </p>
        <div className="mb-4 space-y-2">
          {data.closers.length === 0 && <p className="text-[13px] text-slate-500">Aucun closer pour l&apos;instant.</p>}
          {data.closers.map((closer) => (
            <div key={closer.id} className={cn("rounded-xl p-3 ring-1 ring-slate-900/[0.06] dark:ring-white/[0.06]", !closer.active && "opacity-60")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[14px] font-bold">
                    {closer.name} <span className="font-normal text-slate-500">@{closer.identifier}</span>
                  </p>
                  <p className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                    <select
                      value={closer.timezone}
                      onChange={(event) =>
                        void onAct(
                          { action: "save-closer", id: closer.id, name: closer.name, identifier: closer.identifier, timezone: event.target.value, aliases: closer.aliases },
                          `Fuseau de ${closer.name} : ${tzLabel(event.target.value)}`
                        )
                      }
                      className="rounded bg-slate-100 px-1 py-0.5 text-[11px] dark:bg-slate-800"
                      aria-label={`Fuseau de ${closer.name}`}
                    >
                      {[...new Set([closer.timezone, ...TIMEZONES])].map((zone) => (
                        <option key={zone} value={zone}>
                          {zone.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                    · calls au nom de : {closer.aliases.length ? closer.aliases.join(", ") : closer.name} · mot de passe : {closer.hasPassword ? "oui" : "non"}
                    {!closer.active && " · accès coupé"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button type="button" onClick={() => copy(closer.accessUrl, "Lien d'accès")} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-slate-900">
                    <Copy className="h-3 w-3" /> Lien d&apos;accès
                  </button>
                  <button type="button" onClick={() => void onAct({ action: "regenerate-link", id: closer.id }, "Nouveau lien créé : l'ancien ne marche plus")} className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold dark:bg-slate-800">
                    Nouveau lien
                  </button>
                  <button type="button" onClick={() => void onAct({ action: "toggle-closer", id: closer.id, active: !closer.active }, closer.active ? "Accès coupé" : "Accès rétabli")} className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold dark:bg-slate-800">
                    {closer.active ? "Couper" : "Rétablir"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Retirer ${closer.name} ? Ses calls passent « sans closer ».`)) void onAct({ action: "remove-closer", id: closer.id }, "Closer retiré");
                    }}
                    className="rounded-lg px-1.5 py-1 text-rose-600"
                    aria-label="Retirer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-2 flex gap-1.5">
                <input
                  value={passwords[closer.id] ?? ""}
                  onChange={(e) => setPasswords({ ...passwords, [closer.id]: e.target.value })}
                  placeholder={closer.hasPassword ? "Nouveau mot de passe" : "Mot de passe simple (ex. nicole123)"}
                  className={cn(field, "h-8 text-[12px]")}
                  autoCapitalize="none"
                  autoComplete="off"
                />
                <button
                  type="button"
                  disabled={(passwords[closer.id] ?? "").trim().length < 4}
                  onClick={() =>
                    void onAct({ action: "set-password", id: closer.id, password: passwords[closer.id] }, `Mot de passe de ${closer.name} enregistré`).then((ok) => {
                      if (ok) setPasswords({ ...passwords, [closer.id]: "" });
                    })
                  }
                  className="shrink-0 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
                >
                  Enregistrer
                </button>
              </div>
              <div className="mt-1.5 flex gap-1.5">
                <input
                  value={meets[closer.id] ?? closer.meetUrl ?? ""}
                  onChange={(e) => setMeets({ ...meets, [closer.id]: e.target.value })}
                  placeholder="Son lien Meet (https://meet.google.com/…)"
                  className={cn(field, "h-8 text-[12px]")}
                  autoCapitalize="none"
                  autoComplete="off"
                />
                <button
                  type="button"
                  disabled={meets[closer.id] === undefined || meets[closer.id] === (closer.meetUrl ?? "")}
                  onClick={() =>
                    void onAct(
                      { action: "save-closer", id: closer.id, name: closer.name, identifier: closer.identifier, timezone: closer.timezone, aliases: closer.aliases, meetUrl: meets[closer.id] },
                      `Lien Meet de ${closer.name} enregistré`
                    )
                  }
                  className="shrink-0 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className={cn(label, "mb-1.5")}>Ajouter un closer</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Prénom (ex. Noura)" className={field} />
          <input value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} placeholder="Identifiant (ex. noura)" className={field} />
          <select value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className={field}>
            {TIMEZONES.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <input value={form.aliases} onChange={(e) => setForm({ ...form, aliases: e.target.value })} placeholder="Calls au nom de (ex. Kelly)" className={field} />
        </div>
        <button
          type="button"
          onClick={() =>
            void onAct({ action: "save-closer", ...form, aliases: form.aliases }, `${form.name} ajouté : copie son lien d'accès`).then((ok) => {
              if (ok) setForm({ name: "", identifier: "", timezone: form.timezone, aliases: "" });
            })
          }
          className="mt-2 inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-[12px] font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Ajouter
        </button>
      </div>

      <div className="space-y-4">
        <div className={card}>
          <h2 className="mb-1 text-[15px] font-bold">Réception IBOState</h2>
          <p className="text-[13px]">
            {data.ingestReady ? (
              <span className="text-green-700 dark:text-green-400">Branchée : chaque call réservé sur ibostate.com/book arrive ici, en même temps que sur Telegram.</span>
            ) : (
              <span className="text-amber-700">Pas encore branchée (clé de réception absente sur le serveur).</span>
            )}
          </p>
          <p className="mt-1 text-[12px] text-slate-500">
            Un call va au closer dont le champ « Calls au nom de » contient le nom d&apos;hôte reçu (IBOState réserve au nom de Kelly). Derniers leads reçus : {data.leads.length}.
          </p>
        </div>

        <div className={card}>
          <h2 className="mb-1 text-[15px] font-bold">Ajouter un call à la main</h2>
          <p className="mb-3 text-[12px] text-slate-500">
            Le call va à {data.closers.find((closer) => closer.active)?.name ?? "ton closer"}, avec le lien Meet habituel (le même pour tous).
          </p>
          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            <input value={call.name} onChange={(e) => setCall({ ...call, name: e.target.value })} placeholder="Nom complet" className={field} />
            <input value={call.phone} onChange={(e) => setCall({ ...call, phone: e.target.value })} placeholder="Téléphone (+1…)" inputMode="tel" className={field} />
            <select value={call.state} onChange={(e) => setCall({ ...call, state: e.target.value })} className={cn(field, "sm:col-span-2")}>
              <option value="">État du lead…</option>
              {US_STATES.map(([name, zone]) => (
                <option key={name} value={name}>
                  {name} · {zoneLabel(zone)}
                </option>
              ))}
            </select>
          </div>
          <BookForm
            key={`${call.state}-${call.round}`}
            leadTz={US_STATES.find(([name]) => name === call.state)?.[1] ?? "America/New_York"}
            myTz={tz}
            unsure={!call.state}
            submitLabel="Ajouter le call"
            onBook={(startAt, prospectTz) => {
              if (!call.name.trim()) {
                toast.error("Le nom du prospect est requis");
                return Promise.resolve(false);
              }
              return onAct({ action: "add-call", call: { name: call.name, phone: call.phone, startAt, prospectTz, durationMin: 15 } }, `Call de ${call.name} ajouté`).then((ok) => {
                if (ok) setCall({ name: "", phone: "", state: "", round: call.round + 1 });
                return ok;
              });
            }}
          />
        </div>

        {data.leads.length > 0 && (
          <div className={card}>
            <h2 className="mb-2 text-[15px] font-bold">Derniers leads</h2>
            <ul className="space-y-1 text-[12px]">
              {data.leads.slice(0, 8).map((lead) => (
                <li key={lead.id} className="flex justify-between gap-2">
                  <span className="truncate font-medium">{lead.name || lead.email}</span>
                  <span className="shrink-0 text-slate-500">
                    {lead.place || "—"} · {fmt(lead.receivedAt, Intl.DateTimeFormat().resolvedOptions().timeZone, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </li>
              ))}
            </ul>
            <a href="https://t.me/ibostate_leads_bot" target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-sky-600">
              <ExternalLink className="h-3.5 w-3.5" /> Bot Telegram
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
