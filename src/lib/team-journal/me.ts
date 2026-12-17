import { appUserFor } from "@/lib/auth/session";
import { isFullAdmin } from "@/lib/auth/restricted";
import type { JournalState } from "@/lib/team-journal/types";

type Session = Parameters<typeof appUserFor>[0];

/**
 * Qui est connecté, parmi l'équipe : par l'identifiant de connexion, sinon par
 * le prénom, sinon (un admin) la seule personne de l'équipe sans identifiant —
 * c'est Mady. Sa case passe en premier sur sa page.
 */
export function meFor(state: JournalState, session: Session) {
  const email = session.email.toLowerCase();
  const byLogin = state.members.find((member) => member.login && member.login === email);
  if (byLogin) return byLogin.id;
  const first = (value: string) => value.trim().split(/[\s@._-]+/)[0]?.toLowerCase() ?? "";
  const byName = state.members.find((member) => first(member.name) && first(member.name) === first(appUserFor(session).full_name));
  if (byName) return byName.id;
  const withoutLogin = state.members.filter((member) => !member.login);
  return isFullAdmin(session) && withoutLogin.length === 1 ? withoutLogin[0].id : null;
}
