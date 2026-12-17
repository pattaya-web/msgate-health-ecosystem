import type { Metadata } from "next";
import Image from "next/image";
import { Check, Mail, Phone } from "lucide-react";
import { evDelay } from "@/components/agency/evermont/brand";
import { EvBooking } from "@/components/agency/evermont/forms";
import { AGENCY_SITES, telHref } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Book a free growth audit" };

const site = AGENCY_SITES.evermont;
const AGENDA = ["A look at your store, offer and numbers", "A review of your ad accounts, if you share access", "Three concrete things to fix first", "Clear next steps and pricing, with no obligation"];

export default function EvBookPage() {
  return (
    <section className="relative overflow-hidden pb-24 pt-[150px] md:pt-[180px]">
      <div className="ev-dots absolute inset-0" />
      <div className="ev-glow -right-40 -top-20 h-[460px] w-[460px] bg-[#ffc2c7]" />
      <div className="ev-wrap relative grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
        <div className="min-w-0">
          <p className="ev-kicker ev-in">Free growth audit</p>
          <h1 className="ev-in mt-5 text-[46px] font-extrabold leading-[0.98] md:text-[72px]" style={evDelay(80)}>
            30 minutes, <span className="ev-serif ev-grad-text font-normal">real answers.</span>
          </h1>
          <p className="ev-in mt-6 text-[18px] leading-relaxed text-[#6d5f62]" style={evDelay(140)}>
            A video call with a senior strategist. You leave with a clear view of what is holding your ads back, whether you work with us or not.
          </p>
          <ul className="ev-in mt-7 space-y-3" style={evDelay(200)}>
            {AGENDA.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[16px] font-medium">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#fff2f2]">
                  <Check className="h-3.5 w-3.5 text-[#e11d2e]" strokeWidth={3} />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <div className="ev-img ev-in-clip relative mt-9 hidden aspect-[4/3] lg:block">
            <Image src="/agency/evermont/call.webp" alt="A strategist on a video call" fill sizes="480px" className="object-cover" />
          </div>
          <div className="ev-in mt-7 space-y-2 text-[15px] font-semibold">
            <a href={`mailto:${site.email}`} className="flex items-center gap-2 hover:text-[#e11d2e]">
              <Mail className="h-4 w-4 text-[#e11d2e]" /> {site.email}
            </a>
            <a href={telHref(site.phone)} className="flex items-center gap-2 hover:text-[#e11d2e]">
              <Phone className="h-4 w-4 text-[#e11d2e]" /> {site.phone}
            </a>
          </div>
        </div>
        <div className="ev-card ev-in min-w-0 p-5 md:p-8" style={evDelay(120)}>
          <EvBooking email={site.email} />
        </div>
      </div>
    </section>
  );
}
