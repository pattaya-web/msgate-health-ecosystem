import { createHash } from "node:crypto";
type Row = Record<string, unknown>;
export class TikError extends Error {}
export function numericId(id: unknown) {
  if (typeof id !== "string" || !/^\d{1,30}$/.test(id)) throw new TikError("Identifiant TikTok invalide.");
  return id;
}
export async function callTik(path: string, token: string, query: Row = {}, body?: FormData | Row) {
  const url = new URL("https://business-api.tiktok.com/open_api/v1.3/" + path + "/");
  for (const [k,v] of Object.entries(query)) url.searchParams.set(k, String(v));
  const form = body instanceof FormData;
  const response = await fetch(url, {
    method: body ? "POST" : "GET", cache: "no-store", redirect: "error",
    headers: {...(token ? {"Access-Token": token} : {}), ...(body && !form ? {"Content-Type":"application/json"} : {})},
    body: form ? body : body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(form ? 110000 : 25000),
  });
  const result = await response.json() as {code:number; data?:Row};
  if (!response.ok || result.code !== 0 || !result.data) throw new TikError("TikTok · " + path + " · code " + (result.code ?? response.status) + ". Vérifie les accès et les paramètres.");
  return result.data;
}

export async function listTik(path:string, token:string, params:Row = {}) {
  const rows:Row[] = [];
  for (let page=1;page<=500;page++) {
    const data=await callTik(path,token,{...params,page,page_size:50});
    if (!Array.isArray(data.list)) throw new TikError("Format de liste inattendu.");
    rows.push(...data.list);
    if (!data.list.length || page >= Number((data.page_info as Row)?.total_page ?? 1)) return rows;
  }
  throw new TikError("Liste trop longue. Affine la sélection.");
}

export async function advertisers(token:string, app_id:string, secret:string, bc:string) {
  const allowed = await callTik("oauth2/advertiser/get",token,{app_id,secret});
  const accounts = (allowed.list ?? []) as Row[];
  const assets = await listTik("bc/asset/get",token,{bc_id:numericId(bc),asset_type:"ADVERTISER"});
  const ids=new Set(assets.map(r=>String(r.asset_id ?? r.advertiser_id ?? (r.advertiser_info as Row)?.advertiser_id)));
  return accounts.filter(a=>ids.has(String(a.advertiser_id))).map(a=>({id:String(a.advertiser_id),name:String(a.advertiser_name || a.advertiser_id)}));
}

export async function uploadTik(token:string, advertiser:string, file:File) {
  if (!file.size || file.size>100*1024*1024 || !/\.(mp4|mov)$/i.test(file.name)) throw new TikError("MP4 ou MOV, 100 Mo maximum par vidéo.");
  const body=new FormData();
  body.set("advertiser_id",numericId(advertiser));
  body.set("upload_type","UPLOAD_BY_FILE");
  body.set("video_file",file,file.name);
  body.set("file_name",file.name);
  body.set("video_signature",createHash("md5").update(Buffer.from(await file.arrayBuffer())).digest("hex"));
  const data=await callTik("file/video/ad/upload",token,{},body);
  const id=(Array.isArray(data) ? data[0] : data)?.video_id;
  if (!id) throw new TikError("Envoi non confirmé. Vérifie la bibliothèque avant de réessayer.");
  return String(id);
}

export function pausedCopy(source:Row) {
  if (source.ad_format !== "SINGLE_VIDEO" || !source.video_id || !source.identity_id || !source.landing_page_url || source.tiktok_item_id && source.tiktok_item_id !== "0")
    throw new TikError("Seules les annonces web vidéo classiques hors Spark Ads sont prises en charge.");
  const creative:Row={};
  for(const field of ["ad_format","video_id","image_ids","ad_text","ad_texts","identity_id","identity_type","identity_authorized_bc_id","landing_page_url","display_name","call_to_action","call_to_action_id","aigc_disclosure_type","disclaimer_type","disclaimer_text","disclaimer_clickable_texts","tracking_pixel_id","click_tracking_url","impression_tracking_url","utm_params","video_view_tracking_url","music_id","dark_post_status","item_duet_status","item_stitch_status"])
    if(source[field] != null && source[field] !== "" && (!Array.isArray(source[field]) || source[field].length)) creative[field]=source[field];
  return {...creative, ad_name:String(source.ad_name || "Vidéo").slice(0,95)+" · Copie",operation_status:"DISABLE"};
}

export async function duplicateTik(token:string, advertiser_id:string, ad:string) {
  const data=await callTik("ad/get",token,{advertiser_id,filtering:JSON.stringify({ad_ids:[numericId(ad)]})});
  const source=(data.list as Row[])?.find(r=>r.ad_id===ad);
  if (!source || (source.advertiser_id && source.advertiser_id !== advertiser_id)) throw new TikError("Annonce introuvable dans ce compte.");
  const result=await callTik("ad/create",token,{},{
    advertiser_id, adgroup_id:numericId(source.adgroup_id), creatives:[pausedCopy(source)]
  });
  const id=(result.ad_ids as string[])?.[0];
  if (!id) throw new TikError("Copie non confirmée. Vérifie le groupe avant de réessayer.");
  return String(id);
}
