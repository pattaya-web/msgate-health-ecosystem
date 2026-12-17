import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { delay, PageHero } from "@/components/agency/blocks";
import { ContactForm } from "@/components/agency/forms";
import { agencyBase } from "@/lib/agency/base";
import { agencySite, telHref } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage({ params }: { params: Promise<{ site: string }> }) {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) notFound();
  const base = await agencyBase(slug);
  const cards = [
    { icon: Mail, label: "Email", value: site.email, href: `mailto:${site.email}` },
    { icon: Phone, label: "Phone", value: site.phone, href: telHref(site.phone) },
    { icon: MapPin, label: "Office", value: `${site.address.line1}, ${site.address.city}, ${site.address.region} ${site.address.zip}` },
    { icon: Clock, label: "Hours", value: site.hours },
  ];

  return (
    <>
      <PageHero eyebrow="Contact" title="Tell us about" accent="your brand." text="Questions, partnerships or a project in mind: send us a message and a strategist will get back to you within one business day." />
      <section className="ag-wrap pb-24 md:pb-32">
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="ag-reveal rounded-[36px] bg-white p-6 shadow-[0_40px_100px_-50px_rgba(10,22,51,0.4)] ring-1 ring-[#ebe7e2] md:p-10">
            <ContactForm site={site.slug} email={site.email} />
          </div>
          <div className="grid content-start gap-4">
            {cards.map((card, index) => {
              const inner = (
                <>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#fff3ea] text-[#ff5b1f]">
                    <card.icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[#8a93a3]">{card.label}</span>
                    <span className="mt-1 block text-[16.5px] font-semibold leading-snug">{card.value}</span>
                  </span>
                </>
              );
              return card.href ? (
                <a key={card.label} href={card.href} className="ag-card ag-reveal flex items-center gap-4 p-5" style={delay(index * 70)}>
                  {inner}
                </a>
              ) : (
                <div key={card.label} className="ag-card ag-reveal flex items-center gap-4 p-5" style={delay(index * 70)}>
                  {inner}
                </div>
              );
            })}
            <Link href={`${base}/book`} className="ag-reveal ag-grad-bg group flex items-center justify-between rounded-[28px] p-7 text-white" style={delay(300)}>
              <span>
                <span className="ag-display block text-[24px] font-bold">Rather talk live?</span>
                <span className="mt-1 block text-[15px] text-white/85">Book a free 30-minute strategy call.</span>
              </span>
              <ArrowUpRight className="h-8 w-8 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
