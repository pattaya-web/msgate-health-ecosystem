import { ImageResponse } from "next/og";
import { BrandIconArt } from "@/components/ecom-sites/brand-icon-art";
import { getEcomSiteBySlug } from "@/lib/ecom-sites/store";

/** L'icône « Sur l'écran d'accueil » de la boutique : carré plein, iOS arrondit lui-même. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getEcomSiteBySlug(slug);
  return new ImageResponse(<BrandIconArt site={site} size={size.width} rounded={false} />, { ...size });
}
