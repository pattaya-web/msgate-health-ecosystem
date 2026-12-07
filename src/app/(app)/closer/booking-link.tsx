"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Link2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/**
 * Le lien de réservation du closer (ibostate.com/call/) : le prospect choisit
 * lui-même son créneau, et le call arrive tout seul dans l'agenda du CRM et sur
 * Telegram. Le closer peut toujours poser le rendez-vous à la main.
 */

export const BOOKING_URL = "https://www.ibostate.com/call/";
const MESSAGE = `Here's the link to pick a time for our call: ${BOOKING_URL}`;

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (text: string, what: string) =>
    void navigator.clipboard.writeText(text).then(
      () => {
        setCopied(what);
        toast.success(`${what} copié`);
        setTimeout(() => setCopied((current) => (current === what ? null : current)), 1800);
      },
      () => toast.error("Copie impossible : sélectionne le texte à la main"),
    );
  return { copied, copy };
}

function CopyButton({ label, done, onClick, dark, icon: Icon }: { label: string; done: boolean; onClick: () => void; dark?: boolean; icon: typeof Copy }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] font-bold",
        done ? "bg-green-600 text-white" : dark ? "bg-sky-600 text-white" : "bg-slate-100 dark:bg-slate-800",
      )}
    >
      {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />} {done ? "Copié" : label}
    </button>
  );
}

/** Petit bouton de l'en-tête de l'agenda : le lien à envoyer quand on a setté quelqu'un. */
export function BookingLinkButton() {
  const { copied, copy } = useCopy();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={cn("inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[14px] font-bold", open ? "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200" : "bg-slate-100 dark:bg-slate-800")}
      >
        <Link2 className="h-4 w-4" /> <span className="hidden sm:inline">Lien de réservation</span>
        <span className="sm:hidden">Lien</span>
      </button>
      {open && (
        <>
          <button type="button" aria-label="Fermer" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-50 mt-2 lg:left-auto lg:right-0 w-[min(22rem,calc(100vw-5rem))] rounded-2xl bg-white p-3.5 shadow-xl ring-1 ring-slate-900/10 dark:bg-slate-900 dark:ring-white/10">
            <p className="text-[13px] text-slate-500">
              Tu as setté quelqu&apos;un ? Envoie-lui ce lien : il choisit son créneau et le call arrive tout seul dans ton agenda.
            </p>
            <p className="mt-2 select-all truncate rounded-xl bg-slate-50 px-3 py-2 font-mono text-[13px] font-semibold ring-1 ring-slate-900/[0.05] dark:bg-slate-800/60 dark:ring-white/[0.05]">
              {BOOKING_URL}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <CopyButton label="Copier le lien" icon={Copy} dark done={copied === "Lien"} onClick={() => copy(BOOKING_URL, "Lien")} />
              <CopyButton label="Le message" icon={MessageSquare} done={copied === "Message"} onClick={() => copy(MESSAGE, "Message")} />
            </div>
            <a
              href={BOOKING_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-2 flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] font-semibold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ExternalLink className="h-4 w-4" /> Voir la page
            </a>
          </div>
        </>
      )}
    </div>
  );
}

/** Version courte dans la fiche d'un lead, au moment de poser le rendez-vous. */
export function BookingLinkInline() {
  const { copied, copy } = useCopy();
  return (
    <div className="mb-3 rounded-xl bg-sky-50 p-3 dark:bg-sky-500/10">
      <p className="text-[13px] font-semibold text-sky-900 dark:text-sky-200">
        Envoie-lui ton lien pour qu&apos;il choisisse son créneau, ou pose le rendez-vous toi-même juste en dessous.
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <CopyButton label="Copier le lien" icon={Copy} dark done={copied === "Lien"} onClick={() => copy(BOOKING_URL, "Lien")} />
        <CopyButton label="Copier le message" icon={MessageSquare} done={copied === "Message"} onClick={() => copy(MESSAGE, "Message")} />
      </div>
    </div>
  );
}
