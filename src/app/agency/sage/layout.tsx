import type { Metadata } from "next";
import Link from "next/link";
import { Figtree, Newsreader, Sora } from "next/font/google";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { SgLogo } from "@/components/agency/sage/brand";
import { SgNewsletter } from "@/components/agency/sage/forms";
import { SgCookieNotice, SgEffects, SgHeader } from "@/components/agency/sage/ui";
import { PlatformLogo } from "@/components/agency/logo";
import { agencyBase } from "@/lib/agency/base";
import { SG_SERVICES } from "@/lib/agency/sage";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";
import "./sage.css";

const display = Sora({ subsets: ["latin"], display: "swap", variable: "--sg-display" });
const serif = Newsreader({ subsets: ["latin"], style: "italic", display: "swap", variable: "--sg-serif" });
const body = Figtree({ subsets: ["latin"], display: "swap", variable: "--sg-body" });

const site = AGENCY_SITES.sage;
const NAME = "SageResearch Growth";

export const metadata: Metadata = {
  title: { default: `${NAME} · Digital marketing agency for B2B & B2C`, template: `%s · ${NAME}` },
  description: site.description,
  applicationName: NAME,
  manifest: null,
  appleWebApp: { capable: true, title: NAME, statusBarStyle: "default" },
  metadataBase: new URL(`https://www.${site.domains[0]}`),
  openGraph: { title: NAME, description: site.description, siteName: NAME, type: "website", images: ["/agency/sage/hero.webp"] },
};

export default async function SageLayout({ children }: { children: React.ReactNode }) {
  const base = await agencyBase("sage");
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
    <div className={`sg ${display.variable} ${serif.variable} ${body.variable} min-h-screen`}>
      <SgEffects />
      <SgHeader base={base} links={links} phone={site.phone} tel={tel} />
      <main>{children}</main>

      <footer className="relative mt-10 overflow-hidden rounded-t-[40px] bg-[#130b22] text-white">
        <div className="sg-wrap relative">
          <div className="grid gap-10 border-b border-white/10 py-16 md:py-20 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <div>
              <p className="sg-kicker !text-[#c4b5fd]">Start with a free strategy call</p>
              <h2 className="mt-5 max-w-2xl text-[40px] font-extrabold leading-[0.98] md:text-[68px]">
                The next stage of your evolution starts with <span className="sg-serif sg-grad-text">one call.</span>
              </h2>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <Link href={`${base}/book`} className="sg-btn sg-btn-main !py-[18px]">
                Book a free strategy call <ArrowUpRight className="sg-arrow h-5 w-5" />
              </Link>
              <a href={`mailto:${site.email}`} className="sg-btn sg-btn-line !py-[18px]">
                <Mail className="h-4 w-4" /> Email us
              </a>
            </div>
          </div>

          <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_0.8fr_1fr_1.3fr]">
            <div>
              <SgLogo light id="sg-mark-footer" />
              <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-white/60">{site.tagline}</p>
              <div className="mt-6">
                <p className="mb-3 text-[14px] font-bold">Growth notes, once a month</p>
                <SgNewsletter />
              </div>
            </div>
            <div>
              <p className="text-[12.5px] font-bold uppercase tracking-[0.16em] text-white/45">Company</p>
              <ul className="mt-5 space-y-3 text-[15px] font-medium">
                {[...links.slice(1), { href: `${base}/book`, label: "Book a call" }].map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="transition hover:text-[#c4b5fd]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[12.5px] font-bold uppercase tracking-[0.16em] text-white/45">Services</p>
              <ul className="mt-5 space-y-3 text-[15px] font-medium">
                {SG_SERVICES.map((service) => (
                  <li key={service.id}>
                    <Link href={`${base}/services#${service.id}`} className="transition hover:text-[#c4b5fd]">
                      {service.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[12.5px] font-bold uppercase tracking-[0.16em] text-white/45">Contact</p>
              <ul className="mt-5 space-y-4 text-[15px] font-medium">
                <li>
                  <a href={`mailto:${site.email}`} className="flex items-start gap-3 transition hover:text-[#c4b5fd]">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#c4b5fd]" /> {site.email}
                  </a>
                </li>
                <li>
                  <a href={tel} className="flex items-start gap-3 transition hover:text-[#c4b5fd]">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#c4b5fd]" /> {site.phone}
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#c4b5fd]" />
                  <span>
                    {site.address.line1}
                    <br />
                    {site.address.city}, {site.address.region} {site.address.zip}, USA
                  </span>
                </li>
                <li className="text-[13.5px] font-normal text-white/60">{site.hours}</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 py-8">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-white/45">
              {["meta", "facebook", "instagram", "googleads", "google", "youtube"].map((id) => (
                <PlatformLogo key={id} id={id} className="h-5 w-5" />
              ))}
            </div>
            <p className="mt-5 max-w-4xl text-[12.5px] leading-relaxed text-white/45">
              SageResearch Growth is a trade name of {site.legalName}, a {site.state} limited liability company, {site.address.line1}, {site.address.city}, {site.address.region}{" "}
              {site.address.zip}. Meta, Facebook, Instagram, Google and YouTube are trademarks of their respective owners. SageResearch Growth is an independent agency and is
              not affiliated with, endorsed or sponsored by these companies. Advertising results vary and are never guaranteed.
            </p>
          </div>

          <div className="flex flex-col gap-4 border-t border-white/10 py-7 text-[13.5px] text-white/60 md:flex-row md:items-center md:justify-between">
            <p>
              © {year} {site.legalName}. All rights reserved.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {legal.map((link) => (
                <Link key={link.href} href={link.href} className="hover:text-[#c4b5fd]">
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <p className="sg-display sg-grad-text pointer-events-none select-none whitespace-nowrap text-center text-[21vw] font-extrabold leading-[0.8] tracking-[-0.07em] opacity-[0.22]">
          evolve
        </p>
      </footer>
      <SgCookieNotice href={`${base}/legal/cookies`} />
    </div>
  );
}
