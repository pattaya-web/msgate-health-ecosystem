"use client";

import { useState } from "react";
import { CalendarClock, Check, Copy, Link2, MessageCircle, Users } from "lucide-react";
import { toast } from "sonner";
import { followUpText } from "@/lib/closer/leads";
import {
  CALL_CHECKLIST,
  MANUAL_STATUSES,
  PIPELINE_HINT,
  PIPELINE_LABEL,
  PIPELINE_TONE,
  STORED_LABEL,
  confirmationText,
  firstMessageText,
  groupRequestText,
  meetLinkText,
  nextAction,
  pipelineStatus,
  rescheduleText,
  welcomeText,
  type LeadCallStatus,
  type Meeting,
  type MessageKey,
  type NextAction,
  type PipelineStatus,
} from "@/lib/closer/workflow";
import { cn } from "@/lib/utils";

/**
 * Le parcours du candidat à l'écran (consigne de Mady du 09/12/2026) : le
 * statut, UNE prochaine action avec son message prêt, la checklist du call,
 * le résultat et la demande de groupe à Mady.
 *
 * Aucun message ne part tout seul : le bouton WhatsApp ouvre la conversation
 * avec le texte déjà écrit, le closer appuie lui-même sur Envoyer.
 */

type Act = (body: Record<string, unknown>, done?: string) => Promise<boolean>;

/** Ce qu'il faut pour le parcours, qu'on parte d'un lead (liste) ou d'un call (agenda). */
export type Candidate = {
  /** Vide pour un call ajouté à la main sans fiche lead : seules les actions du call restent. */
  leadId: string | null;
  name: string;
  phone: string;
  tz: string;
  callStatus?: LeadCallStatus | null;
  followUpAt?: string | null;
  lastContactAt?: string | null;
  checklist?: Record<string, boolean>;
  meeting: Meeting | null;
};

export const digits = (phone: string) => phone.replace(/\D/g, "");

export function copyText(text: string, what: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success(`${what} copié`))
    .catch(() => toast.error("Copie impossible : sélectionne le texte à la main"));
}

export function candidateStatus(candidate: Candidate): PipelineStatus {
  return pipelineStatus(candidate);
}

export function candidateAction(candidate: Candidate, now: number): NextAction {
  return nextAction(candidate, now);
}

export function messageText(key: MessageKey, candidate: Candidate) {
  switch (key) {
    case "first":
      return firstMessageText(candidate.name);
    case "welcome":
      return welcomeText(candidate.name);
    case "confirm":
      return confirmationText(candidate.name);
    case "meet":
      return meetLinkText(candidate.name, candidate.meeting?.joinUrl ?? "");
    case "reschedule":
      return rescheduleText(candidate.name);
    case "relaunch":
      return followUpText(candidate.name);
  }
}

export const MESSAGE_TITLE: Record<MessageKey, string> = {
  first: "Message au nouveau lead (sans RDV)",
  welcome: "Bienvenue (il a réservé tout seul)",
  confirm: "Confirmation avant le call",
  meet: "Lien Google Meet (30 min avant)",
  reschedule: "Nouveau créneau (absent)",
  relaunch: "Relance (pas de réponse)",
};

/** Ce qu'on note quand le closer ouvre WhatsApp avec le message : la prochaine action avance. */
export function markSent(key: MessageKey, candidate: Candidate, onAct: Act) {
  const meeting = candidate.meeting;
  if (key === "welcome" && meeting) return onAct({ action: "update-call", id: meeting.id, welcomeSent: true });
  if (key === "confirm" && meeting) return onAct({ action: "update-call", id: meeting.id, confirmed: true });
  if (key === "meet" && meeting) return onAct({ action: "update-call", id: meeting.id, meetLinkSent: true });
  if (!candidate.leadId) return Promise.resolve(true);
  if (key === "first") return onAct({ action: "update-lead", id: candidate.leadId, contacted: true, ...((candidate.callStatus ?? "todo") === "todo" ? { callStatus: "called" } : {}) });
  if (key === "reschedule") return onAct({ action: "update-lead", id: candidate.leadId, contacted: true, callStatus: "follow-up", followUpAt: null });
  return onAct({ action: "update-lead", id: candidate.leadId, contacted: true, followUpAt: null });
}

export function whatsappUrl(phone: string, text: string) {
  return `https://wa.me/${digits(phone)}?text=${encodeURIComponent(text)}`;
}

export function StatusPill({ status, className }: { status: PipelineStatus; className?: string }) {
  return (
    <span className={cn("inline-block shrink-0 rounded-full px-2 py-px text-[10.5px] font-bold", PIPELINE_TONE[status], className)} title={PIPELINE_HINT[status]}>
      {PIPELINE_LABEL[status]}
    </span>
  );
}

export function ago(iso: string | null | undefined, now: number) {
  if (!iso) return "jamais";
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.round(hours / 24)} j`;
}

/* ---------- La prochaine action (en haut de la fiche) ---------- */

export function NextStepCard({ candidate, now, isAdmin, onAct, onBook }: { candidate: Candidate; now: number; isAdmin?: boolean; onAct: Act; onBook?: () => void }) {
  const action = candidateAction(candidate, now);
  const text = action.message ? messageText(action.message, candidate) : "";
  const phone = digits(candidate.phone);
  const meeting = candidate.meeting;
  const lead = candidate.leadId;
  const big = "flex items-center justify-center gap-1.5 rounded-xl py-3 text-[14px] font-bold";

  return (
    <div className="mb-4 overflow-hidden rounded-2xl ring-1 ring-slate-900/10 dark:ring-white/10">
      <div className={cn("px-4 py-3", action.tone)}>
        <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">Prochaine action</p>
        <p className="text-[20px] font-extrabold leading-tight">{action.label}</p>
        <p className="text-[13px] font-medium opacity-90">{action.hint}</p>
      </div>
      <div className="space-y-2 bg-white p-3 dark:bg-slate-900">
        {action.message && (
          <>
            <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-[13px] leading-relaxed dark:bg-slate-800/60">{text}</p>
            <div className="grid grid-cols-2 gap-2">
              {phone ? (
                <a href={whatsappUrl(phone, text)} target="_blank" rel="noreferrer" onClick={() => void markSent(action.message!, candidate, onAct)} className={cn(big, "bg-[#25D366] text-white")}>
                  <MessageCircle className="h-5 w-5" /> Ouvrir WhatsApp
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  copyText(text, "Message");
                  void markSent(action.message!, candidate, onAct);
                }}
                className={cn(big, "bg-slate-900 text-white dark:bg-white dark:text-slate-900", !phone && "col-span-2")}
              >
                <Copy className="h-4 w-4" /> Copier le message
              </button>
            </div>
            <p className="text-[11.5px] text-slate-500">Le message s&apos;ouvre dans WhatsApp : c&apos;est toi qui appuies sur Envoyer.</p>
          </>
        )}

        {action.key === "book" && onBook && (
          <button type="button" onClick={onBook} className={cn(big, "w-full bg-sky-600 text-white")}>
            <CalendarClock className="h-5 w-5" /> Poser le Google Meet
          </button>
        )}

        {action.key === "attendance" && meeting && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void onAct({ action: "update-call", id: meeting.id, attendance: true }, "Présence confirmée")} className={cn(big, "col-span-2 bg-green-600 text-white")}>
              <Check className="h-5 w-5" /> Attendance Confirmed
            </button>
            {onBook && (
              <button type="button" onClick={onBook} className={cn(big, "bg-slate-100 dark:bg-slate-800")}>
                Reschedule
              </button>
            )}
            {lead && (
              <button type="button" onClick={() => void onAct({ action: "update-lead", id: lead, followUpAt: new Date(now + 86_400_000).toISOString() }, "Relance prévue demain")} className={cn(big, "bg-slate-100 dark:bg-slate-800", !onBook && "col-span-2")}>
                Follow-up
              </button>
            )}
          </div>
        )}

        {(action.key === "join" || action.key === "ready") && meeting?.joinUrl && (
          <a href={meeting.joinUrl} target="_blank" rel="noreferrer" className={cn(big, "bg-green-600 text-white")}>
            Rejoindre le Google Meet
          </a>
        )}

        {action.key === "result" && <OutcomeButtons candidate={candidate} onAct={onAct} />}

        {action.key === "group" && lead && <GroupRequest candidate={candidate} onAct={onAct} />}

        {action.key === "wait-group" && (
          <>
            <p className="text-[13px] text-slate-600 dark:text-slate-300">Mady a été prévenu sur Telegram. Tu ne crées jamais le groupe toi-même.</p>
            {isAdmin && lead && (
              <button type="button" onClick={() => void onAct({ action: "update-lead", id: lead, callStatus: "onboarding" }, "Groupe créé : Onboarding")} className={cn(big, "w-full bg-green-600 text-white")}>
                <Users className="h-5 w-5" /> Groupe créé
              </button>
            )}
          </>
        )}

        {action.key === "follow-up" && lead && <FollowUpPicker leadId={lead} now={now} onAct={onAct} />}
      </div>
    </div>
  );
}

/* ---------- Résultat du call ---------- */

export function OutcomeButtons({ candidate, onAct }: { candidate: Candidate; onAct: Act }) {
  const lead = candidate.leadId;
  const meeting = candidate.meeting;
  const status = candidateStatus(candidate);
  const btn = "rounded-xl px-2 py-3 text-[13.5px] font-bold ring-1 ring-slate-900/10 dark:ring-white/10";
  const outcome = (callStatus: LeadCallStatus, done: string) => {
    if (!lead) return;
    void onAct({ action: "update-lead", id: lead, callStatus, callId: meeting?.id, ...(callStatus === "follow-up" ? { followUpAt: new Date(Date.now() + 86_400_000).toISOString() } : {}) }, done);
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      {lead && (
        <>
          <button type="button" onClick={() => outcome("qualified-ready", "Qualified / Ready")} className={cn(btn, status === "qualified-ready" ? "bg-green-200 text-green-900" : "bg-green-50 text-green-900 dark:bg-green-500/10 dark:text-green-200")}>
            ✅ Qualified / Ready
          </button>
          <button type="button" onClick={() => outcome("not-eligible", "Not Qualified")} className={cn(btn, status === "not-eligible" ? "bg-rose-200 text-rose-900" : "bg-rose-50 text-rose-900 dark:bg-rose-500/10 dark:text-rose-200")}>
            ❌ Not Qualified
          </button>
          <button type="button" onClick={() => outcome("follow-up", "Follow-up demain")} className={cn(btn, "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200")}>
            🔁 Follow-up Needed
          </button>
        </>
      )}
      {meeting && (
        <button
          type="button"
          onClick={() => void onAct({ action: "update-call", id: meeting.id, status: meeting.status === "no-show" ? "booked" : "no-show" }, meeting.status === "no-show" ? "No-show retiré" : "No-show")}
          className={cn(btn, meeting.status === "no-show" ? "bg-rose-200 text-rose-900" : "bg-white dark:bg-slate-900", !lead && "col-span-2")}
        >
          🚫 No-show
        </button>
      )}
      <p className="col-span-2 text-[11.5px] text-slate-500">Le bonus de 20 $ est payé même si le candidat n&apos;est pas qualifié.</p>
    </div>
  );
}

/* ---------- Demande de groupe à Mady ---------- */

function GroupRequest({ candidate, onAct }: { candidate: Candidate; onAct: Act }) {
  const text = groupRequestText(candidate.name);
  return (
    <div className="space-y-2">
      <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-[13px] font-semibold dark:bg-slate-800/60">{text}</p>
      <button
        type="button"
        onClick={() => void onAct({ action: "update-lead", id: candidate.leadId, requestGroup: true }, "Mady est prévenu sur Telegram")}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-green-600 py-3 text-[14px] font-bold text-white"
      >
        <Users className="h-5 w-5" /> Request Group Creation
      </button>
      <p className="text-[11.5px] text-slate-500">Mady reçoit la demande sur Telegram et crée le groupe « IBO Partnership | prénom ». Ne crée jamais le groupe toi-même.</p>
    </div>
  );
}

/* ---------- Relance programmée ---------- */

export function FollowUpPicker({ leadId, now, onAct }: { leadId: string; now: number; onAct: Act }) {
  const [custom, setCustom] = useState("");
  const plan = (at: number | string, done: string) => void onAct({ action: "update-lead", id: leadId, followUpAt: new Date(at).toISOString() }, done);
  const chip = "rounded-lg bg-slate-100 px-3 py-2 text-[12.5px] font-semibold dark:bg-slate-800";
  return (
    <div>
      <p className="mb-1.5 text-[12px] font-semibold text-slate-500">Ou programmer la relance :</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={chip} onClick={() => plan(now + 86_400_000, "Relance demain")}>
          Demain
        </button>
        <button type="button" className={chip} onClick={() => plan(now + 2 * 86_400_000, "Relance dans 2 jours")}>
          Dans 2 jours
        </button>
        <input type="date" value={custom} onChange={(event) => setCustom(event.target.value)} className="h-9 rounded-lg bg-slate-50 px-2 text-[13px] ring-1 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/10" />
        {custom && (
          <button type="button" className={cn(chip, "bg-slate-900 text-white dark:bg-white dark:text-slate-900")} onClick={() => plan(`${custom}T12:00:00Z`, "Relance programmée")}>
            OK
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- Checklist pendant le call ---------- */

export function CallChecklist({ candidate, onAct }: { candidate: Candidate; onAct: Act }) {
  const lead = candidate.leadId;
  if (!lead) return null;
  const done = candidate.checklist ?? {};
  const count = CALL_CHECKLIST.filter((item) => done[item.key]).length;
  return (
    <div className="mb-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <p className="mb-2 flex items-baseline justify-between gap-2 text-[14px] font-bold">
        Pendant le call : coche ce qui est vérifié
        <span className={cn("text-[12px]", count === CALL_CHECKLIST.length ? "text-green-700" : "text-slate-500")}>
          {count}/{CALL_CHECKLIST.length}
        </span>
      </p>
      <ul className="space-y-1">
        {CALL_CHECKLIST.map((item) => {
          const checked = Boolean(done[item.key]);
          return (
            <li key={item.key}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => void onAct({ action: "update-lead", id: lead, checklist: { [item.key]: !checked } })}
                className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-left text-[13.5px]"
              >
                <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2", checked ? "border-green-600 bg-green-600" : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900")}>
                  {checked && <Check className="h-4 w-4 text-white" strokeWidth={3.5} />}
                </span>
                <span className={checked ? "font-semibold" : ""}>{item.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11.5px] text-slate-500">Ne demande aucun document sensible pendant le call : ils sont envoyés plus tard, par un canal sécurisé.</p>
    </div>
  );
}

/* ---------- Statut à la main ---------- */

export function StatusPicker({ candidate, onAct }: { candidate: Candidate; onAct: Act }) {
  const lead = candidate.leadId;
  if (!lead) return null;
  const current = candidate.callStatus ?? "todo";
  return (
    <details className="mb-4 rounded-xl ring-1 ring-slate-900/10 dark:ring-white/10">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[14px] font-bold">
        <span>Changer le statut</span>
        <StatusPill status={candidateStatus(candidate)} />
      </summary>
      <div className="flex flex-wrap gap-1.5 px-3 pb-3">
        {MANUAL_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => void onAct({ action: "update-lead", id: lead, callStatus: status }, `Statut : ${STORED_LABEL[status]}`)}
            className={cn("rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ring-1 ring-slate-900/10 dark:ring-white/10", current === status ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-white dark:bg-slate-900")}
          >
            {STORED_LABEL[status]}
          </button>
        ))}
      </div>
      <p className="px-3 pb-3 text-[11.5px] text-slate-500">Meeting Booked, Confirmed et No-show se mettent tout seuls avec le rendez-vous.</p>
    </details>
  );
}

/* ---------- Tous les messages (au cas où) ---------- */

export function AllMessages({ candidate, onAct }: { candidate: Candidate; onAct: Act }) {
  const phone = digits(candidate.phone);
  const keys: MessageKey[] = candidate.meeting && candidate.meeting.status === "booked" ? ["welcome", "confirm", "meet"] : ["first", "relaunch", "reschedule"];
  return (
    <details className="mb-4 rounded-xl ring-1 ring-slate-900/10 dark:ring-white/10">
      <summary className="cursor-pointer list-none px-3 py-2.5 text-[14px] font-bold">Les autres messages</summary>
      <div className="space-y-3 px-3 pb-3">
        {keys.map((key) => {
          const text = messageText(key, candidate);
          return (
            <div key={key}>
              <p className="mb-1 text-[12.5px] font-bold text-slate-600 dark:text-slate-300">{MESSAGE_TITLE[key]}</p>
              <p className="mb-1.5 whitespace-pre-line rounded-lg bg-slate-50 p-2.5 text-[12.5px] leading-relaxed dark:bg-slate-800/60">{text}</p>
              <div className="flex gap-2">
                {phone && (
                  <a href={whatsappUrl(phone, text)} target="_blank" rel="noreferrer" onClick={() => void markSent(key, candidate, onAct)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-[12.5px] font-bold text-white">
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                )}
                <button type="button" onClick={() => copyText(text, "Message")} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-[12.5px] font-bold dark:bg-slate-800">
                  <Copy className="h-4 w-4" /> Copier
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

/** Le bouton « Copier le lien Meet ». */
export function CopyMeetLink({ meeting }: { meeting: Meeting | null }) {
  if (!meeting?.joinUrl) return null;
  return (
    <button type="button" onClick={() => copyText(meeting.joinUrl, "Lien Meet")} className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-[13px] font-bold dark:bg-slate-800">
      <Link2 className="h-4 w-4" /> Copier le lien Meet
    </button>
  );
}
