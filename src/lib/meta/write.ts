import { graphGet, graphPost, unitsToCents, type GraphError } from "@/lib/meta/graph";
import { resolveToken } from "@/lib/meta/token";
import { invalidateTreeCache } from "@/lib/meta/tree";
import type { EntityLevel } from "@/lib/meta/types";

const LEVEL_LABEL: Record<EntityLevel, string> = {
  campaign: "la campagne",
  adset: "l'ad set",
  ad: "la publicité",
};

export async function setEntityStatus(params: {
  id: string;
  level: EntityLevel;
  /** ARCHIVED retire l'objet de la diffusion et des listes (il reste consultable dans Meta). */
  status: "ACTIVE" | "PAUSED" | "ARCHIVED";
}) {
  const token = await resolveToken(params.id);
  const body = await graphPost<GraphError & { success?: boolean; id?: string }>(
    params.id,
    token,
    { status: params.status }
  );

  if (body.error) {
    throw new Error(`Impossible de mettre à jour ${LEVEL_LABEL[params.level]} : ${body.error.message}`);
  }

  invalidateTreeCache();
  return { id: params.id, status: params.status };
}

export async function setEntityBudget(params: {
  id: string;
  level: Extract<EntityLevel, "campaign" | "adset">;
  /** Daily budget in the account currency, not cents. */
  dailyBudget: number;
}) {
  if (!Number.isFinite(params.dailyBudget) || params.dailyBudget <= 0) {
    throw new Error("Le budget doit être un montant positif.");
  }

  const token = await resolveToken(params.id);
  const body = await graphPost<GraphError & { success?: boolean }>(params.id, token, {
    daily_budget: unitsToCents(params.dailyBudget),
  });

  if (body.error) {
    // Meta rejects budgets under the account minimum and CBO/ABO mismatches.
    throw new Error(`Budget refusé par Meta : ${body.error.message}`);
  }

  invalidateTreeCache();
  return { id: params.id, dailyBudget: params.dailyBudget };
}

/** Renomme une campagne, un ad set ou une pub. */
export async function setEntityName(params: { id: string; level: EntityLevel; name: string }) {
  const name = params.name.trim().slice(0, 400);
  if (!name) throw new Error("Le nom ne peut pas être vide.");
  const token = await resolveToken(params.id);
  const body = await graphPost<GraphError & { success?: boolean }>(params.id, token, { name });
  if (body.error) {
    throw new Error(`Impossible de renommer ${LEVEL_LABEL[params.level]} : ${body.error.message}`);
  }
  invalidateTreeCache();
  return { id: params.id, name };
}

type AdsetTargeting = Record<string, unknown> & {
  age_min?: number;
  age_max?: number;
  targeting_automation?: { advantage_audience?: number } & Record<string, unknown>;
};

/** Le ciblage d'âge d'un ad set, tel que Meta l'a enregistré. */
export async function getAdsetAge(id: string) {
  const token = await resolveToken(id);
  const body = await graphGet<GraphError & { name?: string; targeting?: AdsetTargeting }>(`${id}?fields=name,targeting`, token);
  if (body.error) throw new Error(`Impossible de lire l'ad set : ${body.error.message}`);
  const t = body.targeting ?? {};
  return {
    id,
    name: body.name ?? id,
    ageMin: t.age_min ?? 18,
    ageMax: t.age_max ?? 65,
    advantageAudience: t.targeting_automation?.advantage_audience === 1,
  };
}

/**
 * Âge maximum strict sur un ad set : on garde tout le reste du ciblage, on fixe age_max
 * et on coupe l'Audience Advantage+ (sinon Meta ne prend l'âge que comme une suggestion).
 */
export async function setAdsetAgeMax(params: { id: string; ageMax: number }) {
  const ageMax = Math.round(params.ageMax);
  if (!Number.isFinite(ageMax) || ageMax < 18 || ageMax > 65) throw new Error("L'âge max doit être entre 18 et 65.");
  const token = await resolveToken(params.id);
  const current = await graphGet<GraphError & { targeting?: AdsetTargeting }>(`${params.id}?fields=targeting`, token);
  if (current.error || !current.targeting) {
    throw new Error(`Impossible de lire le ciblage : ${current.error?.message ?? "ciblage absent"}`);
  }
  // age_range = la suggestion d'âge d'Advantage+ : Meta la refuse une fois Advantage+ coupée.
  const { age_range: _suggestion, ...before } = current.targeting;
  void _suggestion;
  const targeting: AdsetTargeting = {
    ...before,
    age_min: Math.min(before.age_min ?? 18, ageMax),
    age_max: ageMax,
    targeting_automation: { ...(before.targeting_automation ?? {}), advantage_audience: 0 },
  };
  const body = await graphPost<GraphError & { success?: boolean }>(params.id, token, { targeting });
  if (body.error) {
    throw new Error(`Impossible de changer l'âge de l'ad set : ${body.error.error_user_msg ?? body.error.message}`);
  }
  invalidateTreeCache();
  return getAdsetAge(params.id);
}
