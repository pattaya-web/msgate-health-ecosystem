import { NextResponse } from "next/server";
import { BRAND_PAPER } from "@/components/layout/app-icon-art";
import { readClosers } from "@/lib/closer/store";

export const dynamic = "force-dynamic";

/**
 * L'outil installé comme une appli (Safari › Partager › « Sur l'écran
 * d'accueil », ou « Installer » sur Chrome) : plein écran sans barre
 * d'adresse.
 *
 * Pour un closer (?t=<sa clé>, posé par le layout de /closer) l'appli démarre
 * sur son lien d'accès : sur iPhone, l'appli de l'écran d'accueil n'a pas les
 * cookies de Safari, et le lien la reconnecte à chaque ouverture, sans mot de
 * passe ni session expirée. Une clé inconnue ou coupée donne le manifeste normal.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("t")?.trim() ?? "";
  const closer = token.length >= 20 ? (await readClosers()).closers.find((item) => item.active && item.accessToken === token) : null;
  const manifest = {
    id: closer ? "/closer" : "/",
    name: "MSGate",
    short_name: "MSGate",
    description: closer ? "L'agenda et les leads du closer." : "Le cockpit MSGate : ventes, pubs, SAV et studio.",
    start_url: closer ? `/api/closer/acces?t=${encodeURIComponent(token)}` : "/",
    scope: "/",
    display: "standalone",
    background_color: BRAND_PAPER,
    theme_color: BRAND_PAPER,
    lang: "fr",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
  return NextResponse.json(manifest, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" } });
}
