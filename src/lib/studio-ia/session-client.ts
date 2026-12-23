"use client";

import type { Session } from "@/lib/types";

/**
 * Session vue par le Studio IA. Sur mvdyprince.fr elle distingue l'admin, le
 * monteur, l'élève et le membre Studio ; ici la page n'est ouverte qu'au
 * compte du CRM, qui a donc tout le Studio (onglet Prompts, marqueurs…).
 */
const OWNER: Session = { isAdmin: true, role: "admin", memberId: "" };

export function useSession(): { session: Session | null; loading: boolean } {
  return { session: OWNER, loading: false };
}
