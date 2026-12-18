import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, CreditCard, FileText, Receipt, RotateCcw } from "lucide-react";
import { SgPageHead, sgDelay } from "@/components/agency/sage/brand";
import { agencyBase } from "@/lib/agency/base";
import { SG_ADDONS, SG_PLANS } from "@/lib/agency/sage";
import { AGENCY_SITES } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "Pricing" };

const site = AGENCY_SITES.sage;

export default async function SgPricingPage() {
  const base = await agencyBase("sage");
  const billing = [
    { icon: Receipt, title: "Fixed monthly fee", text: `Billed monthly in advance in US dollars by ${site.legalName}, by card or bank transfer, against an invoice.` },
    { icon: CreditCard, title: "Ad spend paid to the platforms", text: "Your ad budget is charged by Meta or Google directly to your own payment method. It never goes through us." },
    { icon: FileText, title: "Written proposal first", text: "Scope, deliverables and price are confirmed in writing before the first invoice. No setup fee on monthly plans." },
    { icon: RotateCcw, title: "Cancel with 30 days' notice", text: "No minimum term. Refunds follow our Refund & Cancellation Policy, linked below." },
  ];
  return (
    <>
      <SgPageHead kicker="Pricing" title="Straightforward plans," accent="no surprises." text="Every plan includes strategy, campaign management, creative and reporting. Choose the scope that fits where your company is today." />

      <section className="sg-wrap pb-16">
        <div className="grid gap-5 lg:grid-cols-3">
          {SG_PLANS.map((plan, index) => (
            <div
              key={plan.name}
              className={`sg-reveal relative flex flex-col rounded-[26px] p-8 ${plan.featured ? "bg-[#130b22] text-white shadow-[0_40px_80px_-40px_rgba(211,19,42,0.7)] lg:-translate-y-3" : "sg-card"}`}
              style={sgDelay(index * 90)}
            >
              {plan.featured ? <span className="sg-grad-bg absolute right-7 top-7 rounded-full px-3 py-1 text-[12px] font-bold text-white">Most chosen</span> : null}
              <p className={`text-[16px] font-bold ${plan.featured ? "text-[#c4b5fd]" : "text-[#7c3aed]"}`}>{plan.name}</p>
              <p className="sg-display mt-4 text-[48px] font-extrabold leading-none">{plan.price}</p>
              <p className={`mt-1.5 text-[14px] ${plan.featured ? "text-white/55" : "text-[#625a72]"}`}>{plan.cadence}, billed monthly</p>
              <p className={`mt-5 text-[15.5px] leading-relaxed ${plan.featured ? "text-white/75" : "text-[#372f45]"}`}>{plan.text}</p>
              <ul className={`mt-6 flex-1 space-y-3 border-t pt-6 ${plan.featured ? "border-white/10" : "border-[#ebe4f6]"}`}>
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-[15px]">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? "text-[#c4b5fd]" : "text-[#7c3aed]"}`} strokeWidth={3} /> {feature}
                  </li>
                ))}
              </ul>
              <Link href={`${base}/book`} className={`sg-btn mt-8 ${plan.featured ? "sg-btn-main" : "sg-btn-ink"}`}>
                Start with a free audit <ArrowUpRight className="sg-arrow h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
        <p className="sg-reveal mt-6 text-center text-[13.5px] text-[#a39bb2]">
          Prices in US dollars, excluding applicable taxes. Advertising spend is not included and is paid directly to the advertising platforms.
        </p>
      </section>

      <section className="sg-wrap py-16">
        <p className="sg-kicker sg-reveal">Add-ons</p>
        <h2 className="sg-reveal mt-5 text-[36px] font-extrabold leading-[1] md:text-[50px]" style={sgDelay(80)}>
          Extra help, <span className="sg-serif font-normal text-[#7c3aed]">when you need it.</span>
        </h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {SG_ADDONS.map((addon, index) => (
            <div key={addon.name} className="sg-card sg-card-hover sg-reveal p-7" style={sgDelay(index * 80)}>
              <p className="text-[18px] font-bold">{addon.name}</p>
              <p className="sg-display mt-2 text-[26px] font-extrabold text-[#7c3aed]">{addon.price}</p>
              <p className="mt-3 text-[15px] leading-relaxed text-[#625a72]">{addon.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sg-wrap py-16">
        <div className="rounded-[30px] bg-[#f9f6ff] p-7 md:p-12">
          <p className="sg-kicker sg-reveal">How billing works</p>
          <div className="mt-9 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {billing.map((item, index) => (
              <div key={item.title} className="sg-reveal" style={sgDelay(index * 80)}>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#7c3aed] ring-1 ring-[#ebe4f6]">
                  <item.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-[18px] font-bold">{item.title}</h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#625a72]">{item.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#ebe4f6] pt-6 text-[14.5px] font-bold">
            <Link href={`${base}/legal/refunds`} className="text-[#7c3aed]">
              <span className="sg-link">Refund & Cancellation Policy</span>
            </Link>
            <Link href={`${base}/legal/terms`} className="text-[#7c3aed]">
              <span className="sg-link">Terms of Service</span>
            </Link>
            <Link href={`${base}/legal/disclaimer`} className="text-[#7c3aed]">
              <span className="sg-link">Results disclaimer</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
