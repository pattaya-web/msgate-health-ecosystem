/**
 * Relais : les boîtes mail de prospection, la liste de destinataires, le
 * message type et les envois.
 *
 * Ce qui est gardé sur le disque (`.msgate-cache/relais.json`) : les boîtes,
 * les destinataires, les messages types, les envois en cours et leur file.
 * Ce qui ne l'est pas : le contenu des mails reçus, tenu en mémoire seulement
 * comme pour le SAV (src/lib/sav/store.ts) — on ne pose pas le courrier des
 * clients sur le disque.
 */

/** Une boîte mail que Relais lit en IMAP et depuis laquelle il envoie en SMTP. */
export type RelaisAccount = {
  id: string;
  /** L'étiquette montrée dans le CRM (« Adam Caron »). */
  name: string;
  address: string;
  /** Le mot de passe de la boîte, chiffré (src/lib/relais/secret.ts). Jamais renvoyé à l'écran. */
  secret: string;
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  /** Le nom que voit le destinataire ; l'étiquette par défaut. */
  fromName?: string;
  /** Ajoutée en bas de chaque envoi (HTML). */
  signature?: string;
  /** Réglages propres à cette boîte ; vides, elle suit les réglages généraux. */
  dailyCap?: number | null;
  /** Mails par heure pour cette boîte (vide : réglage général). */
  hourlyCap?: number | null;
  delayMin?: number | null;
  delayMax?: number | null;
  color: string;
  active: boolean;
  status: "ok" | "erreur" | "inconnu";
  lastError?: string | null;
  lastSyncAt?: string | null;
  createdAt: string;
};

/** Ce qu'on renvoie à l'écran : le mot de passe chiffré ne sort jamais du serveur. */
export type RelaisAccountView = Omit<RelaisAccount, "secret"> & {
  sentToday: number;
  unread: number;
};

export type RecipientStatus = "actif" | "pause" | "desabonne";

export type RelaisRecipient = {
  id: string;
  email: string;
  name?: string;
  company?: string;
  /** Le site du processeur (table PSP de l'Airtable « MGate - Mid Logistic »). */
  website?: string;
  notes?: string;
  status: RecipientStatus;
  createdAt: string;
};

export type RelaisAttachment = {
  filename: string;
  /** Le nom du fichier posé dans `data/relais/`. */
  stored: string;
  size: number;
  contentType?: string;
};

/** Une pièce jointe d'un mail reçu (lue sur le serveur IMAP à la demande). */
export type RelaisMessageFile = {
  filename: string;
  size: number;
  contentType?: string;
  /** Sa place parmi les pièces jointes du message, pour la relire. */
  index?: number;
  /** Content-ID d'une image affichée dans le corps (`cid:`). */
  cid?: string;
  /** Image du corps (logo de signature…) : pas listée comme pièce jointe. */
  inline?: boolean;
};

export type RelaisTemplate = {
  id: string;
  name: string;
  subject: string;
  bodyHtml: string;
  attachments: RelaisAttachment[];
  isDefault: boolean;
  updatedAt: string;
};

export type SendStatus = "en_attente" | "envoye" | "echec" | "annule";

export type RelaisSend = {
  recipientId: string;
  email: string;
  status: SendStatus;
  error?: string;
  sentAt?: string;
};

export type CampaignStatus = "en_cours" | "en_pause" | "termine" | "erreur";

/**
 * Un envoi lancé depuis une boîte vers la liste. La file est gardée telle
 * quelle : un redémarrage du serveur en plein envoi ne perd rien, la boucle
 * reprend au premier destinataire encore en attente.
 */
export type RelaisCampaign = {
  id: string;
  accountId: string;
  subject: string;
  bodyHtml: string;
  attachments: RelaisAttachment[];
  status: CampaignStatus;
  sends: RelaisSend[];
  /** Quand le prochain mail de cette file peut partir (ISO). */
  nextAt?: string | null;
  lastError?: string | null;
  /** Pause normale et prévue (plafond horaire ou du jour) : dite à l'écran, pas une erreur. */
  waitNote?: string | null;
  createdAt: string;
  finishedAt?: string | null;
};

/**
 * Un mail écrit à la main (réponse ou nouveau mail) que le serveur de la boîte a
 * refusé pour cadence : il est gardé ici et part tout seul dès qu'un créneau de
 * l'heure se libère, au lieu de tomber en erreur.
 */
export type RelaisOutboxItem = {
  id: string;
  accountId: string;
  to: string;
  subject: string;
  html: string;
  attachments: RelaisAttachment[];
  inReplyTo?: string | null;
  references?: string | null;
  createdAt: string;
  /** Quand le prochain essai peut partir (ISO). */
  nextAt: string;
  tries: number;
  status: "en_attente" | "echec";
  lastError?: string | null;
};

export type RelaisSettings = {
  /** Mails par jour et par boîte, au plus. */
  dailyCap: number;
  /**
   * Mails par heure et par boîte, au plus. Private Email de Namecheap en essai
   * refuse au-delà de 20 par heure : la file s'espace d'elle-même pour rester dessous.
   */
  hourlyCap: number;
  /** Délai entre deux mails d'une même boîte, en secondes. */
  delayMin: number;
  delayMax: number;
  /** Relève IMAP automatique, en secondes. */
  syncInterval: number;
};

/** Un mail lu sur une boîte. Vit en mémoire, pas sur le disque. */
export type RelaisMessage = {
  id: string;
  accountId: string;
  folder: string;
  uid: number;
  messageId?: string;
  fromName?: string;
  fromEmail?: string;
  to: string[];
  subject: string;
  snippet: string;
  bodyHtml?: string;
  bodyText?: string;
  attachments: RelaisMessageFile[];
  date: string;
  seen: boolean;
  flagged: boolean;
  answered: boolean;
};

export type RelaisFolder = {
  path: string;
  name: string;
  role: "inbox" | "sent" | "drafts" | "trash" | "spam" | "all" | null;
};

export const DEFAULT_SETTINGS: RelaisSettings = {
  dailyCap: 500,
  hourlyCap: 20,
  delayMin: 15,
  delayMax: 75,
  syncInterval: 120,
};

/** Les couleurs données aux boîtes, dans l'ordre où elles sont ajoutées. */
export const ACCOUNT_COLORS = ["#8a6a4f", "#4f6a8a", "#6a8a4f", "#8a4f6a", "#4f8a7f", "#8a7f4f"];

/** Les variables remplacées pour chaque destinataire. */
export const VARIABLES = ["prenom", "nom", "nom_complet", "email", "entreprise", "expediteur", "boite"] as const;

/**
 * Le temps que met une boîte à parcourir une liste, en minutes : un mail tous
 * les `delayMin`–`delayMax` secondes, et au plus `hourlyCap` mails par heure.
 */
export function estimateMinutes(count: number, settings: Pick<RelaisSettings, "delayMin" | "delayMax" | "hourlyCap">) {
  if (count <= 1) return 0;
  const average = (settings.delayMin + settings.delayMax) / 2;
  const cap = Math.max(1, settings.hourlyCap || count);
  const fullHours = Math.floor((count - 1) / cap);
  const rest = (count - 1) % cap;
  // Une heure pleine par paquet complet, plus le dernier paquet à la cadence normale.
  return Math.round(fullHours * 60 + (rest * average) / 60);
}

/** « 2 h 45 », « 14 min ». */
export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${String(rest).padStart(2, "0")}` : `${hours} h`;
}
