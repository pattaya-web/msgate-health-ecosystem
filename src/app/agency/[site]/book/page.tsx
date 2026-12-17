import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Mail, Phone } from "lucide-react";
import { delay } from "@/components/agency/blocks";
import { Booking } from "@/components/agency/forms";
import { agencySite, telHref } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Book your call" };

const AGENDA = ["A quick look at your store, numbers and ad accounts", "Where we see the biggest growth opportunities", "What we would do in the first 30 days", "Clear next steps, with no obligation"];

export default async function BookPage({ params }: { params: Promise<{ site: string }> }) {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) notFound();

  return (
    <section className="relative overflow-hidden pb-24 pt-32 md:pt-40">
      <div className="ag-grid-bg absolute inset-0" />
      <div className="ag-orb -right-40 -top-32 h-[460px] w-[460px] bg-[#ffb070]" />
      <div className="ag-wrap relative">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div className="lg:pt-6">
            <p className="ag-eyebrow ag-reveal">Book your call</p>
            <h1 className="ag-reveal mt-5 text-[44px] font-bold leading-[0.98] md:text-[68px]" style={delay(80)}>
              Let&apos;s talk <span className="ag-grad-text">growth.</span>
            </h1>
            <p className="ag-reveal mt-6 text-[18px] leading-relaxed text-[#5b6474]" style={delay(140)}>
              A free 30-minute video call with a senior strategist. Pick a time that works for you.
            </p>
            <ul className="mt-8 space-y-3.5">
              {AGENDA.map((item, index) => (
                <li key={item} className="ag-reveal flex items-start gap-3 text-[16px]" style={delay(200 + index * 60)}>
                  <span className="ag-grad-bg mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
                    <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="ag-reveal mt-10 space-y-3 rounded-[24px] bg-white p-6 ring-1 ring-[#ebe7e2]" style={delay(420)}>
              <p className="text-[14px] font-semibold text-[#8a93a3]">Prefer email or phone?</p>
              <a href={`mailto:${site.email}`} className="flex items-center gap-3 text-[16px] font-semibold hover:text-[#ff5b1f]">
                <Mail className="h-4 w-4 text-[#ff5b1f]" /> {site.email}
              </a>
              <a href={telHref(site.phone)} className="flex items-center gap-3 text-[16px] font-semibold hover:text-[#ff5b1f]">
                <Phone className="h-4 w-4 text-[#ff5b1f]" /> {site.phone}
              </a>
            </div>
          </div>
          <div className="ag-reveal rounded-[36px] bg-white p-5 shadow-[0_40px_100px_-50px_rgba(10,22,51,0.45)] ring-1 ring-[#ebe7e2] md:p-9" style={delay(160)}>
            <Booking site={site.slug} email={site.email} />
          </div>
        </div>
      </div>
    </section>
  );
}
