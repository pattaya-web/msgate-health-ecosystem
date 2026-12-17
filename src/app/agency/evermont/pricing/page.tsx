import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, CreditCard, FileText, Receipt, RotateCcw } from "lucide-react";
import { EvPageHead, evDelay } from "@/components/agency/evermont/brand";
import { agencyBase } from "@/lib/agency/base";
import { EV_ADDONS, EV_PLANS } from "@/lib/agency/evermont";
import { AGENCY_SITES } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Pricing" };

const site = AGENCY_SITES.evermont;

export default async function EvPricingPage() {
  const base = await agencyBase("evermont");
  const billing = [
    { icon: Receipt, title: "Fixed monthly fee", text: `Billed monthly in advance in US dollars by ${site.legalName}, by card or bank transfer, against an invoice.` },
    { icon: CreditCard, title: "Ad spend paid to the platforms", text: "Your ad budget is charged by Meta, TikTok or Google directly to your own payment method. It never goes through us." },
    { icon: FileText, title: "Written proposal first", text: "Scope, deliverables and price are confirmed in writing before the first invoice. No setup fee on monthly plans." },
    { icon: RotateCcw, title: "Cancel with 30 days' notice", text: "No minimum term. Refunds follow our Refund & Cancellation Policy, linked below." },
  ];
  return (
    <>
      <EvPageHead kicker="Pricing" title="Straightforward plans," accent="no surprises." text="Every plan includes strategy, campaign management, creative and reporting. Choose the scope that fits where your brand is today." />

      <section className="ev-wrap pb-16">
        <div className="grid gap-5 lg:grid-cols-3">
          {EV_PLANS.map((plan, index) => (
            <div
              key={plan.name}
              className={`ev-reveal relative flex flex-col rounded-[26px] p-8 ${plan.featured ? "bg-[#17090c] text-white shadow-[0_40px_80px_-40px_rgba(211,19,42,0.7)] lg:-translate-y-3" : "ev-card"}`}
              style={evDelay(index * 90)}
            >
              {plan.featured ? <span className="ev-grad-bg absolute right-7 top-7 rounded-full px-3 py-1 text-[12px] font-bold text-white">Most chosen</span> : null}
              <p className={`text-[16px] font-bold ${plan.featured ? "text-[#ff8a80]" : "text-[#e11d2e]"}`}>{plan.name}</p>
              <p className="ev-display mt-4 text-[48px] font-extrabold leading-none">{plan.price}</p>
              <p className={`mt-1.5 text-[14px] ${plan.featured ? "text-white/55" : "text-[#6d5f62]"}`}>{plan.cadence}, billed monthly</p>
              <p className={`mt-5 text-[15.5px] leading-relaxed ${plan.featured ? "text-white/75" : "text-[#3d3033]"}`}>{plan.text}</p>
              <ul className={`mt-6 flex-1 space-y-3 border-t pt-6 ${plan.featured ? "border-white/10" : "border-[#f1e4e5]"}`}>
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-[15px]">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? "text-[#ff8a80]" : "text-[#e11d2e]"}`} strokeWidth={3} /> {feature}
                  </li>
                ))}
              </ul>
              <Link href={`${base}/book`} className={`ev-btn mt-8 ${plan.featured ? "ev-btn-red" : "ev-btn-ink"}`}>
                Start with a free audit <ArrowUpRight className="ev-arrow h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
        <p className="ev-reveal mt-6 text-center text-[13.5px] text-[#a8999b]">
          Prices in US dollars, excluding applicable taxes. Advertising spend is not included and is paid directly to the advertising platforms.
        </p>
      </section>

      <section className="ev-wrap py-16">
        <p className="ev-kicker ev-reveal">Add-ons</p>
        <h2 className="ev-reveal mt-5 text-[36px] font-extrabold leading-[1] md:text-[50px]" style={evDelay(80)}>
          Extra help, <span className="ev-serif font-normal text-[#e11d2e]">when you need it.</span>
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {EV_ADDONS.map((addon, index) => (
            <div key={addon.name} className="ev-card ev-card-hover ev-reveal p-7" style={evDelay(index * 80)}>
              <p className="text-[18px] font-bold">{addon.name}</p>
              <p className="ev-display mt-2 text-[26px] font-extrabold text-[#e11d2e]">{addon.price}</p>
              <p className="mt-3 text-[15px] leading-relaxed text-[#6d5f62]">{addon.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="ev-wrap py-16">
        <div className="rounded-[30px] bg-[#fff6f6] p-7 md:p-12">
          <p className="ev-kicker ev-reveal">How billing works</p>
          <div className="mt-9 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {billing.map((item, index) => (
              <div key={item.title} className="ev-reveal" style={evDelay(index * 80)}>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#e11d2e] ring-1 ring-[#f1e4e5]">
                  <item.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-[18px] font-bold">{item.title}</h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#6d5f62]">{item.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#f1e4e5] pt-6 text-[14.5px] font-bold">
            <Link href={`${base}/legal/refunds`} className="text-[#e11d2e]">
              <span className="ev-link">Refund & Cancellation Policy</span>
            </Link>
            <Link href={`${base}/legal/terms`} className="text-[#e11d2e]">
              <span className="ev-link">Terms of Service</span>
            </Link>
            <Link href={`${base}/legal/disclaimer`} className="text-[#e11d2e]">
              <span className="ev-link">Results disclaimer</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
