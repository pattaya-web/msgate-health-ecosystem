import { navItems } from "@/lib/ecom-sites/pages";
import { buildAllPolicies, type PolicyDoc, type PolicySlug } from "@/lib/ecom-sites/policies";
import { pillarsOf } from "@/lib/ecom-sites/sections";
import { editedText, fullAddress, type EcomProduct, type EcomSite, type PageBlock } from "@/lib/ecom-sites/types";
import type { ShopifyProduct } from "@/lib/shopify-scraper/client";

/**
 * Une boutique du générateur, traduite dans les termes de Shopify.
 *
 * Fonctions pures : elles ne parlent pas à Shopify, elles préparent ce que
 * src/lib/shopify/push.ts envoie (et le CSV de secours). Rien n'y est inventé :
 * tout vient des champs de la boutique, corrections de l'aperçu comprises.
 */

export function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const paragraph = (text: string) => (text.trim() ? `<p>${escapeHtml(text.trim()).replace(/\n/g, "<br>")}</p>` : "");
const list = (items: string[]) => {
  const kept = items.map((item) => item.trim()).filter(Boolean);
  return kept.length ? `<ul>${kept.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : "";
};

/** L'adresse complète d'une image : Shopify vient la chercher lui-même, il lui faut une adresse publique. */
export function absoluteImage(src: string | undefined, base: string) {
  if (!src) return null;
  if (/^https:\/\//i.test(src)) return src;
  if (src.startsWith("/") && !src.startsWith("//") && base) return `${base}${src}`;
  return null;
}

export function blocksToHtml(site: EcomSite, blocks: PageBlock[], base: string) {
  const text = (value: string) => editedText(site, value);
  return blocks
    .map((block) => {
      switch (block.type) {
        case "heading":
          return text(block.text).trim() ? `<h${block.level}>${escapeHtml(text(block.text))}</h${block.level}>` : "";
        case "paragraph":
          return paragraph(text(block.text));
        case "list":
          return list(block.items.map(text));
        case "image": {
          const src = absoluteImage(block.src, base);
          return src ? `<p><img src="${escapeHtml(src)}" alt="${escapeHtml(block.alt ?? "")}"></p>` : "";
        }
        case "table": {
          const head = block.header.some((cell) => cell.trim())
            ? `<thead><tr>${block.header.map((cell) => `<th>${escapeHtml(text(cell))}</th>`).join("")}</tr></thead>`
            : "";
          const rows = block.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(text(cell))}</td>`).join("")}</tr>`).join("");
          return `<table>${head}<tbody>${rows}</tbody></table>`;
        }
        default:
          return "";
      }
    })
    .join("");
}

export function productHtml(site: EcomSite, product: EcomProduct, base: string) {
  const text = (value: string | undefined) => editedText(site, value ?? "");
  const titled = (title: string, body: string) => (body ? `<h3>${title}</h3>${body}` : "");
  return [
    paragraph(text(product.subtitle)),
    product.descriptionBlocks?.length ? blocksToHtml(site, product.descriptionBlocks, base) : paragraph(text(product.description)),
    list((product.bullets ?? []).map(text)),
    titled("What's included", list((product.includedItems ?? []).map(text))),
    titled("How to use", paragraph(text(product.usage))),
    titled("Details", paragraph(text(product.ingredients))),
    paragraph(text(site.productDisclaimer)),
  ].join("");
}

function variantsOf(product: EcomProduct) {
  const seen = new Set<string>();
  const real = (product.variants ?? [])
    .map((variant) => ({ label: variant.label.trim(), price: variant.price && variant.price > 0 ? variant.price : product.price }))
    .filter((variant) => variant.label && !seen.has(variant.label.toLowerCase()) && seen.add(variant.label.toLowerCase()));
  // Shopify nomme ainsi l'unique variante d'un produit sans option.
  return real.length ? { option: "Option", values: real } : { option: "Title", values: [{ label: "Default Title", price: product.price }] };
}

const compareAt = (product: EcomProduct, price: number) =>
  product.compareAtPrice && product.compareAtPrice > price ? product.compareAtPrice.toFixed(2) : null;

/** L'entrée de `productSet` : le même handle met le produit à jour au lieu de le doubler. */
export function productInput(site: EcomSite, product: EcomProduct, base: string, collectionIds: string[]) {
  const { option, values } = variantsOf(product);
  const image = absoluteImage(product.imageUrl, base);
  return {
    handle: product.handle,
    title: editedText(site, product.name),
    descriptionHtml: productHtml(site, product, base),
    vendor: site.brandName,
    productType: site.categories.find((category) => category.id === product.category)?.label ?? "",
    status: "ACTIVE",
    collections: collectionIds,
    productOptions: [{ name: option, position: 1, values: values.map((value) => ({ name: value.label })) }],
    variants: values.map((value, index) => ({
      optionValues: [{ optionName: option, name: value.label }],
      price: value.price.toFixed(2),
      compareAtPrice: compareAt(product, value.price),
      inventoryItem: {
        ...(product.sku ? { sku: values.length > 1 ? `${product.sku}-${index + 1}` : product.sku } : {}),
        tracked: false,
        requiresShipping: true,
      },
    })),
    ...(image ? { files: [{ originalSource: image, contentType: "IMAGE", alt: product.name }] } : {}),
  };
}

export const POLICY_TYPES: Record<PolicySlug, string> = {
  "shipping-policy": "SHIPPING_POLICY",
  "refund-policy": "REFUND_POLICY",
  terms: "TERMS_OF_SERVICE",
  "privacy-policy": "PRIVACY_POLICY",
  "legal-notice": "LEGAL_NOTICE",
};

export function policyHtml(doc: PolicyDoc) {
  return [
    `<p>Last updated: ${escapeHtml(doc.updated)}</p>`,
    ...doc.sections.map((section) => `${section.heading.trim() ? `<h2>${escapeHtml(section.heading)}</h2>` : ""}${section.body.map(paragraph).join("")}`),
  ].join("");
}

export function policiesOf(site: EcomSite) {
  return buildAllPolicies(site).map((doc) => ({ slug: doc.slug, type: POLICY_TYPES[doc.slug], title: doc.title, body: policyHtml(doc) }));
}

export type PageDraft = { handle: string; title: string; body: string; templateSuffix?: string };

export function pagesOf(site: EcomSite, base: string): PageDraft[] {
  const text = (value: string) => editedText(site, value);
  const story = site.aboutStory;
  const aboutImage = absoluteImage(site.aboutImageUrl, base);
  const about = [
    story?.heading ? `<h2>${escapeHtml(text(story.heading))}</h2>` : "",
    aboutImage ? `<p><img src="${escapeHtml(aboutImage)}" alt=""></p>` : "",
    ...(story?.paragraphs?.length ? story.paragraphs : [site.promise, site.heroSubtitle]).map((item) => paragraph(text(item))),
    ...[...(story?.points ?? []), ...pillarsOf(site)].map((point) => `<h3>${escapeHtml(text(point.title))}</h3>${paragraph(text(point.body))}`),
    paragraph(`${site.brandName} is a brand of ${site.legalName}, ${fullAddress(site)}, ${site.country}.`),
  ].join("");
  const contact = [
    site.supportEmail ? `Email: ${site.supportEmail}` : "",
    site.supportPhone ? `Phone: ${site.supportPhone}` : "",
    site.supportHours ? `Support hours: ${site.supportHours}` : "",
    site.legalName ? `${site.legalName}, ${fullAddress(site)}, ${site.country}` : "",
  ]
    .map(paragraph)
    .join("");
  return [
    { handle: "about", title: "About", body: about },
    // Le modèle « contact » du thème Shopify porte le formulaire.
    { handle: "contact", title: "Contact", body: contact, templateSuffix: "contact" },
    ...(site.pages ?? []).map((page) => ({ handle: page.slug, title: text(page.title), body: blocksToHtml(site, page.blocks, base) })),
  ];
}

export type MenuTarget = { title: string } & (
  | { kind: "catalog" }
  | { kind: "home" }
  | { kind: "page"; handle: string }
  | { kind: "policy"; policy: string }
  | { kind: "url"; url: string }
);

function menuTarget(site: EcomSite, title: string, href: string): MenuTarget | null {
  if (/^(https?:|mailto:|tel:)/i.test(href)) return { title, kind: "url", url: href };
  const slug = href.replace(/[?#].*$/, "").replace(/^\/+|\/+$/g, "");
  if (!slug) return { title, kind: "home" };
  if (slug === "shop") return { title, kind: "catalog" };
  if (slug in POLICY_TYPES) return { title, kind: "policy", policy: POLICY_TYPES[slug as PolicySlug] };
  if (slug === "about" || slug === "contact" || site.pages?.some((page) => page.slug === slug)) return { title, kind: "page", handle: slug };
  return null;
}

export function mainMenuOf(site: EcomSite) {
  return navItems(site)
    .map((item) => menuTarget(site, editedText(site, item.label), item.path))
    .filter((item): item is MenuTarget => Boolean(item));
}

export function footerMenuOf(site: EcomSite) {
  return [
    { title: "About", kind: "page", handle: "about" } as MenuTarget,
    { title: "Contact", kind: "page", handle: "contact" } as MenuTarget,
    ...policiesOf(site).map((doc) => ({ title: doc.title, kind: "policy", policy: doc.type }) as MenuTarget),
  ];
}

/** Pour le CSV de secours : les produits au format que `buildShopifyCsv` sait écrire. */
export function csvProducts(site: EcomSite, base: string): ShopifyProduct[] {
  return site.products.map((product, index) => {
    const { option, values } = variantsOf(product);
    const image = absoluteImage(product.imageUrl, base);
    return {
      id: index + 1,
      handle: product.handle,
      title: editedText(site, product.name),
      body_html: productHtml(site, product, base),
      vendor: site.brandName,
      product_type: site.categories.find((category) => category.id === product.category)?.label ?? "",
      tags: [],
      published_at: "TRUE",
      options: [{ name: option, position: 1, values: values.map((value) => value.label) }],
      images: image ? [{ id: 1, src: image, position: 1, alt: product.name, width: 0, height: 0 }] : [],
      variants: values.map((value, position) => ({
        id: position + 1,
        title: value.label,
        option1: value.label,
        option2: null,
        option3: null,
        sku: product.sku ? (values.length > 1 ? `${product.sku}-${position + 1}` : product.sku) : "",
        price: value.price.toFixed(2),
        compare_at_price: compareAt(product, value.price),
        grams: 0,
        requires_shipping: true,
        taxable: true,
        available: true,
        position: position + 1,
        featured_image: null,
      })),
    } as unknown as ShopifyProduct;
  });
}
