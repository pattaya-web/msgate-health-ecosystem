import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getAuthSecret, SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { readClosers } from "@/lib/closer/store";

/**
 * Sur les pages d'un closer, le manifeste porte sa clé : ajoutée à l'écran
 * d'accueil de l'iPhone, l'appli s'ouvre sur son lien d'accès (connexion sans
 * mot de passe à chaque ouverture). Voir src/app/manifest.webmanifest/route.ts.
 */
export async function generateMetadata(): Promise<Metadata> {
  const session = verifySession((await cookies()).get(SESSION_COOKIE)?.value, getAuthSecret());
  if (session?.role !== "closer") return {};
  const closer = (await readClosers()).closers.find((item) => item.active && item.identifier === session.email);
  return closer ? { manifest: `/manifest.webmanifest?t=${encodeURIComponent(closer.accessToken)}` } : {};
}

export default function CloserLayout({ children }: { children: React.ReactNode }) {
  return children;
}
