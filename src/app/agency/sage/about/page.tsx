import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2, Compass, Eye, HeartHandshake, Scale } from "lucide-react";
import { SgPageHead, sgDelay } from "@/components/agency/sage/brand";
import { agencyBase } from "@/lib/agency/base";
import { SG_COMMITMENTS } from "@/lib/agency/sage";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "About" };

const site = AGENCY_SITES.sage;
const VALUES = [
  { icon: Eye, title: "Transparency", text: "You see every campaign, every dollar and every result, good or bad. No black boxes." },
  { icon: Compass, title: "Focus", text: "We focus on Meta and Google for companies that sell to businesses or to consumers. That focus is what makes us useful." },
  { icon: Scale, title: "Honesty", text: "We tell you when something isn't working, and we never promise results we can't control." },
  { icon: HeartHandshake, title: "Partnership", text: "We work month to month and earn the right to keep your account every single month." },
];

export default async function SgAboutPage() {
  const base = await agencyBase("sage");
  const facts = [
    ["Legal name", site.legalName],
    ["Trade name", "SageResearch Growth"],
    ["Entity type", `Limited liability company (${site.state})`],
    ["Business address", `${site.address.line1}, ${site.address.city}, ${site.address.region} ${site.address.zip}, ${site.address.country}`],
    ["Phone", site.phone],
    ["Email", site.email],
    ["Business hours", site.hours],
    ["Activity", "Digital marketing and advertising management services"],
  ];
  return (
    <>
      <SgPageHead
        kicker="About us"
        title="We help good products"
        accent="find their buyers."
        text="SageResearch Growth is a digital marketing agency operated by SageResearch OKH LLC, a Wyoming company with an office in Manchester, New Hampshire, working with B2B and B2C companies across the United States."
      />

      <section className="sg-wrap pb-20 md:pb-28">
        <div className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
          <div className="sg-img sg-clip relative aspect-[16/10]">
            <Image src="/agency/sage/city.webp" alt="The SageResearch Growth office" fill sizes="(min-width: 768px) 760px, 100vw" className="object-cover" />
          </div>
          <div className="sg-img sg-clip relative aspect-[16/10] md:aspect-auto" style={sgDelay(150)}>
            <Image src="/agency/sage/workshop.webp" alt="The team planning a client growth strategy" fill sizes="(min-width: 768px) 520px, 100vw" className="object-cover" />
          </div>
        </div>
        <div className="mt-16 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <h2 className="sg-reveal text-[36px] font-extrabold leading-[1] md:text-[50px]">
            Why we <span className="sg-serif font-normal text-[#7c3aed]">exist.</span>
          </h2>
          <div className="sg-reveal space-y-5 text-[17px] leading-relaxed text-[#372f45]" style={sgDelay(100)}>
            <p>
              Most companies don&apos;t stall because of their products or services. They stall because advertising is run without research, creative runs dry and nobody has time to
              watch the numbers every day.
            </p>
            <p>
              We started SageResearch Growth to be the team we would want as business owners: senior people who research the market first, run the ads, produce the creative, read the data every morning and
              explain it in plain English every week.
            </p>
            <p>
              We keep the agency small on purpose. Each strategist handles a limited number of clients, B2B and B2C, so your account gets real attention, and every client works with us month
              to month, under clear written terms.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[#f9f6ff] py-20 md:py-28">
        <div className="sg-wrap">
          <p className="sg-kicker sg-reveal">Our values</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((value, index) => (
              <div key={value.title} className="sg-card sg-card-hover sg-reveal p-7" style={sgDelay(index * 80)}>
                <value.icon className="h-7 w-7 text-[#7c3aed]" />
                <h3 className="mt-5 text-[21px] font-bold">{value.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#625a72]">{value.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {SG_COMMITMENTS.map((item, index) => (
              <div key={item.title} className="sg-reveal flex gap-4" style={sgDelay(index * 60)}>
                <span className="sg-display text-[15px] font-extrabold text-[#7c3aed]">0{index + 1}</span>
                <div>
                  <h3 className="text-[18px] font-bold">{item.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-[#625a72]">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sg-wrap py-20 md:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="sg-kicker sg-reveal">Company information</p>
            <h2 className="sg-reveal mt-5 text-[36px] font-extrabold leading-[1] md:text-[50px]" style={sgDelay(80)}>
              Who you are <span className="sg-serif font-normal text-[#7c3aed]">working with.</span>
            </h2>
            <p className="sg-reveal mt-5 max-w-sm text-[16px] leading-relaxed text-[#625a72]" style={sgDelay(140)}>
              Every contract, invoice and payment is handled by our registered company. Reach us by phone or email during business hours.
            </p>
            <div className="sg-reveal mt-7 flex flex-wrap gap-3" style={sgDelay(200)}>
              <Link href={`${base}/contact`} className="sg-btn sg-btn-main">
                Contact us <ArrowUpRight className="sg-arrow h-4 w-4" />
              </Link>
              <a href={telHref(site.phone)} className="sg-btn sg-btn-line">
                Call {site.phone}
              </a>
            </div>
          </div>
          <div className="sg-card sg-reveal overflow-hidden" style={sgDelay(120)}>
            <div className="flex items-center gap-3 border-b border-[#ebe4f6] bg-[#f9f6ff] px-6 py-4">
              <Building2 className="h-5 w-5 text-[#7c3aed]" />
              <p className="font-bold">{site.legalName}</p>
            </div>
            <dl className="divide-y divide-[#ebe4f6]">
              {facts.map(([label, value]) => (
                <div key={label} className="grid gap-1 px-6 py-4 sm:grid-cols-[180px_1fr]">
                  <dt className="text-[14px] font-bold text-[#625a72]">{label}</dt>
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
