import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import { listBankPages } from "@/lib/bank-pages/store";
import { listEcomSites } from "@/lib/ecom-sites/store";
import { checkPrivateEmailDns, MAIL_SERVER, privateEmailRecords, type MailDomainView } from "@/lib/private-email/dns";
import {
  addMailDomain,
  cleanDomain,
  listMailDomains,
  mailboxAddress,
  removeMailbox,
  removeMailDomain,
  setDkim,
  upsertMailbox,
  type MailboxStatus,
} from "@/lib/private-email/store";

export const dynamic = "force-dynamic";

async function domainsView(): Promise<MailDomainView[]> {
  const [sites, pages, saved] = await Promise.all([listEcomSites(), listBankPages(), listMailDomains()]);
  const byDomain = new Map<string, MailDomainView>();
  const view = (domain: string) => {
    let found = byDomain.get(domain);
    if (!found) {
      found = { domain, legalName: "", sources: [], expected: [], manual: false, dkim: "", mailboxes: [], records: [] };
      byDomain.set(domain, found);
    }
    return found;
  };
  const expect = (item: MailDomainView, email: string | undefined) => {
    const address = (email ?? "").trim().toLowerCase();
    if (address.endsWith(`@${item.domain}`) && !item.expected.includes(address)) item.expected.push(address);
  };

  for (const site of sites) {
    const domain = cleanDomain(site.domain);
    if (!domain) continue;
    const item = view(domain);
    item.sources.push({ kind: "shop", name: site.brandName });
    item.legalName ||= site.legalName;
    expect(item, site.supportEmail);
  }
  for (const page of pages) {
    const domain = cleanDomain(page.domain);
    if (!domain) continue;
    const item = view(domain);
    item.sources.push({ kind: "bank", name: page.brandName });
    item.legalName ||= page.legalName;
    expect(item, page.email);
  }
  for (const entry of saved) {
    const item = view(entry.domain);
    item.manual = Boolean(entry.manual) && !item.sources.length;
    if (entry.legalName) item.legalName ||= entry.legalName;
    item.dkim = entry.dkim ?? "";
    item.mailboxes = entry.mailboxes;
  }
  return [...byDomain.values()]
    .map((item) => ({ ...item, records: privateEmailRecords(item.domain, item.dkim) }))
    .sort((a, b) => a.domain.localeCompare(b.domain));
}

export async function GET(request: Request) {
  const check = new URL(request.url).searchParams.get("check");
  if (check) {
    const domain = cleanDomain(check);
    if (!domain) return NextResponse.json({ error: "Domaine invalide" }, { status: 400 });
    return NextResponse.json({ domain, check: await checkPrivateEmailDns(domain) });
  }
  return NextResponse.json({ domains: await domainsView(), server: MAIL_SERVER });
}

type Body = {
  action?: "add-domain" | "remove-domain" | "add-mailbox" | "set-status" | "remove-mailbox" | "set-dkim";
  domain?: string;
  legalName?: string;
  local?: string;
  address?: string;
  status?: MailboxStatus;
  dkim?: string;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Body;
  const domain = cleanDomain(body.domain);
  if (!domain) return NextResponse.json({ error: "Domaine invalide" }, { status: 400 });
  const by = sessionFromRequest(request)?.email;

  try {
    switch (body.action) {
      case "add-domain":
        await addMailDomain(domain, body.legalName);
        break;
      case "remove-domain":
        await removeMailDomain(domain);
        break;
      case "add-mailbox": {
        const address = body.address?.includes("@") ? body.address.trim().toLowerCase() : mailboxAddress(body.local ?? "", domain);
        if (!address || !address.endsWith(`@${domain}`)) return NextResponse.json({ error: "Adresse invalide" }, { status: 400 });
        await upsertMailbox(domain, address, body.status === "created" ? "created" : "todo", by);
        break;
      }
      case "set-status": {
        const address = body.address?.trim().toLowerCase();
        if (!address?.endsWith(`@${domain}`)) return NextResponse.json({ error: "Adresse invalide" }, { status: 400 });
        await upsertMailbox(domain, address, body.status === "created" ? "created" : "todo", by);
        break;
      }
      case "remove-mailbox":
        await removeMailbox(domain, (body.address ?? "").trim().toLowerCase());
        break;
      case "set-dkim":
        await setDkim(domain, body.dkim ?? "");
        break;
      default:
        return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
    }
    return NextResponse.json({ domains: await domainsView() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Enregistrement impossible" }, { status: 500 });
  }
}
