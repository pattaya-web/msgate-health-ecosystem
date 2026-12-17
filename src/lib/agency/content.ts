/**
 * Le contenu des sites d'agence (anglais, marché US). Pas de chiffres de
 * résultats inventés : on décrit le travail, pas des performances.
 */
export type Service = {
  id: string;
  title: string;
  short: string;
  long: string;
  logo?: string;
  icon: "meta" | "tiktok" | "google" | "spend" | "scale" | "creative";
  image: string;
  deliverables: string[];
};

export const SERVICES: Service[] = [
  {
    id: "meta-ads",
    title: "Meta Ads",
    short: "Facebook and Instagram campaigns built around creative testing and clean account structure.",
    long: "We plan, build and manage your Facebook and Instagram advertising end to end: account structure, audiences, creative testing frameworks, budget pacing and daily optimization. Every decision is tied back to your margins, not to vanity metrics.",
    logo: "meta",
    icon: "meta",
    image: "strategy",
    deliverables: ["Account & pixel / Conversions API audit", "Campaign architecture (testing → scaling)", "Weekly creative testing roadmap", "Daily budget pacing and optimization", "Weekly performance report"],
  },
  {
    id: "tiktok-ads",
    title: "TikTok Ads",
    short: "Native, thumb-stopping creative and Spark Ads that turn attention into orders.",
    long: "TikTok rewards content that feels native. We combine creator-style videos, Spark Ads and structured testing to find the hooks and angles that convert, then scale what works while keeping costs under control.",
    logo: "tiktok",
    icon: "tiktok",
    image: "creator",
    deliverables: ["TikTok Ads Manager & Shop setup review", "Hook and angle testing", "Spark Ads and creator content coordination", "Audience and bidding strategy", "Weekly learnings report"],
  },
  {
    id: "google-ads",
    title: "Google Ads",
    short: "Search, Shopping and Performance Max campaigns that capture high-intent demand.",
    long: "We capture the demand your social ads create. From feed optimization to Search, Shopping and Performance Max, we structure Google Ads so every dollar goes to buyers who are already looking for what you sell.",
    logo: "googleads",
    icon: "google",
    image: "call",
    deliverables: ["Merchant Center & product feed optimization", "Search and Shopping campaigns", "Performance Max with clean asset groups", "Brand vs. non-brand budget split", "Conversion tracking validation"],
  },
  {
    id: "ad-spend-management",
    title: "Ad Spend Management",
    short: "Disciplined budget allocation across channels, with clear rules for when to cut and when to scale.",
    long: "Your budget stays in your own ad accounts and is billed directly by the platforms. We manage how it is spent: allocation across channels, pacing, scaling rules and stop-loss thresholds, with full visibility for your team at all times.",
    icon: "spend",
    image: "team",
    deliverables: ["Cross-channel budget allocation", "Daily pacing and spend alerts", "Scaling and stop-loss rules", "Monthly forecast vs. actual", "Full transparency: you own every account"],
  },
  {
    id: "ecommerce-scaling",
    title: "E-commerce Scaling",
    short: "From landing page to checkout, we remove the friction that caps your growth.",
    long: "Ads are only half the equation. We review your offer, landing pages, product pages and post-purchase flow to raise conversion rate and order value, so your store can absorb more traffic profitably.",
    logo: "shopify",
    icon: "scale",
    image: "ecommerce",
    deliverables: ["Conversion rate audit (CRO)", "Landing page and offer recommendations", "Bundles and average order value strategy", "Analytics and attribution setup", "Quarterly growth plan"],
  },
  {
    id: "creative-studio",
    title: "Creative & UGC",
    short: "Static, video and UGC-style ads produced for performance, not for awards.",
    long: "Creative is the biggest lever in paid social. We write briefs and scripts, coordinate creators and produce static and video ads in the formats each platform rewards, then feed the winners back into your testing pipeline.",
    icon: "creative",
    image: "creator",
    deliverables: ["Monthly creative briefs and scripts", "UGC creator coordination", "Static and motion ad production", "Platform-native formats (9:16, 4:5, 1:1)", "Creative performance analysis"],
  },
];

export const PROCESS = [
  { title: "Audit", text: "We review your ad accounts, tracking, store and numbers to find what is holding growth back." },
  { title: "Strategy", text: "A clear 90-day plan: channels, budgets, creative angles and the metrics that matter for your margins." },
  { title: "Launch & test", text: "We build campaigns, launch structured creative tests and report what we learn every week." },
  { title: "Scale", text: "We put more budget behind what works, cut what doesn't and expand to new channels when you're ready." },
];

export const PILLARS = [
  { title: "You own everything", text: "Ad accounts, pixels, data and creatives stay in your name. No lock-in, ever." },
  { title: "Radical transparency", text: "Weekly reports in plain English and live access to every campaign we run." },
  { title: "Creative-led testing", text: "We test angles and hooks systematically instead of guessing what will work." },
  { title: "A dedicated strategist", text: "One senior point of contact who knows your brand, your margins and your goals." },
];

export const FAQS: Array<{ q: string; a: string }> = [
  { q: "What kind of brands do you work with?", a: "We work with e-commerce and direct-to-consumer brands selling physical products online, from brands spending their first few thousand dollars a month on ads to established stores ready to scale across several channels." },
  { q: "Which platforms do you manage?", a: "Meta (Facebook and Instagram), TikTok and Google (Search, Shopping, Performance Max and YouTube). We also support creative production and conversion rate optimization for your store." },
  { q: "Who owns the ad accounts and the data?", a: "You do. Campaigns run in ad accounts that belong to your business, and we are given partner access. If we ever stop working together, everything stays with you." },
  { q: "How is ad spend paid?", a: "Your advertising budget is paid directly by you to the ad platforms (Meta, TikTok, Google) through your own payment method. Our management fee is billed separately by Oakmont Commerce LLC." },
  { q: "How much does it cost?", a: "Our fee is a fixed monthly management fee based on the scope of work and the channels involved. We share a written proposal with exact pricing after the strategy call, before any commitment." },
  { q: "Is there a long-term contract?", a: "No. Engagements run month to month with a 30-day notice period. We earn the right to keep working with you every month." },
  { q: "How fast will we see results?", a: "The first two to four weeks are about testing and learning. Every account is different, so we never promise specific results, but you will get clear weekly reporting on what is working and what we are changing." },
  { q: "Do you produce the ad creatives?", a: "Yes. We write briefs and scripts, coordinate UGC creators and produce static and video ads. You can also provide your own content, and we will adapt it for each platform." },
  { q: "How do we communicate?", a: "You get a dedicated strategist, a shared channel for day-to-day questions, a weekly report and a monthly review call. We answer emails within one business day." },
  { q: "Where are you based?", a: "Oakmont Digital is operated by Oakmont Commerce LLC, a company registered in Oregon, United States. We work remotely with brands across the US." },
];
