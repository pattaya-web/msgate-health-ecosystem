import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { agencyBase } from "@/lib/agency/base";
import { AGENCY_SITES } from "@/lib/agency/sites";

const site = AGENCY_SITES.evermont;
const NAME = "Evermont Growth";
const UPDATED = "December 18, 2026";
const ADDRESS = `${site.address.line1}, ${site.address.city}, ${site.address.region} ${site.address.zip}, ${site.address.country}`;

function Contact() {
  return (
    <p>
      {site.legalName} (doing business as {NAME})
      <br />
      {ADDRESS}
      <br />
      Email: <a href={`mailto:${site.email}`}>{site.email}</a>
      <br />
      Phone: {site.phone} · {site.hours}
    </p>
  );
}

type Doc = { title: string; intro: string; body: (base: string) => React.ReactNode };

const DOCS: Record<string, Doc> = {
  privacy: {
    title: "Privacy Policy",
    intro: "How we collect, use, share and protect personal information.",
    body: (base) => (
      <>
        <p>
          This Privacy Policy describes how {site.legalName}, doing business as {NAME} (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;), handles personal information collected
          through this website (www.{site.domains[0]}) and in the course of providing our digital marketing services. By using this website or our services, you acknowledge this
          policy.
        </p>
        <h2>1. Information we collect</h2>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Examples</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Contact details</td>
              <td>Name, email address, phone number, company, website</td>
              <td>You, through our forms or by email</td>
            </tr>
            <tr>
              <td>Request details</td>
              <td>Budget range, services of interest, messages, requested call date and time</td>
              <td>You, through our forms</td>
            </tr>
            <tr>
              <td>Technical data</td>
              <td>IP address, browser type, device, pages visited, date and time of visit</td>
              <td>Automatically, through server logs and strictly necessary cookies</td>
            </tr>
            <tr>
              <td>Client account data</td>
              <td>Access to advertising, analytics and store accounts you grant us, campaign data</td>
              <td>You, when you become a client</td>
            </tr>
            <tr>
              <td>Billing data</td>
              <td>Billing contact, invoices, payment status</td>
              <td>You and our payment processors. We do not store full card numbers.</td>
            </tr>
          </tbody>
        </table>
        <h2>2. How we use information</h2>
        <ul>
          <li>To answer your inquiries, schedule calls and prepare proposals.</li>
          <li>To provide, manage, report on and improve our services.</li>
          <li>To issue invoices, process payments and keep accounting records.</li>
          <li>To send our monthly newsletter if you subscribed. Every email includes an unsubscribe link.</li>
          <li>To keep our website secure, prevent fraud and comply with legal obligations.</li>
        </ul>
        <h2>3. How we share information</h2>
        <p>We do not sell or rent personal information, and we do not share it for cross-context behavioral advertising. We share it only with:</p>
        <ul>
          <li>Service providers that help us operate (website hosting, email, scheduling, accounting and payment processing), under confidentiality obligations.</li>
          <li>Advertising platforms (such as Meta, TikTok and Google), only within your own accounts and only as needed to run the campaigns you asked us to manage.</li>
          <li>Authorities, when required by law, subpoena or to protect our rights and the safety of others.</li>
          <li>A successor entity, in the event of a merger or sale of our business, subject to this policy.</li>
        </ul>
        <h2>4. Client advertising accounts</h2>
        <p>
          When you become a client, you grant us partner or user access to your accounts. We use that access only to perform the agreed services, follow each platform&apos;s terms
          and data policies, and remove our access at the end of the engagement or whenever you ask.
        </p>
        <h2>5. Data retention</h2>
        <p>
          Inquiry data is kept for up to 24 months after our last contact. Client and billing records are kept for as long as required by tax and accounting laws, generally up to 7
          years. Server logs are kept for up to 90 days.
        </p>
        <h2>6. Security</h2>
        <p>
          We use encrypted connections (HTTPS), access controls, two-factor authentication on our business accounts and limited staff access. No method of transmission or storage is
          completely secure, but we work to protect your information.
        </p>
        <h2>7. Your privacy rights</h2>
        <p>
          Depending on where you live (including California, Virginia, Colorado, Connecticut and other US states with privacy laws), you may have the right to know what personal
          information we hold, to access or receive a copy of it, to correct it, to delete it, and to opt out of the sale or sharing of personal information or of targeted
          advertising. We honor Global Privacy Control signals where required. To exercise a right, email {site.email}. We will verify your request and respond within 45 days. You may
          use an authorized agent, and we will not discriminate against you for exercising your rights.
        </p>
        <h2>8. Children</h2>
        <p>Our website and services are intended for businesses. They are not directed to children under 16, and we do not knowingly collect their personal information.</p>
        <h2>9. Cookies</h2>
        <p>
          We only use strictly necessary cookies. See our <Link href={`${base}/legal/cookies`}>Cookie Policy</Link>.
        </p>
        <h2>10. Changes</h2>
        <p>We may update this policy. The date at the top shows the latest version. Material changes will be highlighted on this page.</p>
        <h2>11. Contact</h2>
        <Contact />
      </>
    ),
  },
  terms: {
    title: "Terms of Service",
    intro: "The terms that apply to this website and to our marketing services.",
    body: (base) => (
      <>
        <p>
          These Terms of Service (&quot;Terms&quot;) govern your use of this website and the services provided by {site.legalName}, doing business as {NAME}. By using the website or
          engaging our services, you agree to these Terms. If you do not agree, please do not use them.
        </p>
        <h2>1. Our services</h2>
        <p>
          We provide digital marketing services to businesses, including paid social and search advertising management (Meta, TikTok, Google), creative and user-generated content
          production, landing page and conversion rate optimization, analytics and reporting. The scope, deliverables, start date and fees of each engagement are set out in a written
          proposal or order accepted by the client (the &quot;Proposal&quot;). If the Proposal and these Terms conflict, the Proposal prevails.
        </p>
        <h2>2. Eligibility</h2>
        <p>Our services are offered to businesses and individuals acting for a business, aged 18 or older, who can enter into a binding contract.</p>
        <h2>3. Fees, billing and taxes</h2>
        <ul>
          <li>Management fees are billed monthly in advance, in US dollars, as listed in the Proposal or on our Pricing page.</li>
          <li>Payment is due on receipt of invoice, by card or bank transfer. Charges appear on your statement under the name of Evermont Commerce LLC or Evermont Growth.</li>
          <li>Advertising spend is not included in our fees. It is paid by the client directly to the advertising platforms using the client&apos;s own payment method.</li>
          <li>Fees exclude applicable taxes, which are added where required.</li>
          <li>If an invoice is unpaid 10 days after its due date, we may pause the services until payment is received.</li>
        </ul>
        <h2>4. Client responsibilities</h2>
        <p>The client agrees to:</p>
        <ul>
          <li>give timely access to the accounts, assets and information we need, and keep its ad accounts in good standing;</li>
          <li>approve campaigns, creatives and budgets within a reasonable time;</li>
          <li>sell only lawful products, hold the rights to the materials it provides, and ensure that its products, claims, offers and website comply with applicable laws and with each platform&apos;s advertising policies;</li>
          <li>keep control of its own advertising budgets and payment methods.</li>
        </ul>
        <h2>5. Prohibited uses</h2>
        <p>
          We do not provide services for illegal products or services, weapons, recreational drugs, adult content, gambling, deceptive &quot;get rich quick&quot; schemes, counterfeit
          goods or unsupported health claims. We may refuse or end an engagement that would breach the law or platform policies.
        </p>
        <h2>6. No guarantee of results</h2>
        <p>
          Advertising performance depends on factors outside our control, such as platform algorithms and policies, competition, seasonality, product, pricing and the client&apos;s
          website. We perform the services diligently and professionally, but we do not guarantee any specific result, revenue, return on ad spend or account approval. See our{" "}
          <Link href={`${base}/legal/disclaimer`}>Disclaimer</Link>.
        </p>
        <h2>7. Ownership</h2>
        <p>
          Ad accounts, pixels, data and store assets remain the client&apos;s property. Creative work produced for the client becomes the client&apos;s property once paid in full. We
          keep ownership of our pre-existing tools, templates and methods, and may keep copies of work for our records. We may mention the client as a reference only with its written
          consent.
        </p>
        <h2>8. Confidentiality</h2>
        <p>Each party keeps the other party&apos;s non-public business information confidential and uses it only to perform the engagement, during and after the engagement.</p>
        <h2>9. Term and termination</h2>
        <p>
          Unless the Proposal says otherwise, engagements run month to month. Either party may end an engagement with 30 days&apos; written notice. Either party may end it immediately
          if the other materially breaches these Terms and does not cure the breach within 10 days of notice. Cancellations and refunds follow our{" "}
          <Link href={`${base}/legal/refunds`}>Refund &amp; Cancellation Policy</Link>.
        </p>
        <h2>10. Limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, our total liability for any claim relating to the services is limited to the management fees paid by the client in the three months
          before the claim. Neither party is liable for indirect, incidental or consequential damages, including lost profits. We are not liable for actions taken by advertising
          platforms, such as ad rejections or account restrictions.
        </p>
        <h2>11. Website use</h2>
        <p>
          The content of this website is provided for general information. You may not copy, scrape or misuse it, attempt to disrupt it or use it for unlawful purposes. Third-party
          trademarks shown on this website belong to their owners.
        </p>
        <h2>12. Disputes and governing law</h2>
        <p>
          These Terms are governed by the laws of the State of {site.state}, United States, without regard to conflict of laws rules. Before any formal claim, the parties agree to try
          to resolve the dispute in good faith by contacting each other in writing for at least 30 days. Any remaining dispute will be brought before the state or federal courts
          located in {site.state}.
        </p>
        <h2>13. Changes</h2>
        <p>We may update these Terms. Changes apply from the date shown above and do not affect Proposals already signed.</p>
        <h2>14. Contact</h2>
        <Contact />
      </>
    ),
  },
  refunds: {
    title: "Refund & Cancellation Policy",
    intro: "How cancellations, refunds and billing disputes are handled.",
    body: () => (
      <>
        <p>This policy explains how cancellations and refunds work for the services of {site.legalName}, doing business as {NAME}. It is part of our Terms of Service.</p>
        <h2>1. Free growth audit</h2>
        <p>The growth audit call is free. You can cancel or reschedule it at any time by replying to the confirmation email or writing to {site.email}.</p>
        <h2>2. Cancelling a monthly plan</h2>
        <ul>
          <li>Plans run month to month, with no minimum term unless your Proposal says otherwise.</li>
          <li>To cancel, send a written notice to {site.email}. Cancellation takes effect 30 days after we receive it.</li>
          <li>Services continue, and are billed, until the end of the notice period. No further charges are made after it ends.</li>
          <li>We confirm every cancellation by email within one business day.</li>
        </ul>
        <h2>3. Refunds</h2>
        <ul>
          <li>Monthly management fees pay for work scheduled for that month. Once a billing month has started, its fee is not refundable, except as described below.</li>
          <li>
            If you are charged in error or charged twice, or if we fail to deliver the services listed in your Proposal for a billing month, contact us within 30 days of the charge.
            We will refund the amount concerned in full or in proportion to the services not delivered.
          </li>
          <li>If you cancel before work on your first month has started, the first month&apos;s fee is refunded in full.</li>
          <li>One-time services (such as a landing page build or tracking setup) can be refunded in full before work starts, and in proportion to work not completed afterwards.</li>
          <li>Approved refunds are issued to the original payment method within 5 to 10 business days.</li>
        </ul>
        <h2>4. Advertising spend</h2>
        <p>
          Advertising spend is paid directly by you to the advertising platforms. It is never collected by {NAME}, so we cannot refund it. Any credit or refund of ad spend is subject
          to each platform&apos;s own policies.
        </p>
        <h2>5. Billing questions and disputes</h2>
        <p>
          If you do not recognize a charge or have a question about an invoice, please contact us first at {site.email} or {site.phone}. We answer within one business day and resolve
          most billing questions within 5 business days.
        </p>
        <h2>6. Contact</h2>
        <Contact />
      </>
    ),
  },
  cookies: {
    title: "Cookie Policy",
    intro: "Which cookies this website uses, and how to control them.",
    body: (base) => (
      <>
        <p>This Cookie Policy explains how {NAME}, operated by {site.legalName}, uses cookies and similar technologies on this website.</p>
        <h2>1. What cookies are</h2>
        <p>Cookies are small text files stored on your device by your browser. Similar technologies include local storage. They help a website work and remember your choices.</p>
        <h2>2. What we use</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Purpose</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>ev-cookies (local storage)</td>
              <td>Remembers that you have seen our cookie notice</td>
              <td>Until you clear it</td>
            </tr>
            <tr>
              <td>Security and load-balancing cookies</td>
              <td>Set by our hosting provider to deliver pages securely</td>
              <td>Session</td>
            </tr>
          </tbody>
        </table>
        <p>We do not use advertising, retargeting or cross-site tracking cookies on this website, and we do not sell information collected through cookies.</p>
        <h2>3. Managing cookies</h2>
        <p>
          You can block or delete cookies in your browser settings at any time. Blocking strictly necessary cookies may affect how the website works. We honor Global Privacy Control
          and similar signals where required by law.
        </p>
        <h2>4. More information</h2>
        <p>
          See our <Link href={`${base}/legal/privacy`}>Privacy Policy</Link> for how we handle personal information.
        </p>
        <h2>5. Contact</h2>
        <Contact />
      </>
    ),
  },
  disclaimer: {
    title: "Disclaimer",
    intro: "Results, trademarks and the information on this website.",
    body: () => (
      <>
        <h2>1. No guarantee of results</h2>
        <p>
          {NAME} provides advertising management and marketing services. Advertising results depend on many factors outside our control, including platform algorithms and policies,
          market conditions, competition, the products sold, pricing, the client&apos;s website and its operations. We do not guarantee any level of sales, revenue, profit, return on
          ad spend, cost per acquisition or growth. Any example, plan or estimate shared with you is illustrative and is not a promise of future results.
        </p>
        <h2>2. Not financial or legal advice</h2>
        <p>
          The content of this website, our newsletter and our reports is general marketing information. It is not financial, investment, tax or legal advice. Please consult a
          qualified professional for those matters.
        </p>
        <h2>3. Platforms and trademarks</h2>
        <p>
          Meta, Facebook, Instagram, TikTok, Google, YouTube, Shopify and other platform names and logos are trademarks of their respective owners. They appear on this website only to
          describe the platforms on which we provide services. {NAME} is an independent agency and is not affiliated with, endorsed, sponsored or certified by these companies.
        </p>
        <h2>4. Images</h2>
        <p>Photographs on this website are illustrative and may show models or staged scenes. They do not show specific clients.</p>
        <h2>5. Third-party links</h2>
        <p>This website may link to third-party websites. We are not responsible for their content or privacy practices.</p>
        <h2>6. Contact</h2>
        <Contact />
      </>
    ),
  },
  accessibility: {
    title: "Accessibility Statement",
    intro: "Our commitment to a website everyone can use.",
    body: () => (
      <>
        <p>
          {site.legalName} wants this website to be usable by everyone, including people with disabilities. We aim to conform to the Web Content Accessibility Guidelines (WCAG) 2.1,
          level AA.
        </p>
        <h2>What we do</h2>
        <ul>
          <li>Readable text sizes and sufficient color contrast.</li>
          <li>Keyboard navigation for menus, links and forms, with visible focus states.</li>
          <li>Text alternatives for meaningful images and labels for form fields.</li>
          <li>Reduced animations for visitors who enable &quot;reduce motion&quot; on their device.</li>
          <li>A layout that adapts to phones, tablets and screen zoom.</li>
        </ul>
        <h2>Feedback and help</h2>
        <p>
          If you have difficulty using any part of this website, or need information in another format, contact us. We will reply within two business days and provide the
          information or service you need by email or phone.
        </p>
        <Contact />
      </>
    ),
  },
};

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  return { title: DOCS[doc]?.title ?? "Not found" };
}

export default async function EvLegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const entry = DOCS[doc];
  if (!entry) notFound();
  const base = await agencyBase("evermont");
  return (
    <section className="relative overflow-hidden pb-24 pt-[150px] md:pt-[180px]">
      <div className="ev-dots absolute inset-x-0 top-0 h-[460px]" />
      <div className="ev-wrap relative grid gap-12 lg:grid-cols-[240px_1fr]">
        <nav className="order-2 lg:order-1">
          <div className="space-y-1 lg:sticky lg:top-32">
            <p className="mb-3 px-4 text-[12.5px] font-bold uppercase tracking-[0.16em] text-[#a8999b]">Legal</p>
            {Object.entries(DOCS).map(([key, item]) => (
              <Link
                key={key}
                href={`${base}/legal/${key}`}
                className={`block rounded-xl px-4 py-2.5 text-[15px] font-bold transition ${key === doc ? "bg-[#fff2f2] text-[#e11d2e]" : "text-[#6d5f62] hover:text-[#17090c]"}`}
              >
                {item.title}
              </Link>
            ))}
          </div>
        </nav>
        <div className="order-1 max-w-[820px] lg:order-2">
          <p className="ev-kicker">Legal</p>
          <h1 className="mt-4 text-[42px] font-extrabold leading-[1] md:text-[64px]">{entry.title}</h1>
          <p className="mt-4 text-[17px] text-[#6d5f62]">{entry.intro}</p>
          <p className="mt-2 text-[14px] text-[#a8999b]">Last updated: {UPDATED}</p>
          <div className="ev-prose mt-8 border-t border-[#f1e4e5] pt-2">{entry.body(base)}</div>
        </div>
      </div>
    </section>
  );
}
