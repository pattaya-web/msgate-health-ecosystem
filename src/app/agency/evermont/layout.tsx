import type { Metadata } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, Instrument_Serif, Manrope } from "next/font/google";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { EvLogo } from "@/components/agency/evermont/brand";
import { EvNewsletter } from "@/components/agency/evermont/forms";
import { EvCookieNotice, EvEffects, EvHeader } from "@/components/agency/evermont/ui";
import { PlatformLogo } from "@/components/agency/logo";
import { agencyBase } from "@/lib/agency/base";
import { EV_SERVICES } from "@/lib/agency/evermont";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";
import "./evermont.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], display: "swap", variable: "--ev-display" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap", variable: "--ev-serif" });
const body = Manrope({ subsets: ["latin"], display: "swap", variable: "--ev-body" });

const site = AGENCY_SITES.evermont;
const NAME = "Evermont Growth";

export const metadata: Metadata = {
  title: { default: `${NAME} · Paid media agency for e-commerce brands`, template: `%s · ${NAME}` },
  description: site.description,
  applicationName: NAME,
  manifest: null,
  appleWebApp: { capable: true, title: NAME, statusBarStyle: "default" },
  metadataBase: new URL(`https://www.${site.domains[0]}`),
  openGraph: { title: NAME, description: site.description, siteName: NAME, type: "website", images: ["/agency/evermont/hero.webp"] },
};

export default async function EvermontLayout({ children }: { children: React.ReactNode }) {
  const base = await agencyBase("evermont");
  const links = [
    { href: base || "/", label: "Home" },
    { href: `${base}/services`, label: "Services" },
    { href: `${base}/pricing`, label: "Pricing" },
    { href: `${base}/about`, label: "About" },
    { href: `${base}/faq`, label: "FAQ" },
    { href: `${base}/contact`, label: "Contact" },
  ];
  const legal = [
    { href: `${base}/legal/privacy`, label: "Privacy Policy" },
    { href: `${base}/legal/terms`, label: "Terms of Service" },
    { href: `${base}/legal/refunds`, label: "Refund & Cancellation" },
    { href: `${base}/legal/cookies`, label: "Cookie Policy" },
    { href: `${base}/legal/disclaimer`, label: "Disclaimer" },
    { href: `${base}/legal/accessibility`, label: "Accessibility" },
  ];
  const year = new Date().getFullYear();
  const tel = telHref(site.phone);

  return (
    <div className={`ev ${display.variable} ${serif.variable} ${body.variable} min-h-screen`}>
      <EvEffects />
      <EvHeader base={base} links={links} phone={site.phone} tel={tel} />
      <main>{children}</main>

      <footer className="relative mt-10 overflow-hidden bg-[#fff6f6]">
        <div className="ev-wrap relative">
          <div className="grid gap-10 border-b border-[#f1e4e5] py-16 md:py-20 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <div>
              <p className="ev-kicker">Start with a free audit</p>
              <h2 className="mt-5 max-w-2xl text-[40px] font-extrabold leading-[0.98] md:text-[68px]">
                Your next stage of growth starts with <span className="ev-serif ev-grad-text">one call.</span>
              </h2>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <Link href={`${base}/book`} className="ev-btn ev-btn-red !py-[18px]">
                Book a free growth audit <ArrowUpRight className="ev-arrow h-5 w-5" />
              </Link>
              <a href={`mailto:${site.email}`} className="ev-btn ev-btn-line !py-[18px]">
                <Mail className="h-4 w-4" /> Email us
              </a>
            </div>
          </div>

          <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_0.8fr_1fr_1.3fr]">
            <div>
              <EvLogo id="ev-mark-footer" />
              <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-[#6d5f62]">{site.tagline}</p>
              <div className="mt-6">
                <p className="mb-3 text-[14px] font-bold">Growth notes, once a month</p>
                <EvNewsletter />
              </div>
            </div>
            <div>
              <p className="text-[12.5px] font-bold uppercase tracking-[0.16em] text-[#a8999b]">Company</p>
              <ul className="mt-5 space-y-3 text-[15px] font-medium">
                {[...links.slice(1), { href: `${base}/book`, label: "Book a call" }].map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="transition hover:text-[#e11d2e]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[12.5px] font-bold uppercase tracking-[0.16em] text-[#a8999b]">Services</p>
              <ul className="mt-5 space-y-3 text-[15px] font-medium">
                {EV_SERVICES.map((service) => (
                  <li key={service.id}>
                    <Link href={`${base}/services#${service.id}`} className="transition hover:text-[#e11d2e]">
                      {service.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[12.5px] font-bold uppercase tracking-[0.16em] text-[#a8999b]">Contact</p>
              <ul className="mt-5 space-y-4 text-[15px] font-medium">
                <li>
                  <a href={`mailto:${site.email}`} className="flex items-start gap-3 transition hover:text-[#e11d2e]">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d2e]" /> {site.email}
                  </a>
                </li>
                <li>
                  <a href={tel} className="flex items-start gap-3 transition hover:text-[#e11d2e]">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d2e]" /> {site.phone}
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d2e]" />
                  <span>
                    {site.address.line1}
                    <br />
                    {site.address.city}, {site.address.region} {site.address.zip}, USA
                  </span>
                </li>
                <li className="text-[13.5px] font-normal text-[#6d5f62]">{site.hours}</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[#f1e4e5] py-8">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[#a8999b]">
              {["meta", "instagram", "tiktok", "googleads", "youtube", "shopify"].map((id) => (
                <PlatformLogo key={id} id={id} className="h-5 w-5" />
              ))}
            </div>
            <p className="mt-5 max-w-4xl text-[12.5px] leading-relaxed text-[#a8999b]">
              Evermont Growth is a trade name of {site.legalName}, a {site.state} limited liability company, {site.address.line1}, {site.address.city}, {site.address.region}{" "}
              {site.address.zip}. Meta, Facebook, Instagram, TikTok, Google, YouTube and Shopify are trademarks of their respective owners. Evermont Growth is an independent agency and is
              not affiliated with, endorsed or sponsored by these companies. Advertising results vary and are never guaranteed.
            </p>
          </div>

          <div className="flex flex-col gap-4 border-t border-[#f1e4e5] py-7 text-[13.5px] text-[#6d5f62] md:flex-row md:items-center md:justify-between">
            <p>
              © {year} {site.legalName}. All rights reserved.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {legal.map((link) => (
                <Link key={link.href} href={link.href} className="hover:text-[#e11d2e]">
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <p className="ev-display ev-grad-text pointer-events-none select-none whitespace-nowrap text-center text-[21vw] font-extrabold leading-[0.8] tracking-[-0.07em] opacity-[0.13]">
          evermont
        </p>
      </footer>
      <EvCookieNotice href={`${base}/legal/cookies`} />
    </div>
  );
}
