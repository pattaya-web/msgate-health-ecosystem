"use client";

import { useEffect, useState } from "react";
import { BellRing, Loader2, Mail, MessageSquareText, Send } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/**
 * Messages automatiques aux prospects (admin) : ce qui part tout seul, les
 * interrupteurs mail / SMS, le pseudo Telegram de la closeuse tagué dans les
 * rappels, un test vers soi-même et le journal des envois.
 */

type Kind = "nobook" | "confirm" | "r120" | "start";
type View = {
  settings: { email: boolean; sms: boolean; telegramMention: string; since: string };
  mailbox: string;
  smsReady: boolean;
  twilio: { sid: string; from: string; tokenSet: boolean };
  upcoming: Array<{ at: string; name: string; kind: Kind; label: string }>;
  log: Array<{ at: string; name: string; kind: string; email: string; sms: string }>;
  results?: Array<{ kind: Kind; email: string; sms: string }>;
};

const KIND_LABEL: Record<string, string> = {
  nobook: "Qualifié sans call (lien pour réserver)",
  confirm: "Confirmation (Zoom + agenda)",
  r120: "Rappel 2 h (Zoom + agenda)",
  start: "C'est l'heure (Zoom)",
  test: "Test",
};

const card = "rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]";
const field = "h-9 w-full rounded-lg bg-slate-50 px-3 text-[13px] outline-none ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10";

const TIMELINE: Array<[string, string, string]> = [
  ["Qualifié sans call", "Prospect : mail + SMS « choisis ton créneau » avec le lien de réservation", "10 min après sa candidature s'il n'a pas réservé, une seule fois (Kelly l'appelle aussi)"],
  ["Call posé", "Prospect : mail + SMS de confirmation, lien Zoom et « Ajouter à l'agenda »", "réservé sur ibostate.com, posé à la main depuis la fiche du lead, ou déplacé"],
  ["2 h avant", "Prospect : mail + SMS de rappel, lien Zoom et agenda · Kelly : rappel Telegram", "3 mails par call, pas un de plus"],
  ["30 min avant", "Kelly : « tu as un call dans 30 minutes avec X »", ""],
  ["À l'heure", "Prospect : « je vous attends sur le Zoom » · Kelly : « rejoins le Zoom »", ""],
];

function short(iso: string, tz: string) {
  try {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: tz, weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function okText(value: string) {
  return value === "ok" ? "✓" : value;
}

export function AutoMessagesCard({ tz }: { tz: string }) {
  const [view, setView] = useState<View | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [twilio, setTwilio] = useState<{ sid: string; token: string; from: string } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/closer/auto", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<View>) : null))
      .then((body) => {
        if (alive && body) setView(body);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  async function post(payload: Record<string, unknown>, label: string) {
    setBusy(label);
    try {
      const response = await fetch("/api/closer/auto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const body = (await response.json().catch(() => ({}))) as View & { error?: string };
      if (!response.ok) throw new Error(body.error || "Échec");
      setView(body);
      return body;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Échec");
      return null;
    } finally {
      setBusy(null);
    }
  }

  if (!view) {
    return (
      <div className={cn(card, "flex items-center gap-2 text-[13px] text-slate-500")}>
        <Loader2 className="h-4 w-4 animate-spin" /> Messages automatiques…
      </div>
    );
  }

  const s = view.settings;

  return (
    <div className={cn(card, "space-y-4")}>
      <div className="flex items-center gap-2">
        <BellRing className="h-4 w-4 text-sky-600" />
        <h3 className="text-[15px] font-bold">Messages automatiques</h3>
      </div>

      <ol className="space-y-1.5">
        {TIMELINE.map(([when, what, note]) => (
          <li key={when} className="flex gap-3 text-[13px]">
            <span className="w-24 shrink-0 font-semibold text-slate-500">{when}</span>
            <span>
              {what}
              {note ? <span className="text-slate-400"> · {note}</span> : null}
            </span>
          </li>
        ))}
      </ol>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void post({ action: "save", email: !s.email }, "email")}
          className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[13px] ring-1", s.email ? "bg-green-50 ring-green-300 dark:bg-green-500/10" : "bg-slate-50 ring-slate-900/10 dark:bg-slate-800")}
        >
          <Mail className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            <b>Mails {s.email ? "activés" : "coupés"}</b>
            <br />
            <span className="text-[11.5px] text-slate-500">{view.mailbox ? `depuis ${view.mailbox}` : "boîte mail commune pas réglée (page Mail)"}</span>
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", s.email ? "bg-green-600 text-white" : "bg-slate-300 text-slate-700")}>{s.email ? "ON" : "OFF"}</span>
        </button>
        <button
          type="button"
          onClick={() => void post({ action: "save", sms: !s.sms }, "sms")}
          className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[13px] ring-1", s.sms && view.smsReady ? "bg-green-50 ring-green-300 dark:bg-green-500/10" : "bg-slate-50 ring-slate-900/10 dark:bg-slate-800")}
        >
          <MessageSquareText className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            <b>SMS {s.sms ? "activés" : "coupés"}</b>
            <br />
            <span className={cn("text-[11.5px]", view.smsReady ? "text-slate-500" : "text-amber-700")}>{view.smsReady ? "via Twilio" : "Twilio pas encore branché : aucun SMS ne part"}</span>
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", s.sms ? "bg-green-600 text-white" : "bg-slate-300 text-slate-700")}>{s.sms ? "ON" : "OFF"}</span>
        </button>
      </div>

      {/* Le compte Twilio : collé ici une fois, le jeton reste sur le serveur. */}
      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <p className="mb-2 text-[12.5px] font-semibold">
          Compte Twilio (pour les SMS){view.smsReady ? <span className="ml-1 text-green-700">✓ branché</span> : null}
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            value={twilio?.sid ?? view.twilio.sid}
            onChange={(e) => setTwilio({ sid: e.target.value, token: twilio?.token ?? "", from: twilio?.from ?? view.twilio.from })}
            placeholder="Account SID (AC…)"
            className={field}
          />
          <input
            value={twilio?.token ?? ""}
            onChange={(e) => setTwilio({ sid: twilio?.sid ?? view.twilio.sid, token: e.target.value, from: twilio?.from ?? view.twilio.from })}
            placeholder={view.twilio.tokenSet ? "Auth Token (déjà enregistré)" : "Auth Token"}
            type="password"
            autoComplete="off"
            className={field}
          />
          <input
            value={twilio?.from ?? view.twilio.from}
            onChange={(e) => setTwilio({ sid: twilio?.sid ?? view.twilio.sid, token: twilio?.token ?? "", from: e.target.value })}
            placeholder="Numéro Twilio (+1…)"
            className={field}
          />
        </div>
        <button
          type="button"
          disabled={!twilio || busy === "twilio"}
          onClick={() =>
            void post({ action: "save", twilioSid: twilio?.sid, twilioToken: twilio?.token, twilioFrom: twilio?.from }, "twilio").then((ok) => {
              if (ok) {
                setTwilio(null);
                toast.success("Compte Twilio enregistré");
              }
            })
          }
          className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
        >
          Enregistrer Twilio
        </button>
      </div>

      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <p className="mb-2 text-[12.5px] font-semibold">Tester sur toi (les 4 messages, avec un faux call dans 3 h)</p>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="ton mail" type="email" className={field} />
          <input value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="ton numéro (+1… ou +33…)" className={field} />
          <button
            type="button"
            disabled={busy === "test"}
            onClick={() =>
              void post({ action: "test", testEmail, testPhone, kind: "all" }, "test").then((body) => {
                if (body?.results) toast.success("Test envoyé : regarde ta boîte mail (et tes SMS)");
              })
            }
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
          >
            {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Envoyer le test
          </button>
        </div>
        {view.results ? (
          <ul className="mt-2 space-y-0.5 text-[12px]">
            {view.results.map((result) => (
              <li key={result.kind}>
                {KIND_LABEL[result.kind]} : mail {okText(result.email)} · SMS {okText(result.sms)}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <p className="mb-1 text-[12.5px] font-semibold">Prochains envois (24 h)</p>
          {view.upcoming.length ? (
            <ul className="space-y-1 text-[12.5px]">
              {view.upcoming.map((item) => (
                <li key={`${item.name}-${item.kind}-${item.at}`} className="flex gap-2">
                  <span className="w-28 shrink-0 text-slate-500">{short(item.at, tz)}</span>
                  <span className="truncate">
                    {item.label} · <b>{item.name}</b>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-slate-400">Rien de prévu pour l&apos;instant.</p>
          )}
        </div>
        <div>
          <p className="mb-1 text-[12.5px] font-semibold">Derniers envois</p>
          {view.log.length ? (
            <ul className="max-h-56 space-y-1 overflow-y-auto text-[12px]">
              {view.log.slice(0, 25).map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="flex gap-2">
                  <span className="w-28 shrink-0 text-slate-500">{short(entry.at, tz)}</span>
                  <span className="min-w-0">
                    {KIND_LABEL[entry.kind] ?? entry.kind} · <b>{entry.name}</b>
                    <span className="block truncate text-slate-400">
                      mail {okText(entry.email)} · SMS {okText(entry.sms)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-slate-400">Aucun envoi pour l&apos;instant.</p>
          )}
        </div>
      </div>
    </div>
  );
}
