/**
 * Le contenu de SageResearch Growth (SAGERESEARCH OKH LLC). Anglais, marché US.
 * Agence de marketing digital B2B et B2C, centrée sur Meta (Facebook, Instagram)
 * et Google. Pas de résultats chiffrés inventés, pas de faux avis ni de faux
 * logos clients : on décrit le travail, la méthode, les engagements et les prix.
 */
export type SgService = {
  id: string;
  title: string;
  logo?: string;
  icon: "meta" | "tiktok" | "google" | "creative" | "cro" | "report";
  image: string;
  lead: string;
  body: string;
  includes: string[];
};

export const SG_SERVICES: SgService[] = [
  {
    id: "facebook-instagram-ads",
    title: "Facebook & Instagram Ads",
    logo: "meta",
    icon: "meta",
    image: "analyst",
    lead: "Campaigns on Meta that reach the right buyers, whether you sell to consumers or to other businesses.",
    body: "We structure your Meta account around clear tests, connect clean conversion data through the pixel and Conversions API, and build audiences from your real customers. For B2C that means sales and leads at a sustainable cost; for B2B it means qualified demo requests and calls, not vanity clicks.",
    includes: ["Account, pixel and Conversions API audit", "Testing and scaling campaign structure", "Lead forms and CRM connection for B2B", "Audience and retargeting strategy", "Weekly written report"],
  },
  {
    id: "google-ads",
    title: "Google Ads",
    logo: "googleads",
    icon: "google",
    image: "workshop",
    lead: "Search, Shopping, Performance Max and YouTube to meet people at the moment they are looking.",
    body: "Google captures demand that already exists. We research the keywords your buyers actually type, separate brand from non-brand spend, write ads and landing page recommendations for each intent, and set up conversion tracking you can trust.",
    includes: ["Keyword and competitor research", "Search and Performance Max campaigns", "Shopping feed and Merchant Center for retailers", "YouTube and Demand Gen campaigns", "Conversion tracking checks"],
  },
  {
    id: "b2b-lead-generation",
    title: "B2B lead generation",
    icon: "report",
    image: "b2b",
    lead: "A steady flow of qualified conversations for companies that sell services, software or products to other businesses.",
    body: "B2B buying cycles are longer and involve several people. We map your ideal customer profile, build offers worth a call (audits, guides, demos), run them on Meta and Google, and connect every lead to your CRM so your sales team knows where it came from.",
    includes: ["Ideal customer profile and offer research", "Lead magnet and landing page plan", "CRM and lead routing setup", "Lead quality feedback loop", "Monthly pipeline review"],
  },
  {
    id: "b2c-growth",
    title: "B2C & e-commerce growth",
    logo: "shopify",
    icon: "cro",
    image: "b2c",
    lead: "More customers for brands, retailers and local businesses that sell directly to consumers.",
    body: "We combine paid social, search and retargeting into one plan, test offers and creative every week, and look at the full path from the first ad to the checkout or booking page, so growth comes from a better system and not only from a bigger budget.",
    includes: ["Full-funnel media plan", "Offer and landing page recommendations", "Retargeting and seasonal campaigns", "Conversion rate review", "Margin-aware targets"],
  },
  {
    id: "creative",
    title: "Ad creative & content",
    icon: "creative",
    image: "handshake",
    lead: "Static, video and UGC-style ads produced every month in the formats each platform wants.",
    body: "Creative decides most of the results on Meta. Every month we write briefs and scripts, design statics, edit videos and coordinate creators when needed, then read the data to decide what to make next.",
    includes: ["Monthly creative briefs and scripts", "Static design and video editing", "UGC creator coordination", "9:16, 4:5 and 1:1 formats", "Creative performance review"],
  },
  {
    id: "analytics",
    title: "Research & analytics",
    logo: "googleanalytics",
    icon: "report",
    image: "call",
    lead: "Market research before we spend, and one clear view of results after.",
    body: "Research is in our name. Before launch we study your market, competitors and customers. Once campaigns run, we set up GA4 and attribution, send a written report every week and walk you through the numbers on a monthly call.",
    includes: ["Market and competitor research", "GA4 and attribution setup", "Weekly written report", "Monthly review call", "Shared live dashboard"],
  },
];

/** Les quatre étapes de l'accompagnement, présentées comme une évolution. */
export const SG_STAGES = [
  { tag: "Stage 01", title: "Research", text: "We study your market, competitors, customers and current accounts, then agree with you on goals and a budget that makes sense.", image: "analyst" },
  { tag: "Stage 02", title: "Launch", text: "Tracking checked, audiences and offers built, first campaigns live on Meta and Google, usually within 7 to 10 days.", image: "workshop" },
  { tag: "Stage 03", title: "Learn", text: "New creative and tests every week. A written report every Friday on what worked, what didn't and what we change.", image: "call" },
  { tag: "Stage 04", title: "Grow", text: "Budget moves to what performs, new channels and audiences are added step by step, and the plan evolves with your business.", image: "city" },
];

export const SG_COMMITMENTS = [
  { title: "Your accounts, your data", text: "Campaigns run in ad accounts owned by your company. We work with partner access you can remove at any time." },
  { title: "Ad spend never goes through us", text: "Meta and Google bill you directly. Our invoice only covers our management fee." },
  { title: "No promises we can't keep", text: "We never guarantee results or returns. We commit to the research, the testing and honest reporting." },
  { title: "Month to month", text: "No long contract. Cancel with 30 days' written notice, as explained in our Refund & Cancellation Policy." },
];

export const SG_AUDIENCES = [
  {
    id: "b2b",
    label: "B2B",
    title: "Companies that sell to companies",
    text: "Software, professional services, manufacturers, distributors and agencies that need qualified calls and demo requests from decision makers.",
    points: ["Qualified leads, not just clicks", "Lead forms connected to your CRM", "Offers built for longer sales cycles"],
    image: "b2b",
  },
  {
    id: "b2c",
    label: "B2C",
    title: "Brands that sell to consumers",
    text: "Online stores, retailers, local businesses and consumer services that want more customers at a cost that keeps the business profitable.",
    points: ["Sales and bookings from Meta and Google", "Creative refreshed every month", "Targets based on your real margins"],
    image: "b2c",
  },
];

export type SgPlan = { name: string; price: string; cadence: string; text: string; features: string[]; featured?: boolean };

export const SG_PLANS: SgPlan[] = [
  {
    name: "Starter",
    price: "$1,290",
    cadence: "per month",
    text: "For companies starting with paid ads or getting one channel under control.",
    features: ["1 channel (Meta or Google)", "Market and account research", "Up to $10k monthly ad spend managed", "4 new ad creatives per month", "Weekly written report", "Email support, 1 business day"],
  },
  {
    name: "Growth",
    price: "$2,690",
    cadence: "per month",
    text: "For B2B and B2C companies ready to grow on Meta and Google together.",
    features: ["Meta and Google", "Up to $50k monthly ad spend managed", "10 new ad creatives per month", "Landing page recommendations", "Weekly report and monthly review call", "CRM and lead tracking setup"],
    featured: true,
  },
  {
    name: "Evolution",
    price: "From $4,900",
    cadence: "per month",
    text: "For established companies with larger budgets, several offers or several markets.",
    features: ["Meta, Google and YouTube", "Ad spend above $50k per month", "20+ new ad creatives per month", "Landing page builds and CRO tests", "Dedicated senior strategist", "Bi-weekly strategy calls"],
  },
];

export const SG_ADDONS = [
  { name: "Market research report", price: "$890 one-time", text: "Competitors, customer language and offer opportunities, in a written report." },
  { name: "Landing page build", price: "From $1,500", text: "A conversion-focused landing page for one offer or service." },
  { name: "Tracking setup", price: "$590 one-time", text: "Pixel, Conversions API, GA4, Google Ads conversions and UTMs, documented." },
];

export type SgFaq = { q: string; a: string };

export const SG_FAQ_GROUPS: Array<{ title: string; items: SgFaq[] }> = [
  {
    title: "Getting started",
    items: [
      { q: "Who do you work with?", a: "B2B companies (software, professional services, manufacturers, distributors) and B2C businesses (online stores, retailers, local and consumer services) across the United States that want to grow with Facebook, Instagram and Google Ads." },
      { q: "What happens on the free strategy call?", a: "A 30-minute call with a strategist. We look at your business, your goals and, if you share access, your ad accounts. You leave with three concrete recommendations, with no obligation to work with us." },
      { q: "How fast can you start?", a: "Most onboardings take 7 to 10 days after the proposal is signed: research, access to accounts, a tracking check, targets agreed with you and the first campaigns planned." },
      { q: "Which platforms do you manage?", a: "Meta (Facebook and Instagram) and Google (Search, Shopping, Performance Max, Demand Gen and YouTube). We also produce ad creative, plan landing pages and set up analytics." },
    ],
  },
  {
    title: "Pricing & billing",
    items: [
      { q: "How much does it cost?", a: "Plans start at $1,290 per month for one channel. Growth is $2,690 per month and Evolution starts at $4,900 per month. Exact pricing is confirmed in a written proposal before any payment." },
      { q: "Is ad spend included in your fee?", a: "No. Your advertising budget is paid by you directly to Meta or Google with your own payment method. SageResearch OKH LLC only invoices its management fee." },
      { q: "How do you bill?", a: "Management fees are billed monthly in advance in US dollars, by card or bank transfer, on an invoice issued by SageResearch OKH LLC. The charge appears on your statement under the SageResearch name." },
      { q: "Is there a contract or minimum term?", a: "No minimum term. Plans run month to month and can be cancelled with 30 days' written notice. See our Refund & Cancellation Policy for the details." },
      { q: "Do you offer refunds?", a: "Fees cover work already scheduled for the month, so a month that has started is not refunded. If you are charged in error or we fail to deliver what your proposal lists, contact us within 30 days and we will refund it." },
    ],
  },
  {
    title: "Working together",
    items: [
      { q: "Who owns the ad accounts and creatives?", a: "You do. Campaigns run in ad accounts owned by your company, and creatives you pay for belong to you. If we stop working together, everything stays with you." },
      { q: "Do you guarantee results?", a: "No. Nobody can honestly guarantee advertising results, since platforms, markets and offers change. We guarantee the work: research, structured testing, daily monitoring and clear reporting." },
      { q: "How do we communicate?", a: "You get a dedicated strategist, a shared email channel, a written report every week and a review call every month. We reply within one business day." },
      { q: "Do you work with any business?", a: "We only promote products and services that are legal and comply with each platform's advertising policies. We do not work with weapons, drugs, adult content, gambling, get-rich-quick offers or misleading health or financial claims." },
    ],
  },
  {
    title: "Company & privacy",
    items: [
      { q: "Who is behind SageResearch Growth?", a: "SageResearch Growth is the trade name of SageResearch OKH LLC, a limited liability company organized in Wyoming, United States, with its business office at 318 Orange St #1, Manchester, NH 03104." },
      { q: "How do you handle our data?", a: "We access your accounts only to perform the services, never sell personal information and remove our access when the engagement ends. Our Privacy Policy explains everything in detail." },
      { q: "Are you affiliated with Meta or Google?", a: "No. SageResearch Growth is an independent agency. Platform names and logos are trademarks of their owners and are shown only to describe the platforms we manage." },
    ],
  },
];

export const SG_HOME_FAQ = [SG_FAQ_GROUPS[0].items[0], SG_FAQ_GROUPS[0].items[1], SG_FAQ_GROUPS[1].items[1], SG_FAQ_GROUPS[1].items[3], SG_FAQ_GROUPS[2].items[1]];
