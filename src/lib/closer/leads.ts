import type { CloserLead } from "@/lib/closer/store";

/**
 * Les leads que le closer doit appeler (tâches du jour).
 *
 * Consigne de Mady (22/11/2026) : on appelle les leads qualifiés (et ceux
 * « à vérifier »), et les non qualifiés SEULEMENT s'ils ont répondu
 * 550–599 au score de crédit. Le but de l'appel : expliquer le programme,
 * filtrer, et poser un deuxième rendez-vous (le call de closing).
 */

/** Le nom d'hôte des réservations d'IBOState : les leads vont au closer qui porte ce nom. */
export const IBOSTATE_HOST = "Kelly";

export type LeadCallStatus = "todo" | "called" | "no-answer" | "booked" | "not-interested" | "not-eligible";

export const LEAD_STATUS_LABEL: Record<LeadCallStatus, string> = {
  todo: "À appeler",
  called: "Appelé",
  "no-answer": "Pas de réponse",
  booked: "RDV posé",
  "not-interested": "Pas intéressé",
  "not-eligible": "Non éligible",
};

/** Un lead sans réponse est relancé jusqu'à 3 essais, un par jour. */
export const MAX_ATTEMPTS = 3;

export type LeadReason = "qualified" | "review" | "credit-550";

export const REASON_LABEL: Record<LeadReason, string> = {
  qualified: "Qualifié",
  review: "À vérifier",
  "credit-550": "Crédit 550–599",
};

export function creditOf(lead: CloserLead) {
  return lead.answers.find((answer) => answer.label === "Score de crédit")?.value ?? "";
}

/**
 * Pourquoi ce lead est à appeler ; null = on ne l'appelle pas.
 * Depuis le 04/12/2026 (consigne de Mady) : seulement les leads qualifiés.
 * Les « à vérifier » et les 550–599 restent dans le CRM sans être à appeler ;
 * pour les remettre, rétablir les deux lignes en commentaire.
 */
export function leadReason(lead: CloserLead): LeadReason | null {
  if (lead.eligibility === "qualified") return "qualified";
  // if (lead.eligibility === "review") return "review";
  // return creditOf(lead).replace(/[–—]/g, "-").replace(/\s+/g, "") === "550-599" ? "credit-550" : null;
  return null;
}

/* Les États US par leur abréviation. */
const STATE_NAMES: Record<string, string> = {
  AL: "alabama", AK: "alaska", AZ: "arizona", AR: "arkansas", CA: "california", CO: "colorado", CT: "connecticut", DE: "delaware",
  DC: "district of columbia", FL: "florida", GA: "georgia", HI: "hawaii", ID: "idaho", IL: "illinois", IN: "indiana", IA: "iowa",
  KS: "kansas", KY: "kentucky", LA: "louisiana", ME: "maine", MD: "maryland", MA: "massachusetts", MI: "michigan", MN: "minnesota",
  MS: "mississippi", MO: "missouri", MT: "montana", NE: "nebraska", NV: "nevada", NH: "new hampshire", NJ: "new jersey",
  NM: "new mexico", NY: "new york", NC: "north carolina", ND: "north dakota", OH: "ohio", OK: "oklahoma", OR: "oregon",
  PA: "pennsylvania", PR: "puerto rico", RI: "rhode island", SC: "south carolina", SD: "south dakota", TN: "tennessee",
  TX: "texas", UT: "utah", VT: "vermont", VA: "virginia", WA: "washington", WV: "west virginia", WI: "wisconsin", WY: "wyoming",
};

/** Les États américains, par ordre alphabétique : [nom affiché, fuseau]. */
export function usStates(): Array<[string, string]> {
  return Object.values(STATE_NAMES)
    .map((name): [string, string] => [name.replace(/\b[a-z]/g, (c) => c.toUpperCase()), STATE_TZ[name]])
    .sort((a, b) => a[0].localeCompare(b[0]));
}

/* Fuseau principal de chaque État US (abréviation ou nom complet), comme sur IBOState. */
const STATE_TZ: Record<string, string> = (() => {
  const zones: Record<string, string> = {
    "America/New_York": "CT DE DC FL GA IN KY ME MD MA MI NH NJ NY NC OH PA RI SC VT VA WV",
    "America/Chicago": "AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI",
    "America/Denver": "CO MT NM UT WY ID",
    "America/Phoenix": "AZ",
    "America/Los_Angeles": "CA NV OR WA",
    "America/Anchorage": "AK",
    "Pacific/Honolulu": "HI",
    "America/Puerto_Rico": "PR",
  };
  const names = STATE_NAMES;
  const map: Record<string, string> = {};
  for (const [tz, list] of Object.entries(zones)) {
    for (const ab of list.split(" ")) {
      map[ab.toLowerCase()] = tz;
      if (names[ab]) map[names[ab]] = tz;
    }
  }
  return map;
})();

/**
 * Villes des États à cheval sur deux fuseaux, qui ne suivent pas le fuseau
 * principal de leur État (Knoxville est à l'heure de l'Est, pas du Centre ;
 * El Paso à celle des Montagnes…). Clé : fuseau de l'État → villes.
 */
const CITY_TZ: Record<string, Record<string, string>> = (() => {
  const list: Array<[string, string, string]> = [
    ["tennessee", "America/New_York", "knoxville, chattanooga, johnson city, kingsport, bristol, oak ridge, maryville, morristown, cleveland, athens, rockwood, sevierville, gatlinburg, pigeon forge, greeneville, elizabethton, harriman, kingston, lenoir city, dandridge, newport, jefferson city, alcoa, loudon, sweetwater, dayton, collegedale, east ridge, red bank, signal mountain, ooltewah, soddy daisy, hixson, farragut, powell, clinton, lafollette, jacksboro, tazewell, sneedville, rogersville, erwin, mountain city, madisonville, tellico plains, etowah"],
    ["texas", "America/Denver", "el paso, socorro, horizon city, anthony, canutillo, fabens, san elizario, clint, vinton, van horn, sierra blanca, dell city"],
    ["florida", "America/Chicago", "pensacola, panama city, panama city beach, fort walton beach, destin, crestview, niceville, navarre, milton, gulf breeze, defuniak springs, marianna, chipley, bonifay, lynn haven, callaway, mary esther, santa rosa beach, miramar beach, pace, cantonment, freeport"],
    ["kentucky", "America/Chicago", "bowling green, paducah, owensboro, hopkinsville, madisonville, henderson, murray, mayfield, glasgow, russellville, franklin, princeton, fort campbell, oak grove, benton, central city, greenville, morganfield"],
    ["indiana", "America/Chicago", "gary, hammond, east chicago, merrillville, valparaiso, michigan city, la porte, laporte, portage, crown point, schererville, munster, highland, hobart, chesterton, dyer, st john, cedar lake, lowell, evansville, newburgh, mount vernon, boonville, tell city"],
    ["michigan", "America/Chicago", "iron mountain, menominee, ironwood, iron river, kingsford, norway"],
    ["idaho", "America/Los_Angeles", "coeur d alene, moscow, lewiston, post falls, sandpoint, hayden, rathdrum, bonners ferry, grangeville, orofino, kellogg"],
    ["oregon", "America/Denver", "ontario, nyssa, vale"],
    ["nebraska", "America/Denver", "scottsbluff, gering, sidney, alliance, chadron, kimball, ogallala"],
    ["kansas", "America/Denver", "goodland, tribune, sharon springs, syracuse"],
    ["north dakota", "America/Denver", "dickinson, bowman, beach, hettinger"],
    ["south dakota", "America/Denver", "rapid city, spearfish, sturgis, belle fourche, box elder, hot springs, custer, lead, deadwood"],
  ];
  const map: Record<string, Record<string, string>> = {};
  for (const [state, tz, cities] of list) {
    const bucket = (map[state] = map[state] ?? {});
    for (const name of cities.split(",")) bucket[name.trim()] = tz;
  }
  return map;
})();

const ABBR_TO_NAME: Record<string, string> = {
  tn: "tennessee", tx: "texas", fl: "florida", ky: "kentucky", in: "indiana", mi: "michigan", id: "idaho", or: "oregon",
  ne: "nebraska", ks: "kansas", nd: "north dakota", sd: "south dakota",
};

const clean = (text: string) => text.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();

/** Le fuseau du lead d'après sa ville et son État (« Austin, Texas » → America/Chicago, « Knoxville, TN » → America/New_York). */
export function leadTz(lead: Pick<CloserLead, "place">) {
  return placeTz(lead.place) ?? "America/New_York";
}

/** Le fuseau d'un lieu « Ville, État », ou null si l'État est inconnu. */
export function placeTz(place: string) {
  const parts = place.split(",");
  const stateKey = clean(parts.pop() ?? "");
  const stateTz = STATE_TZ[stateKey];
  if (!stateTz) return null;
  const city = clean(parts.join(" "));
  const exceptions = CITY_TZ[ABBR_TO_NAME[stateKey] ?? stateKey];
  if (city && exceptions) {
    const match = Object.keys(exceptions).find((name) => city === name);
    if (match) return exceptions[match];
  }
  return stateTz;
}

/** Le fuseau US dit en clair : « Est (ET) », « Centre (CT) »… ; les autres par leur ville. */
export const US_ZONE_LABEL: Record<string, string> = {
  "America/New_York": "Est (ET)",
  "America/Detroit": "Est (ET)",
  "America/Indiana/Indianapolis": "Est (ET)",
  "America/Kentucky/Louisville": "Est (ET)",
  "America/Chicago": "Centre (CT)",
  "America/Denver": "Montagnes (MT)",
  "America/Boise": "Montagnes (MT)",
  "America/Phoenix": "Arizona (MST)",
  "America/Los_Angeles": "Pacifique (PT)",
  "America/Anchorage": "Alaska (AKT)",
  "Pacific/Honolulu": "Hawaï (HST)",
  "America/Puerto_Rico": "Porto Rico (AST)",
};

export function zoneLabel(tz: string) {
  return US_ZONE_LABEL[tz] ?? tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
}

/**
 * Le message à envoyer quand le lead ne répond pas (WhatsApp, sinon SMS),
 * au prénom du lead (texte de Mady, 23/11/2026).
 */
/** Le premier message à envoyer dès qu'un nouveau lead arrive (texte de Mady, 09/12/2026). */
export function firstMessageText(name: string) {
  const first = name.trim().split(/\s+/)[0];
  return [
    `Hi${first ? ` ${first}` : ""}, this is Kelly from the Admissions Team!`,
    "",
    "You recently filled out a form for our program offering the opportunity to earn $1,000–$2,000 per month in passive income, depending on eligibility.",
    "",
    "We have limited spots available and are offering a $20 payment to confirm your attendance at an introductory call to explain the program.",
    "",
    "When would you be available for a quick call?",
  ].join("\n");
}

export function followUpText(name: string) {
  const first = name.trim().split(/\s+/)[0];
  return [
    `Hi${first ? ` ${first}` : ""}, this is Kelly Miguez, Admissions Manager at IBO State.`,
    "",
    "You recently requested information about our program. As a reminder, eligible participants can earn between $1,000 and $2,000 per month in passive income, subject to meeting our eligibility requirements.",
    "",
    "Please give me a call back or reply to this message so I can share more details about the program and explain how it works!",
  ].join("\n");
}

/** Le lien /book/ d'IBOState pré-rempli : le lead choisit son créneau, le call arrive tout seul dans l'agenda. */
export function bookingLink(lead: Pick<CloserLead, "name" | "phone" | "place">) {
  const query = new URLSearchParams();
  if (lead.name) query.set("name", lead.name);
  if (lead.phone) query.set("phone", lead.phone);
  query.set("tz", leadTz(lead));
  return `https://www.ibostate.com/book/?${query.toString()}`;
}
