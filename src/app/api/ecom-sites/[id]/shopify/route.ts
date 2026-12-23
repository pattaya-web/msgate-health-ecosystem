import { NextResponse } from "next/server";
import { publicBase } from "@/lib/ecom-sites/media-store";
import { csvProducts } from "@/lib/ecom-sites/shopify-map";
import { getEcomSite } from "@/lib/ecom-sites/store";
import { pushStatus, startPush, type PushInput } from "@/lib/shopify/push";
import { buildShopifyCsv } from "@/lib/shopify-scraper/csv";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Où en est l'envoi vers Shopify — ou, avec `?format=csv`, les produits en fichier d'import. */
export async function GET(request: Request, { params }: Ctx) {
  const { id } = await params;
  const site = await getEcomSite(id);
  if (!site) return NextResponse.json({ error: "Site introuvable" }, { status: 404 });
  if (new URL(request.url).searchParams.get("format") === "csv") {
    return new NextResponse(buildShopifyCsv(csvProducts(site, publicBase())), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${site.slug}_shopify.csv"` },
    });
  }
  return NextResponse.json(await pushStatus(id));
}

/** Lance l'envoi. Les identifiants ne sont demandés qu'une fois par compte Shopify. */
export async function POST(request: Request, { params }: Ctx) {
  const { id } = await params;
  const site = await getEcomSite(id);
  if (!site) return NextResponse.json({ error: "Site introuvable" }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as PushInput;
  try {
    return NextResponse.json(await startPush(site, body));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Envoi impossible" }, { status: 400 });
  }
}
