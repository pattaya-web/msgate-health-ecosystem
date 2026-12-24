import { LOOKS, lookOf, presentation, type LookId } from "./looks";
import type { EcomSite } from "./types";

// Les indices désignent les blocs dans SITE_BLOCKS. Les sections éditées priment.
export const editions = {
  classic: ["Harbor", "Duo photo et sélection", "#19466b", "#eef5fa", "1320645", 0],
  editorial: ["Folio", "Une de magazine et légende", "#88371e", "#faf2e9", "2314506", 17],
  soft: ["Petal", "Portrait en arche et duo", "#893b61", "#fbedf3", "3102465", 12],
  bold: ["Rally", "Affiche panoramique", "#bd310d", "#fff1dc", "3612054", 18],
  minimal: ["Index", "Index produits et galerie", "#303331", "#f5f5f1", "1346205", 65],
  luxe: ["Maison", "Triptyque et titre centré", "#62472c", "#f6f1e8", "2431506", 8],
  modern: ["Frame", "Vitrine modulaire", "#214dc3", "#edf2ff", "1632045", 20],
  playful: ["Pop", "Collage et pastilles", "#6334b4", "#fff4cc", "3210654", 42],
  organic: ["Grove", "Paysage et fiche en retrait", "#29553d", "#eef2e2", "2130465", 5],
  studio: ["Studio", "Planche de collection", "#34395b", "#e7eaf2", "3124605", 80],
  future: ["Orbit", "Scène sombre et rail produit", "#3937bd", "#eaeaff", "0312645", 36],
  neo: ["Vista", "Bandeau et mosaïque", "#096963", "#e4f6f2", "1236405", 24],
} as const satisfies Record<LookId, readonly [string,string,string,string,string,number]>;

type Entry = Pick<EcomSite, "legalName" | "slug" | "look" | "composition" | "manualLook">;
const normalize = (value?: string) => value?.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") || "";
export function nextEdition(sites: Entry[], company: string, preferred?: string) {
  const key = normalize(company);
  const recent = new Set([...new Set(sites.filter(s => !key || normalize(s.legalName) === key)
    .map(s => presentation(s).look?.id).filter(Boolean))].slice(0, LOOKS.length - 1));
  const available = LOOKS.filter(l => !recent.has(l.id));
  return available.find(l => l.id === preferred)?.id ?? available[Math.floor(Math.random()*available.length)].id;
}

export function editionFor(site: Pick<EcomSite, "designVersion" | "look">) {
  return site.designVersion === 2 ? lookOf(site.look)?.id : undefined;
}
