import { publicSite } from "@/lib/ecom-sites/product-facts";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CheckoutView } from "@/components/ecom-sites/cart";
import { Storefront } from "@/components/ecom-sites/storefront";
import { getStorefrontSite } from "@/lib/ecom-sites/light-logo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const site = await getStorefrontSite(slug);
  return { title: site ? `Checkout | ${site.brandName}` : "Checkout" };
}

export default async function EcomCheckoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getStorefrontSite(slug);
  if (!site) notFound();
  return (
    <Storefront site={site}>
      <CheckoutView site={publicSite(site)} />
    </Storefront>
  );
}
