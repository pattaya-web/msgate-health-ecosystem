/**
 * Logos des réseaux de carte, pour le pied de page des boutiques.
 *
 * Les banques (KURV / Sound Commerce) demandent les marques officielles près
 * de la zone de paiement, pas un mot « VISA » en texte. On ne dessine que les
 * réseaux dont on a les marques : Visa (mot-symbole bleu Visa, tracé
 * simple-icons) et Mastercard (le symbole aux deux cercles, couleurs de la
 * charte). Tout autre libellé reste du texte, comme avant.
 */

import type { ReactNode } from "react";

type Brand = "visa" | "mastercard";

export function brandOf(label: string): Brand | null {
  const key = label.toLowerCase().replace(/[^a-z]/g, "");
  if (key === "visa") return "visa";
  if (key === "mastercard" || key === "mc") return "mastercard";
  return null;
}

/** Une carte blanche, de la taille d'une ligne de texte du pied de page. */
function Badge({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex h-7 w-11 items-center justify-center rounded-md border border-[color:var(--line)] bg-white shadow-sm"
    >
      {children}
    </span>
  );
}

function VisaMark() {
  return (
    <svg viewBox="0 8.2 24 7.65" className="h-[11px] w-auto" aria-hidden="true" focusable="false">
      <path
        fill="#1434CB"
        d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"
      />
    </svg>
  );
}

/** Deux cercles de même rayon, entraxe de 1,22 rayon, comme le symbole de la charte. */
function MastercardMark() {
  return (
    <svg viewBox="0 0 38.64 24" className="h-[17px] w-auto" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="12" fill="#EB001B" />
      <circle cx="26.64" cy="12" r="12" fill="#F79E1B" />
      <path d="M19.32 2.491A12 12 0 0 1 19.32 21.509A12 12 0 0 1 19.32 2.491Z" fill="#FF5F00" />
    </svg>
  );
}

export function PaymentMark({ label }: { label: string }) {
  const brand = brandOf(label);
  if (brand === "visa") {
    return (
      <Badge label="Visa">
        <VisaMark />
      </Badge>
    );
  }
  if (brand === "mastercard") {
    return (
      <Badge label="Mastercard">
        <MastercardMark />
      </Badge>
    );
  }
  return <span className="font-semibold tracking-wide">{label}</span>;
}

/**
 * Visa et Mastercard côte à côte, pour le panier et le checkout.
 *
 * Toujours affichés, quel que soit le réglage du pied de page : les
 * processeurs (Sound Commerce, KURV) refusent un checkout sans les logos des
 * réseaux près du paiement, et Mady veut les voir sur chaque boutique.
 */
export function CardBrands({ label = "We accept", className = "" }: { label?: string; className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-2 ${className}`} aria-label="Accepted cards: Visa, Mastercard">
      {label ? <span className="text-[12px] text-[color:var(--muted)]">{label}</span> : null}
      <PaymentMark label="Visa" />
      <PaymentMark label="Mastercard" />
    </p>
  );
}
