import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Check } from "lucide-react";
import { CtaBand, delay, PageHero, ServiceIcon } from "@/components/agency/blocks";
import { agencyBase } from "@/lib/agency/base";
import { SERVICES } from "@/lib/agency/content";
import { agencySite } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesPage({ params }: { params: Promise<{ site: string }> }) {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) notFound();
  const base = await agencyBase(slug);

  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Everything you need to"
        accent="scale on paid media."
        text="Pick one channel or the full stack. Every engagement starts with an audit and a written plan, and runs month to month."
      />

      <nav className="sticky top-[88px] z-30 -mt-4 mb-6">
        <div className="ag-wrap">
          <div className="flex gap-2 overflow-x-auto rounded-full bg-white/85 p-1.5 shadow-[0_10px_30px_-20px_rgba(10,22,51,0.4)] ring-1 ring-[#ebe7e2] backdrop-blur-xl [scrollbar-width:none]">
            {SERVICES.map((service) => (
              <a key={service.id} href={`#${service.id}`} className="flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[14.5px] font-medium text-[#3a4252] transition hover:bg-[#fff3ea] hover:text-[#ff5b1f]">
                <ServiceIcon service={service} className="h-4 w-4" />
                {service.title}
              </a>
            ))}
          </div>
        </div>
      </nav>

      <div className="ag-wrap space-y-6 pb-10">
        {SERVICES.map((service, index) => (
          <section key={service.id} id={service.id} className="ag-card ag-reveal scroll-mt-40 overflow-hidden !rounded-[36px]">
            <div className={`grid lg:grid-cols-2 ${index % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
              <div className="relative min-h-[320px] lg:min-h-[520px]">
                <Image src={`/agency/${slug}/${service.image}.webp`} alt={service.title} fill sizes="(min-width: 1024px) 620px, 92vw" className="object-cover" />
                <div className="absolute left-6 top-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/90 text-[#0b1220] shadow-lg backdrop-blur">
                  <ServiceIcon service={service} className="h-6 w-6" />
                </div>
              </div>
              <div className="flex flex-col justify-center p-8 md:p-12 lg:p-14">
                <p className="ag-eyebrow">0{index + 1} · Service</p>
                <h2 className="mt-4 text-[36px] font-bold leading-[1.02] md:text-[50px]">{service.title}</h2>
                <p className="mt-5 text-[17px] leading-relaxed text-[#5b6474]">{service.long}</p>
                <ul className="mt-7 grid gap-3">
                  {service.deliverables.map((item, i) => (
                    <li key={item} className="ag-reveal flex items-start gap-3 text-[16px]" style={delay(i * 60)}>
                      <span className="ag-grad-bg mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
                        <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href={`${base}/book`} className="ag-btn ag-btn-dark mt-9 self-start">
                  Talk to a strategist <ArrowUpRight className="ag-arrow h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="ag-wrap pt-16">
        <div className="ag-reveal grid gap-6 rounded-[36px] bg-[#fbf8f5] p-8 ring-1 ring-[#ebe7e2] md:grid-cols-3 md:p-12">
          <div className="md:col-span-1">
            <p className="ag-eyebrow">Pricing</p>
            <h2 className="mt-3 text-[34px] font-bold leading-[1.05]">Clear, fixed monthly fees.</h2>
          </div>
          <div className="space-y-4 text-[16.5px] leading-relaxed text-[#5b6474] md:col-span-2">
            <p>
              We charge a fixed monthly management fee based on the channels and the scope of work. You receive a written proposal with exact pricing after your strategy call,
              before any commitment.
            </p>
            <p>
              Your advertising budget is never paid to us: it is billed directly by Meta, TikTok and Google to your own payment method, in ad accounts you own. Engagements run
              month to month with 30 days&apos; notice.
            </p>
          </div>
        </div>
      </section>

      <CtaBand base={base} />
    </>
  );
}
