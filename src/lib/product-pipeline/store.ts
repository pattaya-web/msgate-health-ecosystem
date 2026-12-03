import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";
import {
  applyPatch,
  emptyProduct,
  fromAirtable,
  PLATFORMS,
  PRIORITIES,
  REFILLS,
  STAGES,
  STATUSES,
  VIDEO_STATUSES,
  type PipelineProduct,
  type PlatformId,
  type ProductPatch,
  type StageId,
  type TextField,
} from "@/lib/product-pipeline/types";

/**
 * Le pipeline produits, gardé sur le disque du serveur (un seul fichier JSON) :
 * Mady et Alexander lisent et écrivent la même liste. Les écritures passent
 * une par une, et chaque modification n'envoie que les champs changés : deux
 * personnes qui touchent deux champs différents du même produit ne
 * s'écrasent pas.
 */

const FILE = path.join(STORAGE_ROOT, "data", "product-pipeline.json");
const MAX_PRODUCTS = 5000;

type State = { products: PipelineProduct[] | null; queue: Promise<unknown>; version: number };
const state = ((globalThis as typeof globalThis & { __msgateProductPipeline?: State }).__msgateProductPipeline ??= {
  products: null,
  queue: Promise.resolve(),
  version: 0,
});

export async function listProducts(): Promise<PipelineProduct[]> {
  if (state.products) return state.products;
  try {
    const parsed = JSON.parse(await readFile(FILE, "utf8")) as { products?: PipelineProduct[]; version?: number };
    state.products = Array.isArray(parsed.products) ? parsed.products : [];
    state.version = typeof parsed.version === "number" ? parsed.version : 0;
  } catch {
    state.products = [];
  }
  return state.products;
}

/** Un numéro qui monte à chaque écriture : le navigateur ne relit la liste que s'il a changé. */
export async function pipelineVersion() {
  await listProducts();
  return state.version;
}

async function persist(products: PipelineProduct[]) {
  const version = state.version + 1;
  await mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify({ version, products }, null, 1));
  await rename(tmp, FILE);
  state.products = products;
  state.version = version;
}

function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = state.queue.then(task, task);
  state.queue = run.catch(() => undefined);
  return run;
}

export function addProduct(patch: ProductPatch, who: string) {
  return serial(async () => {
    const base = emptyProduct(randomUUID(), who);
    const { product } = applyPatch(base, { ...patch, status: patch.status ?? "todo" }, who);
    // L'ajout n'est pas un « changement » : l'historique commence à l'étape choisie.
    product.history = [{ at: product.createdAt, who, kind: "create", from: null, to: product.stage }];
    product.stageSince = product.createdAt;
    await persist([product, ...(await listProducts())].slice(0, MAX_PRODUCTS));
    return product;
  });
}

export function updateProduct(id: string, patch: ProductPatch, who: string) {
  return serial(async () => {
    const products = await listProducts();
    const current = products.find((p) => p.id === id);
    if (!current) return null;
    const result = applyPatch(current, patch, who);
    await persist(products.map((p) => (p.id === id ? result.product : p)));
    return result;
  });
}

export function deleteProduct(id: string) {
  return serial(async () => {
    const products = await listProducts();
    const next = products.filter((p) => p.id !== id);
    if (next.length === products.length) return false;
    await persist(next);
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Import depuis Airtable (table « Meta » de la base US / MAINSHEET / TODO) */
/* ------------------------------------------------------------------ */

export type AirtableRecordInput = { id?: unknown; createdTime?: unknown; fields?: unknown };

/** Les colonnes Airtable → nos champs texte. */
const AIRTABLE_TEXT: Record<string, TextField> = {
  "Product name": "name",
  "Original Product Link": "originalLink",
  "Creatives/SpyTool Link": "spyLink",
  "Product Output Link": "outputLink",
  "Original Price": "originalPrice",
  "Sale Price": "salePrice",
  "Creative Drive Picture": "drivePictures",
  "Creative Drive Video": "driveVideos",
  "Script Video": "script",
  "Notes Refill": "refillNotes",
  "TikTok Ad Account(s)": "tiktokAccounts",
  "Facebook Ad Account(s)": "facebookAccounts",
  "Scaling-Testing Creatives Link": "scalingTestingLink",
  "Hyper-Scaling Creatives Link": "hyperScalingLink",
  "Creative Picture Scalling": "scalingPictures",
};

function optionName(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && typeof (value as { name?: unknown }).name === "string") return (value as { name: string }).name;
  return null;
}

/**
 * Ajoute les enregistrements Airtable qui ne sont pas déjà là (même identifiant
 * Airtable, ou même nom de produit). Ne modifie jamais un produit existant.
 */
export function importAirtable(records: AirtableRecordInput[], who: string) {
  return serial(async () => {
    const products = await listProducts();
    const knownIds = new Set(products.map((p) => p.airtableId).filter(Boolean));
    const knownNames = new Set(products.map((p) => p.name.trim().toLowerCase()).filter(Boolean));
    const added: PipelineProduct[] = [];
    let skipped = 0;
    for (const record of records.slice(0, 2000)) {
      const fields = record.fields && typeof record.fields === "object" ? (record.fields as Record<string, unknown>) : {};
      const airtableId = typeof record.id === "string" ? record.id : undefined;
      const name = typeof fields["Product name"] === "string" ? (fields["Product name"] as string).trim() : "";
      if (!name || (airtableId && knownIds.has(airtableId)) || knownNames.has(name.toLowerCase())) {
        skipped += 1;
        continue;
      }
      const created = typeof record.createdTime === "string" && !Number.isNaN(Date.parse(record.createdTime)) ? record.createdTime : new Date().toISOString();
      const product = emptyProduct(randomUUID(), who, created);
      for (const [column, key] of Object.entries(AIRTABLE_TEXT)) {
        const value = fields[column];
        if (typeof value === "string") product[key] = value.trim().slice(0, 20_000);
      }
      product.name = name.slice(0, 300);
      const stage = (fromAirtable(STAGES, optionName(fields.Stage)) as StageId | null) ?? "input";
      product.stage = stage;
      product.status = fromAirtable(STATUSES, optionName(fields.Status)) ?? "todo";
      product.priority = fromAirtable(PRIORITIES, optionName(fields.Priority)) ?? "";
      const platforms = Array.isArray(fields["Ads Platform"]) ? (fields["Ads Platform"] as unknown[]) : [];
      product.platforms = [...new Set(platforms.map((p) => fromAirtable(PLATFORMS, optionName(p))).filter((p): p is PlatformId => Boolean(p)))];
      product.videoStatus = fromAirtable(VIDEO_STATUSES, optionName(fields["Video Statut"])) ?? "";
      product.refill = fromAirtable(REFILLS, optionName(fields["Refill Static"])) ?? "";
      product.refill2 = fromAirtable(REFILLS, optionName(fields["Refill Static 2"])) ?? "";
      product.airtableId = airtableId;
      product.updatedBy = who;
      product.updatedAt = new Date().toISOString();
      // La date d'entrée dans l'étape n'existe pas dans Airtable : on compte à partir de l'import.
      product.stageSince = product.updatedAt;
      product.history = [{ at: product.updatedAt, who, kind: "create", from: null, to: stage }];
      added.push(product);
      if (airtableId) knownIds.add(airtableId);
      knownNames.add(name.toLowerCase());
    }
    if (added.length) await persist([...added, ...products].slice(0, MAX_PRODUCTS));
    return { added: added.length, skipped };
  });
}
