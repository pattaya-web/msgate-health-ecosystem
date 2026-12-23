import { POST as packaging } from "@/app/api/ecom-sites/packaging/route";
import { POST as media } from "@/app/api/ecom-sites/media/route";
import { POST as about } from "@/app/api/ecom-sites/about/route";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, writeFile, rename, readFile, stat, readdir, unlink, link, utimes, rmdir } from "node:fs/promises";
import path from "node:path";
import { STORAGE_ROOT } from "@/lib/storage-root";
import { getEcomSite, updateEcomSite } from "./store";
import { keepImagesIn } from "./media-store";
import { getKieTask } from "@/lib/studio/kie";
import { evaluateSite } from "./checklist";
import type { EcomSite } from "./types";

type Shot = {
  key: string;
  state: "new" | "sending" | "waiting" | "saved" | "failed";
  attempts: number;
  task?: string;
  since?: number;
  file?: string;
  issue?: string;
};
type Batch = {
  siteId: string;
  created: number;
  status: "queued" | "running" | "complete" | "partial";
  shots: Shot[];
  issue?: string;
  checks?: number;
};

const dir = path.join(STORAGE_ROOT, ".msgate-cache", "image-queue");
const lock = path.join(dir, "worker.lock");
const filename = (id: string) => path.join(dir, createHash("sha256").update(id).digest("hex") + ".json");
const active = (b: Batch) => b.status === "queued" || b.status === "running";
const missing = (e: unknown) => (e as NodeJS.ErrnoException)?.code === "ENOENT";

async function save(batch: Batch, exclusive = false) {
  const file = filename(batch.siteId);
  const tmp = file + "." + randomUUID();
  await writeFile(tmp, JSON.stringify(batch), { mode: 0o600 });
  try {
    if (exclusive) await link(tmp, file);
    else await rename(tmp, file);
  } finally {
    await unlink(tmp).catch(() => {});
  }
}

async function loadBatches() {
  await mkdir(dir, { recursive: true });
  const files = (await readdir(dir)).filter(f => /^[a-f0-9]{64}\.json$/.test(f));
  return (await Promise.all(files.map(async file => JSON.parse(await readFile(path.join(dir, file), "utf8")) as Batch)))
    .sort((a,b) => a.created - b.created);
}

function expected(site: EcomSite) {
  return [...site.products.map(p => "product:" + p.handle), "hero", "hero-mobile",
    ...site.categories.slice(0,4).map(c => "category:" + c.id), "lifestyle:0", "lifestyle:1", "about"];
}

export async function enqueueImages(id: string, retry = false) {
  const site = await getEcomSite(id);
  if (!site || site.status !== "draft" || !site.products.length) throw Error("Brouillon avec produits requis");
  const previous = (await loadBatches()).find(b => b.siteId === id);
  if (previous) {
    if (!retry || previous.status !== "partial") return;
    if (previous.shots.some(s => s.issue === "Envoi incertain")) throw Error("Vérifie les envois incertains dans le studio avant une relance.");
    const keys = expected(site);
    if (keys.join("|") !== previous.shots.map(s => s.key).join("|")) throw Error("Catalogue modifié, vérifie les visuels dans l’éditeur.");
    for (const s of previous.shots) {
      if (s.state === "saved") continue;
      s.state = s.task ? "waiting" : "new";
      s.since = Date.now();
      s.attempts = 0;
      delete s.issue;
    }
    previous.status = "queued";
    previous.created = Date.now();
    delete previous.issue;
    await save(previous);
    return;
  }
  if (retry) throw Error("Génération introuvable");
  const shots = expected(site).map(key => ({ key, state: "new" as const, attempts: 0 }));
  try {
    await save({ siteId:id, created:Date.now(), status:"queued", shots }, true);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}

export async function imageRuns() {
  const jobs = (await loadBatches()).reverse().filter((b,i) => active(b) || i < 12);
  const rows = await Promise.all(jobs.map(async b => {
    const site = await getEcomSite(b.siteId);
    if (!site) return null;
    const tally = (shots: Shot[]) => ({ done: shots.filter(s => s.state === "saved").length, total: shots.length });
    const packs = tally(b.shots.filter(s => s.key.startsWith("product:")));
    const media = tally(b.shots.filter(s => !s.key.startsWith("product:")));
    const failed = b.shots.filter(s => s.state === "failed");
    const uncertain = failed.some(s => s.issue === "Envoi incertain");
    const step = b.status === "queued" ? "En attente" : b.status === "running" ? "Génération sur le serveur" :
      b.status === "complete" ? (b.checks ? "Images enregistrées · checklist à vérifier" : "Images enregistrées") :
      b.issue || (uncertain ? "Envoi incertain · vérifier dans le studio" : "Images manquantes");
    return { siteId:b.siteId, brand:site.brandName, slug:site.slug, packs, media, step,
      finished:!active(b), partial:b.status === "partial", retryable:b.status === "partial" && !uncertain,
      missing:failed.map(s => s.key).join(", "), created:b.created };
  }));
  return rows.filter(Boolean);
}

function current(site: EcomSite, key: string) {
  if (key.startsWith("product:")) return site.products.find(p => p.handle === key.slice(8))?.imageUrl;
  if (key.startsWith("category:")) return site.categories.find(c => c.id === key.slice(9))?.imageUrl;
  if (key.startsWith("lifestyle:")) return site.lifestyleUrls?.[Number(key.slice(10))];
  if (key === "about") return site.aboutImageUrl;
  return key === "hero" ? site.heroImageUrl : site.heroMobileImageUrl;
}

async function verified(file?: string) {
  if (!file || !/^\/api\/media\/[a-z0-9_-]+\.(png|jpg|gif|webp)$/i.test(file)) return false;
  const info = await stat(path.join(STORAGE_ROOT, "data", "media", path.basename(file))).catch(() => null);
  if (!info?.isFile() || info.size < 100) return false;
  try {
    const { default: sharp } = await import("sharp");
    const meta = await sharp(path.join(STORAGE_ROOT, "data", "media", path.basename(file))).metadata();
    return !!meta.width && !!meta.height;
  } catch { return false; }
}

async function attach(id: string, key: string, file: string) {
  const site = await getEcomSite(id);
  if (!site || site.status !== "draft") throw Error("Brouillon indisponible");
  const patch: Partial<EcomSite> = {};
  if (key.startsWith("product:")) {
    patch.products = site.products.map(p => {
      if (p.handle !== key.slice(8)) return p;
      const documented = p.packagingMode === "documented" && p.packagingReferenceUrl;
      return { ...p, imageUrl:file, packagingTaskId:null, imageInfo:{
        kind:documented ? "brand-pack" : "product-photo", reference:documented ? "verified-pack" : "source",
        forName:p.name, at:new Date().toISOString(),
      }};
    });
  } else if (key.startsWith("category:")) {
    patch.categories = site.categories.map(c => c.id === key.slice(9) ? { ...c, imageUrl:file } : c);
  } else if (key.startsWith("lifestyle:")) {
    patch.lifestyleUrls = [...(site.lifestyleUrls ?? [])];
    patch.lifestyleUrls[Number(key.slice(10))] = file;
  } else if (key === "about") {
    patch.aboutImageUrl = file;
    patch.aboutTaskId = null;
  } else if (key === "hero") patch.heroImageUrl = file;
  else patch.heroMobileImageUrl = file;
  const saved = await updateEcomSite(id, patch);
  if (!saved || current(saved,key) !== file) throw Error("Image non enregistrée");
}

async function submit(siteId: string, key: string) {
  // Appels internes aux mêmes services que le Studio, sans cookie ni URL publique.
  const product = key.startsWith("product:");
  const route = product ? packaging : key === "about" ? about : media;
  const response = await route(new Request("http://localhost/internal", {
    method:"POST", body:JSON.stringify({ action:"generate", siteId, handles:[key.slice(8)], slot:key, background:true }),
  }));
  const data = await response.json();
  if (!response.ok) return null;
  const task = key === "about" ? data.taskId : data.jobs?.[0]?.taskId;
  return typeof task === "string" && task ? task : null;
}

function fail(s: Shot, issue: string) {
  s.state = "failed";
  s.issue = issue;
}

async function advance(b: Batch) {
  const site = await getEcomSite(b.siteId);
  if (!site || site.status !== "draft" || expected(site).join("|") !== b.shots.map(s => s.key).join("|")) {
    b.issue = "Brouillon ou catalogue modifié";
    b.status = "partial";
    return save(b);
  }
  b.status = "running";
  for (const s of b.shots) {
    if (s.state === "sending") fail(s, "Envoi incertain");
    if (s.state !== "waiting" || !s.task) continue;
    if (Date.now() - (s.since ?? b.created) > 2 * 3600_000) {
      fail(s, "Réponse en attente");
      continue;
    }
    try {
      const task = await getKieTask(s.task);
      if (task.state === "fail" || task.state === "failed") {
        delete s.task;
        if (s.attempts < 2) s.state = "new";
        else fail(s,"Échec du studio");
      } else if (task.urls[0]) {
        const file = await keepImagesIn(task.urls[0]);
        if (!await verified(file)) throw Error("Téléchargement incomplet");
        await attach(b.siteId, s.key, file);
        s.file = file;
        s.state = "saved";
      } else continue;
      await save(b);
    } catch {
      // Reprendre le même identifiant au prochain passage, sans nouvel achat.
      continue;
    }
  }
  const packs = b.shots.filter(s => s.key.startsWith("product:"));
  const pending = (s: Shot) => s.state === "new" || s.state === "waiting";
  const stage = packs.some(pending) ? packs : b.shots;
  if (stage === b.shots && packs.some(s => s.state === "failed")) {
    b.status = "partial";
    b.issue = "Photos produit manquantes · scènes suspendues";
    return save(b);
  }
  let capacity = 5 - stage.filter(s => s.state === "waiting").length;
  for (const s of stage) {
    if (s.state !== "new" || capacity <= 0) continue;
    capacity--;
    s.state = "sending";
    s.attempts++;
    s.since = Date.now();
    await save(b);
    try {
      const id = await submit(b.siteId, s.key);
      if (id) { s.task = id; s.state = "waiting"; }
      else fail(s, "Création à vérifier");
    } catch { fail(s,"Envoi incertain"); }
    await save(b);
    await new Promise(resolve => setTimeout(resolve, 950));
  }
  if (!b.shots.some(pending)) {
    const final = await getEcomSite(b.siteId);
    if (!final) { b.status = "partial"; return save(b); }
    for (const s of b.shots) {
      if (s.state === "saved" && (current(final,s.key) !== s.file || !await verified(s.file))) {
        fail(s,"Image absente");
      }
    }
    try {
      b.checks = evaluateSite(final).filter(c => c.status !== "ok").length;
    } catch {
      b.checks = 1;
    }
    b.status = b.shots.every(s => s.state === "saved") ? "complete" : "partial";
  }
  await save(b);
}

// Un seul consommateur, y compris durant le chevauchement des conteneurs Coolify.
export async function tickImages() {
  if (!(await loadBatches()).some(active)) return;
  try { await mkdir(lock); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const info = await stat(lock).catch(() => null);
    if (info && Date.now() - info.mtimeMs > 120_000) await rmdir(lock).catch(() => {});
    return;
  }
  const beat = setInterval(() => { const now = new Date(); void utimes(lock,now,now).catch(() => {}); }, 15000);
  try {
    const batch = (await loadBatches()).find(active);
    if (batch) {
      try { await advance(batch); }
      catch (error) {
        // Le fichier fait foi si une écriture s'est interrompue.
        console.error("File images : passage interrompu", (error as Error).name);
      }
    }
  } finally {
    clearInterval(beat);
    await rmdir(lock).catch(e => { if (!missing(e)) throw e; });
  }
}

export function startImageQueue() {
  if (process.env.NEXT_PHASE === "phase-production-build" || process.env.VERCEL) return;
  const g = globalThis as typeof globalThis & { __imageQueue?: boolean };
  if (g.__imageQueue) return;
  g.__imageQueue = true;
  const run = async () => {
    try { await tickImages(); }
    catch { console.error("File images : reprise au prochain passage"); }
    setTimeout(run, 6000).unref();
  };
  setTimeout(run, 5000).unref();
}
