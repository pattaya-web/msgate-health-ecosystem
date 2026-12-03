import { fetchCreatives } from "@/lib/meta/creatives";
import { isShopifyConfigured } from "@/lib/shopify/client";
import { listShopifyProducts } from "@/lib/shopify/products";

/**
 * CPA max de chaque créa : prix du produit vers lequel la pub envoie ÷ ROAS cible.
 *
 * Règle de Mady (28/11/2026) : une créa sans achat qui dépense plus que son CPA max
 * se coupe ; une créa qui vend mais dont le ROAS passe sous la cible se coupe aussi.
 * Le prix vient de Shopify (le lien de la pub → /products/<handle>), pas d'une saisie.
 */
export const TARGET_ROAS = 1.8;

/**
 * Produits dont le panier moyen n'est pas le prix affiché, parce que la page pousse
 * une offre (ex. collier : 2 pour 44,99 $ présélectionné, au lieu de 39,99 $ l'unité).
 */
const BASKET_OVERRIDES: Record<string, { price: number; note: string }> = {
  "necklace-snake": { price: 44.99, note: "offre 2 pour 44,99 $" },
};

export type AdTarget = {
  accountId: string;
  handle: string;
  title: string;
  /** Panier retenu pour le calcul (prix Shopify, ou l'offre poussée par la page). */
  price: number;
  currency: string;
  note: string | null;
  targetRoas: number;
  cpaMax: number;
};

const PRODUCTS_TTL = 10 * 60 * 1000;
let productsCache: { at: number; byHandle: Map<string, { title: string; price: number }> } | null = null;

async function productsByHandle() {
  if (productsCache && Date.now() - productsCache.at < PRODUCTS_TTL) return productsCache.byHandle;
  const catalog = await listShopifyProducts({ limit: 1000 });
  const byHandle = new Map<string, { title: string; price: number }>();
  for (const product of catalog.products) {
    // Le prix de vente courant : les variantes d'un produit Moosha ont le même prix, on garde le plus bas.
    const price = product.priceRange.min;
    if (price > 0) byHandle.set(product.handle.toLowerCase(), { title: product.title, price });
  }
  productsCache = { at: Date.now(), byHandle };
  return byHandle;
}

/** Le handle Shopify d'un lien de pub (`…/products/<handle>?variant=…`), sinon null (collection, page d'accueil…). */
export function handleFromLink(link: string | null) {
  if (!link) return null;
  try {
    const match = new URL(link).pathname.match(/\/products\/([^/?#]+)/i);
    return match ? decodeURIComponent(match[1]).toLowerCase() : null;
  } catch {
    return null;
  }
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Le CPA max de chaque pub demandée ; une pub qui n'envoie pas vers une fiche produit connue n'a pas d'entrée. */
export async function getAdTargets(adIds: string[]) {
  if (!isShopifyConfigured()) return { targets: {} as Record<string, AdTarget>, errors: ["Shopify n'est pas branché"] };
  const [{ creatives, errors }, products] = await Promise.all([fetchCreatives(adIds), productsByHandle()]);
  const targets: Record<string, AdTarget> = {};
  for (const creative of creatives) {
    const handle = handleFromLink(creative.link);
    if (!handle) continue;
    const product = products.get(handle);
    if (!product) continue;
    const override = BASKET_OVERRIDES[handle];
    const price = override?.price ?? product.price;
    targets[creative.adId] = {
      accountId: creative.accountId.replace(/^act_/, ""),
      handle,
      title: product.title,
      price,
      currency: "USD",
      note: override?.note ?? null,
      targetRoas: TARGET_ROAS,
      cpaMax: round2(price / TARGET_ROAS),
    };
  }
  return { targets, errors };
}
