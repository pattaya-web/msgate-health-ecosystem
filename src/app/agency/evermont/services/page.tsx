import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { EvPageHead, EvServiceIcon, evDelay } from "@/components/agency/evermont/brand";
import { agencyBase } from "@/lib/agency/base";
import { EV_SERVICES } from "@/lib/agency/evermont";

export const metadata: Metadata = { title: "Services" };

export default async function EvServicesPage() {
  const base = await agencyBase("evermont");
  return (
    <>
      <EvPageHead
        kicker="Services"
        title="Everything paid growth needs,"
        accent="under one roof."
        text="Strategy, media buying, creative, landing pages and reporting, run by one senior team that is accountable for the whole funnel."
      >
        <div className="ev-reveal mt-9 flex flex-wrap gap-2" style={evDelay(220)}>
          {EV_SERVICES.map((service) => (
            <a key={service.id} href={`#${service.id}`} className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] font-bold ring-1 ring-[#f1e4e5] transition hover:text-[#e11d2e] hover:ring-[#e11d2e]">
              <EvServiceIcon service={service} className="h-4 w-4 text-[#e11d2e]" /> {service.title}
            </a>
          ))}
        </div>
      </EvPageHead>

      <div className="ev-wrap space-y-20 pb-20 md:space-y-28 md:pb-28">
        {EV_SERVICES.map((service, index) => (
          <section key={service.id} id={service.id} className="scroll-mt-32 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className={`ev-img ev-clip relative aspect-[4/3] ${index % 2 ? "lg:order-2" : ""}`}>
              <Image src={`/agency/evermont/${service.image}.webp`} alt="" fill sizes="(min-width: 1024px) 600px, 100vw" className="object-cover" />
              <span className="ev-display absolute left-5 top-5 rounded-full bg-white/95 px-4 py-2 text-[14px] font-extrabold text-[#e11d2e]">0{index + 1}</span>
            </div>
            <div>
              <span className="ev-reveal ev-grad-bg flex h-14 w-14 items-center justify-center rounded-2xl text-white">
                <EvServiceIcon service={service} className="h-7 w-7" />
              </span>
              <h2 className="ev-reveal mt-6 text-[38px] font-extrabold leading-[1] md:text-[52px]" style={evDelay(60)}>
                {service.title}
              </h2>
              <p className="ev-reveal mt-4 text-[20px] font-semibold leading-snug" style={evDelay(120)}>
                {service.lead}
              </p>
              <p className="ev-reveal mt-4 text-[16.5px] leading-relaxed text-[#6d5f62]" style={evDelay(160)}>
                {service.body}
              </p>
              <div className="ev-reveal mt-7 rounded-[20px] bg-[#fff6f6] p-6" style={evDelay(200)}>
                <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#9b0a1d]">What&apos;s included</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {service.includes.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[15px] font-medium">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d2e]" strokeWidth={3} /> {item}
                    </li>
                  ))}
                </ul>
              </div>
              <Link href={`${base}/book`} className="ev-btn ev-btn-ink ev-reveal mt-7" style={evDelay(240)}>
                Talk about {service.title} <ArrowUpRight className="ev-arrow h-4 w-4" />
              </Link>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
