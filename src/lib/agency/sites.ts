/**
 * Les sites d'agence (marketing digital) des LLC, codés à la main : un vrai
 * site vitrine par LLC, servi sur son propre domaine par le proxy
 * (src/proxy.ts → /agency/<slug>/…). Les coordonnées viennent d'Airtable
 * (base « MGate - Mid Logistic A », table LLCs).
 *
 * Oakmont Digital (17/12/2026) : OAKMONT COMMERCE LLC, Oregon.
 * Evermont Growth (18/12/2026) : EVERMONT COMMERCE LLC, West Virginia. Thème
 * à part (src/app/agency/evermont, qui passe avant [site]).
 * SageResearch Growth (18/12/2026) : SAGERESEARCH OKH LLC, Wyoming (bureau à
 * Manchester, NH). Thème violet à part (src/app/agency/sage).
 */
export type AgencySite = {
  slug: string;
  /** « Oakmont » : le nom, puis le mot qui suit dans le logo. */
  brand: string;
  brandSuffix: string;
  legalName: string;
  state: string;
  /** Domaines servis (sans www) ; le premier est l'adresse officielle. */
  domains: string[];
  email: string;
  phone: string;
  address: { line1: string; city: string; region: string; zip: string; country: string };
  hours: string;
  timezone: string;
  tagline: string;
  description: string;
};

export const AGENCY_SITES: Record<string, AgencySite> = {
  oakmont: {
    slug: "oakmont",
    brand: "Oakmont",
    brandSuffix: "Digital",
    legalName: "Oakmont Commerce LLC",
    state: "Oregon",
    domains: ["oakmont-commerce.com"],
    email: "admin@oakmont-commerce.com",
    phone: "+1 (503) 210-7908",
    address: { line1: "1177 6th St NW", city: "Salem", region: "OR", zip: "97304", country: "United States" },
    hours: "Monday – Friday, 9:00 AM – 5:00 PM (Pacific Time)",
    timezone: "America/Los_Angeles",
    tagline: "Performance marketing for e-commerce brands that want to grow.",
    description:
      "Oakmont Digital is a US performance marketing agency. We plan, launch and manage Meta, TikTok and Google Ads campaigns, manage ad spend and help e-commerce brands scale profitably.",
  },
  evermont: {
    slug: "evermont",
    brand: "Evermont",
    brandSuffix: "Growth",
    legalName: "Evermont Commerce LLC",
    state: "West Virginia",
    domains: ["evermont-commerce.com"],
    email: "admin@evermont-commerce.com",
    phone: "+1 (681) 257-2720",
    address: { line1: "110 Main St", city: "Beckley", region: "WV", zip: "25801", country: "United States" },
    hours: "Monday – Friday, 9:00 AM – 5:00 PM (Eastern Time)",
    timezone: "America/New_York",
    tagline: "Paid media and creative for e-commerce brands ready to scale.",
    description:
      "Evermont Growth is a US paid media agency for e-commerce brands. We plan and manage Meta, TikTok and Google Ads campaigns, produce ad creative and help online stores scale with clear, weekly reporting.",
  },
  sage: {
    slug: "sage",
    brand: "SageResearch",
    brandSuffix: "Growth",
    legalName: "SageResearch OKH LLC",
    state: "Wyoming",
    domains: ["sageresearchokh.com"],
    email: "contact@sageresearchokh.com",
    phone: "+1 (603) 202-4048",
    address: { line1: "318 Orange St #1", city: "Manchester", region: "NH", zip: "03104", country: "United States" },
    hours: "Monday – Friday, 9:00 AM – 5:00 PM (Eastern Time)",
    timezone: "America/New_York",
    tagline: "Research-led growth on Meta and Google for B2B and B2C companies.",
    description:
      "SageResearch Growth is a US digital marketing agency. We research your market, then plan and manage Facebook, Instagram and Google Ads campaigns that help B2B and B2C companies find customers and grow, with clear weekly reporting.",
  },
};

export function agencySite(slug: string) {
  return AGENCY_SITES[slug] ?? null;
}

const bare = (host: string) => host.trim().toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");

/** Le site d'agence servi sur ce domaine, s'il y en a un. */
export function agencyByHost(host: string) {
  const clean = bare(host);
  return Object.values(AGENCY_SITES).find((site) => site.domains.includes(clean)) ?? null;
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
