"use client";
import {useEffect,useState,type ReactNode} from "react";
import {ArrowRight, Check, FileUp, Loader2, Store} from "lucide-react";
import {companyFields,companyKey,niches,type Company,type Existing} from "@/lib/ecom-sites/portfolio";
import {editions} from "@/lib/ecom-sites/editions";
import {PRICE_POINTS} from "@/lib/ecom-sites/types";
import {MasterBuilder} from "./master-builder";
import {llcDoc} from "./express-builder";

type Group={company:Company;sites:Existing[]};
const initial:Company={legalName:"",stateOfIncorporation:"",addressLine:"",city:"",region:"",postalCode:"",supportEmail:"support@{shop}.com",supportPhone:"",supportHours:"9 AM – 6 PM, Mon–Fri (ET)"};
const labels:Record<keyof Company,string>={legalName:"Raison sociale",stateOfIncorporation:"État de création",addressLine:"Adresse",city:"Ville",region:"État",postalCode:"Code postal",supportPhone:"Téléphone du support",supportEmail:"Email automatique par boutique",supportHours:"Horaires du support"};
const input="mt-1 block w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
const endpoint="/api/ecom-sites/portfolio";
async function get(url:string,body?:unknown){
 const res=await fetch(url,{cache:"no-store",...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||"Opération impossible");
 return data;
}
export function PortfolioBuilder({children,initialSingle,onOpen,onRefresh}:{children:ReactNode;initialSingle:boolean;onOpen:(id:string)=>void;onRefresh:()=>Promise<void>}){
 const [mode,setMode]=useState(initialSingle?2:0);
 const [groups,setGroups]=useState<Group[]>([]);
 const [company,setCompany]=useState(initial);
 const [busy,setBusy]=useState(""),[error,setError]=useState(""),[note,setNote]=useState("");
 const [ready,setReady]=useState(false),[photos,setPhotos]=useState(true);
 const [manual,setManual]=useState(false);
 const group=groups.find(g=>companyKey(g.company.legalName)===companyKey(company.legalName));
 const current=group?.sites||[],left=Math.max(0,12-current.length);
 async function reload(){
   const data=await get(endpoint);setGroups(data.companies);setReady(true);
 }
 useEffect(()=>{
   let active=true;
   get(endpoint).then(data=>{if(active){setGroups(data.companies);setReady(true);}}).catch(e=>{if(active)setError(e.message);});
   return ()=>{active=false;};
 },[]);
 function choose(key:string){
   setCompany({...(groups.find(g=>companyKey(g.company.legalName)===key)?.company||initial),supportEmail:initial.supportEmail});
   setNote("");setError("");setManual(false);
 }
 async function read(files:File[]){
   if(!files.length)return;
   setBusy("Lecture des documents LLC…");setError("");setNote("");
   try{
     const docs=await Promise.all(files.map(llcDoc));
     const {entity}=await get("/api/ecom-sites/llc",{docs});
     const prior=groups.find(g=>companyKey(g.company.legalName)===companyKey(entity.legalName||""));
     const next={...(prior?.company||initial)};
     for(const k of companyFields)if(entity[k])next[k]=entity[k];
     next.supportEmail=company.supportEmail || initial.supportEmail;next.supportPhone=company.supportPhone || prior?.company.supportPhone || "";
     setCompany(next);
     setManual(!next.legalName);
     if(!next.legalName)setError("Nom introuvable. Vérifie les informations lues.");
   }catch(e){setError(e instanceof Error?e.message:"Document illisible.");setManual(true);}
   finally{setBusy("");}
 }
 async function create(){
   setBusy("Préparation des catalogues et des thèmes…");setError("");setNote("");
   try{
     const data=await get(endpoint,{company,expected:left,photos});
     const samples=data.sites.filter((s:Existing)=>s.sample).length;
     setNote(data.sites.length+" brouillon(s) créé(s). "+samples+" avec propositions à confirmer. "+(data.issues.length?"Photos à relancer pour "+data.issues.join(", "):photos && samples<data.sites.length?"Photos des catalogues importés en file.":""));
     await Promise.all([reload(),onRefresh()]);
   }catch(e){setError(e instanceof Error?e.message:"Vérifie la liste avant de réessayer.");await reload().catch(()=>{});}
   finally{setBusy("");}
 }
 function field(k:keyof Company){
   return <label key={k} className="block min-w-0 text-xs font-medium">{labels[k]}
   <input type={k==="supportPhone"?"tel":"text"} required={["legalName","supportEmail","supportPhone","supportHours"].includes(k)}
   className={input} placeholder={k==="supportPhone"?"+1 …":k==="supportEmail"?"support@…":""} value={company[k]} onChange={e=>setCompany({...company,[k]:e.target.value})}/></label>;
 }
 return <div className="min-w-0 space-y-4">
 <nav className="flex flex-wrap gap-2 text-sm">{["Création rapide · PDF","12 sites par société","Une seule boutique"].map((name,i)=><button type="button" key={name} disabled={!!busy} onClick={()=>setMode(i)} className={"rounded-xl px-4 py-2.5 font-semibold "+(mode===i?"bg-slate-900 text-white dark:bg-white dark:text-slate-900":"bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300")}>{name}</button>)}</nav>
 {mode===0?<MasterBuilder onOpen={onOpen} onRefresh={onRefresh}/>:mode===2?children:<form className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" onSubmit={e=>{e.preventDefault();if(!busy && left && ready)void create();}}>
 <fieldset disabled={!!busy} className="min-w-0 space-y-5 p-4 sm:p-6">
 <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Une société, 12 boutiques</h2><p className="mt-1 text-sm text-slate-500">Un dossier LLC et un numéro commun. Chaque boutique a son propre email.</p></div>
 <span className="rounded-full bg-teal-50 px-4 py-2 text-sm font-bold text-teal-800">{current.length} / 12</span></div>
 <select aria-label="Société" className={input} onChange={e=>choose(e.target.value)} value={group?companyKey(group.company.legalName):""}>
 <option value="">Nouvelle société</option>
 {groups.map(g=><option key={g.company.legalName} value={companyKey(g.company.legalName)}>{g.company.legalName} · {g.sites.length}/12</option>)}</select>
 {left>0 && <>
 {!group && <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-sky-400 bg-sky-50 px-4 py-6 text-center text-sky-900 dark:bg-sky-950 dark:text-sky-100">
 <FileUp size={26}/><b>{company.legalName||"Ajouter les documents LLC"}</b><span className="text-xs">PDF ou photos · plusieurs fichiers possibles</span>
 <input className="sr-only" type="file" multiple accept=".pdf,.txt,image/*" onChange={e=>{void read(Array.from(e.target.files||[]));e.target.value="";}}/></label>}
 <div className="grid gap-3 sm:grid-cols-2">{field("supportEmail")}{field("supportPhone")}</div>
 <p className="text-xs text-slate-500">Le nom du shop remplace <b>{"{shop}"}</b> dans l’adresse. Les boîtes mail et domaines ne sont pas créés ici.</p>
 <button type="button" className="text-left text-xs text-slate-500 underline" onClick={()=>setManual(!manual)}>{manual?"Masquer les détails":"Vérifier la société et les horaires"} · {company.supportHours}</button>
 {manual && <div className="grid gap-3 sm:grid-cols-2">{companyFields.filter(k=>k!=="supportPhone"&&k!=="supportEmail").map(field)}</div>}
 <div className="space-y-2"><h3 className="text-sm font-semibold">{current.length?"Niches de référence":"12 niches · 12 thèmes différents"}</h3>
 <div className="flex flex-wrap gap-1.5">{niches.map(n=><span key={n.id} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs dark:bg-slate-800">{n.label}</span>)}</div>
 <p className="text-xs leading-relaxed text-slate-500">Prix US · {PRICE_POINTS.map(p=>"$"+p).join(" · ")}</p></div>
 <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={photos} onChange={e=>setPhotos(e.target.checked)}/>Photos IA sur les catalogues importés · jusqu’à 30 images par site sur Kie</label>
 <p className="text-xs leading-relaxed text-slate-500">Le premier lien de chaque niche dans Reference Stores sert de source. Sans catalogue exploitable, le CRM prépare 6 suggestions à vérifier avec le fournisseur, sans lancer de photos. Noms provisoires, aperçu disponible avant publication.</p>
 <button type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={!ready||!company.legalName.trim()||!!busy}>{busy?<><Loader2 className="animate-spin" size={18}/>{busy}</>:<>Créer {left===1?"le dernier brouillon":"les "+left+" brouillons"} <ArrowRight size={18}/></>}</button>
 </>}
 {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
 {note && <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{note}</p>}
 {group && <div className="space-y-2"><h3 className="flex items-center gap-2 font-semibold">{!left?<Check size={18}/>:<Store size={18}/>} {group.company.legalName}</h3>
 {current.map(s=><button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-left hover:border-teal-500 dark:border-slate-700" key={s.id} onClick={()=>onOpen(s.id)}>
 <span><b className="block text-sm">{s.brandName}</b><span className="text-xs text-slate-500">{s.domain||"Brouillon"} · {s.look?editions[s.look][0]:"Classique"} · {s.count} {s.sample?"suggestions":"produits"}</span></span><span className="text-xs font-semibold text-teal-600">Ouvrir et vérifier →</span></button>)}</div>}
 </fieldset></form>}
 </div>;
}
