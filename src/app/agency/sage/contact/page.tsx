import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { SgPageHead, sgDelay } from "@/components/agency/sage/brand";
import { SgContactForm } from "@/components/agency/sage/forms";
import { agencyBase } from "@/lib/agency/base";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Contact" };

const site = AGENCY_SITES.sage;

export default async function SgContactPage() {
  const base = await agencyBase("sage");
  const cards = [
    { icon: Mail, label: "Email", value: site.email, href: `mailto:${site.email}`, note: "Reply within one business day" },
    { icon: Phone, label: "Phone", value: site.phone, href: telHref(site.phone), note: "Mon – Fri, 9 AM – 5 PM ET" },
    { icon: MapPin, label: "Office", value: `${site.address.line1}, ${site.address.city}, ${site.address.region} ${site.address.zip}`, note: site.legalName },
    { icon: Clock, label: "Hours", value: "Monday – Friday", note: "9:00 AM – 5:00 PM, Eastern Time" },
  ];
  return (
    <>
      <SgPageHead kicker="Contact" title="Let's talk about" accent="your growth." text="Questions about our services, pricing or an existing engagement? Send us a message, call us or book a free audit call." />
      <section className="sg-wrap pb-20 md:pb-28">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
          <div className="space-y-3">
            {cards.map((card, index) => {
              const inner = (
                <>
                  <span className="sg-grad-bg flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white">
                    <card.icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-[12.5px] font-bold uppercase tracking-[0.14em] text-[#a39bb2]">{card.label}</span>
                    <span className="mt-1 block text-[17px] font-bold">{card.value}</span>
                    <span className="mt-0.5 block text-[14px] text-[#625a72]">{card.note}</span>
                  </span>
                </>
              );
              return card.href ? (
                <a key={card.label} href={card.href} className="sg-card sg-card-hover sg-reveal flex items-start gap-4 p-5" style={sgDelay(index * 70)}>
                  {inner}
                </a>
              ) : (
                <div key={card.label} className="sg-card sg-reveal flex items-start gap-4 p-5" style={sgDelay(index * 70)}>
                  {inner}
                </div>
              );
            })}
            <Link href={`${base}/book`} className="sg-reveal flex items-center justify-between rounded-[24px] bg-[#130b22] p-6 text-white transition hover:bg-[#23163b]" style={sgDelay(300)}>
              <span>
                <span className="block text-[18px] font-bold">Prefer to talk?</span>
                <span className="text-[14.5px] text-white/60">Book a free 30-minute strategy call.</span>
              </span>
              <span className="sg-grad-bg flex h-11 w-11 items-center justify-center rounded-full">
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </Link>
          </div>
          <div className="sg-card sg-reveal p-6 md:p-9" style={sgDelay(120)}>
            <h2 className="text-[26px] font-extrabold md:text-[32px]">Send us a message</h2>
            <p className="mb-7 mt-2 text-[15px] text-[#625a72]">Tell us a little about your brand. Fields marked optional can be left empty.</p>
            <SgContactForm email={site.email} />
          </div>
        </div>
      </section>
    </>
  );
}
