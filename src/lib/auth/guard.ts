import { isApiClosedFor } from "@/lib/auth/restricted";
import { verifySession, type SessionUser } from "@/lib/auth/session";

/**
 * La décision prise devant chaque appel à /api.
 *
 * Fonction pure : elle reçoit la méthode, le chemin, les en-têtes et le cookie,
 * et répond « passe » ou « refuse » avec le statut. Le proxy ne fait que
 * l'appliquer, et elle se teste sans serveur.
 *
 * Trois exceptions, nommées ici et nulle part ailleurs :
 *   - /api/auth/*         : se connecter, se déconnecter, se reconnaître ;
 *   - /api/sav/digest     : le cron Vercel, qui porte son propre secret ;
 *   - POST messages/orders : le formulaire de contact et la commande des
 *                            boutiques publiques.
 * Tout le reste exige une session. Un « viewer » lit seulement. Un « associate »
 * ne lit que son tableau de bord et son profit (/api/associate/*) : le périmètre
 * Straight Sale est tenu côté serveur, aucune autre route ne lui répond. Une
 * mutation venue d'une autre origine est refusée, en plus du cookie SameSite.
 */

export type GuardDecision = { kind: "pass"; user: SessionUser | null } | { kind: "deny"; status: 401 | 403 | 503; message: string };

export type GuardInput = {
  method: string;
  pathname: string;
  headers: Headers;
  cookieValue: string | null;
  secret: string | null;
  /** Le schéma vu par Next quand aucun en-tête x-forwarded-proto n'est posé (« http » ou « https »). */
  fallbackProtocol: string;
  /** La chaîne de requête (« ?ws=moosha »), pour l'espace demandé. */
  search?: string;
};

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const PUBLIC_POSTS = new Set(["/api/ecom-sites/messages", "/api/ecom-sites/orders", "/api/agency/lead"]);

export function isPublicApi(method: string, pathname: string) {
  if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) return true;
  if (pathname === "/api/sav/digest") return true;
  // Le lien personnel d'un closer (sa clé fait foi) et la réception des calls d'IBOState (clé partagée).
  if (pathname === "/api/closer/acces" && method === "GET") return true;
  // GET : heures déjà réservées, pour que la page de réservation ne propose pas deux fois le même créneau.
  if (pathname === "/api/closer/ingest" && (method === "POST" || method === "GET")) return true;
  // IBOState vérifie qu'un call tient toujours avant un rappel Telegram (clé partagée).
  if (pathname === "/api/closer/reminder-check" && method === "POST") return true;
  // Hermes n'a pas de session : ses routes (API et MCP) vérifient elles-mêmes HERMES_API_KEY (src/hermes/auth.ts).
  if (pathname === "/api/hermes" || pathname.startsWith("/api/hermes/") || pathname === "/api/mcp") return true;
  return method === "POST" && PUBLIC_POSTS.has(pathname);
}

/**
 * Ce qu'un associé peut appeler : son tableau de bord et son profit en
 * lecture, et le Meta Ads Manager de ses comptes (lecture, édition, upload).
 * Chaque route Meta filtre et vérifie elle-même le périmètre de l'associé
 * (src/lib/associate/meta-access.ts) ; le jeton Meta et les autres BM restent
 * hors d'atteinte (/api/meta/registry n'est pas dans la liste).
 */
const ASSOCIATE_READ = new Set([
  "/api/associate/overview",
  "/api/associate/profit",
  "/api/associate/partnership",
  "/api/associate/ideas",
  "/api/accounting/invoices",
  "/api/accounting/invoices/file",
  "/api/meta/tree",
  "/api/meta/accounts",
  "/api/meta/creatives",
  "/api/meta/asset",
  "/api/meta/upload",
  "/api/shopify/daily",
  // Page Profit (tableau jour par jour) et couleurs du ROAS dans l'Ads Manager : son périmètre Venom seulement.
  "/api/associate/spend-daily",
  // La grille fournisseur en lecture (définition du coût des colliers dans le calculateur) ; la modifier reste réservé à l'admin.
  "/api/accounting/supplier-grid",
  // La page Pilotage (Venom) : décisions du jour, alertes, créas, tests, journal.
  "/api/pilotage",
  // La barre « Objectifs » de l'Ads Manager.
  "/api/metrics/objectives",
  // La rampe de scaling de l'Ads Manager (lecture ; « Appliquer » passe par /api/meta/entity).
  "/api/metrics/scaling-ramp",
  // Le pipeline créa (lecture).
  "/api/creative-pipeline",
  // L'onglet « Matin » de l'Ads Manager.
  "/api/metrics/morning",
  // Le pipeline produits (Mainsheet US).
  "/api/product-pipeline",
]);
const ASSOCIATE_WRITE = new Set([
  "/api/associate/partnership",
  "/api/associate/ideas",
  "/api/accounting/invoices",
  "/api/meta/entity",
  "/api/meta/creatives",
  "/api/meta/creatives/zip",
  "/api/meta/upload",
  "/api/meta/upload/media",
  "/api/meta/upload/copy",
  "/api/meta/ad-copy",
  // Le pipeline créa : briefs, statuts, réglages, journal.
  "/api/creative-pipeline",
  "/api/product-pipeline",
]);

/**
 * Le Studio IA, en entier, pour faire ses créas : générations Kie, voix,
 * montage, uploads, médias et ses trois collections (générations, personnages,
 * tâches — la route data refuse toute autre collection, réglages et clés
 * compris). Plus le Drive commun (dossier « Commun » seulement).
 */
const ASSOCIATE_STUDIO_PREFIXES = ["/api/studio-ia/", "/api/kie/", "/api/media/", "/api/data/"];
const ASSOCIATE_STUDIO_PATHS = new Set(["/api/upload", "/api/thumb", "/api/ai/image-edit", "/api/kie-credit", "/api/drive", "/api/drive/file"]);

/**
 * Les outils ouverts à l'associé en plus (31/10/2026) : Texte / Montage et
 * Download TikTok (routes /api/studio/*), Image Product, SpyShop (et sa
 * recherche Brandsearch). Factures n'appelle aucune API ; son SAV reste vide
 * tant qu'aucune boîte mail n'est branchée (pas d'accès à /api/sav).
 */
const ASSOCIATE_TOOL_PREFIXES = ["/api/studio/", "/api/product-images/", "/api/spyshop/", "/api/brandsearch/"];
const ASSOCIATE_TOOL_PATHS = new Set(["/api/studio", "/api/ugc/file", "/api/product-images", "/api/spyshop", "/api/brandsearch"]);

/**
 * L'assistante (rôle « assistant », Noah) : l'espace Moosha seulement — Studio
 * IA et ses crédits, Montage, Drive Moosha, et sa page de tâches Instagram.
 * Le proxy force l'espace « moosha » sur chacune de ses requêtes : elle ne voit
 * ni les créas du Studio général ni le reste du Drive, quoi qu'elle envoie.
 */
const ASSISTANT_PREFIXES = ["/api/studio-ia/", "/api/kie/", "/api/media/", "/api/data/", "/api/montage/", "/api/noah"];
const ASSISTANT_PATHS = new Set(["/api/upload", "/api/thumb", "/api/ai/image-edit", "/api/kie-credit", "/api/drive", "/api/drive/file"]);

export function isAssistantApi(pathname: string) {
  return ASSISTANT_PATHS.has(pathname) || ASSISTANT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function isAssociateApi(method: string, pathname: string) {
  if (ASSOCIATE_STUDIO_PATHS.has(pathname) || ASSOCIATE_STUDIO_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  if (ASSOCIATE_TOOL_PATHS.has(pathname) || ASSOCIATE_TOOL_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  const verb = method.toUpperCase();
  if (SAFE_METHODS.has(verb)) return ASSOCIATE_READ.has(pathname);
  return verb === "POST" && ASSOCIATE_WRITE.has(pathname);
}

/** L'origine que doit annoncer une requête légitime : schéma, hôte et port tels que le navigateur les voit. */
export function expectedOrigin(headers: Headers, fallbackProtocol: string) {
  const proto = (headers.get("x-forwarded-proto") ?? fallbackProtocol).split(",")[0].trim().toLowerCase().replace(/:$/, "") || "https";
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  return host ? `${proto}://${host}` : null;
}

export function apiGuard(input: GuardInput): GuardDecision {
  const method = input.method.toUpperCase();
  if (isPublicApi(method, input.pathname)) return { kind: "pass", user: null };

  if (!input.secret) return { kind: "deny", status: 503, message: "Authentification non configurée (AUTH_SECRET)" };

  const user = verifySession(input.cookieValue, input.secret);
  if (!user) return { kind: "deny", status: 401, message: "Connexion requise" };

  // Un closer : son agenda et le journal d'équipe, rien d'autre.
  if (user.role === "closer" && input.pathname !== "/api/closer" && input.pathname !== "/api/closer/contrat" && input.pathname !== "/api/team-journal") {
    return { kind: "deny", status: 403, message: "Accès limité à ton agenda" };
  }

  if (user.role === "assistant" && !isAssistantApi(input.pathname)) {
    return { kind: "deny", status: 403, message: "Accès limité à l'espace Moosha" };
  }

  // Les comptes admin à périmètre réduit (Blair) : ventes, profits, Meta Ads, trésorerie… fermés (src/lib/auth/restricted.ts).
  const workspace = (input.headers.get("x-msgate-workspace") ?? new URLSearchParams(input.search ?? "").get("ws") ?? "").trim().toLowerCase() || null;
  if (isApiClosedFor(user.email, input.pathname, workspace)) {
    return { kind: "deny", status: 403, message: "Cette partie n'est pas ouverte à ton compte" };
  }

  if (user.role === "associate" && !isAssociateApi(method, input.pathname)) {
    return { kind: "deny", status: 403, message: "Accès limité à la partie Straight Sale" };
  }

  if (!SAFE_METHODS.has(method)) {
    if (user.role === "viewer") return { kind: "deny", status: 403, message: "Lecture seule pour ce compte" };
    const origin = input.headers.get("origin");
    if (origin) {
      const expected = expectedOrigin(input.headers, input.fallbackProtocol);
      if (!expected || origin.trim().toLowerCase() !== expected) {
        return { kind: "deny", status: 403, message: "Origine de la requête refusée" };
      }
    }
  }
  return { kind: "pass", user };
}
