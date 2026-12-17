import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2, Compass, Eye, HeartHandshake, Scale } from "lucide-react";
import { EvPageHead, evDelay } from "@/components/agency/evermont/brand";
import { agencyBase } from "@/lib/agency/base";
import { EV_COMMITMENTS } from "@/lib/agency/evermont";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "About" };

const site = AGENCY_SITES.evermont;
const VALUES = [
  { icon: Eye, title: "Transparency", text: "You see every campaign, every dollar and every result, good or bad. No black boxes." },
  { icon: Compass, title: "Focus", text: "We only do paid growth for e-commerce. That focus is what makes us useful to your brand." },
  { icon: Scale, title: "Honesty", text: "We tell you when something isn't working, and we never promise results we can't control." },
  { icon: HeartHandshake, title: "Partnership", text: "We work month to month and earn the right to keep your account every single month." },
];

export default async function EvAboutPage() {
  const base = await agencyBase("evermont");
  const facts = [
    ["Legal name", site.legalName],
    ["Trade name", "Evermont Growth"],
    ["Entity type", `Limited liability company (${site.state})`],
    ["Business address", `${site.address.line1}, ${site.address.city}, ${site.address.region} ${site.address.zip}, ${site.address.country}`],
    ["Phone", site.phone],
    ["Email", site.email],
    ["Business hours", site.hours],
    ["Activity", "Digital marketing and advertising management services"],
  ];
  return (
    <>
      <EvPageHead
        kicker="About us"
        title="We help good products"
        accent="find their buyers."
        text="Evermont Growth is a paid media agency for e-commerce brands, operated by Evermont Commerce LLC from West Virginia and working with online stores across the United States."
      />

      <section className="ev-wrap pb-20 md:pb-28">
        <div className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
          <div className="ev-img ev-clip relative aspect-[16/10]">
            <Image src="/agency/evermont/studio.webp" alt="The Evermont Growth studio" fill sizes="(min-width: 768px) 760px, 100vw" className="object-cover" />
          </div>
          <div className="ev-img ev-clip relative aspect-[16/10] md:aspect-auto" style={evDelay(150)}>
            <Image src="/agency/evermont/meeting.webp" alt="The team reviewing ad concepts" fill sizes="(min-width: 768px) 520px, 100vw" className="object-cover" />
          </div>
        </div>
        <div className="mt-16 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <h2 className="ev-reveal text-[36px] font-extrabold leading-[1] md:text-[50px]">
            Why we <span className="ev-serif font-normal text-[#e11d2e]">exist.</span>
          </h2>
          <div className="ev-reveal space-y-5 text-[17px] leading-relaxed text-[#3d3033]" style={evDelay(100)}>
            <p>
              Most online brands don&apos;t fail because of their products. They stall because paid advertising gets expensive, creative runs dry and nobody has time to watch the
              numbers every day.
            </p>
            <p>
              We started Evermont Growth to be the team we would want as store owners: senior people who run the ads, produce the creative, read the data every morning and
              explain it in plain English every week.
            </p>
            <p>
              We keep the agency small on purpose. Each strategist handles a limited number of brands, so your account gets real attention, and every client works with us month
              to month, under clear written terms.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[#fff6f6] py-20 md:py-28">
        <div className="ev-wrap">
          <p className="ev-kicker ev-reveal">Our values</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((value, index) => (
              <div key={value.title} className="ev-card ev-card-hover ev-reveal p-7" style={evDelay(index * 80)}>
                <value.icon className="h-7 w-7 text-[#e11d2e]" />
                <h3 className="mt-5 text-[21px] font-bold">{value.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#6d5f62]">{value.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {EV_COMMITMENTS.map((item, index) => (
              <div key={item.title} className="ev-reveal flex gap-4" style={evDelay(index * 60)}>
                <span className="ev-display text-[15px] font-extrabold text-[#e11d2e]">0{index + 1}</span>
                <div>
                  <h3 className="text-[18px] font-bold">{item.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-[#6d5f62]">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ev-wrap py-20 md:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="ev-kicker ev-reveal">Company information</p>
            <h2 className="ev-reveal mt-5 text-[36px] font-extrabold leading-[1] md:text-[50px]" style={evDelay(80)}>
              Who you are <span className="ev-serif font-normal text-[#e11d2e]">working with.</span>
            </h2>
            <p className="ev-reveal mt-5 max-w-sm text-[16px] leading-relaxed text-[#6d5f62]" style={evDelay(140)}>
              Every contract, invoice and payment is handled by our registered company. Reach us by phone or email during business hours.
            </p>
            <div className="ev-reveal mt-7 flex flex-wrap gap-3" style={evDelay(200)}>
              <Link href={`${base}/contact`} className="ev-btn ev-btn-red">
                Contact us <ArrowUpRight className="ev-arrow h-4 w-4" />
              </Link>
              <a href={telHref(site.phone)} className="ev-btn ev-btn-line">
                Call {site.phone}
              </a>
            </div>
          </div>
          <div className="ev-card ev-reveal overflow-hidden" style={evDelay(120)}>
            <div className="flex items-center gap-3 border-b border-[#f1e4e5] bg-[#fff6f6] px-6 py-4">
              <Building2 className="h-5 w-5 text-[#e11d2e]" />
              <p className="font-bold">{site.legalName}</p>
            </div>
            <dl className="divide-y divide-[#f1e4e5]">
              {facts.map(([label, value]) => (
                <div key={label} className="grid gap-1 px-6 py-4 sm:grid-cols-[180px_1fr]">
                  <dt className="text-[14px] font-bold text-[#6d5f62]">{label}</dt>
                  <dd className="text-[15px] font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
