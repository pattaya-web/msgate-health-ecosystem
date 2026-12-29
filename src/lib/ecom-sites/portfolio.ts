import { LOOKS, presentation, type LookId } from "./looks";
import { editions } from "./editions";
import { PRICE_POINTS, snapPrice, SUBSCRIPTION_WORDS, type EcomProduct, type EcomSite } from "./types";

export const niches = [
  {"id":"cat","label":"Chat","en":"Cat supplies","title":"Room to climb, scratch and play","pattern":"cat|kitten|feline|scratcher|catnip|litter","refs":[["Chewy · jouet pour chat","https://www.chewy.com/frisco-holiday-teaser-wand-cat-toy/dp/1673462","$9.99"]],"products":["Catnip Mouse","Feather Wand","Cat Scratching Pad","Cat Play Tunnel","Cat Window Perch","Cat Cave Bed"],"prices":[2,3,4,5,6,7],"fallback":"Cat Supplies"},
  {"id":"dog","label":"Chien","en":"Dog supplies","title":"From the front door to the dog park","pattern":"dog|puppy|canine|leash|pooch","refs":[["Outward Hound · balle","https://outwardhound.com/orbee-tuff-squeak-ball-dog-toy/","$14.99"]],"products":["Dog Training Clicker","Dog Toy Ball","Dog Travel Bowl","Dog Leash","Dog Walking Harness","Dog Travel Bed"],"prices":[1,3,3,4,6,8],"fallback":"Dog & Pet Supplies"},
  {"id":"beauty","label":"Beauté","en":"Makeup","title":"A little color for every day","pattern":"lip|makeup|gloss|blush|mascara|eyeliner|foundation","refs":[["Ulta · gloss","https://www.ulta.com/shop/makeup/all?color=clear&form=gloss&page=2&sort=price_desc","$9.99"]],"products":["Lip Brush","Lip Gloss","Makeup Sponge Set","Blush Palette","Makeup Brush Set","Makeup Organizer"],"prices":[0,2,3,4,5,6],"fallback":""},
  {"id":"travel","label":"Voyage","en":"Travel accessories","title":"Pack for the way you travel","pattern":"travel|luggage|backpack|carry.on|packing|passport|suitcase","refs":[["Target · rangement","https://www.target.com/s/hanging%2Bpacking%2Bcube","$19.99"],["Target · sac de voyage","https://www.target.com/p/-/A-1006184824","$59.99"]],"products":["Luggage Tag","Passport Holder","Travel Pouch","Packing Cubes","Travel Duffel","Travel Backpack"],"prices":[1,2,3,4,8,9],"fallback":"Travel Accessories"},
  {"id":"peptide","label":"Collagène & peptides","en":"Peptide & collagen skincare","title":"A closer look at your skincare routine","pattern":"peptide|collagen","refs":[["Ulta · sérum aux peptides","https://www.ulta.com/p/blue-honey-peptide-serum-mkt77010973?sku=77017078","$29.99"]],"products":["Peptide Sheet Mask","Collagen Gel Mask","Peptide Lip Gel","Peptide Serum","Collagen Face Cream","Peptide Eye Cream"],"prices":[1,2,3,6,7,8],"fallback":""},
  {"id":"hair","label":"Coiffure","en":"Hair accessories","title":"From first brush to final touch","pattern":"hair|detangler|brush|comb|scrunchie|curling","refs":[["Wet Brush · brosse","https://wetbrush.com/collections/the-original-detangler/products/pink-tie-affair-original-detangler-hot-pink","$9.99"]],"products":["Hair Clips","Detangling Comb","Detangler Brush","Curling Rod Set","Hair Styling Brush","Hair Dryer Diffuser"],"prices":[0,1,2,3,5,6],"fallback":""},
  {"id":"camp","label":"Camping & forêt","en":"Camping equipment","title":"Set up camp before sundown","pattern":"camp|tent|lantern|hiking|sleeping bag|outdoor|headlamp","refs":[["Coleman · éclairage","https://www.coleman.com/camp-sports/lighting/","$24.99"],["Target · tentes","https://www.target.com/s/2%2Bperson%2Bcar%2Bcamping%2Btents","$69.99"]],"products":["Tent Peg Set","Camping Rope","Camping Mug","Camping Lantern","Camping Chair","Two-Person Tent"],"prices":[1,2,3,5,7,10],"fallback":""},
  {"id":"office","label":"Bureautique","en":"Office supplies","title":"A desk that works for you","pattern":"office|desk|notebook|paper|stapler|calendar|planner|pen|binder|pencil","refs":[["Staples · agendas","https://www.staples.com/Pocket-Wallet-Calendars/cat_CL166389/rke5o","$7.99"]],"products":["Ballpoint Pen","Pocket Calendar","Desk Pad","Desk Organizer","Desk Lamp","Desk Monitor Stand"],"prices":[0,1,2,3,5,7],"fallback":""},
  {"id":"mirror","label":"Miroirs","en":"Mirrors","title":"Find the right light and reflection","pattern":"mirror|vanity","refs":[["Target · miroirs éclairés","https://www.target.com/c/makeup-mirrors-tools-brushes-beauty/lighted/-/N-n7gq7Z5x6v1","$39.99"]],"products":["Pocket Mirror","Compact Mirror","Travel Mirror","Vanity Mirror","Lighted Mirror","Wall Mirror"],"prices":[1,2,3,5,7,9],"fallback":""},
  {"id":"kitchen","label":"Cuisine","en":"Kitchen accessories","title":"The tools behind your daily rituals","pattern":"kitchen|coffee|cold brew|spatula|bowl|baking|cook|knife|utensil","refs":[["OXO · filtre à café","https://www.oxo.com/oxo-gg-cold-brew-coffee-maker-filter-rp.html","$2.99"]],"products":["Coffee Filter","Kitchen Spatula","Kitchen Tongs","Baking Mat","Mixing Bowl Set","Cold Brew Coffee Maker"],"prices":[0,1,2,3,5,7],"fallback":"Kitchen Accessories"},
  {"id":"fitness","label":"Yoga & fitness","en":"Yoga & fitness","title":"Make room for movement","pattern":"yoga|fitness|exercise|pilates|workout|dumbbell|resistance","refs":[["Target · tapis de yoga","https://www.target.com/p/-/A-91284120","$49.99"]],"products":["Yoga Strap","Yoga Block","Resistance Bands","Fitness Towel","Yoga Mat","Exercise Balance Board"],"prices":[1,2,3,4,8,9],"fallback":"Fitness & Wellness"},
  {"id":"garden","label":"Jardin","en":"Garden tools","title":"For the next growing season","pattern":"garden|plant|pruner|trowel|watering|potting","refs":[["Home Depot · jardinage","https://www.homedepot.com/b/Outdoors-Garden-Center-Garden-Tools/OASIS-FORAGE-PRODUCTS/N-5yc1vZbx6xZyht","$19.99"]],"products":["Plant Markers","Garden Gloves","Garden Trowel","Garden Pruners","Watering Can","Garden Tool Set"],"prices":[0,2,3,4,5,6],"fallback":""}
];
export type Niche = typeof niches[number];
export const companyFields = ["legalName","stateOfIncorporation","addressLine","city","region","postalCode","supportPhone","supportEmail","supportHours"] as const;
export type Company = Pick<EcomSite, typeof companyFields[number]>;
export type Existing = { id:string; brandName:string; domain:string; niche:string; look?:LookId; count:number; sample?:boolean;status?:string };
export type Row = { niche:string; brandName:string; look:LookId; source:string; products:ProductInput[] };
export type ProductInput = { name:string; price:number; imageUrl?:string; url?:string; sku?:string; description?:string };
export const companyKey = (name:string)=>name.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]/gu,"");
export function summary(s:EcomSite):Existing {
  return {id:s.id,brandName:s.brandName,domain:s.domain,niche:s.portfolioNiche || "", look:presentation(s).look?.id,count:s.products.length,sample:s.portfolioSample,status:s.status};
}
/** Préfixe éditable déduit du nom réel de la société. */
export function companyPrefix(name:string){
  const base=name.replace(/[.,]/g,"").trim().replace(/\s+(?:LLC|INC|LTD|CORP|LIMITED LIABILITY COMPANY)$/i,"").trim();
  const short=base.replace(/\s+(?:ECOM SCALE|COMMERCE(?: GROUP)?|HOLDINGS?|MARKETING|GROUP)$/i,"").trim()||base;
  return short.normalize("NFD").replace(/\p{M}/gu,"").replace(/[^a-z0-9 &'-]/gi,"").replace(/\s+/g," ").trim().split(" ").map(w=>/^[A-Z]{4,}$/.test(w)?w[0]+w.slice(1).toLowerCase():w).join(" ").slice(0,29).trim();
}

export function plan(company:string,existing:Existing[],offset=0):Row[] {
  const available=LOOKS.filter(l=>!existing.some(s=>s.look===l.id));
  const picks=niches.filter(n=>!existing.some(s=>s.niche===n.id)).slice(0,Math.max(0,12-existing.length));
  const prefix=companyPrefix(company);
  const suffixes=["Whiskers","Paws","Beauty","Voyage","Skin","Hair","Outfitters","Desk","Mirrors","Kitchen","Motion","Garden"];
  return picks.map((n,i)=>({niche:n.id,brandName:prefix+" "+suffixes[niches.indexOf(n)],look:available[(i+offset)%available.length].id,source:"",products:[]}));
}
export function matching(n:Niche,items:ProductInput[]) {
  const used=new Set<string>();
  const pattern=new RegExp("\\b(?:"+n.pattern+")","i");
  return items.filter(p=>{
    if(!p || typeof p.name!=="string" || !pattern.test(p.name) || SUBSCRIPTION_WORDS.test(p.name) || !Number.isFinite(p.price) || p.price<=0 || !/^https:\/\//.test(p.imageUrl||""))return false;
    if(n.id==="peptide" && (!/serum|cream|moisturi|gel|mask|skincare|lotion/i.test(p.name)||/inject|vial|capsule|supplement|powder|research|needle/i.test(p.name)))return false;
    if(n.id==="beauty" && /peptide|collagen/i.test(p.name))return false;
    const key=p.name.trim().toLowerCase();
    if(used.has(key))return false;
    used.add(key);return true;
  }).slice(0,24);
}

export function buildDraft(company:Company,row:Row,slugify:(s:string)=>string):Partial<EcomSite> & {brandName:string} {
  const niche=niches.find(n=>n.id===row.niche)!;
  const look=LOOKS.find(l=>l.id===row.look)!;
  const [, ,primary,secondary,,composition]=editions[look.id];
  const brandName=row.brandName.trim();
  const found=matching(niche,row.products);
  const seed:ProductInput[]=niche.products.map((name,i)=>({name,price:PRICE_POINTS[niche.prices[i]]}));
  const products:EcomProduct[]=(found.length?found:seed).map((p,i)=>({
    handle:slugify(p.name)+"-"+(i+1),name:p.name.trim().slice(0,180),price:snapPrice(p.price),category:niche.id,
    description:(p.description||"").slice(0,4000),sku:p.sku?.slice(0,100),sourceUrl:p.url,sourceImageUrl:p.imageUrl,
    imageUrl:"",subtitle:"",compareAtPrice:null,usage:"",ingredients:"",dosage:"",bullets:[],badge:"",packagingTaskId:null,
  }));
  const names=products.slice(0,3).map(p=>p.name);
  return {...company,supportEmail:(company.supportEmail||"support@{shop}.com").replace("{shop}",slugify(brandName).replaceAll("-","")),brandName,designVersion:2,status:"draft",look:look.id,composition,themeId:look.theme,brandColors:{primary,secondary},
    portfolioNiche:niche.id,portfolioSample:!found.length,modelDomain:row.source,products,heroTitle:niche.title,tagline:niche.en,heroSubtitle:"",
    categories:[{id:niche.id,label:niche.en,blurb:""}],promoBar:"",
    aboutStory:{heading:"About "+brandName,paragraphs:[brandName+" focuses on "+niche.en.toLowerCase()+".",
      ...(names.length?["Explore the collection, including "+new Intl.ListFormat("en").format(names)+"."]:[])],points:[]},
    footer:{payments:["VISA","MASTERCARD"],paymentLogos:true,paymentsPending:true},
  };
}
