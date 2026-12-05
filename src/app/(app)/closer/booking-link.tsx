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

/** Carte de l'agenda : le lien à envoyer quand on a setté quelqu'un. */
export function BookingLinkCard() {
  const { copied, copy } = useCopy();
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]">
      <p className="flex items-center gap-2 text-[15px] font-bold">
        <Link2 className="h-4 w-4" /> Ton lien de réservation
      </p>
      <p className="mt-0.5 text-[13px] text-slate-500">
        Tu as setté quelqu&apos;un ? Envoie-lui ce lien : il choisit son créneau et le call arrive tout seul dans ton agenda. Sinon, pose-le à la main avec
        « Rendez-vous ».
      </p>
      <p className="mt-3 select-all truncate rounded-xl bg-slate-50 px-3 py-2.5 font-mono text-[14px] font-semibold ring-1 ring-slate-900/[0.05] dark:bg-slate-800/60 dark:ring-white/[0.05]">
        {BOOKING_URL}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <CopyButton label="Copier le lien" icon={Copy} dark done={copied === "Lien"} onClick={() => copy(BOOKING_URL, "Lien")} />
        <CopyButton label="Copier le message" icon={MessageSquare} done={copied === "Message"} onClick={() => copy(MESSAGE, "Message")} />
        <a
          href={BOOKING_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2.5 text-[13px] font-bold dark:bg-slate-800"
        >
          <ExternalLink className="h-4 w-4" /> Voir la page
        </a>
      </div>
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
