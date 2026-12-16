"use client";

import type { AccountView } from "@/components/relais/shared";

/** « Boîte mail IBO » : le choix de la boîte, juste le nom de l'IBO. */
export function MailboxSelect({
  accounts,
  value,
  onChange,
}: {
  accounts: AccountView[];
  value: string;
  onChange: (id: string) => void;
}) {
  const current = accounts.find((account) => account.id === value);
  return (
    <label className="flex items-center gap-2.5">
      <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">Boîte mail IBO</span>
      <span className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 h-2.5 w-2.5 rounded-full" style={{ background: current?.color ?? "#94a3b8" }} />
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 min-w-[220px] rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-[14px] font-medium text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {labelOf(account.name)}
              {account.status === "erreur" ? " — erreur de connexion" : ""}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

/** Le nom tel qu'il a été tapé, parenthèse refermée si elle a été oubliée. */
function labelOf(name: string) {
  const open = (name.match(/\(/g) ?? []).length;
  const close = (name.match(/\)/g) ?? []).length;
  return open > close ? `${name.trim()}${")".repeat(open - close)}` : name;
}
