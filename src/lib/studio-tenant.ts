import type { NextRequest } from "next/server";
import { KieError } from "@/lib/kie";
import type { DB, Generation, Session } from "@/lib/types";

/**
 * Périmètre du Studio IA.
 *
 * Sur mvdyprince.fr, chaque élève travaille sur sa propre clé KIE et ne voit
 * que ses créations. Ici il n'y a ni élève ni membre Studio : un seul Studio,
 * celui du compte, sur la clé du compte. Le module garde les mêmes fonctions
 * pour que le code du Studio soit repris tel quel.
 */
export class Forbidden extends Error {
  status = 403;
}

export interface StudioScope {
  session: Session;
  student: null;
  member: null;
  /** Toujours vide ici : les créations n'ont pas de propriétaire. */
  ownerId: string;
  /** null = clé du compte. */
  key: string | null;
}

const OWNER: Session = { isAdmin: true, role: "admin", memberId: "" };

export function readSession(_req?: NextRequest | Request): Session {
  return OWNER;
}

export function studioScope(_req?: NextRequest | Request): StudioScope {
  return { session: OWNER, student: null, member: null, ownerId: "", key: null };
}

/** Exécute `fn` avec la clé KIE du compte. */
export function withScope<T>(_scope: StudioScope, fn: () => Promise<T> | T): Promise<T> {
  return Promise.resolve(fn());
}

/** Toutes les générations : un seul Studio, tout est à l'écran. */
export function ownGenerations(db: Pick<DB, "generations">, _ownerId: string): Generation[] {
  return db.generations;
}

/** Pas d'élève ici : toujours la clé du compte. */
export function keyForOwner(_db: unknown, _ownerId: string | undefined): string | null {
  return null;
}

/** Réponse HTTP d'une erreur de périmètre ou de clé, à utiliser dans les routes hors `handle()`. */
export function scopeError(e: unknown): { error: string; status: number } {
  if (e instanceof Forbidden) return { error: e.message, status: e.status };
  if (e instanceof KieError) return { error: e.message, status: e.code === 401 ? 401 : 502 };
  return { error: e instanceof Error ? e.message : "Erreur inattendue.", status: 400 };
}
