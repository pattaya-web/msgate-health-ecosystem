/**
 * Trouver les serveurs IMAP et SMTP d'une adresse sans rien demander à
 * l'opérateur : d'abord les hébergeurs connus par leur domaine, puis — pour
 * un domaine de boutique ou de LLC — les enregistrements MX du domaine, qui
 * disent chez qui le courrier arrive vraiment.
 *
 * C'est ce dernier point qui compte ici : `mail.<domaine>` n'existe presque
 * jamais sur les domaines posés chez Namecheap, alors que leurs MX pointent
 * tous vers privateemail.com.
 */

export type MailConfig = {
  provider: string;
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  hint?: string;
};

const PROVIDERS: Record<string, MailConfig> = {
  privateemail: {
    provider: "Private Email (Namecheap)",
    imapHost: "mail.privateemail.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "mail.privateemail.com",
    smtpPort: 465,
    smtpSecure: true,
    hint: "Le mot de passe de la boîte suffit. Environ 500 mails par heure et par boîte.",
  },
  gmail: {
    provider: "Gmail / Google Workspace",
    imapHost: "imap.gmail.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "smtp.gmail.com",
    smtpPort: 465,
    smtpSecure: true,
    hint: "Gmail exige un mot de passe d'application (Compte Google › Sécurité › Validation en 2 étapes › Mots de passe des applications), pas le mot de passe du compte.",
  },
  outlook: {
    provider: "Outlook / Microsoft 365",
    imapHost: "outlook.office365.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "smtp.office365.com",
    smtpPort: 587,
    smtpSecure: false,
    hint: "Microsoft 365 : mot de passe d'application et authentification SMTP activée sur le compte.",
  },
  zoho: {
    provider: "Zoho Mail",
    imapHost: "imap.zoho.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "smtp.zoho.com",
    smtpPort: 465,
    smtpSecure: true,
  },
  yahoo: {
    provider: "Yahoo",
    imapHost: "imap.mail.yahoo.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "smtp.mail.yahoo.com",
    smtpPort: 465,
    smtpSecure: true,
  },
  ovh: {
    provider: "OVH",
    imapHost: "ssl0.ovh.net",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "ssl0.ovh.net",
    smtpPort: 465,
    smtpSecure: true,
  },
  ionos: {
    provider: "IONOS",
    imapHost: "imap.ionos.fr",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "smtp.ionos.fr",
    smtpPort: 465,
    smtpSecure: true,
  },
  icloud: {
    provider: "iCloud",
    imapHost: "imap.mail.me.com",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "smtp.mail.me.com",
    smtpPort: 587,
    smtpSecure: false,
    hint: "iCloud exige un mot de passe pour application (appleid.apple.com).",
  },
  titan: {
    provider: "Titan",
    imapHost: "imap.titan.email",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "smtp.titan.email",
    smtpPort: 465,
    smtpSecure: true,
  },
  proton: {
    provider: "Proton Mail (via Proton Mail Bridge)",
    imapHost: "127.0.0.1",
    imapPort: 1143,
    imapSecure: false,
    smtpHost: "127.0.0.1",
    smtpPort: 1025,
    smtpSecure: false,
    hint: "Proton n'ouvre pas l'IMAP directement : il faut Proton Mail Bridge (offre payante) lancé sur le serveur, ce qui n'est pas le cas ici. Préfère une boîte Private Email.",
  },
};

const DOMAIN_MAP: Record<string, string> = {
  "privateemail.com": "privateemail",
  "gmail.com": "gmail",
  "googlemail.com": "gmail",
  "outlook.com": "outlook",
  "hotmail.com": "outlook",
  "hotmail.fr": "outlook",
  "live.com": "outlook",
  "live.fr": "outlook",
  "msn.com": "outlook",
  "zoho.com": "zoho",
  "zohomail.com": "zoho",
  "yahoo.com": "yahoo",
  "yahoo.fr": "yahoo",
  "ovh.net": "ovh",
  "ovh.com": "ovh",
  "ionos.fr": "ionos",
  "ionos.com": "ionos",
  "icloud.com": "icloud",
  "me.com": "icloud",
  "titan.email": "titan",
  "proton.me": "proton",
  "protonmail.com": "proton",
  "pm.me": "proton",
};

/** Ce qu'on reconnaît dans les serveurs MX d'un domaine. */
const MX_HINTS: [RegExp, string][] = [
  [/privateemail\.com$/i, "privateemail"],
  [/(aspmx|googlemail|google)\.com$/i, "gmail"],
  [/(outlook|office365|microsoft)\.com$/i, "outlook"],
  [/zoho(cloud)?\.(com|eu)$/i, "zoho"],
  [/yahoodns\.net$/i, "yahoo"],
  [/ovh\.(net|com)$/i, "ovh"],
  [/(ionos|1and1|kundenserver|online)\.(de|fr|com)$/i, "ionos"],
  [/icloud\.com$|apple\.com$/i, "icloud"],
  [/titan\.email$|mx\.titan/i, "titan"],
  [/protonmail\.ch$|proton\.me$/i, "proton"],
];

export function domainOf(email: string) {
  return (email.split("@")[1] || "").toLowerCase().trim();
}

/** La configuration devinée sur le seul nom de domaine, sans toucher au réseau. */
export function guessConfig(email: string): MailConfig {
  const domain = domainOf(email);
  const known = DOMAIN_MAP[domain];
  if (known) return { ...PROVIDERS[known] };
  return {
    provider: `Serveur de ${domain || "ton domaine"}`,
    imapHost: domain ? `mail.${domain}` : "",
    imapPort: 993,
    imapSecure: true,
    smtpHost: domain ? `mail.${domain}` : "",
    smtpPort: 465,
    smtpSecure: true,
    hint: "Domaine non reconnu : vérifie les serveurs proposés auprès de ton hébergeur mail.",
  };
}

/**
 * La même chose, mais en demandant d'abord au DNS. Une adresse sur un domaine
 * de boutique révèle ainsi son vrai hébergeur (presque toujours Private Email).
 */
export async function guessConfigFromDns(email: string): Promise<MailConfig> {
  const domain = domainOf(email);
  const fallback = guessConfig(email);
  if (!domain || DOMAIN_MAP[domain]) return fallback;

  try {
    const dns = await import("node:dns/promises");
    const records = await dns.resolveMx(domain);
    const hosts = records.sort((a, b) => a.priority - b.priority).map((record) => record.exchange.toLowerCase());

    for (const host of hosts) {
      for (const [pattern, key] of MX_HINTS) {
        if (pattern.test(host)) {
          const provider = PROVIDERS[key];
          return { ...provider, hint: [`Détecté d'après les serveurs MX de ${domain}.`, provider.hint].filter(Boolean).join(" ") };
        }
      }
    }

    // Hébergeur inconnu : `mail.<domaine>` s'il répond, sinon le serveur MX lui-même.
    try {
      await dns.resolve(`mail.${domain}`);
      return fallback;
    } catch {
      const host = hosts[0]?.replace(/^mx\d*\./i, "mail.") || fallback.imapHost;
      return {
        ...fallback,
        imapHost: host,
        smtpHost: host,
        hint: `mail.${domain} n'existe pas : serveurs déduits des MX (${hosts[0] || "aucun"}). À vérifier si la connexion échoue.`,
      };
    }
  } catch {
    return fallback;
  }
}
