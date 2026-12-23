import { enqueueImages, imageRuns } from "@/lib/ecom-sites/image-queue";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ runs: await imageRuns() }, { headers: { "Cache-Control":"no-store" } });
}

export async function POST(request: Request) {
  const data = await request.json().catch(() => null);
  if (typeof data?.siteId !== "string") return Response.json({ error:"Boutique requise" }, { status:400 });
  try {
    await enqueueImages(data.siteId, true);
    return GET();
  } catch (e) {
    return Response.json({ error:e instanceof Error ? e.message : "Reprise impossible" }, { status:409 });
  }
}
