/**
 * Les comptes admin à périmètre réduit (identifiant de connexion → ce qui leur
 * est fermé). Partagé par le serveur (src/lib/auth/guard.ts refuse leurs
 * appels d'API) et l'interface (menu, pages, « Vue Blair » de l'admin).
 *
 * Blair (16/12/2026) : tout le CRM, sauf les ventes et profits (Venom,
 * Stats), le Meta Ads Manager et l'uploader, la trésorerie, le profit
 * calculator, la grille fournisseur, et Shop & clients (Drive commun, SpyShop,
 * SAV). En français.
 */
export type RestrictedAccount = {
  /** Le nom montré dans le bouton de l'admin (« Vue Blair »). */
  label: string;
  /** Sa page d'accueil (l'accueil de l'admin, Ventes & Meta Ads, lui est fermé). */
  home: string;
  /** Pages retirées du menu et fermées (une adresse couvre ses sous-pages). */
  pages: string[];
  /** Routes d'API refusées (préfixes). */
  api: string[];
  /** /api/drive : seulement l'espace Moosha (le Drive commun fait partie de Shop & clients). */
  driveMooshaOnly?: boolean;
};

export const RESTRICTED_ACCOUNTS: Record<string, RestrictedAccount> = {
  blair: {
    label: "Blair",
    home: "/journal",
    pages: ["/associate", "/associate/profit", "/pilotage", "/ads", "/ads-uploader", "/phoenix", "/profit", "/tresorerie", "/tresorerie-ma", "/grille-fournisseur", "/drive", "/spyshop", "/sav"],
    api: [
      "/api/associate",
      "/api/pilotage",
      "/api/meta",
      "/api/metrics",
      "/api/roas",
      "/api/profit",
      "/api/phoenix",
      "/api/shopify/daily",
      "/api/accounting/treasury",
      // Trésorerie M & A : Mady et Alexander seulement (la route vérifie aussi qui appelle).
      "/api/tresorerie-ma",
      "/api/accounting/supplier-grid",
      "/api/spyshop",
      "/api/brandsearch",
      "/api/sav",
      "/api/admin",
      // Le bot Telegram du journal d'équipe se règle par Mady ; Blair garde sa to-do.
      "/api/team-journal/telegram",
    ],
    driveMooshaOnly: true,
  },
};

/**
 * Fermetures ponctuelles pour des comptes admin complets (ils restent admin
 * partout ailleurs). Alexander (17/12/2026) : pas de « Boîte mail LLC »,
 * réservée à Mady et Blair.
 */
export const CLOSED_FOR: Record<string, { pages: string[]; api: string[] }> = {
  alexander: { pages: ["/relais"], api: ["/api/relais"] },
};

export function restrictedAccount(email: string | null | undefined): RestrictedAccount | null {
  return RESTRICTED_ACCOUNTS[(email ?? "").trim().toLowerCase()] ?? null;
}

/** Vrai si ce compte n'a pas le droit d'appeler cette route. */
export function isApiClosedFor(email: string, pathname: string, workspace: string | null) {
  const closed = CLOSED_FOR[(email ?? "").trim().toLowerCase()];
  if (closed?.api.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return true;
  const account = restrictedAccount(email);
  if (!account) return false;
  if (account.api.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return true;
  if (account.driveMooshaOnly && (pathname === "/api/drive" || pathname.startsWith("/api/drive/"))) return workspace !== "moosha";
  return false;
}

/** Un vrai admin (Mady) : un compte admin à périmètre réduit (Blair) n'en est pas un pour régler l'équipe ou écrire chez les autres. */
export function isFullAdmin(session: { role: string; email: string }) {
  return session.role === "admin" && !restrictedAccount(session.email);
}
