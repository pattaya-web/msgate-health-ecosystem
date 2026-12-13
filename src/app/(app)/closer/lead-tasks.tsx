"use client";

import { useEffect, useState } from "react";
import { BookOpenText, CalendarPlus, CircleCheck, Copy, FileText, Mail, Phone, Search, Share2, Target, X } from "lucide-react";
import { toast } from "sonner";
import type { LeadView } from "@/app/api/closer/route";
import { creditOf, followUpText, zoneLabel } from "@/lib/closer/leads";
import { OBJECTIONS } from "@/lib/closer/resources";
import { CALL_GOAL, CLOSING_SCRIPT, CONTRACT_FILE, RELAUNCH_SCRIPT, SETTING_SCRIPT, fillScript, type CallScript } from "@/lib/closer/scripts";
import { cn } from "@/lib/utils";
import { BookingLinkInline } from "./booking-link";
import {
  CallChecklist,
  CopyMeetLink,
  PhoneCopy,
  copyText,
  usPhone,
  NextStepCard,
  OutcomeButtons,
  StatusPicker,
  StatusPill,
  ago,
  candidateAction,
  candidateStatus,
  type Candidate,
} from "./workflow-ui";

/**
 * Les onglets Leads, Contrat et Ressources du closer : la liste des leads à
 * appeler (case « appelé »), la fiche d'un lead (appel, message de relance,
 * 2e rendez-vous), les scripts, le contrat et les objections.
 */

const card = "rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]";
const field = "h-11 w-full rounded-xl bg-slate-50 px-3 text-[15px] outline-none ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10";

type Act = (body: Record<string, unknown>, done?: string) => Promise<boolean>;

function fmt(iso: string | number, tz: string, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: tz, ...options }).format(new Date(iso));
  } catch {
    return "—";
  }
}

function hourIn(now: number, tz: string) {
  return Number(fmt(now, tz, { hour: "2-digit", hourCycle: "h23" }).replace(/\D/g, "")) || 0;
}

/** « 2026-11-24T18:00 » lu à l'heure du fuseau donné (celui du closer), en millisecondes UTC. */
function zonedToUtc(local: string, tz: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!m) return NaN;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const offset = (at: number) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(at));
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - at;
  };
  try {
    const first = wall - offset(wall);
    return wall - offset(first);
  } catch {
    return new Date(local).getTime();
  }
}

const city = (tz: string) => zoneLabel(tz);
const state = (place: string) => place.split(",").pop()?.trim() || place;
const digits = (phone: string) => phone.replace(/\D/g, "");

/** Le numéro lisible, toujours avec l'indicatif US : +1 (305) 555-0102. */
function prettyPhone(phone: string) {
  return usPhone(phone).display || phone;
}

function copy(text: string, what: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success(`${what} copié`))
    .catch(() => toast.error("Copie impossible : sélectionne le texte à la main"));
}

/* ---------- Tâches du jour (onglet Agenda) ---------- */

export function TasksCard({ toCall, toConfirm, todayCalls, onLeads, onConfirm }: { toCall: number; toConfirm: number; todayCalls: number; onLeads: () => void; onConfirm: () => void }) {
  const tasks = [
    { text: "Leads à traiter", count: toCall, onClick: onLeads },
    { text: "Rendez-vous à confirmer", count: toConfirm, onClick: onConfirm },
    { text: "Calls aujourd'hui", count: todayCalls },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {tasks.map((task) => (
        <button
          key={task.text}
          type="button"
          onClick={task.onClick}
          disabled={!task.onClick}
          className={cn(card, "p-3 text-left disabled:cursor-default", task.count > 0 && task.onClick && "ring-amber-300 dark:ring-amber-500/40")}
        >
          <p className={cn("text-[24px] font-bold leading-none", task.count === 0 ? "text-green-600" : "text-slate-900 dark:text-white")}>{task.count === 0 ? "✓" : task.count}</p>
          <p className="mt-1 text-[12px] font-medium leading-tight text-slate-500">{task.text}</p>
        </button>
      ))}
    </div>
  );
}

/* ---------- Onglet Leads ---------- */

/** Le jour (AAAA-MM-JJ) d'un instant, à l'heure du closer. */
function dayOf(iso: string | number, tz: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  } catch {
    return new Date(iso).toISOString().slice(0, 10);
  }
}

function dayHeading(key: string, now: number, tz: string) {
  const date = fmt(`${key}T12:00:00Z`, "UTC", { weekday: "long", day: "numeric", month: "long" });
  if (key === dayOf(now, tz)) return `Aujourd'hui · ${date}`;
  if (key === dayOf(now - 86_400_000, tz)) return `Hier · ${date}`;
  return date.charAt(0).toUpperCase() + date.slice(1);
}

/** Le candidat vu par le parcours (statut, prochaine action). */
export function leadCandidate(lead: LeadView): Candidate {
  return {
    leadId: lead.id,
    name: lead.name || lead.email || lead.phone,
    phone: lead.phone,
    tz: lead.tz,
    callStatus: lead.callStatus,
    followUpAt: lead.followUpAt,
    lastContactAt: lead.lastContactAt ?? lead.lastCallAt,
    checklist: lead.checklist,
    meeting: lead.meeting,
  };
}

/** Les leads qui ont une action à faire maintenant (compteur de l'agenda). */
export function leadsToHandle(leads: LeadView[], now: number) {
  return leads.filter((lead) => lead.reason && candidateAction(leadCandidate(lead), now).urgent).length;
}

type Filter = "new" | "today" | "booked" | "follow" | "qualified";
const FILTERS: Array<{ key: Filter; text: string }> = [
  { key: "new", text: "New Leads" },
  { key: "today", text: "Calls Today" },
  { key: "booked", text: "Meetings Booked" },
  { key: "follow", text: "Follow-ups" },
  { key: "qualified", text: "Qualified Leads" },
];

type Kind = "qualified" | "all" | "disqualified";
const KINDS: Array<{ key: Kind; text: string }> = [
  { key: "qualified", text: "Leads qualifiés" },
  { key: "all", text: "Tous les leads" },
  { key: "disqualified", text: "Leads disqualifiés" },
];

function matches(filter: Filter, lead: LeadView, now: number, tz: string) {
  const candidate = leadCandidate(lead);
  const status = candidateStatus(candidate);
  if (filter === "new") return status === "new";
  if (filter === "today") return Boolean(lead.meeting && lead.meeting.status !== "cancelled" && dayOf(lead.meeting.startAt, tz) === dayOf(now, tz));
  if (filter === "booked") return status === "meeting-booked" || status === "confirmed";
  if (filter === "follow") return ["follow-up", "reschedule"].includes(candidateAction(candidate, now).key);
  return status === "qualified-ready" || status === "group-requested" || status === "onboarding";
}

export function LeadsCard({
  leads,
  now,
  tz,
  onOpen,
  onAct,
  showOwner,
  showKinds,
}: {
  leads: LeadView[];
  now: number;
  /** Fuseau du closer : les jours sont comptés à son heure (Dubaï pour Kelly). */
  tz: string;
  onOpen: (id: string) => void;
  onAct: Act;
  showOwner?: (lead: LeadView) => string;
  /** Admin : onglets Qualifiés / Tous / Disqualifiés et rapport du jour (tous les leads du formulaire). */
  showKinds?: boolean;
}) {
  const [filter, setFilter] = useState<Filter | null>(null);
  const [kind, setKind] = useState<Kind>("qualified");
  const sorted = [...leads].sort((a, b) => (b.receivedAt ?? "").localeCompare(a.receivedAt ?? ""));
  // Rangés par jour de réception (à l'heure du closer), le plus récent en haut.
  const all = sorted.filter((lead) => lead.reason);
  const pool = !showKinds || kind === "qualified" ? all : kind === "all" ? sorted : sorted.filter((lead) => lead.eligibility === "disqualified");
  const workflow = !showKinds || kind === "qualified";
  const list = workflow && filter ? all.filter((lead) => matches(filter, lead, now, tz)) : pool;
  const urgent = (lead: LeadView) => candidateAction(leadCandidate(lead), now).urgent;
  const left = all.filter(urgent).length;
  const days: Array<{ key: string; items: LeadView[] }> = [];
  for (const lead of list) {
    const key = lead.receivedAt ? dayOf(lead.receivedAt, tz) : "inconnu";
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(lead);
    else days.push({ key, items: [lead] });
  }

  return (
    <div className="space-y-4">
    {showKinds && <LeadsReport leads={sorted} now={now} tz={tz} onAct={onAct} />}
    <div className={card}>
      {showKinds && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {KINDS.map((item) => {
            const count = item.key === "qualified" ? all.length : item.key === "all" ? sorted.length : sorted.filter((lead) => lead.eligibility === "disqualified").length;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setKind(item.key);
                  setFilter(null);
                }}
                className={cn("rounded-lg px-3 py-1.5 text-[13px] font-semibold", kind === item.key ? "bg-sky-600 text-white" : "bg-slate-100 dark:bg-slate-800")}
              >
                {item.text} <span className="opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      )}
      {workflow && (
      <div className="mb-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        {FILTERS.map((item) => {
          const count = all.filter((lead) => matches(item.key, lead, now, tz)).length;
          const on = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(on ? null : item.key)}
              className={cn("rounded-xl px-2 py-2 text-left ring-1", on ? "bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900" : "bg-slate-50 ring-slate-900/[0.06] dark:bg-slate-800/60 dark:ring-white/[0.06]")}
            >
              <p className="text-[20px] font-bold leading-none">{count}</p>
              <p className={cn("mt-1 text-[11px] font-semibold leading-tight", on ? "opacity-80" : "text-slate-500")}>{item.text}</p>
            </button>
          );
        })}
      </div>
      )}
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-bold">
          <Phone className="h-4 w-4" /> {filter && workflow ? FILTERS.find((item) => item.key === filter)?.text : showKinds ? KINDS.find((item) => item.key === kind)?.text : "Leads"}
        </h2>
        {!workflow ? (
          <span className="text-[13px] font-semibold text-slate-500">{pool.length} lead{pool.length > 1 ? "s" : ""}</span>
        ) : filter ? (
          <button type="button" onClick={() => setFilter(null)} className="text-[13px] font-semibold text-sky-700 dark:text-sky-300">
            Tout voir
          </button>
        ) : (
          <span className="text-[13px] font-semibold text-slate-500">{left} à traiter</span>
        )}
      </div>
      <p className="mb-3 text-[13px] text-slate-500">
        {workflow
          ? "Chaque lead a une seule prochaine action (le bouton de couleur). Le bouton vert ouvre WhatsApp."
          : kind === "all"
            ? "Tous les formulaires remplis sur IBOState, qualifiés ou non (les mêmes que dans le groupe Telegram Leads IBO)."
            : "Les leads que le formulaire a écartés. Ils ne sont pas à appeler."}
      </p>
      {list.length === 0 ? (
        <p className="py-6 text-center text-[14px] text-slate-500">{filter ? "Aucun lead ici." : "Aucun lead pour l'instant. Les nouveaux arrivent ici tout seuls."}</p>
      ) : (
        <div className="space-y-3">
          {days.map((day) => {
            const todo = workflow ? day.items.filter(urgent).length : 0;
            const qualifiedCount = day.items.filter((lead) => lead.eligibility === "qualified").length;
            return (
              <details key={day.key} open={Boolean(filter) || todo > 0 || day.key === dayOf(now, tz)} className="group">
                <summary className="mb-1.5 flex cursor-pointer list-none items-center justify-between gap-2 text-[13px] font-bold">
                  <span className="text-[14px] text-sky-700 dark:text-sky-300">{day.key === "inconnu" ? "Date inconnue" : dayHeading(day.key, now, tz)}</span>
                  <span className="flex items-center gap-2 font-semibold">
                    {workflow ? (
                      <span className={todo > 0 ? "text-sky-700 dark:text-sky-300" : "text-green-700 dark:text-green-400"}>{todo > 0 ? `${todo} à traiter` : "Rien à faire"}</span>
                    ) : kind === "all" ? (
                      <span className="text-green-700 dark:text-green-400">{qualifiedCount} qualifié{qualifiedCount > 1 ? "s" : ""}</span>
                    ) : null}
                    <span className="text-slate-400">· {day.items.length}</span>
                    <span className="text-slate-400 group-open:rotate-180">▾</span>
                  </span>
                </summary>
                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-900/[0.06] dark:divide-white/5 dark:ring-white/[0.06]">
                  {day.items.map((lead) =>
                    workflow ? (
                      <LeadRow key={lead.id} lead={lead} now={now} tz={tz} onOpen={onOpen} owner={showOwner?.(lead)} />
                    ) : (
                      <PlainLeadRow key={lead.id} lead={lead} tz={tz} onOpen={onOpen} />
                    ),
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
    </div>
  );
}

const ELIGIBILITY: Record<string, { text: string; tone: string }> = {
  qualified: { text: "Qualifié", tone: "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400" },
  disqualified: { text: "Disqualifié", tone: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300" },
  review: { text: "À vérifier", tone: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300" },
};

/** Une ligne simple (onglets Tous / Disqualifiés) : qui, qualifié ou non, d'où, quand. */
function PlainLeadRow({ lead, tz, onOpen }: { lead: LeadView; tz: string; onOpen: (id: string) => void }) {
  const tag = ELIGIBILITY[lead.eligibility] ?? ELIGIBILITY.review;
  const info = [lead.receivedAt ? `reçu à ${fmt(lead.receivedAt, tz, { hour: "2-digit", minute: "2-digit" })}` : "", state(lead.place) || "—", creditOf(lead) || "crédit —", lead.phone ? prettyPhone(lead.phone) : ""].filter(Boolean);
  return (
    <button type="button" onClick={() => onOpen(lead.id)} className="block w-full px-3 py-2.5 text-left">
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[15px] font-semibold">
        <span className="min-w-0 break-words">{lead.name || lead.email || lead.phone}</span>
        <span className={cn("shrink-0 rounded-full px-2 py-px text-[10.5px] font-bold", tag.tone)}>{tag.text}</span>
      </p>
      <p className="text-[12px] text-slate-500">{info.join(" · ")}</p>
    </button>
  );
}

/** Le rapport du jour, en haut des leads de l'admin : combien de leads, combien de qualifiés, et les 7 derniers jours. */
function LeadsReport({ leads, now, tz, onAct }: { leads: LeadView[]; now: number; tz: string; onAct: Act }) {
  const [sending, setSending] = useState(false);
  const byDay = new Map<string, { total: number; qualified: number; disqualified: number; review: number }>();
  for (const lead of leads) {
    if (!lead.receivedAt) continue;
    const key = dayOf(lead.receivedAt, tz);
    const entry = byDay.get(key) ?? { total: 0, qualified: 0, disqualified: 0, review: 0 };
    entry.total += 1;
    if (lead.eligibility === "qualified") entry.qualified += 1;
    else if (lead.eligibility === "disqualified") entry.disqualified += 1;
    else entry.review += 1;
    byDay.set(key, entry);
  }
  const empty = { total: 0, qualified: 0, disqualified: 0, review: 0 };
  const today = byDay.get(dayOf(now, tz)) ?? empty;
  const rate = (entry: typeof empty) => (entry.total ? Math.round((entry.qualified / entry.total) * 100) : 0);
  const week = Array.from({ length: 7 }, (_, index) => {
    const key = dayOf(now - index * 86_400_000, tz);
    return { key, ...(byDay.get(key) ?? empty) };
  });
  const weekTotal = week.reduce((sum, day) => sum + day.total, 0);
  const weekQualified = week.reduce((sum, day) => sum + day.qualified, 0);
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-slate-500">Rapport du jour · {dayHeading(dayOf(now, tz), now, tz)}</p>
        <button
          type="button"
          disabled={sending}
          onClick={async () => {
            setSending(true);
            await onAct({ action: "send-leads-report" }, "Bilan envoyé dans le groupe Leads IBO");
            setSending(false);
          }}
          className="rounded-lg bg-slate-100 px-2.5 py-1 text-[12px] font-semibold disabled:opacity-50 dark:bg-slate-800"
          title="Sinon il part tout seul à 23 h (heure de Dubaï)"
        >
          {sending ? "Envoi…" : "Envoyer sur Telegram"}
        </button>
      </div>
      <p className="mt-1 text-[22px] font-bold leading-snug">
        {today.total === 0 ? (
          "Aucun lead aujourd'hui pour l'instant."
        ) : (
          <>
            Aujourd&apos;hui, {today.total} lead{today.total > 1 ? "s" : ""}. Sur les {today.total}, <span className="text-green-700 dark:text-green-400">{today.qualified} qualifié{today.qualified > 1 ? "s" : ""}</span>
            <span className="text-slate-400"> ({rate(today)} %)</span>
          </>
        )}
      </p>
      {today.total > 0 && (
        <p className="mt-0.5 text-[13px] text-slate-500">
          {today.disqualified} disqualifié{today.disqualified > 1 ? "s" : ""}
          {today.review ? ` · ${today.review} à vérifier` : ""}
        </p>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[320px] text-[12px] sm:text-[12.5px]">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-1 pr-2 font-semibold">7 derniers jours</th>
              <th className="px-2 py-1 text-right font-semibold">Leads</th>
              <th className="px-2 py-1 text-right font-semibold">Qualifiés</th>
              <th className="px-1.5 py-1 text-right font-semibold sm:px-2">Disqualifiés</th>
              <th className="py-1 pl-2 text-right font-semibold">Taux</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {week.map((day) => (
              <tr key={day.key} className="border-t border-slate-100 dark:border-white/5">
                <td className="py-1 pr-2">{fmt(`${day.key}T12:00:00Z`, "UTC", { weekday: "short", day: "numeric", month: "short" })}</td>
                <td className="px-2 py-1 text-right font-semibold">{day.total}</td>
                <td className="px-2 py-1 text-right text-green-700 dark:text-green-400">{day.qualified}</td>
                <td className="px-2 py-1 text-right text-slate-500">{day.disqualified}</td>
                <td className="py-1 pl-2 text-right text-slate-500">{day.total ? `${rate(day)} %` : "—"}</td>
              </tr>
            ))}
            <tr className="border-t border-slate-200 font-bold dark:border-white/10">
              <td className="py-1 pr-2">Total</td>
              <td className="px-2 py-1 text-right">{weekTotal}</td>
              <td className="px-2 py-1 text-right text-green-700 dark:text-green-400">{weekQualified}</td>
              <td className="px-2 py-1 text-right text-slate-500">{week.reduce((sum, day) => sum + day.disqualified, 0)}</td>
              <td className="py-1 pl-2 text-right text-slate-500">{weekTotal ? `${Math.round((weekQualified / weekTotal) * 100)} %` : "—"}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LeadRow({ lead, now, tz, onOpen, owner }: { lead: LeadView; now: number; tz: string; onOpen: (id: string) => void; owner?: string }) {
  const candidate = leadCandidate(lead);
  const status = candidateStatus(candidate);
  const action = candidateAction(candidate, now);
  const hour = hourIn(now, lead.tz);
  const late = hour < 9 || hour >= 21;
  const meeting = lead.meeting;
  const info = [
    state(lead.place) || "—",
    `${fmt(now, lead.tz, { hour: "2-digit", minute: "2-digit" })} chez lui${late ? " 🌙" : ""}`,
    creditOf(lead) || "crédit —",
    lead.phone ? prettyPhone(lead.phone) : "",
  ].filter(Boolean);
  return (
    <div className="flex items-start gap-2 px-3 py-2.5">
      <button type="button" onClick={() => onOpen(lead.id)} className="min-w-0 flex-1 text-left">
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[15px] font-semibold">
          <span className="min-w-0 break-words">{lead.name || lead.email || lead.phone}</span>
          <StatusPill status={status} />
          {meeting?.source === "ibostate" && meeting.status === "booked" && (
            <span className="shrink-0 rounded-full bg-violet-50 px-1.5 py-px text-[10px] font-bold text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">A réservé seul</span>
          )}
        </p>
        {meeting && meeting.status !== "cancelled" && (
          <p className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">
            Meet {fmt(meeting.startAt, tz, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            <span className="font-normal text-slate-500"> · {fmt(meeting.startAt, lead.tz, { hour: "2-digit", minute: "2-digit" })} chez lui</span>
          </p>
        )}
        <p className="text-[12px] text-slate-500">{info.join(" · ")}</p>
        <p className="text-[12px] text-slate-500">
          Dernier contact : {ago(candidate.lastContactAt, now)}
          {owner ? ` · ${owner}` : ""}
        </p>
        <span className={cn("mt-1.5 inline-block rounded-lg px-2.5 py-1 text-[12.5px] font-bold", action.tone)}>{action.label}</span>
      </button>
      {lead.phone && (
        <button
          type="button"
          onClick={() => copyText(usPhone(lead.phone).copy, "Numéro")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800"
          aria-label={`Copier le numéro de ${lead.name}`}
          title="Copier le numéro"
        >
          <Copy className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

/* ---------- Fiche du lead ---------- */

export function LeadSheet({ lead, now, tz, isAdmin, onClose, onAct }: { lead: LeadView; now: number; tz: string; isAdmin?: boolean; onClose: () => void; onAct: Act }) {
  const [note, setNote] = useState(lead.callNote ?? "");
  const [moving, setMoving] = useState(false);
  const phone = digits(lead.phone);
  const candidate = leadCandidate(lead);
  const meeting = lead.meeting;
  const started = Boolean(meeting && meeting.status !== "cancelled" && Date.parse(meeting.startAt) <= now + 10 * 60_000);
  const step = "mb-2 text-[14px] font-bold";
  const toBooking = () => {
    if (lead.callId) setMoving(true);
    document.getElementById("lead-booking")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={onClose}>
      <div
        className="h-full w-full max-w-md overflow-y-auto overscroll-contain bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] shadow-xl dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-[22px] font-bold">{lead.name || lead.email || lead.phone}</h2>
            <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-slate-500">
              <StatusPill status={candidateStatus(candidate)} />
              Il est {fmt(now, lead.tz, { hour: "2-digit", minute: "2-digit" })} chez lui · dernier contact {ago(candidate.lastContactAt, now)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fermer">
            <X className="h-6 w-6" />
          </button>
        </div>

        <NextStepCard candidate={candidate} now={now} isAdmin={isAdmin} onAct={onAct} onBook={toBooking} />

        <div className="mb-4 grid grid-cols-2 gap-2">
          {phone ? (
            <>
              <PhoneCopy phone={lead.phone} className="col-span-2 py-3 text-[16px]" />
            </>
          ) : (
            <p className="col-span-2 text-[14px] text-rose-600">Pas de numéro pour ce lead.</p>
          )}
          {meeting && meeting.status === "booked" ? (
            <CopyMeetLink meeting={meeting} />
          ) : lead.email ? (
            <a
              href={`mailto:${lead.email}?subject=${encodeURIComponent("IBO Partnership Program")}&body=${encodeURIComponent(followUpText(lead.name))}`}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-[13px] font-bold dark:bg-slate-800"
            >
              <Mail className="h-4 w-4" /> Mail
            </a>
          ) : null}
        </div>

        <div id="lead-booking">
          <p className={cn(step, "flex items-center gap-1.5")}>
            <CalendarPlus className="h-4 w-4" /> {lead.callAt ? "Son Zoom" : "Poser le Zoom (heure chez lui)"}
          </p>
          {lead.callAt ? (
            <div className="mb-5 space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-green-50 p-3 dark:bg-green-500/10">
                <p className="text-[14px] font-semibold text-green-800 dark:text-green-300">
                  {fmt(lead.callAt, tz, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                  <span className="block text-[12px] font-medium">
                    {fmt(lead.callAt, lead.tz, { hour: "2-digit", minute: "2-digit" })} chez lui ({city(lead.tz)}) · ne propose pas d&apos;autre RDV
                  </span>
                </p>
                {lead.callId && (
                  <button type="button" onClick={() => setMoving((v) => !v)} className="shrink-0 rounded-lg bg-white px-3 py-2 text-[12px] font-bold ring-1 ring-slate-900/10 dark:bg-slate-900 dark:ring-white/10">
                    {moving ? "Annuler" : "Reschedule"}
                  </button>
                )}
              </div>
              {moving && lead.callId && (
                <BookForm
                  leadTz={lead.tz}
                  myTz={tz}
                  unsure={!lead.tzKnown}
                  place={lead.place}
                  initialAt={lead.callAt ?? undefined}
                  submitLabel="Enregistrer la nouvelle heure"
                  onBook={(startAt, prospectTz) =>
                    onAct({ action: "update-call", id: lead.callId, startAt, prospectTz }, "Nouvelle heure enregistrée").then((ok) => {
                      if (ok) setMoving(false);
                      return ok;
                    })
                  }
                />
              )}
            </div>
          ) : (
            <div className="mb-5">
              <BookingLinkInline />
              <BookForm
                leadTz={lead.tz}
                myTz={tz}
                unsure={!lead.tzKnown}
                place={lead.place}
                onBook={(startAt, prospectTz) =>
                  onAct({ action: "book-lead", id: lead.id, startAt, prospectTz, durationMin: 15 }, "Meeting Booked : ajouté à ton agenda").then((ok) => {
                    if (ok) onClose();
                    return ok;
                  })
                }
              />
            </div>
          )}
        </div>

        {started && <CallChecklist candidate={candidate} onAct={onAct} />}
        {started && candidateAction(candidate, now).key !== "result" && (
          <div className="mb-4">
            <p className={step}>Résultat du call</p>
            <OutcomeButtons candidate={candidate} onAct={onAct} />
          </div>
        )}

        <StatusPicker candidate={candidate} onAct={onAct} />

        <p className={step}>Notes rapides (objections, rappel…)</p>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          placeholder="Ex. : veut en parler à sa femme, rappeler vendredi"
          className="mb-2 w-full rounded-xl bg-slate-50 p-3 text-[16px] outline-none ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10"
        />
        {note !== (lead.callNote ?? "") && (
          <button
            type="button"
            onClick={() => void onAct({ action: "update-lead", id: lead.id, callNote: note }, "Note enregistrée")}
            className="mb-4 rounded-xl bg-slate-900 px-4 py-2 text-[13px] font-bold text-white dark:bg-white dark:text-slate-900"
          >
            Enregistrer la note
          </button>
        )}

        <p className={step}>Son formulaire</p>
        <LeadFacts lead={lead} />
      </div>
    </div>
  );
}

/** La fiche du lead : son formulaire, sans fioriture. Le mail en clair, pour le relancer si WhatsApp ne répond pas. */
function LeadFacts({ lead }: { lead: LeadView }) {
  const [first, ...rest] = lead.name.trim().split(/\s+/);
  const answer = (label: string) => lead.answers.find((item) => item.label === label)?.value ?? "";
  const rows: Array<[string, string]> = [
    ["Prénom", first ?? ""],
    ["Nom", rest.join(" ")],
    ["Mail", lead.email],
    ["Téléphone", lead.phone ? prettyPhone(lead.phone) : ""],
    ["Contact préféré", lead.preferredContact],
    ["Ville / État", lead.place],
    ["Score de crédit", creditOf(lead)],
    ["Statut pro", answer("Statut pro")],
    ["Compte bancaire US", answer("Compte bancaire US")],
    ["Dettes fiscales / saisies", answer("Dettes fiscales / saisies")],
    ["Citoyen / résident US", answer("Citoyen / résident US")],
    ["Telegram", lead.telegram],
    ["Reçu le", lead.receivedAt ? new Date(lead.receivedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : ""],
  ];
  return (
    <div className="mb-5 rounded-xl ring-1 ring-slate-900/10 dark:ring-white/10">
      <dl className="divide-y divide-slate-100 text-[13.5px] dark:divide-white/5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 px-3 py-2">
            <dt className="shrink-0 text-slate-500">{label}</dt>
            <dd className={cn("min-w-0 break-words text-right font-semibold", !value && "font-normal text-slate-400")}>
              {label === "Téléphone" && value ? (
                <button type="button" onClick={() => copyText(usPhone(lead.phone).copy, "Numéro")} className="text-right tabular-nums underline decoration-slate-300 underline-offset-2" title="Copier le numéro">
                  {value}
                </button>
              ) : label === "Mail" && value ? (
                <button type="button" onClick={() => copy(value, "Mail")} className="break-all text-right underline decoration-slate-300 underline-offset-2" title="Copier le mail">
                  {value}
                </button>
              ) : (
                value || "—"
              )}
            </dd>
          </div>
        ))}
      </dl>
      {lead.notes ? <p className="border-t border-slate-100 px-3 py-2 text-[12.5px] text-amber-700 dark:border-white/5 dark:text-amber-300">{lead.notes}</p> : null}
    </div>
  );
}

/* ---------- Poser un rendez-vous (heure du lead) ---------- */

const ZONES: Array<[string, string]> = [
  ["America/New_York", "New York (Est)"],
  ["America/Chicago", "Chicago (Centre)"],
  ["America/Denver", "Denver (Montagnes)"],
  ["America/Phoenix", "Phoenix (Arizona)"],
  ["America/Los_Angeles", "Los Angeles (Pacifique)"],
  ["America/Anchorage", "Alaska"],
  ["Pacific/Honolulu", "Hawaï"],
  ["Europe/Paris", "Paris (France)"],
];

/** Les heures proposées, à l'américaine (« 4 PM ») : de 7 AM à 10 PM chez lui. */
const HOURS = Array.from({ length: 16 }, (_, i) => 7 + i);
const MINUTES = [0, 15, 30, 45];
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const WEEK = ["L", "M", "M", "J", "V", "S", "D"];

/** Aujourd'hui chez lui, en « AAAA-MM-JJ ». */
function todayIn(tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Un call existant, relu dans le fuseau du lead : jour et heure pour pré-remplir. */
function partsIn(iso: string | undefined, tz: string) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date).split(":").map(Number);
  return { day, hour: h, minute: m - (m % 15) };
}

/** Le mois affiché : grille du lundi au dimanche, comme le calendrier de l'iPhone. */
function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: Array<string | null> = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= count; d += 1) cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/**
 * Le lead dit « jeudi à 1 PM » : la closeuse touche ce jour dans le
 * calendrier, puis l'heure qu'il a dite, chez lui (fuseau de son État,
 * détecté tout seul). Le CRM convertit et range le call à son heure à elle.
 * Pas de « aujourd'hui / demain » : avec les fuseaux, ça embrouille.
 */
export function BookForm({
  leadTz,
  myTz,
  onBook,
  unsure,
  place,
  initialAt,
  submitLabel = "Ajouter le rendez-vous",
}: {
  leadTz: string;
  myTz: string;
  onBook: (startAt: string, prospectTz: string) => Promise<boolean>;
  /** Son État n'est pas connu : le fuseau proposé est une supposition. */
  unsure?: boolean;
  /** Sa ville / son État, tels qu'il les a donnés. */
  place?: string;
  /** Le rendez-vous actuel (changer l'heure) : le calendrier s'ouvre dessus. */
  initialAt?: string;
  submitLabel?: string;
}) {
  const [zone, setZone] = useState(leadTz);
  const [today] = useState(() => todayIn(leadTz));
  // Un rendez-vous déjà passé (no-show qu'on replace) : le calendrier s'ouvre sur aujourd'hui, rien de choisi.
  const [initial] = useState(() => {
    const parts = partsIn(initialAt, leadTz);
    return parts && parts.day >= today ? parts : null;
  });
  const [day, setDay] = useState(initial?.day ?? "");
  const [hour, setHour] = useState<number | null>(initial?.hour ?? null);
  const [minute, setMinute] = useState(initial?.minute ?? 0);
  const [view, setView] = useState(() => {
    const [y, m] = (initial?.day ?? today).split("-").map(Number);
    return { y, m: m - 1 };
  });
  const [changeZone, setChangeZone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());

  const time = hour === null ? "" : `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const startMs = day && time ? zonedToUtc(`${day}T${time}`, zone) : NaN;
  const past = Number.isFinite(startMs) && startMs < openedAt - 5 * 60_000;
  const zones = ZONES.some(([id]) => id === zone) ? ZONES : [[zone, city(zone)] as [string, string], ...ZONES];
  const when = (tz: string, locale: string) =>
    new Intl.DateTimeFormat(locale, { timeZone: tz, weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(startMs));
  const monthTitle = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(view.y, view.m, 1));
  const [ty, tm] = today.split("-").map(Number);
  const canBack = view.y > ty || (view.y === ty && view.m > tm - 1);
  const move = (step: number) => setView(({ y, m }) => ({ y: m + step < 0 ? y - 1 : m + step > 11 ? y + 1 : y, m: (m + step + 12) % 12 }));

  return (
    <div className="space-y-4">
      {/* Son fuseau, détecté depuis son État : c'est à SON heure qu'on choisit. */}
      <div className={cn("rounded-xl px-3 py-2.5 text-[13px]", unsure ? "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200" : "bg-slate-50 dark:bg-slate-800/60")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {unsure ? "⚠️ État inconnu : demande-lui où il vit. " : "📍 "}
            {place ? <b>{place}</b> : null}
            {place ? " → " : ""}
            son heure : <b>{city(zone)}</b>
          </span>
          <button type="button" onClick={() => setChangeZone((open) => !open)} className="text-[12px] font-semibold text-sky-700 dark:text-sky-300">
            {changeZone ? "OK" : "Changer"}
          </button>
        </div>
        {changeZone && (
          <select value={zone} onChange={(event) => setZone(event.target.value)} className={cn(field, "mt-2")}>
            {zones.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div>
        <p className="mb-2 text-[13px] font-semibold text-slate-500">1. Le jour qu&apos;il t&apos;a dit</p>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-900/10 dark:bg-slate-900 dark:ring-white/10">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => move(-1)} disabled={!canBack} className="flex h-9 w-9 items-center justify-center rounded-full text-[20px] text-sky-600 disabled:opacity-25" aria-label="Mois précédent">
              ‹
            </button>
            <span className="text-[16px] font-bold capitalize">{monthTitle}</span>
            <button type="button" onClick={() => move(1)} className="flex h-9 w-9 items-center justify-center rounded-full text-[20px] text-sky-600" aria-label="Mois suivant">
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
            {WEEK.map((letter, index) => (
              <span key={index} className="py-1">
                {letter}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {monthGrid(view.y, view.m).map((cell, index) => {
              if (!cell) return <span key={index} />;
              const before = cell < today;
              const on = cell === day;
              return (
                <button
                  key={cell}
                  type="button"
                  disabled={before}
                  onClick={() => setDay(cell)}
                  className={cn(
                    "mx-auto flex h-10 w-10 flex-col items-center justify-center rounded-full text-[16px] font-semibold transition",
                    on ? "bg-sky-600 text-white" : before ? "text-slate-300 dark:text-slate-600" : "hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  {Number(cell.slice(8))}
                  {cell === today && !on ? <span className="-mt-0.5 h-1 w-1 rounded-full bg-sky-600" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-semibold text-slate-500">2. L&apos;heure qu&apos;il t&apos;a dite, chez lui</p>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
          {HOURS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHour(h)}
              className={cn(
                "rounded-xl py-2.5 text-[14px] font-semibold ring-1",
                hour === h ? "bg-sky-600 text-white ring-sky-600" : "bg-slate-50 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/10"
              )}
            >
              {hourLabel(h)}
            </button>
          ))}
        </div>
        {hour !== null && (
          <div className="mt-2 flex items-center gap-1.5">
            <span className="text-[12.5px] text-slate-500">Minutes :</span>
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinute(m)}
                className={cn(
                  "whitespace-nowrap rounded-xl px-3.5 py-2 text-[14px] font-semibold ring-1",
                  minute === m ? "bg-sky-600 text-white ring-sky-600" : "bg-slate-50 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/10"
                )}
              >
                {`${hour % 12 || 12}:${String(m).padStart(2, "0")}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {Number.isFinite(startMs) && (
        <div className={cn("space-y-1 rounded-xl p-3 text-[14px]", past ? "bg-rose-50 dark:bg-rose-500/10" : "bg-sky-50 dark:bg-sky-500/10")}>
          {past ? (
            <p className="font-semibold text-rose-800 dark:text-rose-200">Ce moment est déjà passé chez lui : choisis un autre jour ou une autre heure.</p>
          ) : (
            <>
              <p>
                Lui : <b>{when(zone, "en-US")}</b> ({city(zone)})
              </p>
              <p>
                Toi : <b>{when(myTz, "fr-FR")}</b> ({city(myTz)})
              </p>
            </>
          )}
        </div>
      )}
      <button
        type="button"
        disabled={!Number.isFinite(startMs) || past || busy}
        onClick={() => {
          setBusy(true);
          void onBook(new Date(startMs).toISOString(), zone).finally(() => setBusy(false));
        }}
        className="w-full rounded-xl bg-sky-600 py-3.5 text-[15px] font-bold text-white disabled:opacity-40"
      >
        {submitLabel}
      </button>
    </div>
  );
}

/** « + Rendez-vous » : choisir un lead récent (ou taper un nom), puis l'heure. */
export function AddCallModal({ leads, myTz, now, onAct, onClose }: { leads: LeadView[]; myTz: string; now: number; onAct: Act; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [who, setWho] = useState({ name: "", phone: "" });
  const picked = leads.find((lead) => lead.id === pickedId) ?? null;
  const q = query.trim().toLowerCase();
  const qDigits = digits(query);
  const found = [...leads]
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .filter((lead) => !q || lead.name.toLowerCase().includes(q) || (qDigits.length >= 3 && digits(lead.phone).includes(qDigits)))
    .slice(0, 8);
  const done = (ok: boolean) => {
    if (ok) onClose();
    return ok;
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[19px] font-bold">
            <CalendarPlus className="h-5 w-5" /> Ajouter un rendez-vous
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fermer">
            <X className="h-6 w-6" />
          </button>
        </div>

        {picked ? (
          <>
            <div className="mb-4 flex items-start justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="min-w-0">
                <p className="truncate text-[16px] font-bold">{picked.name}</p>
                <p className="text-[13px] text-slate-500">
                  {prettyPhone(picked.phone)} · {picked.place || "—"} · {creditOf(picked) || "—"}
                </p>
                <p className="text-[12px] text-slate-500">Chez lui : {fmt(now, picked.tz, { hour: "2-digit", minute: "2-digit" })}</p>
              </div>
              <button type="button" onClick={() => setPickedId(null)} className="shrink-0 text-[13px] font-semibold text-sky-600">
                Changer
              </button>
            </div>
            {picked.callAt && (
              <p className="mb-3 rounded-xl bg-amber-50 p-2.5 text-[13px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                Il a déjà un RDV le {fmt(picked.callAt, myTz, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.
              </p>
            )}
            <BookForm
              key={picked.id}
              leadTz={picked.tz}
              myTz={myTz}
              unsure={!picked.tzKnown}
              place={picked.place}
              onBook={(startAt, prospectTz) => onAct({ action: "book-lead", id: picked.id, startAt, prospectTz, durationMin: 15 }, `Rendez-vous de ${picked.name} ajouté`).then(done)}
            />
          </>
        ) : manual ? (
          <>
            <div className="mb-3 space-y-2">
              <input value={who.name} onChange={(event) => setWho({ ...who, name: event.target.value })} placeholder="Nom du prospect" className={field} />
              <input value={who.phone} onChange={(event) => setWho({ ...who, phone: event.target.value })} placeholder="Téléphone (+1…)" inputMode="tel" className={field} />
            </div>
            <BookForm
              leadTz="America/New_York"
              myTz={myTz}
              onBook={(startAt, prospectTz) => {
                if (!who.name.trim()) {
                  toast.error("Le nom du prospect est requis");
                  return Promise.resolve(false);
                }
                return onAct({ action: "add-call", call: { name: who.name, phone: who.phone, startAt, prospectTz, durationMin: 15 } }, `Rendez-vous de ${who.name} ajouté`).then(done);
              }}
            />
            <button type="button" onClick={() => setManual(false)} className="mt-3 w-full text-center text-[13px] font-semibold text-sky-600">
              ← Choisir dans les leads
            </button>
          </>
        ) : (
          <>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom ou numéro du lead" className={cn(field, "pl-9")} autoComplete="off" />
            </div>
            <p className="mb-1.5 text-[12px] font-semibold text-slate-500">{q ? "Résultats" : "Leads récents"}</p>
            <div className="mb-3 divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-900/[0.06] dark:divide-white/5 dark:ring-white/[0.06]">
              {found.length === 0 && <p className="p-3 text-[14px] text-slate-500">Aucun lead trouvé.</p>}
              {found.map((lead) => (
                <button key={lead.id} type="button" onClick={() => setPickedId(lead.id)} className="block w-full px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800">
                  <p className="truncate text-[15px] font-semibold">{lead.name || lead.phone}</p>
                  <p className="truncate text-[12px] text-slate-500">
                    {prettyPhone(lead.phone)} · {state(lead.place) || "—"}
                    {lead.callAt ? " · RDV déjà posé" : ""}
                  </p>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setManual(true)} className="w-full rounded-xl bg-slate-100 py-3 text-[14px] font-semibold dark:bg-slate-800">
              Pas dans la liste : taper son nom
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Scripts ---------- */

export function ScriptView({ script, name, open }: { script: CallScript; name?: string; open?: boolean }) {
  return (
    <details className={cn(card, "group")} open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-bold">
        <span className="flex items-center gap-2">
          <BookOpenText className="h-4 w-4" /> {script.title}
        </span>
        <span className="text-[13px] font-semibold text-sky-600 group-open:hidden">Ouvrir</span>
        <span className="hidden text-[13px] font-semibold text-slate-500 group-open:inline">Fermer</span>
      </summary>
      <div className="mt-3 space-y-4">
        {script.sections.map((section) => {
          let n = 0;
          return (
            <div key={section.title}>
              <p className="mb-1 text-[13px] font-bold text-green-700 dark:text-green-400">{section.title}</p>
              <div className="space-y-1.5 text-[14px] leading-relaxed">
                {section.lines.map((line, index) =>
                  line.t === "note" ? (
                    <p key={index} className="pl-5 text-[12px] italic text-slate-500">
                      {fillScript(line.text, name)}
                    </p>
                  ) : line.t === "q" ? (
                    <p key={index} className="flex gap-1.5">
                      <b className="w-4 shrink-0 text-right">{++n}.</b>
                      <span>“{fillScript(line.text, name)}”</span>
                    </p>
                  ) : (
                    <p key={index}>“{fillScript(line.text, name)}”</p>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

export function ScriptsSection() {
  return (
    <div className="space-y-3">
      <ScriptView script={RELAUNCH_SCRIPT} />
      <ScriptView script={SETTING_SCRIPT} />
      <ScriptView script={CLOSING_SCRIPT} />
    </div>
  );
}

/* ---------- Le but de l'appel ---------- */

export function GoalCard() {
  return (
    <div className={card}>
      <p className="mb-2 flex items-center gap-2 text-[15px] font-bold">
        <Target className="h-4 w-4" /> {CALL_GOAL.title}
      </p>
      <ul className="space-y-1.5 text-[14px]">
        {CALL_GOAL.points.map((point) => (
          <li key={point} className="flex gap-2">
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Onglet Ressources : objections ---------- */

export function ObjectionsCard() {
  return (
    <div className={card}>
      <h2 className="mb-3 text-[16px] font-bold">Objections courantes</h2>
      <div className="space-y-2">
        {OBJECTIONS.map((item) => (
          <details key={item.title} className="group rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[14px] font-semibold">
              {item.title}
              <span className="text-[18px] leading-none text-slate-400 group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-[13px] italic text-slate-500">“{item.q}”</p>
            <p className="mt-1.5 text-[14px] leading-relaxed">“{item.a}”</p>
            <button type="button" onClick={() => copy(item.a, "Réponse")} className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-sky-600">
              <Copy className="h-3.5 w-3.5" /> Copier
            </button>
          </details>
        ))}
      </div>
    </div>
  );
}

/* ---------- Onglet Contrat ---------- */

/**
 * Le PDF est chargé à l'avance : sur iPhone, le partage (WhatsApp, Mail…) doit
 * partir directement du toucher, sans attendre un téléchargement.
 */
export function ContractCard() {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/closer/contrat")
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (alive && blob) setFile(new File([blob], CONTRACT_FILE, { type: "application/pdf" }));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const share = () => {
    if (!file) return;
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: "IBOState Agreement" }).catch(() => undefined);
      return;
    }
    // Ordinateur : on télécharge le PDF, à joindre ensuite au message.
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = CONTRACT_FILE;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast.success("Contrat téléchargé : joins-le à ton message");
  };

  return (
    <div className={card}>
      <h2 className="mb-1 flex items-center gap-2 text-[16px] font-bold">
        <FileText className="h-5 w-5" /> Contrat IBOState
      </h2>
      <p className="mb-4 text-[14px] text-slate-500">À envoyer au lead qui dit oui, juste après le call.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={share} disabled={!file} className="flex items-center justify-center gap-2 rounded-xl bg-green-600 py-3.5 text-[15px] font-bold text-white disabled:opacity-40">
          <Share2 className="h-5 w-5" /> Envoyer le contrat
        </button>
        <a href="/api/closer/contrat" target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 py-3.5 text-[15px] font-bold dark:bg-slate-800">
          <FileText className="h-5 w-5" /> Voir le PDF
        </a>
      </div>
    </div>
  );
}
