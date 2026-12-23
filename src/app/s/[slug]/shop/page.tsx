import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ShopView, Storefront } from "@/components/ecom-sites/storefront";
import { getStorefrontSite } from "@/lib/ecom-sites/light-logo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const site = await getStorefrontSite(slug);
  return { title: site ? `Shop | ${site.brandName}` : "Shop" };
}

export default async function EcomShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const site = await getStorefrontSite(slug);
  if (!site) notFound();

  const filters = await searchParams;
  const raw = filters.cat;
  const value = (key: string) => typeof filters[key] === "string" ? filters[key].slice(0,100) : undefined;
  const cat = Array.isArray(raw) ? raw[0] : raw;

  return (
    <Storefront site={site}>
      <ShopView site={site} category={cat} query={value("q")} sort={value("sort")} view={value("view")} />
    </Storefront>
  );
}
