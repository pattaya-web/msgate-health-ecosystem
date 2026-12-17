import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { agencySite } from "@/lib/agency/sites";
import { STORAGE_ROOT } from "@/lib/storage-root";

export const dynamic = "force-dynamic";

/**
 * Les demandes reçues par les sites d'agence (appel réservé, message,
 * newsletter). Route publique (voir guard.ts), gardée sur le disque du serveur.
 */
const FILE = path.join(STORAGE_ROOT, "data", "agency-leads.json");
const KINDS = new Set(["booking", "contact", "newsletter"]);
let queue: Promise<unknown> = Promise.resolve();

type Lead = { id: string; site: string; kind: string; at: string; fields: Record<string, string>; ip: string | null };

function clean(value: unknown, max = 2000) {
  return typeof value === "string" ? value.replace(/\s+$/g, "").slice(0, max) : "";
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const site = clean(body.site, 40);
  const kind = clean(body.kind, 20);
  if (!agencySite(site) || !KINDS.has(kind)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  // Un champ caché que seuls les robots remplissent.
  if (clean(body.company_website_url)) return NextResponse.json({ ok: true });

  const raw = body.fields && typeof body.fields === "object" ? (body.fields as Record<string, unknown>) : {};
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw).slice(0, 20)) fields[key.slice(0, 40)] = clean(value);
  const email = fields.email ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (kind !== "newsletter" && !fields.name?.trim()) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });

  const lead: Lead = {
    id: crypto.randomUUID(),
    site,
    kind,
    at: new Date().toISOString(),
    fields,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  };
  const job = queue.then(async () => {
    let list: Lead[] = [];
    try {
      list = JSON.parse(await readFile(FILE, "utf8")) as Lead[];
    } catch {
      list = [];
    }
    list.push(lead);
    await mkdir(path.dirname(FILE), { recursive: true });
    await writeFile(`${FILE}.tmp`, JSON.stringify(list.slice(-5000), null, 2));
    await rename(`${FILE}.tmp`, FILE);
  });
  queue = job.catch(() => undefined);
  try {
    await job;
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please email us directly." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
