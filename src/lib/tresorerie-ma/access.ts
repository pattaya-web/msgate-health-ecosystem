import { isFullAdmin, restrictedAccount } from "@/lib/auth/restricted";
import { loadAuthUsers, type SessionUser } from "@/lib/auth/session";
import { meFor } from "@/lib/team-journal/me";
import { readJournal } from "@/lib/team-journal/store";
import type { Partner } from "@/lib/tresorerie-ma/types";

/**
 * Qui a le droit d'ouvrir la Trésorerie M & A : Mady et Alexander, personne
 * d'autre (ni Blair, ni Kelly, ni Noah, ni un autre compte). On s'appuie sur
 * l'équipe du journal : Alexander se connecte avec « alexander », Mady est
 * l'admin sans identifiant dans le journal. null = accès refusé.
 *
 * Le journal reconnaît Mady par défaut à n'importe quel admin complet qu'il
 * ne connaît pas ; ici on est plus strict : son identifiant commence par
 * « mady », ou elle est le seul admin complet hors équipe du journal.
 */
export async function partnerFor(session: SessionUser): Promise<Partner | null> {
  if (!isFullAdmin(session)) return null;
  const journal = await readJournal();
  const me = meFor(journal, session);
  if (me === "alexander") return "alexander";
  if (me !== "mady") return null;
  const email = session.email.trim().toLowerCase();
  if (/^mady([._@+-]|$)/.test(email)) return "mady";
  const logins = new Set(journal.members.map((member) => member.login).filter(Boolean));
  const unknownAdmins = loadAuthUsers().users.filter((user) => user.role === "admin" && !restrictedAccount(user.email) && !logins.has(user.email));
  return unknownAdmins.length === 1 && unknownAdmins[0].email === email ? "mady" : null;
}
