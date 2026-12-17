import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { agencySite, type AgencySite } from "@/lib/agency/sites";

type Doc = { title: string; body: (site: AgencySite, name: string, contact: React.ReactNode) => React.ReactNode };

const UPDATED = "December 17, 2026";

const DOCS: Record<string, Doc> = {
  privacy: {
    title: "Privacy Policy",
    body: (site, name, contact) => (
      <>
        <p>
          This Privacy Policy explains how {site.legalName} (&quot;{name}&quot;, &quot;we&quot;, &quot;us&quot;) collects, uses and protects personal information when you visit
          our website or use our services. By using this website, you agree to the practices described here.
        </p>
        <h2>Information we collect</h2>
        <ul>
          <li>Information you give us: your name, email address, phone number, company, website, budget range and any message you send through our forms or by email.</li>
          <li>Booking details: the date and time you request for a call and the topics you select.</li>
          <li>Technical information: IP address, browser type, device and pages visited, collected through server logs and essential cookies.</li>
          <li>Client account information: when you become a client, the access you grant us to your advertising and analytics accounts.</li>
        </ul>
        <h2>How we use information</h2>
        <ul>
          <li>To respond to your inquiries and schedule calls.</li>
          <li>To provide, manage and improve our marketing services.</li>
          <li>To send our newsletter if you subscribed (you can unsubscribe at any time).</li>
          <li>To meet legal, accounting and security obligations.</li>
        </ul>
        <h2>Sharing</h2>
        <p>
          We do not sell your personal information. We share it only with service providers that help us run our business (hosting, email, scheduling, payment processing),
          with advertising platforms when needed to perform the services you requested, or when required by law.
        </p>
        <h2>Data retention and security</h2>
        <p>
          We keep personal information only as long as necessary for the purposes described above or as required by law, and we use reasonable administrative, technical and
          physical safeguards to protect it.
        </p>
        <h2>Your rights</h2>
        <p>
          Depending on your state of residence (including California, Oregon and other US states with privacy laws), you may have the right to access, correct, delete or
          obtain a copy of your personal information, and to opt out of certain processing. To exercise these rights, contact us. We will not discriminate against you for
          exercising them.
        </p>
        <h2>Children</h2>
        <p>Our website and services are intended for businesses and are not directed to children under 13. We do not knowingly collect their information.</p>
        <h2>Changes</h2>
        <p>We may update this policy from time to time. The date at the top shows when it was last revised.</p>
        <h2>Contact</h2>
        {contact}
      </>
    ),
  },
  terms: {
    title: "Terms of Service",
    body: (site, name, contact) => (
      <>
        <p>
          These Terms of Service govern your use of this website and the marketing services provided by {site.legalName}, doing business as {name}. By using the website or
          engaging our services, you agree to these terms.
        </p>
        <h2>Services</h2>
        <p>
          We provide digital marketing services, including paid social and search advertising management (Meta, TikTok, Google), ad spend management, creative production and
          e-commerce growth consulting. The exact scope, deliverables and fees of each engagement are set out in a written proposal or agreement accepted by the client.
        </p>
        <h2>Fees and payment</h2>
        <ul>
          <li>Management fees are billed monthly in advance in US dollars, as stated in the accepted proposal.</li>
          <li>Advertising spend is paid by the client directly to the advertising platforms and is not included in our fees.</li>
          <li>Invoices are due upon receipt unless otherwise agreed in writing.</li>
        </ul>
        <h2>Client responsibilities</h2>
        <p>
          The client provides timely access to the accounts, assets and information we need, and is responsible for the products it sells, the accuracy of its claims and
          compliance with the advertising policies of each platform.
        </p>
        <h2>No guarantee of results</h2>
        <p>
          Advertising performance depends on many factors outside our control, including platform algorithms, market conditions, products and pricing. We commit to diligent,
          professional work but do not guarantee specific results, revenue or return on ad spend.
        </p>
        <h2>Intellectual property</h2>
        <p>
          Creative work produced for a client and paid for in full belongs to the client. We may keep a copy for our records. Our internal tools, methods and templates remain
          our property.
        </p>
        <h2>Confidentiality</h2>
        <p>Each party keeps the other&apos;s non-public business information confidential and uses it only to perform the engagement.</p>
        <h2>Limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, our total liability for any claim related to the services is limited to the management fees paid by the client in the three
          months preceding the claim. We are not liable for indirect or consequential damages, or for decisions made by advertising platforms.
        </p>
        <h2>Term and termination</h2>
        <p>Engagements run month to month. Either party may terminate with 30 days&apos; written notice, as described in our Refund &amp; Cancellation Policy.</p>
        <h2>Governing law</h2>
        <p>These terms are governed by the laws of the State of {site.state}, United States, without regard to its conflict of laws rules.</p>
        <h2>Contact</h2>
        {contact}
      </>
    ),
  },
  refunds: {
    title: "Refund & Cancellation Policy",
    body: (site, name, contact) => (
      <>
        <p>This policy explains how cancellations and refunds work for services provided by {site.legalName} ({name}).</p>
        <h2>Strategy calls</h2>
        <p>Initial strategy calls are free of charge. You can reschedule or cancel a booked call at any time by replying to the confirmation email.</p>
        <h2>Monthly services</h2>
        <ul>
          <li>Our services are provided month to month, with no long-term contract unless agreed otherwise in writing.</li>
          <li>You can cancel at any time with 30 days&apos; written notice sent to {site.email}. Services continue, and are billed, until the end of the notice period.</li>
          <li>Management fees cover work already scheduled and performed for the billing period and are non-refundable once that period has started.</li>
        </ul>
        <h2>Refunds</h2>
        <p>
          If you are charged in error, or if we fail to deliver the services described in your accepted proposal for a billing period, contact us within 30 days of the charge.
          Approved refunds are issued to the original payment method within 5 to 10 business days.
        </p>
        <h2>Advertising spend</h2>
        <p>
          Advertising spend is paid directly by you to the advertising platforms (Meta, TikTok, Google). It is not collected by {name}, and refunds of ad spend are subject to
          each platform&apos;s own policies.
        </p>
        <h2>Contact</h2>
        {contact}
      </>
    ),
  },
  cookies: {
    title: "Cookie Policy",
    body: (site, name, contact) => (
      <>
        <p>This Cookie Policy explains how {name}, operated by {site.legalName}, uses cookies and similar technologies on this website.</p>
        <h2>What are cookies?</h2>
        <p>Cookies are small text files stored on your device when you visit a website. They help the website work and remember your preferences.</p>
        <h2>Cookies we use</h2>
        <ul>
          <li>Strictly necessary cookies: required for the website to function and be secure.</li>
          <li>Performance cookies: if enabled, they help us understand how visitors use the website so we can improve it. They do not identify you personally.</li>
        </ul>
        <p>We do not use cookies to sell your personal information.</p>
        <h2>Managing cookies</h2>
        <p>
          You can block or delete cookies in your browser settings at any time. Blocking strictly necessary cookies may affect how the website works. Most browsers also let you
          send a &quot;Do Not Track&quot; or Global Privacy Control signal, which we honor where required by law.
        </p>
        <h2>Contact</h2>
        {contact}
      </>
    ),
  },
};

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  return { title: DOCS[doc]?.title ?? "Not found" };
}

export default async function LegalPage({ params }: { params: Promise<{ site: string; doc: string }> }) {
  const { site: slug, doc } = await params;
  const site = agencySite(slug);
  const entry = DOCS[doc];
  if (!site || !entry) notFound();
  const name = `${site.brand} ${site.brandSuffix}`;
  const contact = (
    <p>
      {site.legalName}
      <br />
      {site.address.line1}, {site.address.city}, {site.address.region} {site.address.zip}, {site.address.country}
      <br />
      Email: <a href={`mailto:${site.email}`}>{site.email}</a> · Phone: {site.phone}
    </p>
  );

  return (
    <section className="relative overflow-hidden pb-24 pt-36 md:pt-44">
      <div className="ag-grid-bg absolute inset-x-0 top-0 h-[420px]" />
      <div className="ag-wrap relative max-w-[860px]">
        <p className="ag-eyebrow">Legal</p>
        <h1 className="mt-4 text-[44px] font-bold leading-[1] md:text-[64px]">{entry.title}</h1>
        <p className="mt-4 text-[15px] text-[#8a93a3]">Last updated: {UPDATED}</p>
        <div className="ag-prose mt-10 border-t border-[#ebe7e2] pt-4">{entry.body(site, name, contact)}</div>
      </div>
    </section>
  );
}
