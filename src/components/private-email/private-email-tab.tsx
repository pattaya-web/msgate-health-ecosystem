"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Loader2, Mail, Plus, RefreshCw, Search, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { useUiLang } from "@/components/i18n/dom-translator";
import type { DnsCheck, MailDomainView } from "@/lib/private-email/dns";
import { cn } from "@/lib/utils";

/**
 * Onglet « Private Email » : les domaines des LLC (boutiques, pages agence,
 * ou ajoutés à la main), leurs boîtes pro et les DNS à poser.
 *
 * Namecheap Private Email n'a pas d'API pour créer une boîte : « Créer »
 * note l'adresse, la copie et ouvre le tableau de bord Namecheap, où l'on
 * fait Private Email → Manage → Create Mailbox. On revient cocher « Faite ».
 */

type Server = { host: string; imap: string; smtp: string; webmail: string; dashboard: string };

const QUICK = ["contact", "support", "info", "billing", "orders"];

const field = "h-8 rounded-lg bg-slate-50 px-2.5 text-[12px] outline-none ring-1 ring-slate-900/[0.06] focus:ring-slate-900/20 dark:bg-slate-800";

async function copy(text: string, label = "Copié") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(label);
  } catch {
    toast.error("Copie impossible");
  }
}

export function PrivateEmailTab() {
  const [domains, setDomains] = useState<MailDomainView[] | null>(null);
  const [server, setServer] = useState<Server | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [newDomain, setNewDomain] = useState("");
  const [newLegal, setNewLegal] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/private-email");
    const data = (await res.json().catch(() => ({}))) as { domains?: MailDomainView[]; server?: Server; error?: string };
    if (!res.ok || !data.domains) {
      toast.error(data.error || "Lecture impossible");
      setDomains([]);
      return;
    }
    setDomains(data.domains);
    if (data.server) setServer(data.server);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const post = useCallback(async (payload: Record<string, string>) => {
    const res = await fetch("/api/private-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = (await res.json().catch(() => ({}))) as { domains?: MailDomainView[]; error?: string };
    if (!res.ok || !data.domains) {
      toast.error(data.error || "Enregistrement impossible");
      return false;
    }
    setDomains(data.domains);
    return true;
  }, []);

  const addDomain = async () => {
    if (!newDomain.trim()) return;
    setBusy(true);
    const ok = await post({ action: "add-domain", domain: newDomain, legalName: newLegal });
    setBusy(false);
    if (ok) {
      const clean = newDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
      setOpen(clean);
      setNewDomain("");
      setNewLegal("");
      toast.success("Domaine ajouté");
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!domains) return [];
    if (!q) return domains;
    return domains.filter((item) =>
      [item.domain, item.legalName, ...item.sources.map((source) => source.name), ...item.mailboxes.map((box) => box.address)].some((value) => value.toLowerCase().includes(q))
    );
  }, [domains, query]);

  const totals = useMemo(() => {
    const boxes = (domains ?? []).flatMap((item) => item.mailboxes);
    return { domains: domains?.length ?? 0, created: boxes.filter((box) => box.status === "created").length, todo: boxes.filter((box) => box.status === "todo").length };
  }, [domains]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-white p-3 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70">
        <div className="flex flex-wrap items-start gap-3">
          <Mail className="mt-0.5 h-4 w-4 text-sky-500" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold">Boîtes mail pro des LLC · Namecheap Private Email</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">
              Namecheap n&apos;a pas d&apos;API pour créer une boîte. « Créer » note l&apos;adresse, la copie et ouvre Namecheap : Private Email → Manage → Create Mailbox, colle l&apos;adresse, choisis le mot de passe là-bas. Reviens cocher « Faite ». Aucun mot de passe n&apos;est gardé ici.
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {`${totals.domains} domaine(s) · ${totals.created} boîte(s) faite(s) · ${totals.todo} à créer`}
            </p>
          </div>
          {server ? (
            <div className="flex gap-1.5">
              <a href={server.dashboard} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[12px] font-semibold text-white dark:bg-white dark:text-slate-900">
                <ExternalLink className="h-3.5 w-3.5" />
                Namecheap
              </a>
              <a href={server.webmail} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-[12px] font-semibold hover:bg-slate-200 dark:bg-slate-800">
                <ExternalLink className="h-3.5 w-3.5" />
                Webmail
              </a>
            </div>
          ) : null}
        </div>
        {server ? (
          <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500 dark:bg-slate-800/60">
            {`Serveur ${server.host} · IMAP ${server.imap} · SMTP ${server.smtp} · identifiant = l'adresse complète`}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Chercher un domaine, une LLC, une adresse…" className={cn(field, "w-full pl-8")} />
        </div>
        <input value={newDomain} onChange={(event) => setNewDomain(event.target.value)} placeholder="nouveau-domaine.com" className={cn(field, "w-44")} onKeyDown={(event) => event.key === "Enter" && void addDomain()} />
        <input value={newLegal} onChange={(event) => setNewLegal(event.target.value)} placeholder="Nom de la LLC (facultatif)" className={cn(field, "w-52")} onKeyDown={(event) => event.key === "Enter" && void addDomain()} />
        <button type="button" onClick={() => void addDomain()} disabled={busy || !newDomain.trim()} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-600 px-3 text-[12px] font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Ajouter le domaine
        </button>
      </div>

      {domains === null ? <p className="text-[12px] text-slate-400">Chargement…</p> : null}
      {domains && !shown.length ? (
        <p className="rounded-xl bg-white p-4 text-center text-[12px] text-slate-400 ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70">
          {domains.length ? "Aucun domaine ne correspond." : "Aucun domaine pour l'instant : renseigne le domaine d'une boutique ou d'une page agence, ou ajoute-le ici."}
        </p>
      ) : null}

      <div className="space-y-2">
        {shown.map((item) => (
          <DomainCard key={item.domain} item={item} server={server} open={open === item.domain} onToggle={() => setOpen(open === item.domain ? null : item.domain)} post={post} />
        ))}
      </div>
    </div>
  );
}

function DomainCard({
  item,
  server,
  open,
  onToggle,
  post,
}: {
  item: MailDomainView;
  server: Server | null;
  open: boolean;
  onToggle: () => void;
  post: (payload: Record<string, string>) => Promise<boolean>;
}) {
  const [local, setLocal] = useState("");
  const [dkim, setDkim] = useState(item.dkim);
  const [check, setCheck] = useState<DnsCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  // Les fenêtres de confirmation du navigateur échappent au dictionnaire : leur texte suit la langue ici.
  const en = useUiLang() === "en";

  const addresses = new Set(item.mailboxes.map((box) => box.address));
  const suggestions = [...item.expected, ...QUICK.map((name) => `${name}@${item.domain}`)].filter((address, index, all) => !addresses.has(address) && all.indexOf(address) === index);
  const done = item.mailboxes.filter((box) => box.status === "created").length;

  const runCheck = async () => {
    setChecking(true);
    const res = await fetch(`/api/private-email?check=${encodeURIComponent(item.domain)}`);
    const data = (await res.json().catch(() => ({}))) as { check?: DnsCheck; error?: string };
    setChecking(false);
    if (data.check) setCheck(data.check);
    else toast.error(data.error || "Lecture du DNS impossible");
  };

  const create = async (address: string) => {
    setPending(address);
    const ok = await post({ action: "add-mailbox", domain: item.domain, address });
    setPending(null);
    if (!ok) return;
    setLocal("");
    await copy(address, `${address} copiée · crée-la dans Namecheap`);
    if (server) window.open(server.dashboard, "_blank", "noopener");
  };

  const createTyped = () => {
    const name = local.trim().toLowerCase().replace(/@.*$/, "");
    if (name) void create(`${name}@${item.domain}`);
  };

  const required = item.records.filter((record) => record.required);
  const okCount = check ? required.filter((record) => check[record.id]).length : null;

  return (
    <div className="rounded-xl bg-white ring-1 ring-slate-900/[0.06] dark:bg-slate-900/70">
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold" translate="no">
            {item.domain}
          </p>
          <p className="truncate text-[11px] text-slate-500">
            <span translate="no">{item.legalName || "—"}</span>
            {item.sources.map((source) => (
              <span key={`${source.kind}-${source.name}`} className="ml-1.5 rounded bg-slate-100 px-1.5 py-px text-[10px] font-semibold text-slate-500 dark:bg-slate-800">
                {source.kind === "shop" ? "Boutique" : "Page agence"} · <span translate="no">{source.name}</span>
              </span>
            ))}
            {item.manual ? <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-px text-[10px] font-semibold text-slate-500 dark:bg-slate-800">Ajouté à la main</span> : null}
          </p>
        </div>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", done ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-slate-800")}>
          {`${done}/${item.mailboxes.length} boîte(s)`}
        </span>
        <ChevronDown className={cn("h-4 w-4 text-slate-400 transition", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="grid gap-4 border-t border-slate-900/[0.06] p-3 lg:grid-cols-2 dark:border-white/10">
          <div className="space-y-2">
            <p className="text-[12px] font-semibold">Boîtes</p>
            {item.mailboxes.length ? (
              <ul className="space-y-1">
                {item.mailboxes.map((box) => (
                  <li key={box.address} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60">
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium" translate="no">
                      {box.address}
                    </span>
                    <span className={cn("rounded-full px-2 py-px text-[10.5px] font-semibold", box.status === "created" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300")}>
                      {box.status === "created" ? "Faite" : "À créer"}
                    </span>
                    <button type="button" title="Copier l'adresse" onClick={() => void copy(box.address)} className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-900">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {box.status === "created" ? (
                      <button type="button" title="Remettre à créer" onClick={() => void post({ action: "set-status", domain: item.domain, address: box.address, status: "todo" })} className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-900">
                        <Undo2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button type="button" onClick={() => void post({ action: "set-status", domain: item.domain, address: box.address, status: "created" })} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700">
                        <Check className="h-3 w-3" />
                        Faite
                      </button>
                    )}
                    <button
                      type="button"
                      title="Retirer de la liste (ne supprime rien chez Namecheap)"
                      onClick={() => {
                        if (window.confirm(en ? `Remove ${box.address} from the list? The mailbox at Namecheap is not touched.` : `Retirer ${box.address} de la liste ? La boîte chez Namecheap n'est pas touchée.`)) void post({ action: "remove-mailbox", domain: item.domain, address: box.address });
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600 dark:hover:bg-slate-900"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11.5px] text-slate-400">Aucune boîte notée pour ce domaine.</p>
            )}

            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((address) => (
                <button
                  key={address}
                  type="button"
                  disabled={pending !== null}
                  onClick={() => void create(address)}
                  title={item.expected.includes(address) ? "Adresse affichée sur la boutique ou la page" : "Créer cette boîte"}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold disabled:opacity-50",
                    item.expected.includes(address) ? "bg-sky-100 text-sky-700 hover:bg-sky-200 dark:bg-sky-500/15 dark:text-sky-300" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  )}
                >
                  {pending === address ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                  <span translate="no">{address.replace(`@${item.domain}`, "@")}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex min-w-0 flex-1 items-center rounded-lg bg-slate-50 ring-1 ring-slate-900/[0.06] dark:bg-slate-800">
                <input value={local} onChange={(event) => setLocal(event.target.value)} onKeyDown={(event) => event.key === "Enter" && createTyped()} placeholder="nom" className="h-8 min-w-0 flex-1 bg-transparent px-2.5 text-right text-[12px] outline-none" />
                <span className="pr-2.5 text-[12px] text-slate-400" translate="no">{`@${item.domain}`}</span>
              </div>
              <button type="button" onClick={createTyped} disabled={!local.trim() || pending !== null} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-600 px-3 text-[12px] font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
                <ExternalLink className="h-3.5 w-3.5" />
                Créer
              </button>
            </div>

            <div className="pt-2">
              <p className="text-[12px] font-semibold">Clé DKIM</p>
              <p className="text-[11px] text-slate-500">Namecheap → Private Email → Manage → DKIM → Generate puis Show DKIM. Colle la valeur ici pour l&apos;avoir dans le tableau DNS.</p>
              <div className="mt-1 flex gap-1.5">
                <input value={dkim} onChange={(event) => setDkim(event.target.value)} placeholder="v=DKIM1;k=rsa;p=MIIBIjANB…" className={cn(field, "min-w-0 flex-1 font-mono text-[11px]")} />
                <button type="button" onClick={() => void post({ action: "set-dkim", domain: item.domain, dkim }).then((ok) => ok && toast.success("Clé DKIM enregistrée"))} disabled={dkim === item.dkim} className="inline-flex h-8 items-center rounded-lg bg-slate-900 px-3 text-[12px] font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900">
                  Enregistrer
                </button>
              </div>
            </div>

            {item.manual ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(en ? `Remove ${item.domain} and its mailboxes from this list? Nothing is touched at Namecheap.` : `Retirer ${item.domain} et ses boîtes de cette liste ? Rien n'est touché chez Namecheap.`)) void post({ action: "remove-domain", domain: item.domain });
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600"
              >
                <X className="h-3 w-3" />
                Retirer ce domaine de la liste
              </button>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <p className="flex-1 text-[12px] font-semibold">DNS à poser</p>
              {okCount !== null ? (
                <span className={cn("text-[11px] font-semibold", okCount === required.length ? "text-emerald-600" : "text-amber-600")}>{`${okCount}/${required.length} en place`}</span>
              ) : null}
              <button type="button" onClick={() => void runCheck()} disabled={checking} className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 text-[11.5px] font-semibold hover:bg-slate-200 disabled:opacity-60 dark:bg-slate-800">
                {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Vérifier le DNS
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Domaine chez Namecheap : Domain List → Manage → Advanced DNS → Mail Settings = « Private Email » pose MX et SPF tout seuls. Ajoute ensuite DKIM et DMARC. Ailleurs, pose tout à la main.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="text-left text-slate-400">
                    <th className="py-1 pr-2 font-semibold">Type</th>
                    <th className="py-1 pr-2 font-semibold">Hôte</th>
                    <th className="py-1 pr-2 font-semibold">Valeur</th>
                    <th className="py-1" />
                  </tr>
                </thead>
                <tbody>
                  {item.records.map((record) => {
                    const state = check ? check[record.id] : undefined;
                    const placeholder = record.id === "dkim" && !item.dkim;
                    return (
                      <tr key={record.id} className={cn("border-t border-slate-900/[0.05] align-top dark:border-white/5", !record.required && "text-slate-400")}>
                        <td className="py-1.5 pr-2 font-semibold">
                          {record.type}
                          {record.priority ? <span className="ml-1 font-normal text-slate-400">{record.priority}</span> : null}
                        </td>
                        <td className="py-1.5 pr-2 font-mono" translate="no">
                          {record.host}
                        </td>
                        <td className="max-w-[260px] py-1.5 pr-2">
                          <span className={cn("block break-all font-mono", placeholder && "italic text-slate-400")} translate={placeholder ? undefined : "no"}>
                            {record.value}
                          </span>
                          {record.note ? <span className="block text-[10px] text-slate-400">{record.note}</span> : null}
                          {!record.required ? <span className="block text-[10px] text-slate-400">Facultatif (configuration auto des logiciels mail)</span> : null}
                        </td>
                        <td className="whitespace-nowrap py-1.5 text-right">
                          {state === true ? <Check className="inline h-3.5 w-3.5 text-emerald-600" /> : state === false ? <X className={cn("inline h-3.5 w-3.5", record.required ? "text-rose-500" : "text-slate-300")} /> : null}
                          {!placeholder ? (
                            <button type="button" title="Copier la valeur" onClick={() => void copy(record.value)} className="ml-1 rounded p-0.5 text-slate-400 hover:text-slate-700">
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
