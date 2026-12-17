import { NextResponse, type NextRequest } from "next/server";
import { apiGuard } from "@/lib/auth/guard";
import { getAuthSecret, SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getBankPageByDomain } from "@/lib/bank-pages/store";
import { getEcomSiteByDomain } from "@/lib/ecom-sites/store";
import { agencyByHost } from "@/lib/agency/sites";
import { PREVIEW_PARAM, previewCookieName, verifyPreviewToken } from "@/lib/ecom-sites/preview-link";

/**
 * Un nom de domaine devant une boutique.
 *
 * Toutes les boutiques vivent sous `/s/<slug>/…` sur l'outil. Quand un
 * domaine pointe sur le même déploiement — `sagerenew.com` → Vercel — la
 * requête arrive avec ce nom d'hôte : on la réécrit vers la boutique dont le
 * champ « Domaine » correspond, sans changer l'adresse vue par le visiteur.
 *
 * L'hôte de l'outil lui-même (localhost, *.vercel.app, son domaine
 * mabillmafia.com, ou tout autre déclaré dans APP_HOSTS) n'est pas touché. Un
 * domaine inconnu non plus : l'outil répond comme d'habitude, ce qui rend le
 * diagnostic lisible.
 */

/** Domaine de l'outil, acheté le 31/10/2026 (Namecheap) : reconnu même sans variable d'environnement. */
export const TOOL_DOMAIN = "mabillmafia.com";
const TOOL_HOSTS = [TOOL_DOMAIN, `www.${TOOL_DOMAIN}`];

const APP_HOSTS = [
  ...TOOL_HOSTS,
  ...(process.env.APP_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
];

function isAppHost(host: string) {
  if (!host || host === "localhost" || host.startsWith("127.") || host.startsWith("192.168.")) return true;
  if (host.endsWith(".vercel.app") || host.endsWith(".localhost")) return true;
  return APP_HOSTS.includes(host);
}

export async function proxy(request: NextRequest) {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").toLowerCase().replace(/:\d+$/, "");

  /*
   * L'API exige une session, quel que soit l'hôte.
   *
   * La décision vit dans src/lib/auth/guard.ts : exceptions publiques, cookie
   * signé, lecture seule pour un viewer, origine des mutations. Ici on ne fait
   * que l'appliquer, avant tout routage de domaine.
   */
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const decision = apiGuard({
      method: request.method,
      pathname: request.nextUrl.pathname,
      headers: request.headers,
      cookieValue: request.cookies.get(SESSION_COOKIE)?.value ?? null,
      secret: getAuthSecret(),
      fallbackProtocol: request.nextUrl.protocol.replace(/:$/, ""),
      search: request.nextUrl.search,
    });
    if (decision.kind === "deny") return NextResponse.json({ error: decision.message }, { status: decision.status });
    // L'assistante travaille toujours dans l'espace Moosha : imposé ici, pas laissé au navigateur.
    if (decision.user?.role === "assistant") {
      const headers = new Headers(request.headers);
      headers.set("x-msgate-workspace", "moosha");
      return NextResponse.next({ request: { headers } });
    }
  }

  /*
   * /closer?k=<clé> sans session (appli de l'écran d'accueil de l'iPhone, qui
   * n'a pas les cookies de Safari) : on repasse par le lien d'accès du closer.
   */
  const closerKey = request.nextUrl.searchParams.get("k");
  if (
    closerKey &&
    (request.nextUrl.pathname === "/closer" || request.nextUrl.pathname.startsWith("/closer/")) &&
    !verifySession(request.cookies.get(SESSION_COOKIE)?.value ?? null, getAuthSecret())
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/api/closer/acces";
    url.search = "";
    url.searchParams.set("t", closerKey);
    return NextResponse.redirect(url);
  }

  // Les documents internes (public/docs, ex. le process créa) : réservés aux comptes connectés.
  if (request.nextUrl.pathname.startsWith("/docs/") && !verifySession(request.cookies.get(SESSION_COOKIE)?.value ?? null, getAuthSecret())) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  /*
   * Lien d'aperçu d'une boutique en brouillon (/s/<slug>?apercu=<jeton>) : le
   * jeton passe dans un cookie limité à cette boutique, puis on revient à
   * l'adresse propre pour qu'il ne traîne pas dans la barre d'adresse.
   */
  const previewSlug = /^\/s\/([a-z0-9-]+)/i.exec(request.nextUrl.pathname)?.[1];
  const previewParam = request.nextUrl.searchParams.get(PREVIEW_PARAM);
  if (previewSlug && previewParam && verifyPreviewToken(previewSlug, previewParam, getAuthSecret())) {
    const url = request.nextUrl.clone();
    url.searchParams.delete(PREVIEW_PARAM);
    const response = NextResponse.redirect(url);
    response.cookies.set(previewCookieName(previewSlug), previewParam, {
      path: `/s/${previewSlug}`,
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  }

  if (isAppHost(host)) return NextResponse.next();

  const { pathname, search } = request.nextUrl;

  /* Le site d'agence d'une LLC (src/lib/agency/sites.ts) : toutes ses pages vivent sous /agency/<slug>. */
  const agency = agencyByHost(host);
  if (agency) {
    if (host.startsWith("www.") === false) return NextResponse.redirect(`https://www.${host}${pathname}${search}`, 308);
    if (pathname.startsWith("/_next/")) return NextResponse.next();
    if (pathname === "/api/agency/lead" && request.method === "POST") return NextResponse.next();
    if (pathname.startsWith("/api/")) return new NextResponse("Not found", { status: 404 });
    const prefix = `/agency/${agency.slug}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = `${prefix}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  const site = await getEcomSiteByDomain(host);
  if (!site) {
    /* Pas une boutique : peut-être une page agence (bank page). Elle tient
       sur une seule adresse ; le reste du domaine n'existe pas. */
    const bankPage = await getBankPageByDomain(host);
    if (!bankPage) return NextResponse.next();
    if (pathname.startsWith("/_next/")) return NextResponse.next();
    if (pathname === "/" || pathname === `/p/${bankPage.slug}`) {
      const url = request.nextUrl.clone();
      url.pathname = `/p/${bankPage.slug}`;
      return NextResponse.rewrite(url);
    }
    return new NextResponse("Not found", { status: 404 });
  }

  /* Un ancien domaine de la boutique : on renvoie vers le domaine actuel, même chemin. */
  const current = site.domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (current && host.replace(/^www\./, "") !== current) {
    return NextResponse.redirect(`https://www.${current}${pathname}${search}`, 308);
  }

  /*
   * Sur le domaine d'une boutique, seules ses propres routes existent.
   *
   * L'outil et ses API vivent sur le même déploiement : sans ce tri, un visiteur
   * de sage-renew.com pourrait lire /api/ecom-sites — toutes les boutiques, tous
   * les réglages. Ne passent que le formulaire de contact, la commande, et les
   * fichiers internes de Next.
   */
  if (pathname.startsWith("/_next/")) return NextResponse.next();
  // Les images de la boutique, gardées sur le disque du serveur.
  if (pathname.startsWith("/api/media/") && (request.method === "GET" || request.method === "HEAD")) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    const allowed = ["/api/ecom-sites/messages", "/api/ecom-sites/orders"];
    if (allowed.some((route) => pathname === route || pathname.startsWith(`${route}/`)) && request.method === "POST") return NextResponse.next();
    return new NextResponse("Not found", { status: 404 });
  }
  // Les liens internes de la boutique sont déjà en `/s/<slug>/…` : on les laisse passer, pour cette boutique seulement.
  if (pathname.startsWith("/s/")) {
    return pathname === `/s/${site.slug}` || pathname.startsWith(`/s/${site.slug}/`) ? NextResponse.next() : new NextResponse("Not found", { status: 404 });
  }

  const url = request.nextUrl.clone();
  url.pathname = `/s/${site.slug}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.rewrite(url);
}

export const config = {
  // Ni les fichiers statiques ni les images optimisées : rien à réécrire là.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|css|js|map|txt|xml|woff2?)$).*)"],
};
