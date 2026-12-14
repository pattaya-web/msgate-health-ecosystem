import type { AdNode } from "@/lib/meta/types";

export type DeliveryKind = "live" | "rejected" | "error" | "review" | "billing" | "parent-off" | "off";
/**
 * L'état réel de diffusion d'une créa, d'après Meta : en ligne (elle tourne),
 * rejetée, en erreur, en vérification, bloquée par le paiement, coupée par son
 * ad set / sa campagne, ou coupée elle-même. « ON » sur l'interrupteur ne veut
 * pas dire qu'elle tourne : une créa rejetée reste ON chez Meta.
 */
export function adDelivery(ad: Pick<AdNode, "status" | "effectiveStatus" | "issues">): { kind: DeliveryKind; label: string; className: string } {
  const effective = ad.effectiveStatus || "";
  // Une créa rejetée puis mise en pause passe en WITH_ISSUES (« Ad Review Rejected ») : elle reste « Rejetée ».
  if (effective === "DISAPPROVED" || (ad.issues ?? []).some((issue) => /review rejected|disapproved/i.test(issue))) {
    return { kind: "rejected", label: "Rejetée", className: "bg-rose-600 text-white" };
  }
  if (effective === "WITH_ISSUES") return { kind: "error", label: "Erreur", className: "bg-orange-600 text-white" };
  if (ad.status !== "ACTIVE") return { kind: "off", label: "Off", className: "bg-slate-400/90 text-white" };
  // Coupée par son ad set ou sa campagne : ce n'est pas une erreur de la créa (même si Meta y joint un message).
  if (effective === "ADSET_PAUSED" || effective === "CAMPAIGN_PAUSED") return { kind: "parent-off", label: effective === "ADSET_PAUSED" ? "Ad set off" : "Campagne off", className: "bg-slate-400/90 text-white" };
  if (effective === "PENDING_REVIEW" || effective === "IN_PROCESS" || effective === "PREAPPROVED") return { kind: "review", label: "En vérification", className: "bg-amber-500 text-white" };
  if (effective === "PENDING_BILLING_INFO") return { kind: "billing", label: "Paiement bloqué", className: "bg-orange-600 text-white" };
  if (ad.issues?.length) return { kind: "error", label: "Erreur", className: "bg-orange-600 text-white" };
  if (!effective || effective === "ACTIVE") return { kind: "live", label: "En ligne", className: "bg-green-600 text-white" };
  return { kind: "error", label: effective.toLowerCase().replace(/_/g, " "), className: "bg-orange-600 text-white" };
}

/** Les raisons de Meta pour une créa qui ne tourne pas (rejet, erreur), en une liste. */
export function deliveryReasons(ad: Pick<AdNode, "review" | "issues">) {
  return [...(ad.review ?? []), ...(ad.issues ?? [])];
}
