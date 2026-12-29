"use client";
import {useEffect,useState} from "react";
import {FileUp,Loader2} from "lucide-react";
import {concerns,masterAddress,masterPrices,proposed,stylePlan,type Master} from "@/lib/ecom-sites/masters";
import {companyPrefix,companyKey,type Company} from "@/lib/ecom-sites/portfolio";
import {llcDoc} from "./express-builder";

type Saved={id:string;legal:string;brand:string;ref?:string;target?:string};
type Library={masters:Master[];sites:Saved[]};
const endpoint="/api/ecom-sites/masters";
const blank:Company={legalName:"",stateOfIncorporation:"",addressLine:"",city:"",region:"",postalCode:"",supportPhone:"",supportHours:"",supportEmail:""};
const control="mt-1 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
const chip="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium dark:border-slate-600";
async function request(path:string,body?:unknown){
 const res=await fetch(path,{cache:"no-store",...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||"Action impossible");
 return data;
}
export function MasterBuilder({onOpen,onRefresh}:{onOpen:(id:string)=>void;onRefresh:()=>Promise<void>}){
 const [library,setLibrary]=useState<Library>(),[source,setSource]=useState(0),[exact,setExact]=useState(false);
 const [company,setCompany]=useState(blank),[prefix,setPrefix]=useState(""),[chosen,setChosen]=useState<number[]>([]);
 const [busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState(""),[confirmed,setConfirmed]=useState(false);
 const [manual,setManual]=useState(false);
 useEffect(()=>{let active=true;request(endpoint).then((d:Library)=>{if(active){setLibrary(d);setChosen(d.masters[0].rows.map((_,i)=>i).slice(0,12))}}).catch(e=>{if(active)setError(e.message)});return ()=>{active=false}},[]);
 if(!library)return <p role="status" className="p-5 text-sm">{error||"Chargement des fiches privées…"}</p>;
 const m=library.masters[source],styles=stylePlan(m);
 const entries=m.rows.map((b,i)=>{
   const v=proposed(m,b,{company,exact,prefix});
   const saved=library.sites.find(s=>companyKey(company.legalName)&&companyKey(s.legal)===companyKey(company.legalName)&&(s.ref===b.domain||s.target===v.domain||companyKey(s.brand)===companyKey(v.brand)));
   return {b,i,v,saved,style:styles[i]};
 });
 const selected=entries.filter(x=>chosen.includes(x.i)&&!x.saved);
 function change(next:Master,mode:boolean){
   setError("");setNotice("");setConfirmed(false);setExact(mode);
   setChosen(next.rows.map((_,i)=>i).slice(0,12));
   if(mode){setCompany({...blank,legalName:next.name,...masterAddress(next),supportPhone:next.phone});setManual(false);setPrefix("")}
   else if(exact){setCompany(blank);setPrefix("");setManual(false)}
 }
 async function upload(files:File[]){
   if(!files.length)return;
   setBusy("Lecture du dossier LLC…");setError("");setNotice("");setConfirmed(false);
   try{
     const {entity}=await request("/api/ecom-sites/llc",{docs:await Promise.all(files.map(llcDoc))});
     const base={...blank};for(const k of Object.keys(blank) as (keyof Company)[])if(typeof entity[k]==="string")base[k]=entity[k];
     const idx=library!.masters.findIndex(x=>companyKey(x.name)===companyKey(base.legalName));
     if(idx>=0){const ref=library!.masters[idx];change(ref,true);setSource(idx);base.supportPhone=ref.phone}
     else setPrefix(companyPrefix(base.legalName));
     setCompany({...base,supportPhone:base.supportPhone||company.supportPhone,supportHours:company.supportHours});setManual(true);
   }catch(e){setError((e as Error).message);setManual(true)}finally{setBusy("")}
 }
 async function create(){
   if(!selected.length||busy||!confirmed)return;
   setBusy("Enregistrement des brouillons…");setNotice("");setError("");
   try{
     const result=await request(endpoint,{source:m.name,exact,prefix,company,indices:selected.map(x=>x.i),confirm:confirmed});
     setNotice(result.created+" brouillons créés. Ouvre une boutique pour contrôler le catalogue et l’aperçu.");
     setChosen([]);setConfirmed(false);
   }catch(e){setError((e as Error).message)}
   finally{
     await Promise.all([request(endpoint).then(setLibrary),onRefresh()]).catch(()=>setError("Actualise la liste avant de réessayer."));
     setBusy("");
   }
 }
 function field(k:keyof Company,title:string,example=""){
   return <label className="block min-w-0 text-xs font-medium">{title}<input required className={control} placeholder={example} value={company[k]} onChange={e=>{if(k==="legalName"&&!exact&&(!prefix||prefix===companyPrefix(company.legalName)))setPrefix(companyPrefix(e.target.value));setCompany({...company,[k]:e.target.value})}}/></label>
 }
 const complete=Object.entries(company).every(([k,v])=>k==="supportEmail"||v.trim())&&(exact||prefix.trim());
 return <form className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" onSubmit={e=>{e.preventDefault();void create()}} onChangeCapture={e=>{if(e.target.getAttribute("name")!=="confirm")setConfirmed(false)}}>
 <fieldset disabled={!!busy} className="min-w-0 space-y-4 p-4 sm:p-6">
 <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Création rapide</h2><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">2 PDF · {library.masters.length} sociétés · {library.masters.reduce((n,x)=>n+x.rows.length,0)} fiches</span></div>
 <label className="block text-xs font-semibold">Collection de référence<select className={control} value={source} onChange={e=>{const i=+e.target.value;setSource(i);change(library.masters[i],exact)}}>
 {library.masters.map((g,i)=><option key={g.name} value={i}>PDF {g.doc} · {g.name} · {g.rows.length} sites</option>)}</select></label>
 <div className="flex flex-wrap gap-2">{["Ma nouvelle LLC","Société du PDF"].map((item,i)=><button type="button" aria-pressed={exact===!!i} className={chip+(exact===!!i?" bg-slate-900 text-white dark:bg-teal-800":"")} key={item} onClick={()=>{if(exact!==!!i)change(m,!!i)}}>{item}</button>)}</div>
 {!exact?<label className="flex cursor-pointer flex-wrap items-center justify-center gap-2 rounded-xl border border-dashed border-sky-400 bg-sky-50 px-4 py-5 text-center text-sm font-medium text-sky-900 dark:bg-sky-950 dark:text-sky-100"><FileUp size={19}/>{company.legalName||"Déposer le dossier LLC · PDF ou photos"}<input type="file" className="sr-only" multiple accept=".pdf,.txt,image/*" onChange={e=>{void upload(Array.from(e.target.files||[]));e.target.value=""}}/></label>:<p className="break-words text-sm">{m.name} · {m.address}<br/>{m.admin} · {m.phone}</p>}
 <div className="grid gap-3 sm:grid-cols-2">
 {!exact&&<label className="text-xs font-medium">Préfixe de marque<input className={control} required maxLength={29} value={prefix} onChange={e=>setPrefix(e.target.value)}/></label>}
 {field("supportPhone","Téléphone du support","+1 …")}{field("supportHours","Horaires réels et fuseau","Ex. Mon–Fri, 9 AM – 6 PM ET")}
 {field("stateOfIncorporation","État de constitution","D’après les statuts LLC")}</div>
 <button type="button" className="text-xs underline" onClick={()=>setManual(!manual)}>{manual?"Masquer":"Saisir ou vérifier"} les coordonnées de la LLC</button>
 {manual&&<div className="grid gap-3 sm:grid-cols-2">{field("legalName","Raison sociale")}{field("addressLine","Adresse")}{field("city","Ville")}{field("region","État de l’adresse")}{field("postalCode","Code postal")}</div>}
 <div className="flex flex-wrap items-center gap-2">{["ECOM","NUTRA","Tout","Aucun"].map((k,i)=>i===1&&m.rows.length<=12?null:<button type="button" className={chip} key={k} onClick={()=>{setConfirmed(false);setChosen(entries.filter(x=>i===2||x.b.kind===k).map(x=>x.i))}}>{k} {i<2?m.rows.filter(b=>b.kind===k).length:""}</button>)}</div>
 <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed dark:bg-slate-800"><b>{selected.length} boutiques · {selected.length*14} suggestions</b><br/>{masterPrices.map(p=>"$"+p).join(" · ")}<br/>Prix proposés dans l’ordre du PDF, à valider avec le fournisseur. Les fiches Nutra nécessitent aussi la vérification des étiquettes et des allégations.</div>
 <div className="max-h-[410px] divide-y divide-slate-200 overflow-auto dark:divide-slate-700">
 {entries.map(({i,b,v,saved,style})=><div key={b.domain} className="min-w-0 py-3 text-sm [overflow-wrap:anywhere]">
 <div className="flex items-start gap-2"><input className="mt-1.5" type="checkbox" aria-label={b.brand} disabled={!!saved} checked={!saved&&chosen.includes(i)} onChange={()=>setChosen(chosen.includes(i)?chosen.filter(j=>j!==i):[...chosen,i])}/>
 <details className="min-w-0 flex-1"><summary className="cursor-pointer"><b>{exact||prefix?v.brand:b.brand}</b> <span className="text-xs text-slate-500">{b.kind} · {style.label} · p. {b.page}</span><div className="mt-1 text-xs">{b.theme}</div></summary>
 <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed dark:bg-slate-800">
 <p><b>Référence PDF {m.doc}</b> · {b.brand} · {b.domain} · {b.descriptor}<br/>{b.support}{b.redirect?" → "+b.redirect:""} · {b.tel}<br/>{b.fulfillment}</p>
 <p><b>Direction artistique et rédaction</b> · {b.direction}</p>
 <p>{b.products.join(" • ")}</p>
 {concerns(b).map(t=><p key={t} className="font-semibold text-amber-700 dark:text-amber-300">{t}</p>)}
 </div></details>
 {saved&&<button type="button" className={chip} onClick={()=>onOpen(saved.id)}>Ouvrir →</button>}</div>
 {(exact||prefix)&&<p className="mt-1 pl-5 text-xs text-slate-500">{v.domain} · {v.support} · {v.descriptor}</p>}
 </div>)}</div>
 <p className="text-xs leading-relaxed text-slate-500">Les domaines sont proposés sans activation. Aucun achat, redirection email, contrat logistique ou envoi de photos IA. Les coordonnées et prestataires du PDF restent des références pour une nouvelle LLC.</p>
 <label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" className="mt-1 self-start" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Je confirme l’identité, les coordonnées et le droit d’utiliser les marques sélectionnées pour ces brouillons.</label>
 {error&&<p role="alert" className="text-sm text-rose-600">{error}</p>}
 {notice&&<p role="status" className="text-sm text-teal-700 dark:text-teal-300">{notice}</p>}
 <button type="submit" disabled={!selected.length||!complete||!confirmed||!!busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 p-3 text-sm font-semibold text-white disabled:opacity-50">{busy?<><Loader2 className="animate-spin" size={16}/>{busy}</>:"Créer "+selected.length+" brouillon"+(selected.length===1?"":"s")}</button>
 </fieldset></form>
}
export function MasterNote({source,target}:{source:string;target:string}){
 const [library,setLibrary]=useState<Library>();
 useEffect(()=>{let active=true;request(endpoint).then(d=>{if(active)setLibrary(d)}).catch(()=>{});return ()=>{active=false}},[]);
 const m=library?.masters.find(g=>g.rows.some(b=>b.domain===source)),b=m?.rows.find(x=>x.domain===source);
 return <details className="rounded-xl border border-teal-300 p-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
  <summary className="cursor-pointer font-semibold">Projet PDF · {target} · vérifier avant publication</summary>
  <p>Vérifier le domaine avant de le renseigner dans Identité. Confirmer le libellé avec le PSP, les conditions de vente et les paiements. Contrôler chaque produit et prix avec les références du fournisseur.</p>
  {b&&m&&<><p>PDF {m.doc} · p. {b.page} · {b.brand} · {b.kind} · {b.theme}</p><p>{b.direction}</p>
  <p>Source à vérifier · {b.support} {b.redirect?"→ "+b.redirect:""} · {b.fulfillment}</p>
  {concerns(b).map(t=><p key={t}>{t}</p>)}</>}
 </details>
}
