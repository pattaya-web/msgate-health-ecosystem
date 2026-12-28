import { listEcomSites, createPortfolio } from "@/lib/ecom-sites/store";
import { enqueueImages } from "@/lib/ecom-sites/image-queue";
import { companyFields, companyKey, summary, plan, niches, matching, type Company, type Row } from "@/lib/ecom-sites/portfolio";
import { sessionFromRequest } from "@/lib/auth/request";
import { listNiches } from "@/lib/ecom-sites/reference-library";
import { readReferenceSite, normalizeDomain } from "@/lib/ecom-sites/reference";

export const maxDuration=300;
export const dynamic="force-dynamic";
const denied=()=>Response.json({error:"Accès non autorisé"},{status:403});
function allowed(req:Request){return ["admin","operator","associate"].includes(sessionFromRequest(req)?.role || "");}

export async function GET(req:Request){
  if(!allowed(req))return denied();
  const all=await listEcomSites();
  const companies=new Map<string,{company:Company;sites:ReturnType<typeof summary>[]}>();
  for(const s of all){
    const key=companyKey(s.legalName);
    if(!key)continue;
    if(!companies.has(key))companies.set(key,{company:Object.fromEntries(companyFields.map(k=>[k,s[k]||""])) as Company,sites:[]});
    companies.get(key)!.sites.push(summary(s));
  }
  return Response.json({companies:[...companies.values()]},{headers:{"Cache-Control":"no-store"}});
}

export async function POST(req:Request){
  if(!allowed(req))return denied();
  try{
    const body=await req.json();
    const company=Object.fromEntries(companyFields.map(k=>[k,String(body.company?.[k]||"").trim().slice(0,200)])) as Company;
    if(!company.legalName || !company.supportPhone || !company.supportHours || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(company.supportEmail))
      throw Error("Vérifie la raison sociale, le téléphone, les horaires et l’email du support.");
    const all=await listEcomSites();
    const current=all.filter(s=>companyKey(s.legalName)===companyKey(company.legalName)).map(summary);
    const rows:Row[]=plan(company.legalName,current,Math.floor(Math.random()*12));
    if(!rows.length)throw Error("La société a déjà 12 boutiques.");
    if(rows.length!==body.expected)throw Error("Cette société existe déjà ou le nombre de places a changé. Recharge le générateur.");
    const sources=await listNiches();
    const pending=rows.slice();
    await Promise.all(Array.from({length:3},async()=>{
      for(let row=pending.shift();row;row=pending.shift()){
        const n=niches.find(n=>n.id===row!.niche)!;
        const group=sources.find(g=>[n.label,n.en,n.fallback].some(name=>name && name.toLowerCase()===g.name.trim().toLowerCase()));
        const url=group?.links[0]?.url;
        if(!url || !normalizeDomain(url))continue;
        let timer:ReturnType<typeof setTimeout>|undefined;
        try{
          const read=await Promise.race([readReferenceSite(url),new Promise<null>(r=>{timer=setTimeout(()=>r(null),15000);})]);
          if(!read)continue;
          const products=matching(n,read.products);
          if(products.length>=4){
            row.source=read.domain;
            row.products=products;
          }
        }catch{/* Le brouillon garde sa sélection à valider si la source ne répond pas. */}
        finally{clearTimeout(timer);}
      }
    }));
    const created=await createPortfolio(company,rows);
    const issues:string[]=[];
    for(const site of created){
      if(!site.portfolioSample && site.products.length && body.photos===true){
        try{await enqueueImages(site.id);}catch{issues.push(site.brandName);}
      }
    }
    return Response.json({sites:created.map(summary),issues});
  }catch(e){return Response.json({error:e instanceof Error?e.message:"Création impossible"},{status:409});}
}
