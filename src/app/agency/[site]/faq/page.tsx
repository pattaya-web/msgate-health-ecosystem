import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Mail, Plus } from "lucide-react";
import { CtaBand, delay, PageHero } from "@/components/agency/blocks";
import { agencyBase } from "@/lib/agency/base";
import { FAQS } from "@/lib/agency/content";
import { agencySite } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "FAQ" };

export default async function FaqPage({ params }: { params: Promise<{ site: string }> }) {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) notFound();
  const base = await agencyBase(slug);

  return (
    <>
      <PageHero eyebrow="FAQ" title="Good questions," accent="straight answers." text="Everything founders usually ask us before working together. Can't find yours? Just ask." />
      <section className="ag-wrap">
        <div className="grid gap-12 lg:grid-cols-[1fr_340px]">
          <div className="divide-y divide-[#ebe7e2] border-y border-[#ebe7e2]">
            {FAQS.map((item, index) => (
              <details key={item.q} className="ag-faq ag-reveal py-7" style={delay(Math.min(index, 6) * 50)} open={index === 0}>
                <summary className="flex items-center justify-between gap-6 text-[20px] font-semibold md:text-[23px]">
                  {item.q}
                  <span className="ag-faq-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fff3ea] text-[#ff5b1f]">
                    <Plus className="h-5 w-5" />
                  </span>
                </summary>
                <p className="ag-faq-body mt-4 max-w-2xl pr-12 text-[17px] leading-relaxed text-[#5b6474]">{item.a}</p>
              </details>
            ))}
          </div>
          <aside className="lg:sticky lg:top-32 lg:self-start">
            <div className="ag-reveal relative overflow-hidden rounded-[32px] bg-[#0a1633] p-8 text-white">
              <div className="ag-orb -right-20 -top-20 h-[220px] w-[220px] bg-[#ff5b1f]/50" />
              <p className="relative ag-display text-[26px] font-bold leading-tight">Still have a question?</p>
              <p className="relative mt-3 text-[15.5px] leading-relaxed text-white/65">Our team replies within one business day.</p>
              <a href={`mailto:${site.email}`} className="relative mt-6 flex items-center gap-2 text-[15px] font-semibold text-[#ffa94d]">
                <Mail className="h-4 w-4" /> {site.email}
              </a>
              <Link href={`${base}/book`} className="ag-btn ag-btn-primary relative mt-7 w-full">
                Book a call <ArrowUpRight className="ag-arrow h-4 w-4" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
      <CtaBand base={base} />
    </>
  );
}
