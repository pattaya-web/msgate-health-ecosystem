import { headers } from "next/headers";
import { agencyByHost } from "@/lib/agency/sites";

/**
 * Le début des liens internes : « » sur le domaine du site (oakmont-digital.com/about),
 * « /agency/oakmont » quand on le regarde depuis l'outil (aperçu).
 */
export async function agencyBase(slug: string) {
  const all = await headers();
  const host = all.get("x-forwarded-host") ?? all.get("host") ?? "";
  return agencyByHost(host)?.slug === slug ? "" : `/agency/${slug}`;
}
