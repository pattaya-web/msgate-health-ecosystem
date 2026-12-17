import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { EvPageHead, evDelay } from "@/components/agency/evermont/brand";
import { agencyBase } from "@/lib/agency/base";
import { EV_FAQ_GROUPS } from "@/lib/agency/evermont";
import { AGENCY_SITES } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "FAQ" };

const slug = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, "-");

export default async function EvFaqPage() {
  const base = await agencyBase("evermont");
  const site = AGENCY_SITES.evermont;
  return (
    <>
      <EvPageHead kicker="FAQ" title="Answers before" accent="you commit." text="How we work, how billing works and what you can expect from us. Can't find your question? Email us and we will reply within one business day." />
      <section className="ev-wrap pb-20 md:pb-28">
        <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
          <nav className="hidden lg:block">
            <div className="sticky top-32 space-y-1">
              {EV_FAQ_GROUPS.map((group) => (
                <a key={group.title} href={`#${slug(group.title)}`} className="block rounded-xl px-4 py-3 text-[15px] font-bold text-[#6d5f62] transition hover:bg-[#fff2f2] hover:text-[#e11d2e]">
                  {group.title}
                </a>
              ))}
            </div>
          </nav>
          <div className="space-y-14">
            {EV_FAQ_GROUPS.map((group) => (
              <div key={group.title} id={slug(group.title)} className="scroll-mt-32">
                <h2 className="ev-reveal text-[28px] font-extrabold md:text-[36px]">{group.title}</h2>
                <div className="mt-6 space-y-3">
                  {group.items.map((item, index) => (
                    <details key={item.q} className="ev-faq ev-card ev-reveal px-6 py-5" style={evDelay(index * 50)}>
                      <summary className="flex items-center justify-between gap-4">
                        <span className="text-[17px] font-bold">{item.q}</span>
                        <span className="ev-faq-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fff2f2] text-[#e11d2e]">
                          <Plus className="h-4 w-4" />
                        </span>
                      </summary>
                      <p className="ev-faq-body mt-3 pr-10 text-[15.5px] leading-relaxed text-[#6d5f62]">{item.a}</p>
                    </details>
                  ))}
                </div>
              </div>
            ))}
            <div className="ev-reveal rounded-[26px] bg-[#17090c] p-8 text-white md:p-10">
              <h2 className="text-[28px] font-extrabold md:text-[34px]">Still have a question?</h2>
              <p className="mt-2 text-[16px] text-white/65">Write to {site.email} or book a free call with a strategist.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={`${base}/book`} className="ev-btn ev-btn-red">
                  Book a free call <ArrowUpRight className="ev-arrow h-4 w-4" />
                </Link>
                <Link href={`${base}/contact`} className="ev-btn bg-white/10 text-white hover:bg-white/15">
                  Contact us
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
