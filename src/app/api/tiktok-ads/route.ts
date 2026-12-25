import { NextRequest, NextResponse } from "next/server";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { sessionFromRequest } from "@/lib/auth/request";
import { STORAGE_ROOT } from "@/lib/storage-root";
import { encryptSecret, decryptSecret } from "@/lib/relais/secret";
import { advertisers, callTik, duplicateTik, listTik, numericId, TikError, uploadTik } from "@/lib/tiktok-ads";

export const dynamic="force-dynamic";
const app_id=process.env.TIKTOK_APP_ID?.trim() || "";
const secret=process.env.TIKTOK_APP_SECRET?.trim() || "";
const site="https://www.mabillmafia.com";
const redirect=site+"/api/tiktok-ads";
const cookie="tt_connect";
const dir=path.join(STORAGE_ROOT,".msgate-cache","tiktok");
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
const hash=(email:string)=>createHash("sha256").update(app_id+"|"+email).digest("hex");
const tokenPath=(email:string)=>path.join(dir,hash(email)+".enc");
async function tokenFor(email:string) {
  try {return decryptSecret(await readFile(tokenPath(email),"utf8"));}
  catch {return "";}
}
function issue(e:unknown) {
  return fail(e instanceof TikError ? e.message : "TikTok indisponible ou réponse non confirmée. Vérifie le compte avant tout nouvel envoi.",502);
}

export async function GET(req:NextRequest) {
  const user=sessionFromRequest(req);
  if(user?.role!=="admin") return fail("Accès administrateur requis.",403);
  const q=req.nextUrl.searchParams;
  if(q.has("state") || q.has("auth_code") || q.has("error")) {
    const done=(status:string)=>{
      const res=NextResponse.redirect(site+"/tiktok-ads?connection="+status);
      res.cookies.delete(cookie);
      res.headers.set("Referrer-Policy","no-referrer");
      return res;
    };
    try {
      const state=q.get("state");
      const data=JSON.parse(decryptSecret(req.cookies.get(cookie)?.value || ""));
      if(!app_id || !secret || !state || state!==data.state || hash(user.email)!==data.user || data.expires<Date.now() || !q.get("auth_code")) return done("invalid");
      const result=await callTik("oauth2/access_token","",{}, {app_id,secret,auth_code:q.get("auth_code")});
      if(typeof result.access_token!=="string" || !result.access_token) return done("failed");
      await mkdir(dir,{recursive:true,mode:0o700});
      const target=tokenPath(user.email),temp=target+"."+randomUUID();
      await writeFile(temp,encryptSecret(result.access_token),{mode:0o600});
      await rename(temp,target);
      return done("ok");
    } catch {return done("failed");}
  }
  try {
    const token=await tokenFor(user.email);
    const configured=Boolean(app_id && secret);
    if(!q.has("action"))return NextResponse.json({configured,connected:configured && !!token,redirect});
    if(!token || !configured)return fail("Connecte TikTok Ads.",409);
    if(q.get("action")==="centers"){
      const rows=await listTik("bc/get",token);
      return NextResponse.json({items:rows.map(r=>{
        const b=(r.bc_info || r) as Record<string,unknown>;
        return {id:numericId(b.bc_id),name:String(b.name || b.bc_name || b.bc_id)};
      })});
    }
    const accounts=await advertisers(token,app_id,secret,numericId(q.get("bc")));
    if(q.get("action")==="accounts")return NextResponse.json({items:accounts});
    const advertiser_id=numericId(q.get("account"));
    if(!accounts.some(a=>a.id===advertiser_id))return fail("Compte non autorisé.",403);
    const page=Math.max(1,Number.parseInt(q.get("page")||"1")||1);
    const data=await callTik("ad/get",token,{advertiser_id,page,page_size:50});
    const rows=(data.list || []) as Record<string,unknown>[];
    return NextResponse.json({pages:Number((data.page_info as Record<string,unknown>)?.total_page || 1),items:rows.map(r=>({id:r.ad_id,name:r.ad_name,group:r.adgroup_name || r.adgroup_id,status:r.operation_status}))});
  }catch(e){return issue(e);}
}

export async function POST(req:NextRequest) {
  const user=sessionFromRequest(req);
  if(user?.role!=="admin" || req.headers.get("origin")!==site)return fail("Accès refusé.",403);
  try{
    const action=req.nextUrl.searchParams.get("action");
    if(action==="disconnect"){
      await unlink(tokenPath(user.email)).catch(e=>{if(e.code!=="ENOENT")throw e;});
      const res=NextResponse.json({ok:true});res.cookies.delete(cookie);return res;
    }
    if(!app_id || !secret)return fail("Application TikTok non configurée.",409);
    if(action==="connect"){
      const state=randomUUID();
      const url=new URL("https://business-api.tiktok.com/portal/auth");
      url.search=new URLSearchParams({app_id,state,redirect_uri:redirect}).toString();
      const res=NextResponse.json({url:url.href});
      res.cookies.set(cookie,encryptSecret(JSON.stringify({state,user:hash(user.email),expires:Date.now()+600000})),{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:600});
      return res;
    }
    const token=await tokenFor(user.email);
    if(!token)return fail("Reconnecte TikTok.",409);
    if(Number(req.headers.get("content-length"))>101*1024*1024)return fail("Vidéo trop volumineuse.",413);
    const form=await req.formData();
    const account=numericId(form.get("account")),bc=numericId(form.get("bc"));
    const accounts=await advertisers(token,app_id,secret,bc);
    if(!accounts.some(a=>a.id===account))return fail("Compte non autorisé.",403);
    if(action==="duplicate" && form.get("confirm")==="paused")return NextResponse.json({id:await duplicateTik(token,account,numericId(form.get("ad")))});
    const file=form.get("file");
    if(action==="upload" && file instanceof File)return NextResponse.json({id:await uploadTik(token,account,file)});
    return fail("Opération invalide.");
  }catch(e){return issue(e);}
}
