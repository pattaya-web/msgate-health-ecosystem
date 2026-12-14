import { promises as dns } from "dns";
import type { Mailbox } from "@/lib/private-email/store";

/**
 * Les enregistrements DNS de Namecheap Private Email pour un domaine
 * (doc Namecheap, articles 1340 et 10383, lus le 14/12/2026), et leur
 * vérification en direct.
 *
 * Domaine aux DNS Namecheap (BasicDNS) : Domain List → Manage → Advanced DNS
 * → Mail Settings = « Private Email » pose MX et SPF tout seul ; le DKIM
 * aussi en général. Ailleurs, on les pose à la main.
 */

export type DnsRecord = {
  id: "mx1" | "mx2" | "spf" | "dkim" | "dmarc" | "autodiscover" | "autoconfig" | "mail" | "srv";
  type: "MX" | "TXT" | "CNAME" | "SRV";
  host: string;
  value: string;
  priority?: number;
  required: boolean;
  note?: string;
};

/** Hôte DKIM des abonnements pris depuis le 02/06/2026 ; avant : default._domainkey. */
export const DKIM_HOST = "privateemail._domainkey";
export const DKIM_HOST_OLD = "default._domainkey";

export const MAIL_SERVER = {
  host: "mail.privateemail.com",
  imap: "993 (SSL) · 143 (STARTTLS)",
  smtp: "465 (SSL) · 587 (STARTTLS)",
  webmail: "https://privateemail.com",
  dashboard: "https://ap.www.namecheap.com/dashboard",
};

export function privateEmailRecords(domain: string, dkim?: string): DnsRecord[] {
  return [
    { id: "mx1", type: "MX", host: "@", value: "mx1.privateemail.com", priority: 10, required: true },
    { id: "mx2", type: "MX", host: "@", value: "mx2.privateemail.com", priority: 10, required: true },
    { id: "spf", type: "TXT", host: "@", value: "v=spf1 include:spf.privateemail.com ~all", required: true },
    {
      id: "dkim",
      type: "TXT",
      host: DKIM_HOST,
      value: dkim || "v=DKIM1;k=rsa;p=… (Namecheap → Private Email → Manage → Show DKIM)",
      required: true,
      note: "Abonnement d'avant le 02/06/2026 : hôte default._domainkey",
    },
    { id: "dmarc", type: "TXT", host: "_dmarc", value: `v=DMARC1; p=none; rua=mailto:postmaster@${domain}`, required: true },
    { id: "mail", type: "CNAME", host: "mail", value: "privateemail.com", required: false },
    { id: "autodiscover", type: "CNAME", host: "autodiscover", value: "privateemail.com", required: false },
    { id: "autoconfig", type: "CNAME", host: "autoconfig", value: "privateemail.com", required: false },
    { id: "srv", type: "SRV", host: "_autodiscover._tcp", value: "0 0 443 autodiscover.privateemail.com", required: false },
  ];
}

export type MailDomainView = {
  domain: string;
  legalName: string;
  /** Les boutiques et pages agence servies par ce domaine. */
  sources: Array<{ kind: "shop" | "bank"; name: string }>;
  /** L'adresse affichée sur la boutique ou la page (support@…), si elle est sur ce domaine. */
  expected: string[];
  manual: boolean;
  dkim: string;
  mailboxes: Mailbox[];
  records: DnsRecord[];
};


export type DnsCheck = Partial<Record<DnsRecord["id"], boolean>> & { checkedAt: string; error?: string };

const txt = (name: string) =>
  dns
    .resolveTxt(name)
    .then((rows) => rows.map((parts) => parts.join("")))
    .catch(() => [] as string[]);

/** Ce qui est déjà en place, lu dans le DNS public. */
export async function checkPrivateEmailDns(domain: string): Promise<DnsCheck> {
  const [mx, root, dkimNew, dkimOld, dmarc, cnames] = await Promise.all([
    dns.resolveMx(domain).catch(() => []),
    txt(domain),
    txt(`${DKIM_HOST}.${domain}`),
    txt(`${DKIM_HOST_OLD}.${domain}`),
    txt(`_dmarc.${domain}`),
    Promise.all(
      ["mail", "autodiscover", "autoconfig"].map((sub) =>
        dns
          .resolveCname(`${sub}.${domain}`)
          .then((rows) => rows.some((row) => row.toLowerCase().replace(/\.$/, "") === "privateemail.com"))
          .catch(() => false)
      )
    ),
  ]);
  const hosts = mx.map((row) => row.exchange.toLowerCase().replace(/\.$/, ""));
  const srv = await dns
    .resolveSrv(`_autodiscover._tcp.${domain}`)
    .then((rows) => rows.some((row) => row.name.toLowerCase().includes("privateemail.com")))
    .catch(() => false);
  return {
    mx1: hosts.includes("mx1.privateemail.com"),
    mx2: hosts.includes("mx2.privateemail.com"),
    spf: root.some((value) => /^v=spf1/i.test(value) && value.includes("spf.privateemail.com")),
    dkim: [...dkimNew, ...dkimOld].some((value) => /v=DKIM1/i.test(value) && /p=\S{20,}/.test(value)),
    dmarc: dmarc.some((value) => /^v=DMARC1/i.test(value)),
    mail: cnames[0],
    autodiscover: cnames[1],
    autoconfig: cnames[2],
    srv,
    checkedAt: new Date().toISOString(),
  };
}
