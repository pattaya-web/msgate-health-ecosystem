import type { RelaisAccount, RelaisCampaign, RelaisSettings, RelaisTemplate } from "@/lib/relais/types";

/** Ce que l'écran reçoit d'une boîte : jamais le mot de passe, chiffré ou non. */
export type AccountView = Omit<RelaisAccount, "secret"> & {
  sentToday: number;
  unread: number;
  effective: RelaisSettings;
};

export type CampaignView = {
  id: string;
  accountId: string;
  subject: string;
  status: RelaisCampaign["status"];
  lastError: string | null;
  waitNote: string | null;
  nextAt: string | null;
  createdAt: string;
  finishedAt: string | null;
  sent: number;
  failed: number;
  pending: number;
  total: number;
};

export type Overview = {
  ready: boolean;
  accounts: AccountView[];
  campaigns: CampaignView[];
  templates: RelaisTemplate[];
  recipients: number;
  settings: RelaisSettings;
  estimate: number;
};

/** Un appel d'API qui lève une erreur lisible : les écrans la passent à `toast.error`. */
export async function api<T = unknown>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: init.body instanceof FormData ? undefined : { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data?.error || "Une erreur est survenue.");
  return data;
}

export function shortDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

/** L'aperçu du message type, avec un destinataire d'exemple. */
export function previewOf(template: string) {
  return (template || "")
    .replace(/\{\{\s*prenom\s*\}\}/gi, "Marie")
    .replace(/\{\{\s*nom_complet\s*\}\}/gi, "Marie Dupont")
    .replace(/\{\{\s*nom\s*\}\}/gi, "Dupont")
    .replace(/\{\{\s*entreprise\s*\}\}/gi, "Boîte SARL")
    .replace(/\{\{\s*email\s*\}\}/gi, "marie@boite.fr")
    .replace(/\{\{\s*expediteur\s*\}\}/gi, "Adam Caron")
    .replace(/\{\{\s*boite\s*\}\}/gi, "contact@madomaine.com");
}
