"use client";
import {useEffect,useRef,useState} from "react";
import {Music2,Copy,UploadCloud} from "lucide-react";
type Item={id:string;name:string;group?:string;status?:string};
type State={configured:boolean;connected:boolean;redirect:string};
const panel="rounded-2xl border border-slate-200 bg-white p-5 dark:bg-slate-900 dark:border-slate-700";
const btn="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-black";
const field="min-w-0 w-full rounded-xl border border-slate-300 p-3 dark:bg-slate-900";
async function api(path="",post=false,body?:FormData){
 const r=await fetch("/api/tiktok-ads"+path,{method:post?"POST":"GET",cache:"no-store",body});
 const data=await r.json();
 if(!r.ok)throw Error(data.error || "Service indisponible.");
 return data;
}
export default function TikTokAds(){
 const [info,setInfo]=useState<State>(),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [bc,setBc]=useState(""),[account,setAccount]=useState("");
 const [centers,setCenters]=useState<Item[]>([]),[accounts,setAccounts]=useState<Item[]>([]);
 const [ads,setAds]=useState<Item[]>([]),[selected,setSelected]=useState<Item[]>([]),[files,setFiles]=useState<File[]>([]);
 const [copy,setCopy]=useState(false),[page,setPage]=useState(1),[pages,setPages]=useState(1);
 const [log,setLog]=useState<string[]>([]),[progress,setProgress]=useState("");
 const stop=useRef(false);
 useEffect(()=>{
   let live=true;
   async function init(){
     const data=await api();
     if(!live)return;
     setInfo(data);
     const status=new URLSearchParams(location.search).get("connection");
     if(status && status!=="ok")setError("Connexion interrompue. Vérifie les droits et l’adresse de retour.");
     if(data.connected){
       const list=await api("?action=centers");
       if(live)setCenters(list.items);
     }
   }
   init().catch(e=>{if(live)setError(e.message);});
   return ()=>{live=false;stop.current=true;};
 },[]);
 async function run(task:()=>Promise<void>){
   setBusy(true);setError("");
   try{await task();}catch(e){setError(e instanceof Error?e.message:"Erreur de connexion.");}
   finally{setBusy(false);setProgress("");}
 }
 function change(id:string){
   setAccount(id);setSelected([]);setFiles([]);setLog([]);setCopy(false);setAds([]);setPage(1);setPages(1);
 }
 async function load(n:number){
   const d=await api("?action=ads&bc="+bc+"&account="+account+"&page="+n);
   setAds(d.items);setPages(d.pages);setPage(n);
 }
 const batch=copy?selected:files;
 async function submit(){
   if(!account || !batch.length || !confirm((copy?"Dupliquer en pause dans les groupes d’origine":"Envoyer dans la bibliothèque vidéo")+" · "+batch.length+" élément(s) · compte "+account+" ?"))return;
   stop.current=false;setLog([]);
   for(const [i,item] of batch.entries()){
     if(stop.current)break;
     setProgress((i+1)+" / "+batch.length);
     const form=new FormData();
     form.set("bc",bc);form.set("account",account);
     if(item instanceof File)form.set("file",item);
     else{form.set("ad",item.id);form.set("confirm","paused");}
     try{
       const result=await api("?action="+(copy?"duplicate":"upload"),true,form);
       setLog(l=>[...l,item.name+" · OK · "+result.id]);
       if(item instanceof File)setFiles(f=>f.filter(x=>x!==item));
       else setSelected(s=>s.filter(x=>x.id!==item.id));
     }catch(e){
       throw Error(item.name+" · "+(e instanceof Error?e.message:"Connexion interrompue")+" Lot arrêté. Vérifie cet élément avant de reprendre.");
     }
   }
 }
 return <main className="mx-auto w-full max-w-5xl space-y-5 p-4 text-sm md:p-8">
 <div className="flex items-center gap-4"><div className="rounded-2xl bg-black p-3 text-cyan-300"><Music2 size={28}/></div>
 <div><h1 className="text-2xl font-bold">TikTok Ads</h1><p className="text-slate-500">Business Center · Vidéos et annonces</p></div></div>
 {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-900">{error}</p>}
 {!info && !error && <p>Vérification de la connexion…</p>}
 {info && !info.configured && <section className={panel}>
 <p className="font-bold uppercase tracking-wider text-teal-600">Configuration initiale</p>
 <h2 className="mt-2 text-xl font-semibold">Connecter ton Business Center</h2>
 <ol className="my-5 list-decimal space-y-4 pl-5 leading-relaxed">
 <li>Crée une application TikTok API for Business et demande les droits Marketing API pour les comptes, les créations et les annonces.</li>
 <li>Enregistre cette adresse de retour OAuth.
 <div className="mt-2 flex flex-wrap items-center gap-3"><code className="break-all rounded-lg bg-slate-100 p-2 dark:bg-slate-800">{info.redirect}</code>
 <button className="underline" onClick={()=>void navigator.clipboard.writeText(info.redirect).then(()=>setProgress("Adresse copiée"),()=>setError("Copie l’adresse affichée."))}>Copier</button>{progress}</div></li>
 <li>Après approbation, ajoute <code>TIKTOK_APP_ID</code> et <code>TIKTOK_APP_SECRET</code> dans Coolify, puis redéploie le CRM.</li></ol>
 <a className={btn} href="https://business-api.tiktok.com/portal/" target="_blank" rel="noreferrer">Ouvrir TikTok for Business ↗</a>
 </section>}
 {info?.configured && <section className={panel}>
 <div className="flex flex-wrap items-center gap-4">
 <button disabled={busy} className={btn} onClick={()=>run(async()=>location.assign((await api("?action=connect",true)).url))}>{info.connected?"Réautoriser":"Connecter TikTok"}</button>
 {info.connected && <><button disabled={busy} onClick={()=>location.reload()}>Actualiser</button>
 <button disabled={busy} onClick={()=>run(async()=>{if(confirm("Supprimer la connexion TikTok du CRM ?")){await api("?action=disconnect",true);location.assign("/tiktok-ads");}})}>Déconnecter</button></>}</div>
 {info.connected && <div className="mt-4 grid gap-4 sm:grid-cols-2">
 <select aria-label="Business Center" className={field} value={bc} disabled={busy} onChange={e=>{const id=e.target.value;setBc(id);setAccounts([]);change("");if(id)void run(async()=>setAccounts((await api("?action=accounts&bc="+id)).items));}}>
 <option value="">Business Center</option>{centers.map(a=><option key={a.id} value={a.id}>{a.name} · {a.id}</option>)}</select>
 <select aria-label="Compte publicitaire" className={field} value={account} disabled={busy||!bc} onChange={e=>change(e.target.value)}>
 <option value="">Compte publicitaire</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.id}</option>)}</select>
 <p className="text-xs text-slate-500 sm:col-span-2">Seuls les comptes autorisés sont visibles. Réautorise TikTok si un nouveau compte manque.</p></div>}
 </section>}
 <section className={panel}>
 <div className="flex flex-wrap items-center gap-4">
 <button disabled={busy} className={copy?"flex gap-2":btn} onClick={()=>{setCopy(false);setLog([]);}}><UploadCloud size={18}/>Vidéos en lot</button>
 <button disabled={busy} className={copy?btn:"flex gap-2"} onClick={()=>{setCopy(true);setLog([]);if(account)void run(()=>load(1));}}><Copy size={16}/>Dupliquer des annonces</button></div>
 {!account && <p className="mt-4 text-slate-500">Sélectionne un compte connecté pour activer les opérations.</p>}
 {!copy?<div className="my-5 space-y-3 rounded-xl border border-dashed border-slate-400 p-5">
 <label>Ajouter à la bibliothèque vidéo<input type="file" accept=".mp4,.mov" className="mt-3 block w-full" disabled={busy||!account} multiple onChange={e=>{setFiles(Array.from(e.target.files||[]));e.target.value="";setLog([]);}}/></label>
 <p className="text-xs text-slate-500">MP4 ou MOV · 100 Mo par vidéo maximum · Aucune annonce créée</p>
 {files.map((f,i)=><p className="break-all" key={i}>{f.name}</p>)}</div>:
 <div className="my-5 space-y-3"><p>Une copie en pause par annonce, dans son groupe d’origine. Vidéos web classiques uniquement, hors Spark et Smart+.</p>
 {account && <><button disabled={busy} className="underline" onClick={()=>setSelected(s=>[...s,...ads.filter(a=>!s.some(b=>a.id===b.id))])}>Sélectionner la page</button> · <button disabled={busy} onClick={()=>setSelected([])}>Tout désélectionner</button>
 {ads.map(a=><label key={a.id} className="flex items-center gap-3 border-b border-slate-200 py-3"><input type="checkbox" disabled={busy} checked={selected.some(x=>x.id===a.id)} onChange={e=>setSelected(e.target.checked?[...selected,a]:selected.filter(x=>x.id!==a.id))}/><span className="break-all">{a.name}<small className="block">{a.group} · {a.status} · {a.id}</small></span></label>)}
 <div className="flex gap-4"><button disabled={busy||page<=1} onClick={()=>run(()=>load(page-1))}>←</button>{page} / {pages}<button disabled={busy||page>=pages} onClick={()=>run(()=>load(page+1))}>→</button></div></>}</div>}
 <button className={btn} disabled={!account||busy||!batch.length} onClick={()=>run(submit)}>{copy?"Dupliquer en pause":"Envoyer"} · {batch.length}</button>
 {busy && progress && <button className="ml-3" onClick={()=>{stop.current=true;}}>Arrêter après cet élément · {progress}</button>}
 <div aria-live="polite">{log.map((s,i)=><p key={i} className="mt-2 break-all text-teal-600">{s}</p>)}</div>
 </section></main>;
}
