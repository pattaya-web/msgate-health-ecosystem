import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { SgPageHead, SgServiceIcon, sgDelay } from "@/components/agency/sage/brand";
import { agencyBase } from "@/lib/agency/base";
import { SG_SERVICES } from "@/lib/agency/sage";

export const metadata: Metadata = { title: "Services" };

export default async function SgServicesPage() {
  const base = await agencyBase("sage");
  return (
    <>
      <SgPageHead
        kicker="Services"
        title="Everything paid growth needs,"
        accent="under one roof."
        text="Market research, Facebook, Instagram and Google Ads, B2B lead generation, B2C growth, creative and reporting, run by one senior team accountable for the whole funnel."
      >
        <div className="sg-reveal mt-9 flex flex-wrap gap-2" style={sgDelay(220)}>
          {SG_SERVICES.map((service) => (
            <a key={service.id} href={`#${service.id}`} className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] font-bold ring-1 ring-[#ebe4f6] transition hover:text-[#7c3aed] hover:ring-[#7c3aed]">
              <SgServiceIcon service={service} className="h-4 w-4 text-[#7c3aed]" /> {service.title}
            </a>
          ))}
        </div>
      </SgPageHead>

      <div className="sg-wrap space-y-20 pb-20 md:space-y-28 md:pb-28">
        {SG_SERVICES.map((service, index) => (
          <section key={service.id} id={service.id} className="scroll-mt-32 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className={`sg-img sg-clip relative aspect-[4/3] ${index % 2 ? "lg:order-2" : ""}`}>
              <Image src={`/agency/sage/${service.image}.webp`} alt="" fill sizes="(min-width: 1024px) 600px, 100vw" className="object-cover" />
              <span className="sg-display absolute left-5 top-5 rounded-full bg-white/95 px-4 py-2 text-[14px] font-extrabold text-[#7c3aed]">0{index + 1}</span>
            </div>
            <div>
              <span className="sg-reveal sg-grad-bg flex h-14 w-14 items-center justify-center rounded-2xl text-white">
                <SgServiceIcon service={service} className="h-7 w-7" />
              </span>
              <h2 className="sg-reveal mt-6 text-[38px] font-extrabold leading-[1] md:text-[52px]" style={sgDelay(60)}>
                {service.title}
              </h2>
              <p className="sg-reveal mt-4 text-[20px] font-semibold leading-snug" style={sgDelay(120)}>
                {service.lead}
              </p>
              <p className="sg-reveal mt-4 text-[16.5px] leading-relaxed text-[#625a72]" style={sgDelay(160)}>
                {service.body}
              </p>
              <div className="sg-reveal mt-7 rounded-[20px] bg-[#f9f6ff] p-6" style={sgDelay(200)}>
                <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#5b21b6]">What&apos;s included</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {service.includes.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[15px] font-medium">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#7c3aed]" strokeWidth={3} /> {item}
                    </li>
                  ))}
                </ul>
              </div>
              <Link href={`${base}/book`} className="sg-btn sg-btn-ink sg-reveal mt-7" style={sgDelay(240)}>
                Talk about {service.title} <ArrowUpRight className="sg-arrow h-4 w-4" />
              </Link>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
