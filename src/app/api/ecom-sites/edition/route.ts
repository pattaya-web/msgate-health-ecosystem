import { nextEdition } from "@/lib/ecom-sites/editions";
import { listEcomSites } from "@/lib/ecom-sites/store";

export async function POST(request: Request) {
  const { company, preferred } = await request.json();
  if (typeof company !== "string") return Response.json({}, {status:400});
  return Response.json({ look: nextEdition(await listEcomSites(), company, preferred) });
}
