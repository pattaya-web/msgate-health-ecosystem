import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Compass, Eye, Gem } from "lucide-react";
import { CtaBand, delay, PageHero } from "@/components/agency/blocks";
import { agencyBase } from "@/lib/agency/base";
import { PILLARS } from "@/lib/agency/content";
import { agencySite } from "@/lib/agency/sites";

export const metadata: Metadata = { title: "About us" };

const MVV = [
  { icon: Compass, title: "Our mission", text: "Help e-commerce brands grow with advertising that is measurable, profitable and honest, without the jargon or the black box." },
  { icon: Eye, title: "Our vision", text: "Become the growth partner founders recommend to each other: the team that treats every ad dollar like it was its own." },
  { icon: Gem, title: "Our values", text: "Transparency, ownership and craft. We say what we do, we do what we say, and we sweat the details that move the numbers." },
];

export default async function AboutPage({ params }: { params: Promise<{ site: string }> }) {
  const { site: slug } = await params;
  const site = agencySite(slug);
  if (!site) notFound();
  const base = await agencyBase(slug);
  const img = (name: string) => `/agency/${slug}/${name}.webp`;

  return (
    <>
      <PageHero
        eyebrow="About us"
        title="Built for brands that want to"
        accent="keep growing."
        text={`${site.brand} ${site.brandSuffix} is a performance marketing agency operated by ${site.legalName}, based in ${site.address.city}, ${site.state}. We help e-commerce brands across the US advertise smarter on Meta, TikTok and Google.`}
      />

      <section className="ag-wrap">
        <div className="ag-reveal relative aspect-[16/8] overflow-hidden rounded-[36px] md:aspect-[16/7]">
          <Image src={img("office")} alt="Our workspace" fill priority sizes="(min-width: 1280px) 1160px, 94vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a1633]/60 to-transparent" />
          <p className="ag-display absolute bottom-6 left-6 max-w-lg text-[26px] font-bold leading-tight text-white md:bottom-10 md:left-10 md:text-[40px]">Small senior team. Big focus on your margins.</p>
        </div>
      </section>

      <section className="ag-wrap py-24 md:py-32">
        <div className="grid gap-14 lg:grid-cols-2">
          <div>
            <p className="ag-eyebrow ag-reveal">Our story</p>
            <h2 className="ag-reveal mt-4 text-[40px] font-bold leading-[1.02] md:text-[56px]" style={delay(80)}>
              Growth should be <span className="ag-grad-text">understandable.</span>
            </h2>
          </div>
          <div className="ag-reveal space-y-5 text-[18px] leading-relaxed text-[#5b6474]" style={delay(120)}>
            <p>
              Too many brands hand their ad accounts to agencies and get back dashboards they can&apos;t read and results they can&apos;t explain. We started {site.brand} to do the
              opposite.
            </p>
            <p>
              We combine media buying, creative strategy and e-commerce know-how in one small team. Every client works with a senior strategist, every account stays in the
              client&apos;s name, and every week ends with a plain-English report: what we tested, what we learned, what we&apos;re doing next.
            </p>
            <p>The goal is simple: build growth you can understand, repeat and own.</p>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#0a1633] py-24 text-white md:py-32">
        <div className="ag-grid-dark absolute inset-0" />
        <div className="ag-orb -left-32 top-10 h-[380px] w-[380px] bg-[#ff5b1f]/35" />
        <div className="ag-wrap relative">
          <p className="ag-eyebrow ag-reveal !text-[#ffa94d]">What drives us</p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {MVV.map((item, index) => (
              <div key={item.title} className="ag-card-dark ag-reveal p-8" style={delay(index * 90)}>
                <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ff5b1f]">
                  <item.icon className="h-6 w-6" />
                </span>
                <h3 className="relative mt-7 text-[26px] font-bold">{item.title}</h3>
                <p className="relative mt-3 text-[16px] leading-relaxed text-white/65">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ag-wrap py-24 md:py-32">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <div className="ag-reveal relative aspect-[4/5] overflow-hidden rounded-[36px]">
            <Image src={img("call")} alt="Strategist on a client call" fill sizes="(min-width: 1024px) 560px, 92vw" className="object-cover" />
          </div>
          <div>
            <p className="ag-eyebrow ag-reveal">How we partner</p>
            <h2 className="ag-reveal mt-4 text-[40px] font-bold leading-[1.02] md:text-[56px]" style={delay(80)}>
              An extension of <span className="ag-grad-text">your team.</span>
            </h2>
            <div className="mt-9 space-y-5">
              {PILLARS.map((pillar, index) => (
                <div key={pillar.title} className="ag-reveal flex gap-5" style={delay(index * 80)}>
                  <span className="ag-display ag-grad-text text-[30px] font-bold leading-none">0{index + 1}</span>
                  <div>
                    <h3 className="text-[20px] font-bold">{pillar.title}</h3>
                    <p className="mt-1.5 text-[16px] leading-relaxed text-[#5b6474]">{pillar.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link href={`${base}/book`} className="ag-reveal ag-btn ag-btn-primary mt-10" style={delay(360)}>
              Meet the team on a call <ArrowUpRight className="ag-arrow h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="ag-wrap">
        <div className="ag-reveal grid gap-6 rounded-[36px] bg-[#fbf8f5] p-8 ring-1 ring-[#ebe7e2] sm:grid-cols-2 md:p-12 lg:grid-cols-4">
          {[
            ["Company", site.legalName],
            ["Registered in", `${site.state}, USA`],
            ["Office", `${site.address.line1}, ${site.address.city}, ${site.address.region} ${site.address.zip}`],
            ["Hours", site.hours],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[#8a93a3]">{label}</p>
              <p className="mt-2 text-[16.5px] font-semibold leading-snug">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <CtaBand base={base} />
    </>
  );
}
