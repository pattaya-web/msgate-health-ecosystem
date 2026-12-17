import { ImageResponse } from "next/og";
import { BrandIconArt } from "@/components/ecom-sites/brand-icon-art";
import { getEcomSiteBySlug } from "@/lib/ecom-sites/store";

/** L'icône d'onglet propre à la boutique (pas celle de l'outil). */
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getEcomSiteBySlug(slug);
  return new ImageResponse(<BrandIconArt site={site} size={size.width} rounded />, { ...size });
}
