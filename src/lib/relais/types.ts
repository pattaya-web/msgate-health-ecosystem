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
  createdAt: string;
  finishedAt?: string | null;
};

export type RelaisSettings = {
  /** Mails par jour et par boîte, au plus. */
  dailyCap: number;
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
  attachments: { filename: string; size: number }[];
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
  delayMin: 15,
  delayMax: 75,
  syncInterval: 120,
};

/** Les couleurs données aux boîtes, dans l'ordre où elles sont ajoutées. */
export const ACCOUNT_COLORS = ["#8a6a4f", "#4f6a8a", "#6a8a4f", "#8a4f6a", "#4f8a7f", "#8a7f4f"];

/** Les variables remplacées pour chaque destinataire. */
export const VARIABLES = ["prenom", "nom", "nom_complet", "email", "entreprise", "expediteur", "boite"] as const;
