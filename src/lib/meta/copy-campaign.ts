import { graphGet, graphPost, type GraphError } from "@/lib/meta/graph";
import { resolveToken } from "@/lib/meta/token";
import { invalidateTreeCache } from "@/lib/meta/tree";

/**
 * Copier une campagne d'un compte pub vers un autre (même BM ou BM d'agence) :
 * campagne, ad sets, créas et pubs, avec le pixel choisi sur le compte cible.
 *
 * Meta ne sait copier une campagne qu'à l'intérieur d'un même compte, d'où la
 * reconstruction : les images sont recopiées par leur hash (copy_from), les
 * vidéos renvoyées au compte cible depuis leur fichier source.
 *
 * Les pubs rejetées par Meta ne sont jamais recopiées : relancer ailleurs une
 * pub refusée, c'est ce que Meta sanctionne comme contournement, et la
 * sanction peut tomber sur tout le Business Manager. Pour elles, il faut faire
 * appel dans Account Quality.
 */

const SKIP_STATUSES: Record<string, string> = {
  DISAPPROVED: "rejetée par Meta (fais appel dans Account Quality)",
  ARCHIVED: "archivée",
  DELETED: "supprimée",
};

const ACCOUNT_BLOCKED: Record<number, string> = {
  2: "désactivé par Meta",
  3: "en paiement en attente (solde à régler dans la facturation)",
  7: "en vérification de risque",
  8: "en attente de règlement",
  9: "en période de grâce",
  100: "en fermeture",
  101: "fermé",
};

type Paged<T> = GraphError & { data?: T[] };

type SourceCampaign = GraphError & {
  id?: string;
  name?: string;
  account_id?: string;
  objective?: string;
  special_ad_categories?: string[];
  special_ad_category_country?: string[];
  buying_type?: string;
  bid_strategy?: string;
  daily_budget?: string;
  lifetime_budget?: string;
  promoted_object?: Record<string, unknown>;
};

type SourceAdset = {
  id: string;
  name: string;
  effective_status?: string;
  targeting?: Record<string, unknown>;
  optimization_goal?: string;
  billing_event?: string;
  bid_amount?: number;
  bid_strategy?: string;
  daily_budget?: string;
  lifetime_budget?: string;
  promoted_object?: Record<string, unknown>;
  destination_type?: string;
  attribution_spec?: unknown;
  pacing_type?: string[];
  is_dynamic_creative?: boolean;
  dsa_beneficiary?: string;
  dsa_payor?: string;
};

type SourceAd = {
  id: string;
  name: string;
  adset_id: string;
  effective_status?: string;
  creative?: { id?: string };
  issues_info?: Array<{ error_summary?: string; error_message?: string }>;
  ad_review_feedback?: Record<string, unknown>;
};

/**
 * Une pub rejetée mise en pause ne dit plus DISAPPROVED : Meta la passe en
 * WITH_ISSUES avec « Can Not Enable Ad with Ad Review Rejected ». On lit donc
 * aussi ses problèmes et le retour de la vérification.
 */
function skipReason(ad: SourceAd) {
  const direct = SKIP_STATUSES[ad.effective_status || ""];
  if (direct) return direct;
  const issues = (ad.issues_info || []).map((issue) => `${issue.error_summary ?? ""} ${issue.error_message ?? ""}`).join(" ");
  if (/review rejected|disapproved|rejected/i.test(issues)) return SKIP_STATUSES.DISAPPROVED;
  if (ad.ad_review_feedback && Object.keys(ad.ad_review_feedback).length) return SKIP_STATUSES.DISAPPROVED;
  return null;
}

type SourceCreative = GraphError & {
  name?: string;
  object_story_spec?: Record<string, unknown>;
  object_story_id?: string;
  asset_feed_spec?: Record<string, unknown>;
  url_tags?: string;
  degrees_of_freedom_spec?: Record<string, unknown>;
};

type TargetAccount = GraphError & { name?: string; account_status?: number; currency?: string };

export type CopyPlan = {
  campaign: { id: string; name: string; accountId: string };
  adsets: number;
  ads: Array<{ id: string; name: string; adset: string; status: string }>;
  skipped: Array<{ id: string; name: string; reason: string }>;
  hasPixel: boolean;
};

export type CopyStep = { kind: "step"; label: string; ok: boolean; message?: string };

function act(id: string) {
  return id.startsWith("act_") ? id : `act_${id}`;
}

function metaMessage(error: GraphError["error"] | undefined) {
  if (!error) return "réponse vide de Meta.";
  const detail = error as { message: string; error_user_title?: string; error_user_msg?: string };
  if (detail.error_user_title || detail.error_user_msg) {
    return `${detail.error_user_title ?? ""}${detail.error_user_title && detail.error_user_msg ? " : " : ""}${detail.error_user_msg ?? ""}`;
  }
  return detail.message;
}

const ADSET_FIELDS =
  "id,name,effective_status,targeting,optimization_goal,billing_event,bid_amount,bid_strategy,daily_budget,lifetime_budget,promoted_object,destination_type,attribution_spec,pacing_type,is_dynamic_creative,dsa_beneficiary,dsa_payor";

async function readSource(campaignId: string) {
  const token = await resolveToken(campaignId);
  const campaign = await graphGet<SourceCampaign>(
    `${campaignId}?fields=id,name,account_id,objective,special_ad_categories,special_ad_category_country,buying_type,bid_strategy,daily_budget,lifetime_budget,promoted_object`,
    token
  );
  if (campaign.error || !campaign.id) throw new Error(`Campagne introuvable — ${metaMessage(campaign.error)}`);
  const adsets = await graphGet<Paged<SourceAdset>>(`${campaignId}/adsets?fields=${ADSET_FIELDS}&limit=100`, token);
  if (adsets.error) throw new Error(`Ad sets illisibles — ${metaMessage(adsets.error)}`);
  const ads = await graphGet<Paged<SourceAd>>(`${campaignId}/ads?fields=id,name,adset_id,effective_status,creative{id},issues_info,ad_review_feedback&limit=300`, token);
  if (ads.error) throw new Error(`Pubs illisibles — ${metaMessage(ads.error)}`);
  const liveAdsets = (adsets.data || []).filter((set) => !["ARCHIVED", "DELETED"].includes(set.effective_status || ""));
  const names = new Map(liveAdsets.map((set) => [set.id, set.name]));
  const kept: SourceAd[] = [];
  const skipped: CopyPlan["skipped"] = [];
  for (const ad of ads.data || []) {
    const reason = skipReason(ad);
    if (reason || !names.has(ad.adset_id)) skipped.push({ id: ad.id, name: ad.name, reason: reason || "ad set archivé" });
    else kept.push(ad);
  }
  return { token, campaign, adsets: liveAdsets, ads: kept, skipped, names };
}

/** Ce qui sera copié (et ce qui ne le sera pas), avant de lancer. */
export async function planCampaignCopy(campaignId: string): Promise<CopyPlan> {
  const source = await readSource(campaignId);
  const usedAdsets = new Set(source.ads.map((ad) => ad.adset_id));
  const pixel = (object?: Record<string, unknown>) => Boolean(object && "pixel_id" in object);
  return {
    campaign: { id: source.campaign.id!, name: source.campaign.name || "", accountId: String(source.campaign.account_id || "") },
    adsets: source.adsets.filter((set) => usedAdsets.has(set.id)).length,
    ads: source.ads.map((ad) => ({ id: ad.id, name: ad.name, adset: source.names.get(ad.adset_id) || "", status: ad.effective_status || "" })),
    skipped: source.skipped,
    hasPixel: pixel(source.campaign.promoted_object) || source.adsets.some((set) => pixel(set.promoted_object)),
  };
}

/** Les pixels utilisables sur un compte, et si le compte peut diffuser. */
export async function targetAccountInfo(accountId: string) {
  const id = act(accountId);
  const token = await resolveToken(id);
  const [account, pixels] = await Promise.all([
    graphGet<TargetAccount>(`${id}?fields=name,account_status,currency`, token),
    graphGet<Paged<{ id: string; name?: string }>>(`${id}/adspixels?fields=id,name&limit=100`, token),
  ]);
  if (account.error) throw new Error(metaMessage(account.error));
  const status = Number(account.account_status ?? 0);
  return {
    name: account.name || id,
    currency: account.currency || "USD",
    status,
    blocked: status !== 1 ? ACCOUNT_BLOCKED[status] || `statut Meta ${status}` : null,
    pixels: (pixels.data || []).map((pixel) => ({ id: pixel.id, name: pixel.name || pixel.id })),
  };
}

/* ---------------- Médias : recopiés une fois chacun ---------------- */

function collect(node: unknown, videos: Set<string>, hashes: Set<string>, parentKey = "") {
  if (Array.isArray(node)) {
    for (const item of node) collect(item, videos, hashes, parentKey);
    return;
  }
  if (!node || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key === "video_id" && typeof value === "string") videos.add(value);
    else if ((key === "image_hash" || key === "thumbnail_hash" || (key === "hash" && parentKey === "images")) && typeof value === "string") hashes.add(value);
    else collect(value, videos, hashes, key);
  }
}

function remap(node: unknown, videos: Map<string, string>, hashes: Map<string, string>, parentKey = ""): unknown {
  if (Array.isArray(node)) return node.map((item) => remap(item, videos, hashes, parentKey));
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key === "video_id" && typeof value === "string") out[key] = videos.get(value) ?? value;
    else if ((key === "image_hash" || key === "thumbnail_hash" || (key === "hash" && parentKey === "images")) && typeof value === "string") out[key] = hashes.get(value) ?? value;
    else out[key] = remap(value, videos, hashes, key);
  }
  // Meta relit la vignette sous deux formes (image_hash et image_url / picture) mais n'en accepte qu'une à la création : on garde le hash, recopié.
  if (typeof out.image_hash === "string") {
    delete out.image_url;
    delete out.picture;
  }
  return out;
}

async function waitVideoReady(videoId: string, token: string) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const body = await graphGet<GraphError & { status?: { video_status?: string } }>(`${videoId}?fields=status`, token);
    const state = body.status?.video_status;
    if (state === "ready") return;
    if (state === "error") throw new Error("Meta n'a pas pu traiter la vidéo copiée.");
    await new Promise((resolve) => setTimeout(resolve, 4000));
  }
}

async function copyVideo(videoId: string, sourceToken: string, targetAct: string, targetToken: string) {
  const source = await graphGet<GraphError & { source?: string; title?: string }>(`${videoId}?fields=source,title`, sourceToken);
  if (source.error || !source.source) throw new Error(`Vidéo ${videoId} illisible — ${metaMessage(source.error)}`);
  const created = await graphPost<GraphError & { id?: string }>(`${targetAct}/advideos`, targetToken, {
    file_url: source.source,
    name: source.title || `copie ${videoId}`,
  });
  if (created.error || !created.id) throw new Error(`Vidéo refusée par le compte cible — ${metaMessage(created.error)}`);
  await waitVideoReady(created.id, targetToken);
  return created.id;
}

async function copyImage(hash: string, sourceAccountId: string, targetAct: string, targetToken: string) {
  const body = await graphPost<GraphError & { images?: Record<string, { hash?: string }> }>(`${targetAct}/adimages`, targetToken, {
    copy_from: { source_account_id: sourceAccountId.replace(/^act_/, ""), hash },
  });
  const copied = Object.values(body.images || {})[0]?.hash;
  if (body.error || !copied) throw new Error(`Image refusée par le compte cible — ${metaMessage(body.error)}`);
  return copied;
}

/* ---------------- La copie ---------------- */

export type CopyCampaignInput = {
  sourceCampaignId: string;
  targetAccountId: string;
  pixelId?: string;
  name?: string;
  /** false (par défaut) : tout est créé en pause, à vérifier avant d'activer. */
  activate?: boolean;
};

function withPixel(object: Record<string, unknown> | undefined, pixelId: string | undefined) {
  if (!object) return object;
  if (pixelId && "pixel_id" in object) return { ...object, pixel_id: pixelId };
  return object;
}

export async function copyCampaignToAccount(input: CopyCampaignInput, onStep: (step: CopyStep) => void = () => {}) {
  const targetAct = act(input.targetAccountId);
  const target = await targetAccountInfo(targetAct);
  if (target.blocked) throw new Error(`Le compte ${target.name} est ${target.blocked} : rien n'a été copié.`);
  const source = await readSource(input.sourceCampaignId);
  const sourceAct = act(String(source.campaign.account_id || ""));
  if (sourceAct === targetAct) throw new Error("Le compte cible est celui de la campagne : utilise « Dupliquer » dans Meta.");
  if (!source.ads.length) {
    throw new Error("Aucune pub à copier : toutes celles de la campagne sont rejetées ou archivées.");
  }
  if (input.pixelId && !target.pixels.some((pixel) => pixel.id === input.pixelId)) {
    throw new Error("Ce pixel n'est pas partagé avec le compte cible.");
  }
  const sourceInfo = await graphGet<TargetAccount>(`${sourceAct}?fields=currency`, source.token);
  if ((sourceInfo.currency || "USD") !== target.currency) {
    throw new Error(`Devises différentes (${sourceInfo.currency} → ${target.currency}) : les budgets ne peuvent pas être repris tels quels.`);
  }
  const targetToken = await resolveToken(targetAct);
  const status = input.activate ? "ACTIVE" : "PAUSED";
  for (const ad of source.skipped) onStep({ kind: "step", label: `Ignorée : ${ad.name}`, ok: true, message: ad.reason });

  // 1. Les créas : lues, médias recopiés, recréées dans le compte cible.
  const creatives = new Map<string, SourceCreative>();
  for (const ad of source.ads) {
    if (!ad.creative?.id || creatives.has(ad.creative.id)) continue;
    const creative = await graphGet<SourceCreative>(
      `${ad.creative.id}?fields=name,object_story_spec,object_story_id,asset_feed_spec,url_tags,degrees_of_freedom_spec`,
      source.token
    );
    if (creative.error) throw new Error(`Créa de « ${ad.name} » illisible — ${metaMessage(creative.error)}`);
    creatives.set(ad.creative.id, creative);
  }
  const videoIds = new Set<string>();
  const hashes = new Set<string>();
  for (const creative of creatives.values()) {
    collect(creative.object_story_spec, videoIds, hashes);
    collect(creative.asset_feed_spec, videoIds, hashes);
  }
  const videoMap = new Map<string, string>();
  const hashMap = new Map<string, string>();
  for (const hash of hashes) {
    hashMap.set(hash, await copyImage(hash, sourceAct, targetAct, targetToken));
    onStep({ kind: "step", label: "Image copiée", ok: true });
  }
  for (const videoId of videoIds) {
    onStep({ kind: "step", label: "Vidéo en cours de copie…", ok: true });
    videoMap.set(videoId, await copyVideo(videoId, source.token, targetAct, targetToken));
    onStep({ kind: "step", label: "Vidéo copiée et traitée par Meta", ok: true });
  }
  const newCreatives = new Map<string, string>();
  for (const [oldId, creative] of creatives) {
    const body: Record<string, unknown> = {
      name: creative.name || `copie ${oldId}`,
      ...(creative.object_story_spec
        ? { object_story_spec: remap(creative.object_story_spec, videoMap, hashMap) }
        : creative.object_story_id
          ? { object_story_id: creative.object_story_id }
          : {}),
      ...(creative.asset_feed_spec ? { asset_feed_spec: remap(creative.asset_feed_spec, videoMap, hashMap) } : {}),
      ...(creative.url_tags ? { url_tags: creative.url_tags } : {}),
      ...(creative.degrees_of_freedom_spec ? { degrees_of_freedom_spec: creative.degrees_of_freedom_spec } : {}),
    };
    let created = await graphPost<GraphError & { id?: string }>(`${targetAct}/adcreatives`, targetToken, body);
    if ((created.error || !created.id) && body.degrees_of_freedom_spec) {
      // Des améliorations Advantage+ que Meta n'accepte plus à la création : on recrée sans.
      delete body.degrees_of_freedom_spec;
      created = await graphPost<GraphError & { id?: string }>(`${targetAct}/adcreatives`, targetToken, body);
    }
    if (created.error || !created.id) {
      onStep({ kind: "step", label: `Créa ${creative.name || oldId}`, ok: false, message: metaMessage(created.error) });
      throw new Error(`Créa refusée par le compte cible — ${metaMessage(created.error)} Rien d'autre n'a été créé.`);
    }
    newCreatives.set(oldId, created.id);
    onStep({ kind: "step", label: `Créa ${creative.name || oldId}`, ok: true });
  }

  // 2. La campagne.
  const campaign = source.campaign;
  const campaignName = (input.name || "").trim() || `${campaign.name} · copie`;
  const campaignBudget = Boolean(campaign.daily_budget || campaign.lifetime_budget);
  const createdCampaign = await graphPost<GraphError & { id?: string }>(`${targetAct}/campaigns`, targetToken, {
    name: campaignName,
    objective: campaign.objective,
    special_ad_categories: campaign.special_ad_categories || [],
    ...(campaign.special_ad_category_country?.length ? { special_ad_category_country: campaign.special_ad_category_country } : {}),
    status,
    ...(campaign.buying_type ? { buying_type: campaign.buying_type } : {}),
    ...(campaign.bid_strategy ? { bid_strategy: campaign.bid_strategy } : {}),
    ...(campaign.daily_budget ? { daily_budget: campaign.daily_budget } : {}),
    ...(campaign.lifetime_budget && !campaign.daily_budget ? { lifetime_budget: campaign.lifetime_budget } : {}),
    ...(campaign.promoted_object ? { promoted_object: withPixel(campaign.promoted_object, input.pixelId) } : {}),
    ...(!campaignBudget ? { is_adset_budget_sharing_enabled: false } : {}),
  });
  if (createdCampaign.error || !createdCampaign.id) {
    onStep({ kind: "step", label: campaignName, ok: false, message: metaMessage(createdCampaign.error) });
    throw new Error(`Campagne refusée par Meta — ${metaMessage(createdCampaign.error)}`);
  }
  onStep({ kind: "step", label: `Campagne « ${campaignName} »`, ok: true });

  // 3. Les ad sets (ceux qui ont au moins une pub copiée), puis les pubs.
  const notes: string[] = [];
  const createdAds: Array<{ id: string; name: string }> = [];
  for (const set of source.adsets) {
    const ads = source.ads.filter((ad) => ad.adset_id === set.id);
    if (!ads.length) continue;
    const targeting = { ...(set.targeting || {}) };
    // Les audiences personnalisées appartiennent au compte source : retirées, à refaire sur le compte cible.
    if (targeting.custom_audiences || targeting.excluded_custom_audiences) {
      delete targeting.custom_audiences;
      delete targeting.excluded_custom_audiences;
      notes.push(`${set.name} : audiences personnalisées retirées (propres à l'ancien compte).`);
    }
    const promoted = set.promoted_object
      ? withPixel(set.promoted_object, input.pixelId)
      : input.pixelId && set.optimization_goal === "OFFSITE_CONVERSIONS"
        ? { pixel_id: input.pixelId, custom_event_type: "LEAD" }
        : undefined;
    const createdSet = await graphPost<GraphError & { id?: string }>(`${targetAct}/adsets`, targetToken, {
      name: set.name,
      campaign_id: createdCampaign.id,
      targeting,
      optimization_goal: set.optimization_goal,
      billing_event: set.billing_event,
      status,
      ...(!campaignBudget && set.daily_budget ? { daily_budget: set.daily_budget } : {}),
      ...(!campaignBudget && set.lifetime_budget && !set.daily_budget ? { lifetime_budget: set.lifetime_budget } : {}),
      ...(set.bid_amount ? { bid_amount: set.bid_amount } : {}),
      ...(set.bid_strategy ? { bid_strategy: set.bid_strategy } : {}),
      ...(promoted ? { promoted_object: promoted } : {}),
      ...(set.destination_type ? { destination_type: set.destination_type } : {}),
      ...(set.attribution_spec ? { attribution_spec: set.attribution_spec } : {}),
      ...(set.pacing_type ? { pacing_type: set.pacing_type } : {}),
      ...(set.dsa_beneficiary ? { dsa_beneficiary: set.dsa_beneficiary } : {}),
      ...(set.dsa_payor ? { dsa_payor: set.dsa_payor } : {}),
      ...(set.is_dynamic_creative ? { is_dynamic_creative: true } : {}),
    });
    if (createdSet.error || !createdSet.id) {
      onStep({ kind: "step", label: `Ad set ${set.name}`, ok: false, message: metaMessage(createdSet.error) });
      throw new Error(`Ad set « ${set.name} » refusé par Meta — ${metaMessage(createdSet.error)} La campagne copiée reste en pause.`);
    }
    onStep({ kind: "step", label: `Ad set « ${set.name} »`, ok: true });
    for (const ad of ads) {
      const creativeId = ad.creative?.id ? newCreatives.get(ad.creative.id) : undefined;
      if (!creativeId) continue;
      const createdAd = await graphPost<GraphError & { id?: string }>(`${targetAct}/ads`, targetToken, {
        name: ad.name,
        adset_id: createdSet.id,
        creative: { creative_id: creativeId },
        status,
      });
      if (createdAd.error || !createdAd.id) {
        onStep({ kind: "step", label: ad.name, ok: false, message: metaMessage(createdAd.error) });
        throw new Error(`Pub « ${ad.name} » refusée par Meta — ${metaMessage(createdAd.error)}`);
      }
      onStep({ kind: "step", label: `Pub « ${ad.name} »`, ok: true });
      createdAds.push({ id: createdAd.id, name: ad.name });
    }
  }

  invalidateTreeCache();
  return {
    campaignId: createdCampaign.id,
    campaignName,
    targetAccount: target.name,
    ads: createdAds,
    skipped: source.skipped,
    notes,
    status,
  };
}
