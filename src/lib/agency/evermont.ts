/**
 * Le contenu d'Evermont Growth (EVERMONT COMMERCE LLC). Anglais, marché US.
 * Pas de résultats chiffrés inventés, pas de faux avis : on décrit le travail,
 * les engagements et les prix, ce que les banques et les plateformes vérifient.
 */
export type EvService = {
  id: string;
  title: string;
  logo?: string;
  icon: "meta" | "tiktok" | "google" | "creative" | "cro" | "report";
  image: string;
  lead: string;
  body: string;
  includes: string[];
};

export const EV_SERVICES: EvService[] = [
  {
    id: "meta-ads",
    title: "Meta Ads",
    logo: "meta",
    icon: "meta",
    image: "audit",
    lead: "Facebook and Instagram campaigns structured to test fast and scale what works.",
    body: "We rebuild your Meta account around a simple testing-to-scaling structure, connect clean conversion data through the pixel and Conversions API, and run a steady flow of new creative so the algorithm always has something better to show.",
    includes: ["Account, pixel and Conversions API audit", "Testing and scaling campaign structure", "Audience and Advantage+ strategy", "Daily budget pacing", "Weekly written report"],
  },
  {
    id: "tiktok-ads",
    title: "TikTok Ads",
    logo: "tiktok",
    icon: "tiktok",
    image: "ugc",
    lead: "Native-feeling video ads, Spark Ads and creator content built for the For You feed.",
    body: "TikTok rewards ads that don't look like ads. We script hooks, brief creators, run Spark Ads on organic posts and test angles in small batches before putting real budget behind the winners.",
    includes: ["TikTok Ads Manager and Shop setup review", "Hook and angle testing plan", "Spark Ads and creator coordination", "Bidding and audience strategy", "Creative learnings each week"],
  },
  {
    id: "google-ads",
    title: "Google Ads",
    logo: "googleads",
    icon: "google",
    image: "desk",
    lead: "Search, Shopping and Performance Max to capture people already looking for your products.",
    body: "Social ads create demand, Google captures it. We clean up your product feed in Merchant Center, separate brand from non-brand spend and build Shopping and Performance Max campaigns that report clearly on what they bring in.",
    includes: ["Merchant Center and feed optimization", "Search and Shopping campaigns", "Performance Max asset groups", "Brand and non-brand budget split", "Conversion tracking checks"],
  },
  {
    id: "creative",
    title: "Creative & UGC",
    icon: "creative",
    image: "meeting",
    lead: "Static, video and UGC-style ads produced every month, in every format the platforms want.",
    body: "Creative drives most of the results in paid social. Each month we write briefs and scripts, coordinate creators, edit videos and design statics in 9:16, 4:5 and 1:1, then read the data to decide what to make next.",
    includes: ["Monthly creative briefs and scripts", "UGC creator sourcing and coordination", "Video editing and static design", "Platform-native formats", "Creative performance review"],
  },
  {
    id: "conversion",
    title: "Landing pages & CRO",
    logo: "shopify",
    icon: "cro",
    image: "founder",
    lead: "Product pages, offers and landing pages that turn more of your paid traffic into orders.",
    body: "More traffic only helps if the store converts. We review your product pages, offers, bundles and checkout, then recommend and build changes that make every ad dollar work harder.",
    includes: ["Conversion rate audit", "Landing page wireframes and builds", "Offer and bundle recommendations", "A/B test plan", "Post-purchase flow review"],
  },
  {
    id: "reporting",
    title: "Analytics & reporting",
    logo: "googleanalytics",
    icon: "report",
    image: "call",
    lead: "One clear view of spend, revenue and margin across every channel, every week.",
    body: "We set up tracking you can trust, then send a short written report every week and walk you through the numbers on a monthly call: what we spent, what it brought in, what we learned and what we are changing.",
    includes: ["GA4 and attribution setup", "Weekly written report", "Monthly review call", "Margin-aware targets (MER, CPA)", "Shared live dashboard"],
  },
];

export const EV_STEPS = [
  { title: "Free growth audit", text: "A 30-minute call and a look at your store and ad accounts. You leave with three concrete things to fix, whether you hire us or not." },
  { title: "Written proposal", text: "Scope, channels, deliverables and a fixed monthly fee, in writing, before anything is billed." },
  { title: "Onboarding in 7 days", text: "You give us partner access to your accounts. We audit tracking, set targets with you and plan the first tests." },
  { title: "Test, learn, scale", text: "New creative and campaigns every week, a written report every Friday and a review call every month." },
];

export const EV_COMMITMENTS = [
  { title: "Your accounts, your data", text: "Ads run in ad accounts owned by your business. We work with partner access you can remove at any time." },
  { title: "Ad spend never goes through us", text: "Meta, TikTok and Google bill you directly. Our invoice only covers our management fee." },
  { title: "No promises we can't keep", text: "We never guarantee results or returns. We commit to the work, the testing and honest reporting." },
  { title: "Month to month", text: "No long contract. Cancel with 30 days' written notice, as explained in our Refund & Cancellation Policy." },
];

export const EV_AUDIENCES = [
  { title: "Shopify & DTC brands", text: "Stores selling physical products online that want a partner to run paid media end to end.", image: "founder" },
  { title: "Founders running ads alone", text: "You built the first sales yourself. Now you need structure, creative volume and someone watching the account daily.", image: "ugc" },
  { title: "Brands adding a channel", text: "Meta works. You want to add TikTok or Google without losing control of spend or tracking.", image: "meeting" },
];

export type EvPlan = { name: string; price: string; cadence: string; text: string; features: string[]; featured?: boolean };

export const EV_PLANS: EvPlan[] = [
  {
    name: "Launch",
    price: "$1,490",
    cadence: "per month",
    text: "For brands starting paid social or getting one channel under control.",
    features: ["1 ad channel (Meta or TikTok)", "Account and tracking audit", "Up to $15k monthly ad spend managed", "4 new ad creatives per month", "Weekly written report", "Email support, 1 business day"],
  },
  {
    name: "Growth",
    price: "$2,990",
    cadence: "per month",
    text: "For brands ready to scale across two channels with a steady creative flow.",
    features: ["2 ad channels (Meta, TikTok or Google)", "Up to $60k monthly ad spend managed", "10 new ad creatives per month", "Landing page recommendations", "Weekly report and monthly review call", "Shared Slack or email channel"],
    featured: true,
  },
  {
    name: "Scale",
    price: "From $5,500",
    cadence: "per month",
    text: "For established brands running several channels and larger budgets.",
    features: ["Meta, TikTok and Google", "Ad spend above $60k per month", "20+ new ad creatives per month", "Landing page builds and CRO tests", "Dedicated senior strategist", "Bi-weekly strategy calls"],
  },
];

export const EV_ADDONS = [
  { name: "UGC creative pack", price: "From $1,200", text: "8 creator-style videos, scripted and edited for paid social." },
  { name: "Landing page build", price: "From $1,800", text: "A conversion-focused landing page on your Shopify store." },
  { name: "Tracking setup", price: "$650 one-time", text: "Pixel, Conversions API, GA4 and UTM setup, documented." },
];

export type EvFaq = { q: string; a: string };

export const EV_FAQ_GROUPS: Array<{ title: string; items: EvFaq[] }> = [
  {
    title: "Getting started",
    items: [
      { q: "Who do you work with?", a: "E-commerce and direct-to-consumer brands that sell physical products online, mostly on Shopify, from brands spending a few thousand dollars a month on ads to stores running several channels." },
      { q: "What happens on the free growth audit?", a: "A 30-minute video call with a strategist. We look at your store, your numbers and, if you share access, your ad accounts. You get three specific recommendations, with no obligation to work with us." },
      { q: "How fast can you start?", a: "Most onboardings take about 7 days after the proposal is signed: access to accounts, a tracking check, targets agreed with you and the first tests planned." },
      { q: "Which platforms do you manage?", a: "Meta (Facebook and Instagram), TikTok and Google (Search, Shopping, Performance Max and YouTube). We also produce ad creative and work on landing pages and conversion rate." },
    ],
  },
  {
    title: "Pricing & billing",
    items: [
      { q: "How much does it cost?", a: "Plans start at $1,490 per month for one channel. Growth is $2,990 per month and Scale starts at $5,500 per month. Exact pricing is confirmed in a written proposal before any payment." },
      { q: "Is ad spend included in your fee?", a: "No. Your advertising budget is paid by you directly to Meta, TikTok or Google with your own payment method. Evermont Commerce LLC only invoices its management fee." },
      { q: "How do you bill?", a: "Management fees are billed monthly in advance in US dollars, by card or bank transfer, on an invoice issued by Evermont Commerce LLC. The charge appears on your statement under the Evermont name." },
      { q: "Is there a contract or minimum term?", a: "No minimum term. Plans run month to month and can be cancelled with 30 days' written notice. See our Refund & Cancellation Policy for the details." },
      { q: "Do you offer refunds?", a: "Fees cover work already scheduled for the month, so a month that has started is not refunded. If you are charged in error or we fail to deliver what your proposal lists, contact us within 30 days and we will refund it." },
    ],
  },
  {
    title: "Working together",
    items: [
      { q: "Who owns the ad accounts and creatives?", a: "You do. Campaigns run in ad accounts owned by your business, and creatives you pay for belong to you. If we stop working together, everything stays with you." },
      { q: "Do you guarantee results?", a: "No. Nobody can honestly guarantee advertising results, since platforms, markets and products change. We guarantee the work: structured testing, daily monitoring and clear reporting." },
      { q: "How do we communicate?", a: "You get a dedicated strategist, a shared email or Slack channel, a written report every week and a review call every month. We reply within one business day." },
      { q: "Do you work with any product?", a: "We only promote products that are legal and comply with each platform's advertising policies. We do not work with weapons, drugs, adult content, gambling, get-rich-quick offers or misleading health claims." },
    ],
  },
  {
    title: "Company & privacy",
    items: [
      { q: "Who is behind Evermont Growth?", a: "Evermont Growth is the trade name of Evermont Commerce LLC, a limited liability company organized in West Virginia, United States, with its business address at 110 Main St, Beckley, WV 25801." },
      { q: "How do you handle our data?", a: "We access your accounts only to perform the services, never sell personal information and remove our access when the engagement ends. Our Privacy Policy explains everything in detail." },
      { q: "Are you affiliated with Meta, TikTok or Google?", a: "No. Evermont Growth is an independent agency. Platform names and logos are trademarks of their owners and are shown only to describe the platforms we manage." },
    ],
  },
];

export const EV_HOME_FAQ = [EV_FAQ_GROUPS[0].items[1], EV_FAQ_GROUPS[1].items[1], EV_FAQ_GROUPS[1].items[3], EV_FAQ_GROUPS[2].items[0], EV_FAQ_GROUPS[2].items[1]];
