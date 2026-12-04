"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Mail,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import type { CloserMail } from "@/app/api/closer/route";
import { cn } from "@/lib/utils";

/**
 * La boîte mail commune des closers (Private Email de Namecheap) : tout le
 * monde voit l'adresse et le mot de passe, les copie d'un geste et ouvre le
 * webmail ; l'admin les saisit une fois pour toute l'équipe.
 */

const WEBMAIL_URL = "https://privateemail.com";
const card =
  "rounded-2xl bg-white p-4 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70 dark:ring-white/[0.06]";
const field =
  "h-9 w-full rounded-lg bg-slate-50 px-3 text-[13px] outline-none ring-1 ring-slate-900/10 focus:bg-white dark:bg-slate-800 dark:ring-white/10";

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (text: string, what: string) =>
    void navigator.clipboard.writeText(text).then(
      () => {
        setCopied(what);
        toast.success(`${what} copié`);
        setTimeout(
          () => setCopied((current) => (current === what ? null : current)),
          1800,
        );
      },
      () => toast.error("Copie impossible : sélectionne le texte à la main"),
    );
  return { copied, copy };
}

function Row({
  label,
  value,
  shown,
  onCopy,
  copied,
  extra,
}: {
  label: string;
  value: string;
  shown: string;
  onCopy: () => void;
  copied: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-900/[0.05] dark:bg-slate-800/60 dark:ring-white/[0.05]">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <div className="mt-1 flex items-center gap-2">
        <p
          className="min-w-0 flex-1 select-all truncate font-mono text-[15px] font-semibold"
          title={label === "Adresse" ? value : undefined}
        >
          {shown}
        </p>
        {extra}
        <button
          type="button"
          onClick={onCopy}
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[12px] font-bold text-white",
            copied
              ? "bg-green-600"
              : "bg-slate-900 dark:bg-white dark:text-slate-900",
          )}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copié" : "Copier"}
        </button>
      </div>
    </div>
  );
}

/** La boîte, prête à ouvrir (closers et admin). */
export function CloserMailCard({ mail }: { mail: CloserMail | null }) {
  const [visible, setVisible] = useState(false);
  const { copied, copy } = useCopy();

  if (!mail) {
    return (
      <div className={cn(card, "text-[13px] text-slate-500")}>
        <p className="flex items-center gap-2 text-[15px] font-bold text-slate-900 dark:text-white">
          <Mail className="h-4 w-4" /> Boîte mail de l&apos;équipe
        </p>
        <p className="mt-1">
          La boîte mail n&apos;est pas encore enregistrée. Demande à Mady de
          l&apos;ajouter.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={card}>
        <p className="flex items-center gap-2 text-[15px] font-bold">
          <Mail className="h-4 w-4" /> Boîte mail de l&apos;équipe
        </p>
        <p className="mb-3 text-[12.5px] text-slate-500">
          Copie l&apos;adresse puis le mot de passe, ouvre le webmail et
          colle-les. L&apos;identifiant, c&apos;est l&apos;adresse complète.
        </p>
        <div className="space-y-2">
          <Row
            label="Adresse"
            value={mail.address}
            shown={mail.address}
            copied={copied === "Adresse"}
            onCopy={() => copy(mail.address, "Adresse")}
          />
          {mail.password ? (
            <Row
              label="Mot de passe"
              value={mail.password}
              shown={
                visible
                  ? mail.password
                  : "•".repeat(Math.min(Math.max(mail.password.length, 8), 16))
              }
              copied={copied === "Mot de passe"}
              onCopy={() => copy(mail.password, "Mot de passe")}
              extra={
                <button
                  type="button"
                  onClick={() => setVisible((v) => !v)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white ring-1 ring-slate-900/10 dark:bg-slate-900 dark:ring-white/10"
                  aria-label={
                    visible
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                  title={visible ? "Masquer" : "Afficher"}
                >
                  {visible ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              }
            />
          ) : (
            <p className="rounded-xl bg-amber-50 p-3 text-[13px] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              Mot de passe pas encore enregistré : demande-le à Mady.
            </p>
          )}
        </div>
        <a
          href={WEBMAIL_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 text-[15px] font-bold text-white"
        >
          <ExternalLink className="h-4 w-4" /> Ouvrir le webmail
        </a>
      </div>

      <div className={cn(card, "text-[13px]")}>
        <p className="flex items-center gap-2 text-[14px] font-bold">
          <Smartphone className="h-4 w-4" /> Sur ton téléphone (Mail, Gmail,
          Outlook…)
        </p>
        <p className="mt-1 text-slate-500">
          Ajoute un compte « Autre » (IMAP) avec l&apos;adresse et le mot de
          passe ci-dessus, puis :
        </p>
        <ul className="mt-2 space-y-1">
          <li>
            Réception (IMAP) :{" "}
            <b className="font-mono">mail.privateemail.com</b> · port <b>993</b>{" "}
            · SSL
          </li>
          <li>
            Envoi (SMTP) : <b className="font-mono">mail.privateemail.com</b> ·
            port <b>465</b> · SSL
          </li>
        </ul>
      </div>
    </div>
  );
}

/** Ce que voit l'admin en plus : l'adresse et le mot de passe de la boîte commune, à saisir ou changer. */
export function AdminMailForm({
  mail,
  onAct,
}: {
  mail: CloserMail | null;
  onAct: (body: Record<string, unknown>, done?: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<{ address?: string; password?: string }>(
    {},
  );
  const address = draft.address ?? mail?.address ?? "";
  const password = draft.password ?? "";
  const changed =
    address.trim().toLowerCase() !== (mail?.address ?? "") ||
    password.trim() !== "";

  return (
    <div className={card}>
      <p className="text-[14px] font-bold">Modifier la boîte (admin)</p>
      <p className="mb-3 text-[12.5px] text-slate-500">
        Une seule boîte pour tous les closers. Laisse le mot de passe vide pour
        garder l&apos;ancien.
      </p>
      <div className="grid gap-1.5 sm:grid-cols-[1fr_1fr_auto]">
        <input
          value={address}
          onChange={(e) => setDraft({ ...draft, address: e.target.value })}
          placeholder="adresse@domaine.com"
          className={field}
          autoCapitalize="none"
          autoComplete="off"
          inputMode="email"
          aria-label="Adresse de la boîte mail"
        />
        <input
          value={password}
          onChange={(e) => setDraft({ ...draft, password: e.target.value })}
          placeholder={
            mail?.password
              ? "Nouveau mot de passe (sinon garde l'ancien)"
              : "Mot de passe de la boîte"
          }
          className={field}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          aria-label="Mot de passe de la boîte mail"
        />
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={!changed || !address.trim()}
            onClick={() =>
              void onAct(
                {
                  action: "set-mail",
                  mailAddress: address,
                  mailPassword: password,
                },
                "Boîte mail enregistrée",
              ).then((ok) => {
                if (ok) setDraft({});
              })
            }
            className="h-9 shrink-0 rounded-lg bg-slate-900 px-3 text-[12px] font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
          >
            Enregistrer
          </button>
          {mail ? (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Retirer la boîte mail de la page des closers ?",
                  )
                )
                  void onAct(
                    { action: "set-mail", mailAddress: "" },
                    "Boîte mail retirée",
                  );
              }}
              className="h-9 shrink-0 rounded-lg bg-slate-100 px-2.5 text-[12px] font-semibold dark:bg-slate-800"
            >
              Retirer
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
