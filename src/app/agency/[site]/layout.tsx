import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inter, Sora } from "next/font/google";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { Logo, PlatformLogo } from "@/components/agency/logo";
import { Newsletter } from "@/components/agency/forms";
import { Cursor, Effects, Header } from "@/components/agency/ui";
import { agencyBase } from "@/lib/agency/base";
import { SERVICES } from "@/lib/agency/content";
import { agencySite, telHref } from "@/lib/agency/sites";
import "./agency.css";

const display = Sora({ subsets: ["latin"], display: "swap", variable: "--ag-display" });
const body = Inter({ subsets: ["latin"], display: "swap", variable: "--ag-body" });

type Props = { children: React.ReactNode; params: Promise<{ site: string }> };

export async function generateMetadata({ params }: { params: Promise<{ site: string }> }): Promise<Metadata> {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) return { title: "Not found", applicationName: null, manifest: null, appleWebApp: null, description: null };
  const name = `${site.brand} ${site.brandSuffix}`;
  return {
    title: { default: `${name} · Performance marketing for e-commerce brands`, template: `%s · ${name}` },
    description: site.description,
    applicationName: name,
    manifest: null,
    appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
    metadataBase: new URL(`https://www.${site.domains[0]}`),
    openGraph: { title: name, description: site.description, siteName: name, type: "website", images: [`/agency/${site.slug}/hero.webp`] },
  };
}

export default async function AgencyLayout({ children, params }: Props) {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) notFound();
  const base = await agencyBase(slug);
  const links = [
    { href: base || "/", label: "Home" },
    { href: `${base}/services`, label: "Services" },
    { href: `${base}/about`, label: "About" },
    { href: `${base}/faq`, label: "FAQ" },
    { href: `${base}/contact`, label: "Contact" },
  ];
  const year = new Date().getFullYear();

  return (
    <div className={`ag ${display.variable} ${body.variable} min-h-screen`}>
      <Cursor />
      <Effects />
      <Header base={base} links={links} brand={site.brand} suffix={site.brandSuffix} />
      <main>{children}</main>

      <footer className="relative overflow-hidden bg-[#0a1633] text-white">
        <div className="ag-grid-dark absolute inset-0" />
        <div className="ag-orb -left-40 -top-40 h-[420px] w-[420px] bg-[#ff5b1f]/40" />
        <div className="ag-orb -bottom-60 right-[-120px] h-[460px] w-[460px] bg-[#3b5bff]/30" style={{ animationDelay: "-6s" }} />
        <div className="ag-wrap relative pt-20 md:pt-28">
          <div className="grid gap-12 border-b border-white/10 pb-16 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="ag-eyebrow !text-[#ffa94d]">Get in touch</p>
              <h2 className="mt-4 max-w-xl text-[40px] font-bold leading-[1.02] md:text-[64px]">
                Let&apos;s build your next <span className="ag-grad-text">growth chapter.</span>
              </h2>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={`${base}/book`} className="ag-btn ag-btn-primary">
                  Book a strategy call <ArrowUpRight className="ag-arrow h-4 w-4" />
                </Link>
                <a href={`mailto:${site.email}`} className="ag-btn bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15">
                  {site.email}
                </a>
              </div>
            </div>
            <div className="lg:pt-10">
              <p className="text-[17px] font-semibold">Growth notes, once a month</p>
              <p className="mb-5 mt-2 text-[15px] leading-relaxed text-white/60">What we learn running Meta, TikTok and Google campaigns for e-commerce brands. Short, practical, free.</p>
              <Newsletter site={site.slug} dark />
            </div>
          </div>

          <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
            <div>
              <Logo brand={site.brand} suffix={site.brandSuffix} light />
              <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-white/55">{site.tagline}</p>
              <div className="mt-6 flex gap-3 text-white/50">
                {["meta", "tiktok", "googleads", "shopify"].map((id) => (
                  <span key={id} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.06] ring-1 ring-white/10">
                    <PlatformLogo id={id} className="h-[18px] w-[18px]" />
                  </span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-white/40">Company</p>
              <ul className="mt-5 space-y-3 text-[15px] text-white/75">
                {[...links.slice(1), { href: `${base}/book`, label: "Book a call" }].map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="transition hover:text-[#ffa94d]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-white/40">Services</p>
              <ul className="mt-5 space-y-3 text-[15px] text-white/75">
                {SERVICES.map((service) => (
                  <li key={service.id}>
                    <Link href={`${base}/services#${service.id}`} className="transition hover:text-[#ffa94d]">
                      {service.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-white/40">Contact</p>
              <ul className="mt-5 space-y-4 text-[15px] text-white/75">
                <li>
                  <a href={`mailto:${site.email}`} className="flex items-start gap-3 transition hover:text-[#ffa94d]">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#ffa94d]" /> {site.email}
                  </a>
                </li>
                <li>
                  <a href={telHref(site.phone)} className="flex items-start gap-3 transition hover:text-[#ffa94d]">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#ffa94d]" /> {site.phone}
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#ffa94d]" />
                  <span>
                    {site.address.line1}
                    <br />
                    {site.address.city}, {site.address.region} {site.address.zip}, USA
                  </span>
                </li>
                <li className="text-[13.5px] text-white/45">{site.hours}</li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-4 border-t border-white/10 py-8 text-[13.5px] text-white/45 md:flex-row md:items-center md:justify-between">
            <p>
              © {year} {site.legalName}. All rights reserved. {site.brand} {site.brandSuffix} is a trade name of {site.legalName}, an {site.state} limited liability company.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href={`${base}/legal/privacy`} className="hover:text-white">
                Privacy Policy
              </Link>
              <Link href={`${base}/legal/terms`} className="hover:text-white">
                Terms of Service
              </Link>
              <Link href={`${base}/legal/refunds`} className="hover:text-white">
                Refund &amp; Cancellation
              </Link>
              <Link href={`${base}/legal/cookies`} className="hover:text-white">
                Cookie Policy
              </Link>
            </div>
          </div>
        </div>
        <p className="ag-display pointer-events-none select-none whitespace-nowrap text-center text-[19vw] font-bold leading-[0.78] tracking-[-0.06em] text-white/[0.04]">
          {site.brand.toLowerCase()}
        </p>
      </footer>
    </div>
  );
}
