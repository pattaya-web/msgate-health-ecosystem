import type { Metadata } from "next";
import Image from "next/image";
import { Check, Mail, Phone } from "lucide-react";
import { sgDelay } from "@/components/agency/sage/brand";
import { SgBooking } from "@/components/agency/sage/forms";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Book a free strategy call" };

const site = AGENCY_SITES.sage;
const AGENDA = ["A look at your business, offer and numbers", "A review of your ad accounts, if you share access", "Three concrete things to fix first", "Clear next steps and pricing, with no obligation"];

export default function SgBookPage() {
  return (
    <section className="relative overflow-hidden pb-24 pt-[150px] md:pt-[180px]">
      <div className="sg-dots absolute inset-0" />
      <div className="sg-glow -right-40 -top-20 h-[460px] w-[460px] bg-[#dccdff]" />
      <div className="sg-wrap relative grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
        <div className="min-w-0">
          <p className="sg-kicker sg-in">Free strategy call</p>
          <h1 className="sg-in mt-5 text-[46px] font-extrabold leading-[0.98] md:text-[72px]" style={sgDelay(80)}>
            30 minutes, <span className="sg-serif sg-grad-text font-normal">real answers.</span>
          </h1>
          <p className="sg-in mt-6 text-[18px] leading-relaxed text-[#625a72]" style={sgDelay(140)}>
            A video call with a senior strategist. You leave with a clear view of what is holding your ads back, whether you work with us or not.
          </p>
          <ul className="sg-in mt-7 space-y-3" style={sgDelay(200)}>
            {AGENDA.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[16px] font-medium">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f4efff]">
                  <Check className="h-3.5 w-3.5 text-[#7c3aed]" strokeWidth={3} />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <div className="sg-img sg-in-clip relative mt-9 hidden aspect-[4/3] lg:block">
            <Image src="/agency/sage/call.webp" alt="A strategist on a video call" fill sizes="480px" className="object-cover" />
          </div>
          <div className="sg-in mt-7 space-y-2 text-[15px] font-semibold">
            <a href={`mailto:${site.email}`} className="flex items-center gap-2 hover:text-[#7c3aed]">
              <Mail className="h-4 w-4 text-[#7c3aed]" /> {site.email}
            </a>
            <a href={telHref(site.phone)} className="flex items-center gap-2 hover:text-[#7c3aed]">
              <Phone className="h-4 w-4 text-[#7c3aed]" /> {site.phone}
            </a>
          </div>
        </div>
        <div className="sg-card sg-in min-w-0 p-5 md:p-8" style={sgDelay(120)}>
          <SgBooking email={site.email} />
        </div>
      </div>
    </section>
  );
}
