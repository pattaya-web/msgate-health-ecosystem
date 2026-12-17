import { sitePalette, type EcomSite } from "@/lib/ecom-sites/types";

/**
 * L'icône d'onglet d'une boutique : l'initiale de la marque sur sa couleur.
 *
 * Sans elle, chaque boutique héritait de l'icône de l'outil (le CRM) — la
 * même pour toutes les marques, et sans rapport avec elles. Le logo entier
 * serait illisible à 16 px : un mot-symbole s'y réduit à un trait. L'initiale
 * sur la couleur primaire de la marque reste nette, et propre à chaque site.
 */
export function BrandIconArt({ site, size, rounded }: { site: Pick<EcomSite, "brandName" | "themeId" | "brandColors"> | null; size: number; rounded: boolean }) {
  const palette = site ? sitePalette(site.themeId, site.brandColors) : null;
  const letter = (site?.brandName.match(/[A-Za-z0-9]/)?.[0] ?? "•").toUpperCase();
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: palette?.accent ?? "#141414",
        color: "#ffffff",
        borderRadius: rounded ? size * 0.22 : 0,
        fontSize: size * 0.62,
        fontWeight: 700,
        fontFamily: "sans-serif",
        lineHeight: 1,
      }}
    >
      {letter}
    </div>
  );
}
