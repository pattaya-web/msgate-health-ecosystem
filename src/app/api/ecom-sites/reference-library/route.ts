import { NextResponse } from "next/server";
import { changeLibrary, listNiches, type LibraryAction } from "@/lib/ecom-sites/reference-library";

export const dynamic = "force-dynamic";

/** Reference Stores : les boutiques de référence par niche (lib/ecom-sites/reference-library). */
export async function GET() {
  return NextResponse.json({ niches: await listNiches() });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as LibraryAction | null;
  if (!body?.action) return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  try {
    return NextResponse.json({ niches: await changeLibrary(body) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Modification impossible" }, { status: 400 });
  }
}
