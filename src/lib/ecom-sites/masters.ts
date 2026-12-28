import { editions } from "./editions";
import { LOOKS, type LookId } from "./looks";
import { companyKey, type Company } from "./portfolio";
import {defaultEcomSite, type EcomSiteInput} from "./types";

export type Brief={page:number;kind:"ECOM"|"NUTRA";brand:string;descriptor:string;domain:string;theme:string;products:string[];direction:string;prices:number[];amount:number;tel:string;support:string;redirect?:string;fulfillment:string};
export type Master={doc:number;name:string;prefix:string;address:string;phone:string;admin:string;rows:Brief[]};
export type Project={company:Company;prefix:string;exact:boolean};
export const masterPrices=[2.99,4.99,7.99,9.99,14.99,19.99,24.99,29.99,34.99,39.99,49.99,59.99,69.99,79.99];
export function masterAddress(m:Master){
  const [,addressLine,city,region,postalCode]=m.address.match(/^(.+),\s*([^,]+?),?\s+([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/)||[];
  return {addressLine:addressLine?.trim()||"",city:city?.trim()||"",region:region||"",postalCode:postalCode||""};
}
export function concerns(b:Brief){
  return [b.support!=="support@"+b.domain && b.redirect?"Le domaine du support diffère du domaine prévu. Vérifier la boîte.":"",
    !b.fulfillment.endsWith(".com")?"Vérifier le lien logistique transcrit dans le PDF.":""].filter(Boolean);
}
const colors:[RegExp,string,string][]=[
  [/lavender|purple|violet/i,"#553778","#f4efff"],[/orange|terracotta|rust/i,"#9f4118","#fff2e4"],
  [/sage|green|forest|botanical/i,"#24533a","#eef7ec"],[/navy|blue|ocean/i,"#1b436b","#eff6ff"],
  [/pink|rose|blush/i,"#943e59","#fff1f4"],[/teal|turquoise|aqua/i,"#0a605e","#e8fafa"],
  [/\bred\b|crimson/i,"#a22326","#fff1ed"],[/gold|amber|beige|wood|earth/i,"#775022","#fcf6ec"],
  [/black|charcoal|monochrome/i,"#25262a","#f2f2f3"]
];
const preference:[RegExp,LookId][]=[
  [/baby|child|kitten|kid|toy|craft|dog|cat\b/i,"playful"],[/garden|outdoor|plant|camping|bird/i,"organic"],
  [/candle|sleep|lifestyle|wellness/i,"soft"],[/jewel|beauty|fashion|hair/i,"luxe"],
  [/fitness|skate|sport|bike|car\b|cycling/i,"bold"],[/tech|gaming|streaming|security/i,"future"],
  [/sewing|home|yoga/i,"editorial"],[/kitchen|office|desk/i,"minimal"]
];
export function stylePlan(m:Master){
 const used=new Set<LookId>();
 return m.rows.map((b,i)=>{
   const preferred=preference.find(([rx])=>rx.test(b.theme))?.[1];
   const available=LOOKS.filter(l=>!used.has(l.id));
   const look=(available.find(l=>l.id===preferred)||available[0]||LOOKS[(i+3)%LOOKS.length]);
   used.add(look.id);
   const [label,,ink,bg,,variant]=editions[look.id];
   const color=colors.find(([rx])=>rx.test(b.direction));
   return {label,look:look.id,themeId:look.theme,composition:i>=12?(variant+67)%128:variant,
     brandColors:{primary:color?.[1]||ink,secondary:color?.[2]||bg}};
 });
}
export function proposed(m:Master,b:Brief,p:Project){
 if(p.exact)return {brand:b.brand,domain:b.domain,support:b.support,descriptor:b.descriptor};
 const suffix=b.brand.split(/\s+/).slice(b.brand.split(/\s+/)[0].toLowerCase()===m.prefix.replaceAll(" ","").toLowerCase()?1:m.prefix.split(" ").length).join(" ");
 const brand=(p.prefix.trim()+" "+suffix).trim(),domain=brand.toLowerCase().replace(/[^a-z0-9]/g,"")+".com";
 return {brand,domain,support:"support@"+domain,descriptor:b.descriptor===b.domain?domain:brand};
}
export function makeMaster(m:Master,p:Project,indices:number[],slugify:(v:string)=>string){
 const c=p.company;
 if(!companyKey(c.legalName)||!c.stateOfIncorporation||!c.addressLine||!c.city||!c.region||!c.postalCode||!c.supportHours||!/^1?\d{10}$/.test(c.supportPhone.replace(/\D/g,"")))throw Error("Complète la société, son État de constitution et le support.");
 if(p.exact && companyKey(c.legalName)!==companyKey(m.name))throw Error("Les coordonnées de référence ne correspondent pas à cette LLC.");
 if(!p.exact&&(!/^[a-z0-9][a-z0-9 &'-]{0,28}$/i.test(p.prefix.trim())||companyKey(p.prefix)===companyKey(m.prefix)))throw Error("Choisis un préfixe propre à ta marque.");
 if(!indices.length||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||!m.rows[i]))throw Error("Sélection invalide.");
 const styles=stylePlan(m);
 return indices.map(i=>{
   const b=m.rows[i],style=styles[i],v=proposed(m,b,p);
   if(b.amount!==14||b.products.length!==14||b.prices.join()!==masterPrices.join()||!b.products.every(s=>s.trim())||!b.direction||!b.theme||!b.fulfillment||!v.brand||!/^[a-z0-9-]{1,63}\.com$/i.test(v.domain))throw Error("Référence incomplète • "+b.brand);
   const niche=slugify(b.theme),products=b.products.map((name,j)=>({
     name,handle:slugify(name)+"-"+(j+1),price:b.prices[j],category:niche,description:"",subtitle:"",imageUrl:"",
     compareAtPrice:null,usage:"",ingredients:"",dosage:"",bullets:[],badge:"",packagingTaskId:null
   }));
   // No DNS, mailbox, processor, or supplier is provisioned by a master.
   const input:EcomSiteInput={...defaultEcomSite(),...c,brandName:v.brand,domain:"",masterTarget:v.domain,masterRef:b.domain,
     billingDescriptor:v.descriptor,supportEmail:v.support,portfolioNiche:niche,portfolioSample:true,status:"draft",
     look:style.look,themeId:style.themeId,composition:style.composition,brandColors:style.brandColors,designVersion:2,
     heroTitle:b.theme,tagline:b.theme,promoBar:"",products,categories:[{id:niche,label:b.theme,blurb:""}],
     aboutStory:{heading:"About "+v.brand,paragraphs:[v.brand+" focuses on "+b.theme.toLowerCase()+".","Explore "+new Intl.ListFormat("en").format(b.products.slice(0,3))+"."],points:[]},
     footer:{payments:["VISA","MASTERCARD"],paymentLogos:true,paymentsPending:true}};
   return input;
 });
}
