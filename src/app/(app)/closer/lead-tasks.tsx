"use client";

import { useEffect, useState } from "react";
import { BookOpenText, CalendarPlus, Check, CircleCheck, Copy, FileText, Mail, MessageCircle, Phone, Search, Share2, Target, X } from "lucide-react";
import { toast } from "sonner";
import type { LeadView } from "@/app/api/closer/route";
import { LEAD_STATUS_LABEL, creditOf, firstMessageText, followUpText, zoneLabel, type LeadReason } from "@/lib/closer/leads";
import { OBJECTIONS } from "@/lib/closer/resources";
import { CALL_GOAL, CLOSING_SCRIPT, CONTRACT_FILE, RELAUNCH_SCRIPT, SETTING_SCRIPT, fillScript, type CallScript } from "@/lib/closer/scripts";
import { cn } from "@/lib/utils";
import { BookingLinkInline } from "./booking-link";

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

/** Le numéro lisible : +1 305 555 0102. */
function prettyPhone(phone: string) {
  const d = digits(phone);
  if (d.length === 11 && d.startsWith("1")) return `+1 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return d ? `+${d}` : phone;
}

function copy(text: string, what: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success(`${what} copié`))
    .catch(() => toast.error("Copie impossible : sélectionne le texte à la main"));
}

const REASON_TONE: Record<LeadReason, string> = {
  qualified: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  review: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  "credit-550": "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
};

/** Coché = appelé (ou rendez-vous posé). La case reste cochée, le lead garde sa place. */
export function isCalled(lead: LeadView) {
  return (lead.callStatus ?? "todo") !== "todo";
}

/** Encore à appeler : pas traité et pas de rendez-vous (un lead qui a réservé tout seul n'est plus à appeler pour booker). */
function needsCall(lead: LeadView) {
  return !isCalled(lead) && !lead.callAt;
}

function toggleCalled(lead: LeadView, onAct: Act) {
  const checked = isCalled(lead);
  void onAct({ action: "update-lead", id: lead.id, callStatus: checked ? "todo" : "called" });
}

function CheckBox({ lead, onAct, big }: { lead: LeadView; onAct: Act; big?: boolean }) {
  const checked = isCalled(lead);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={checked ? `${lead.name} appelé` : `Cocher ${lead.name} comme appelé`}
      onClick={() => toggleCalled(lead, onAct)}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg border-2 border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900",
        big ? "h-9 w-9" : "h-8 w-8"
      )}
    >
      {checked && <Check className={cn("text-green-600", big ? "h-6 w-6" : "h-5 w-5")} strokeWidth={3.5} />}
    </button>
  );
}

/* ---------- Tâches du jour (onglet Agenda) ---------- */

export function TasksCard({ toCall, toConfirm, todayCalls, onLeads, onConfirm }: { toCall: number; toConfirm: number; todayCalls: number; onLeads: () => void; onConfirm: () => void }) {
  const tasks = [
    { text: "Leads à appeler", count: toCall, onClick: onLeads },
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

const GROUPS: Array<{ reason: LeadReason; title: string }> = [
  { reason: "qualified", title: "Qualifiés" },
  { reason: "review", title: "À vérifier" },
  { reason: "credit-550", title: "Non qualifiés · crédit 550–599" },
];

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

const STATUS_TONE: Record<string, string> = {
  called: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  "no-answer": "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  booked: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  "not-interested": "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  "not-eligible": "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

export function LeadsCard({
  leads,
  now,
  tz,
  onOpen,
  onAct,
  showOwner,
}: {
  leads: LeadView[];
  now: number;
  /** Fuseau du closer : les jours sont comptés à son heure (Dubaï pour Kelly). */
  tz: string;
  onOpen: (id: string) => void;
  onAct: Act;
  showOwner?: (lead: LeadView) => string;
}) {
  // Rangés par jour de réception (à l'heure du closer), le plus récent en haut.
  // Ordre fixe dans la journée : cocher ne déplace rien.
  const list = leads.filter((lead) => lead.reason).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const left = list.filter(needsCall).length;
  const days: Array<{ key: string; items: LeadView[] }> = [];
  for (const lead of list) {
    const key = lead.receivedAt ? dayOf(lead.receivedAt, tz) : "inconnu";
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(lead);
    else days.push({ key, items: [lead] });
  }

  return (
    <div className={card}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[16px] font-bold">
          <Phone className="h-4 w-4" /> Leads à appeler
        </h2>
        <span className="text-[13px] font-semibold text-slate-500">{left} à appeler</span>
      </div>
      <p className="mb-3 text-[13px] text-slate-500">
        Nouveau lead : envoie-lui tout de suite le premier message (bouton vert WhatsApp, le message est déjà écrit, ou copie-le avec le bouton à côté). Puis appelle-le, et coche la case ou note le résultat dans sa fiche.
      </p>
      {list.length === 0 ? (
        <p className="py-6 text-center text-[14px] text-slate-500">Aucun lead pour l&apos;instant. Les nouveaux arrivent ici tout seuls.</p>
      ) : (
        <div className="space-y-3">
          {days.map((day) => {
            const todo = day.items.filter(needsCall).length;
            return (
              <details key={day.key} open={todo > 0 || day.key === dayOf(now, tz)} className="group">
                <summary className="mb-1.5 flex cursor-pointer list-none items-center justify-between gap-2 text-[13px] font-bold">
                  <span className="text-[14px] text-sky-700 dark:text-sky-300">{day.key === "inconnu" ? "Date inconnue" : dayHeading(day.key, now, tz)}</span>
                  <span className="flex items-center gap-2 font-semibold">
                    <span className={todo > 0 ? "text-sky-700 dark:text-sky-300" : "text-green-700 dark:text-green-400"}>
                      {todo > 0 ? `${todo} à appeler` : "Tout traité"}
                    </span>
                    <span className="text-slate-400">· {day.items.length}</span>
                    <span className="text-slate-400 group-open:rotate-180">▾</span>
                  </span>
                </summary>
                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl ring-1 ring-slate-900/[0.06] dark:divide-white/5 dark:ring-white/[0.06]">
                  {day.items.map((lead) => {
                    const hour = hourIn(now, lead.tz);
                    const late = hour < 9 || hour >= 21;
                    const status = lead.callStatus ?? "todo";
                    return (
                      <div key={lead.id} className="flex items-center gap-2 px-3 py-2.5">
                        <button type="button" onClick={() => onOpen(lead.id)} className="min-w-0 flex-1 text-left">
                          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[15px] font-semibold">
                            <span className="min-w-0 break-words">{lead.name || lead.email || lead.phone}</span>
                            {lead.eligibility === "qualified" && status !== "not-eligible" ? (
                              <span className="shrink-0 rounded-full bg-green-100 px-1.5 py-px text-[10px] font-bold text-green-800 dark:bg-green-500/15 dark:text-green-300">Qualifié</span>
                            ) : (
                              <span className="shrink-0 rounded-full bg-rose-100 px-1.5 py-px text-[10px] font-bold text-rose-800 dark:bg-rose-500/15 dark:text-rose-300">Non qualifié</span>
                            )}
                            {lead.callAt ? (
                              <span
                                className={cn(
                                  "shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold",
                                  lead.callSource === "ibostate" ? "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300" : "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
                                )}
                              >
                                {lead.callSource === "ibostate" ? "A réservé seul" : "RDV posé"}
                              </span>
                            ) : (
                              status !== "not-eligible" && status !== "not-interested" && (
                                <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-px text-[10px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">Pas de RDV</span>
                              )
                            )}
                            {status !== "todo" && status !== "not-eligible" && !(status === "booked" && lead.callAt) && (
                              <span className={cn("shrink-0 rounded px-1.5 py-px text-[10px] font-bold", STATUS_TONE[status] ?? "bg-slate-100")}>{LEAD_STATUS_LABEL[status]}</span>
                            )}
                            {lead.reason !== "qualified" && lead.reason && (
                              <span className={cn("shrink-0 rounded px-1.5 py-px text-[10px] font-bold", REASON_TONE[lead.reason])}>
                                {GROUPS.find((group) => group.reason === lead.reason)?.title}
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[12px] text-slate-500">
                            {lead.callAt ? (
                              <b className="text-slate-700 dark:text-slate-200">
                                Call {fmt(lead.callAt, tz, { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                {Date.parse(lead.callAt) < now ? " (passé)" : ""} ·{" "}
                              </b>
                            ) : null}
                            {lead.receivedAt ? `reçu à ${fmt(lead.receivedAt, tz, { hour: "2-digit", minute: "2-digit" })} · ` : ""}
                            {creditOf(lead) || "—"} · {state(lead.place) || "—"} · {fmt(now, lead.tz, { hour: "2-digit", minute: "2-digit" })} chez lui
                            {late ? " (trop tôt ou trop tard)" : ""}
                            {showOwner ? ` · ${showOwner(lead)}` : ""}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => copy(firstMessageText(lead.name), "Premier message")}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800"
                          aria-label={`Copier le premier message pour ${lead.name}`}
                          title="Copier le premier message"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        {lead.phone && (
                          <a
                            href={`https://wa.me/${digits(lead.phone)}?text=${encodeURIComponent(firstMessageText(lead.name))}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white"
                            aria-label={`Envoyer le premier message à ${lead.name} sur WhatsApp`}
                            title="Envoyer le premier message sur WhatsApp"
                          >
                            <MessageCircle className="h-5 w-5" />
                          </a>
                        )}
                        <CheckBox lead={lead} onAct={onAct} />
                      </div>
                    );
                  })}
                </div>
              </details>
            );
          })}
        </div>
      )}
      <p className="mt-2 text-[12px] text-slate-500">« Trop tôt ou trop tard » : avant 9 h ou après 21 h chez lui.</p>
    </div>
  );
}

/* ---------- Fiche du lead ---------- */

export function LeadSheet({ lead, now, tz, onClose, onAct }: { lead: LeadView; now: number; tz: string; onClose: () => void; onAct: Act }) {
  const [note, setNote] = useState(lead.callNote ?? "");
  const [moving, setMoving] = useState(false);
  const phone = digits(lead.phone);
  const message = followUpText(lead.name);
  const first = firstMessageText(lead.name);
  const step = "mb-2 text-[14px] font-bold";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={onClose}>
      <div
        className="h-full w-full max-w-md overflow-y-auto overscroll-contain bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] shadow-xl dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-[22px] font-bold">{lead.name || lead.email || lead.phone}</h2>
            <p className="text-[13px] text-slate-500">Il est {fmt(now, lead.tz, { hour: "2-digit", minute: "2-digit" })} chez lui</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fermer">
            <X className="h-6 w-6" />
          </button>
        </div>

        <LeadFacts lead={lead} />

        <div className="mb-5 rounded-xl bg-green-50 p-3 ring-1 ring-green-200 dark:bg-green-500/10 dark:ring-green-500/30">
          <p className={step}>1. Nouveau lead : envoie-lui ce message tout de suite</p>
          <p className="mb-2 whitespace-pre-line rounded-lg bg-white p-3 text-[13px] leading-relaxed dark:bg-slate-900">{first}</p>
          <div className="grid grid-cols-2 gap-2">
            {phone && (
              <a
                href={`https://wa.me/${phone}?text=${encodeURIComponent(first)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-3 text-[14px] font-bold text-white"
              >
                <MessageCircle className="h-5 w-5" /> Envoyer sur WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => copy(first, "Premier message")}
              className={cn("flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-[14px] font-bold text-white dark:bg-white dark:text-slate-900", !phone && "col-span-2")}
            >
              <Copy className="h-4 w-4" /> Copier le message
            </button>
          </div>
        </div>

        {phone ? (
          <>
            <p className={step}>2. Appelle-le</p>
            <div className="mb-2 grid grid-cols-2 gap-2">
              <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-3 text-[14px] font-bold text-white">
                <MessageCircle className="h-5 w-5" /> WhatsApp
              </a>
              <a href={`tel:+${phone}`} className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-3 text-[14px] font-bold text-white">
                <Phone className="h-5 w-5" /> Appel normal
              </a>
            </div>
            <div className="mb-5">
              <ScriptView script={RELAUNCH_SCRIPT} name={lead.name} />
            </div>

            <p className={step}>3. Pas de réponse : envoie la relance</p>
            <p className="mb-2 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-[13px] leading-relaxed dark:bg-slate-800/60">{message}</p>
            <div className="mb-5 grid grid-cols-2 gap-2">
              <a
                href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noreferrer"
                className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-3 text-[14px] font-bold text-white"
              >
                <MessageCircle className="h-5 w-5" /> Envoyer sur WhatsApp
              </a>
              <button type="button" onClick={() => copy(prettyPhone(lead.phone), "Numéro")} className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-[13px] font-bold dark:bg-slate-800">
                <Copy className="h-4 w-4" /> {prettyPhone(lead.phone)}
              </button>
              <button type="button" onClick={() => copy(message, "Message")} className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-[13px] font-bold text-white dark:bg-white dark:text-slate-900">
                <Copy className="h-4 w-4" /> Copier le message
              </button>
            </div>
          </>
        ) : (
          <p className="mb-5 text-[14px] text-rose-600">Pas de numéro pour ce lead.</p>
        )}

        {lead.email ? (
          <>
            <p className={step}>{phone ? "4. Toujours rien sur WhatsApp : écris-lui par mail" : "Écris-lui par mail"}</p>
            <div className="mb-5 grid grid-cols-2 gap-2">
              <a
                href={`mailto:${lead.email}?subject=${encodeURIComponent("IBO State - your application")}&body=${encodeURIComponent(message)}`}
                className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-[14px] font-bold text-white dark:bg-white dark:text-slate-900"
              >
                <Mail className="h-5 w-5" /> Écrire le mail
              </a>
              <button type="button" onClick={() => copy(lead.email, "Mail")} className="col-span-2 flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-3 text-[13px] font-bold dark:bg-slate-800">
                <Copy className="h-4 w-4 shrink-0" /> <span className="truncate">{lead.email}</span>
              </button>
            </div>
          </>
        ) : null}

        <div className="mb-5 flex items-center gap-3">
          <CheckBox lead={lead} onAct={onAct} big />
          <p className="text-[14px] font-bold">{isCalled(lead) ? "Appelé" : "Coche quand il est appelé"}</p>
        </div>

        <p className={cn(step, "flex items-center gap-1.5")}>
          <CalendarPlus className="h-4 w-4" /> Il est d&apos;accord : pose le rendez-vous
        </p>
        {lead.callAt ? (
          <div className="mb-5 space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-green-50 p-3 dark:bg-green-500/10">
              <p className="text-[14px] font-semibold text-green-800 dark:text-green-300">
                RDV le {fmt(lead.callAt, tz, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                <span className="block text-[12px] font-medium">
                  {fmt(lead.callAt, lead.tz, { hour: "2-digit", minute: "2-digit" })} chez lui ({city(lead.tz)})
                </span>
              </p>
              {lead.callId && (
                <button type="button" onClick={() => setMoving((v) => !v)} className="shrink-0 rounded-lg bg-white px-3 py-2 text-[12px] font-bold ring-1 ring-slate-900/10 dark:bg-slate-900 dark:ring-white/10">
                  {moving ? "Annuler" : "Changer l'heure"}
                </button>
              )}
            </div>
            {moving && lead.callId && (
              <BookForm
                leadTz={lead.tz}
                myTz={tz}
                unsure={!lead.tzKnown}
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
              onBook={(startAt, prospectTz) =>
                onAct({ action: "book-lead", id: lead.id, startAt, prospectTz, durationMin: 15 }, "Rendez-vous ajouté à ton agenda").then((ok) => {
                  if (ok) onClose();
                  return ok;
                })
              }
            />
          </div>
        )}

        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          placeholder="Note (rappel, objection…)"
          className="mb-2 w-full rounded-xl bg-slate-50 p-3 text-[16px] outline-none ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10"
        />
        {note !== (lead.callNote ?? "") && (
          <button
            type="button"
            onClick={() => void onAct({ action: "update-lead", id: lead.id, callNote: note }, "Note enregistrée")}
            className="mb-5 rounded-xl bg-slate-900 px-4 py-2 text-[13px] font-bold text-white dark:bg-white dark:text-slate-900"
          >
            Enregistrer la note
          </button>
        )}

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
              {label === "Mail" && value ? (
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

/** Les heures à l'américaine (« 4:00 PM »), de 7 AM à 10 PM, toutes les 15 min : plus de confusion 04:00 / 16:00. */
const TIMES: Array<[string, string]> = Array.from({ length: (22 - 7) * 4 + 1 }, (_, i) => {
  const h = 7 + Math.floor(i / 4);
  const min = (i % 4) * 15;
  const value = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  return [value, `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`];
});

/**
 * Le lead dit « demain 13 h » : la closeuse tape 13 h à SON heure à lui
 * (fuseau de son État, modifiable) ; le CRM convertit et range le call dans
 * son agenda, à son heure à elle.
 */
export function BookForm({
  leadTz,
  myTz,
  onBook,
  unsure,
  submitLabel = "Ajouter le rendez-vous",
}: {
  leadTz: string;
  myTz: string;
  onBook: (startAt: string, prospectTz: string) => Promise<boolean>;
  /** Son État n'est pas connu : le fuseau proposé est une supposition. */
  unsure?: boolean;
  submitLabel?: string;
}) {
  const [zone, setZone] = useState(leadTz);
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  // Les 10 prochains jours, comptés à SON heure à lui (aujourd'hui chez lui d'abord).
  const [days] = useState(() => {
    const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: leadTz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-").map(Number);
    return Array.from({ length: 10 }, (_, i) => {
      const at = Date.UTC(y, m - 1, d + i, 12);
      const label = i === 0 ? "Aujourd'hui" : i === 1 ? "Demain" : fmt(at, "UTC", { weekday: "short", day: "numeric" });
      return { id: new Date(at).toISOString().slice(0, 10), label };
    });
  });
  const startMs = day && time ? zonedToUtc(`${day}T${time}`, zone) : NaN;
  const zones = ZONES.some(([id]) => id === zone) ? ZONES : [[zone, city(zone)] as [string, string], ...ZONES];
  const when = (tz: string, locale: string) =>
    new Intl.DateTimeFormat(locale, { timeZone: tz, weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(startMs));
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-[12px] font-semibold text-slate-500">1. Quel jour ? (le jour qu&apos;il t&apos;a dit)</p>
        <div className="flex flex-wrap gap-1.5">
          {days.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setDay(item.id)}
              className={cn(
                "rounded-xl px-3 py-2 text-[14px] font-semibold capitalize ring-1",
                day === item.id ? "bg-sky-600 text-white ring-sky-600" : "bg-slate-50 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/10"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-[12px] font-semibold text-slate-500">2. Quelle heure ? (l&apos;heure qu&apos;il t&apos;a dite, chez lui)</p>
        <select value={time} onChange={(event) => setTime(event.target.value)} className={cn(field, "font-semibold")}>
          <option value="">Choisir l&apos;heure…</option>
          {TIMES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <p className="mb-1 text-[12px] font-semibold text-slate-500">Son fuseau (rempli tout seul selon sa ville et son État)</p>
        {unsure && (
          <p className="mb-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[12px] font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            On ne connaît pas son État : demande-lui dans quel État il vit et choisis son fuseau.
          </p>
        )}
        <select value={zone} onChange={(event) => setZone(event.target.value)} className={field}>
          {zones.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {Number.isFinite(startMs) && (
        <div className="space-y-1 rounded-xl bg-sky-50 p-3 text-[14px] dark:bg-sky-500/10">
          <p>
            Lui : <b>{when(zone, "en-US")}</b> ({city(zone)})
          </p>
          <p>
            Toi : <b>{when(myTz, "fr-FR")}</b> ({city(myTz)})
          </p>
        </div>
      )}
      <button
        type="button"
        disabled={!Number.isFinite(startMs) || busy}
        onClick={() => {
          setBusy(true);
          void onBook(new Date(startMs).toISOString(), zone).finally(() => setBusy(false));
        }}
        className="w-full rounded-xl bg-sky-600 py-3 text-[15px] font-bold text-white disabled:opacity-40"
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
