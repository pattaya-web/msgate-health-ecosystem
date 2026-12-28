import {sessionFromRequest} from "@/lib/auth/request";
import {createFromMaster,listEcomSites} from "@/lib/ecom-sites/store";
import {companyFields,companyKey,type Company} from "@/lib/ecom-sites/portfolio";
import {library} from "@/lib/ecom-sites/master-library";

export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const denied=()=>reply({error:"Bibliothèque réservée à l’administration."},403);
export async function GET(req:Request){
  if(sessionFromRequest(req)?.role!=="admin")return denied();
  try{
    const masters=await library();
    const sites=(await listEcomSites()).map(s=>({id:s.id,ref:s.masterRef,target:s.masterTarget||s.domain,legal:s.legalName,brand:s.brandName}));
    return reply({masters,sites});
  }catch{return reply({error:"Bibliothèque privée indisponible. Les autres modes restent accessibles."},503)}
}
export async function POST(req:Request){
  if(sessionFromRequest(req)?.role!=="admin")return denied();
  try{
    const body=await req.json();
    const list=await library(), m=list.find(x=>x.name===body.source);
    if(!m||body.confirm!==true||!Array.isArray(body.indices)||body.indices.length>m.rows.length)return reply({error:"Vérifie la sélection et confirme les informations."},400);
    const company=Object.fromEntries(companyFields.map(k=>[k,String(body.company?.[k]||"").trim().slice(0,200)])) as Company;
    const exact=body.exact===true;
    const prefix=String(body.prefix||"").trim();
    if(!exact&&list.some(g=>companyKey(g.prefix)===companyKey(prefix)||companyKey(g.name)===companyKey(company.legalName)))throw Error("Précise une nouvelle LLC et son propre préfixe, ou choisis la fiche de la société concernée.");
    const drafts=await createFromMaster(m,{company,exact,prefix},body.indices);
    return reply({created:drafts.length});
  }catch(e){return reply({error:e instanceof Error&&!/ENOENT|EACCES|EPERM/.test(e.message)?e.message:"Création interrompue. Vérifie la bibliothèque et la liste."},409)}
}
