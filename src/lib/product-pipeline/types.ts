/**
 * Pipeline produits (Mainsheet US) : la copie, dans le CRM, de la base Airtable
 * « US / MAINSHEET / TODO ». Un produit avance d'étape en étape, de l'idée
 * (Product Input) jusqu'au Hyper-Scaling, ou part en Flop.
 *
 * Les deux automatisations d'Airtable sont reprises ici, côté serveur, à chaque
 * changement de statut (voir applyAutomations) :
 *   - statut DONE-OK  → le produit passe à l'étape suivante, statut remis à TO DO ;
 *   - statut FAIL-CUT → le produit part en FLOP.
 *
 * Fichier partagé client / serveur : aucune dépendance Node ici.
 */

export type StageId =
  | "input"
  | "add-store"
  | "page-review"
  | "creatives"
  | "creatives-review"
  | "testing-start"
  | "testing-running"
  | "scaling-creatives"
  | "scaling-review"
  | "scaling-start"
  | "scaling-running"
  | "hyper-start"
  | "hyper-running"
  | "flop";

export type Stage = {
  id: StageId;
  /** Numéro de vue Airtable (« 1.1 »). */
  code: string;
  /** Nom court de la vue Airtable. */
  label: string;
  /** Nom exact de l'option « Stage » dans Airtable (import). */
  airtable: string;
  phase: PhaseId;
  /** Étape où la pub tourne (point vert). */
  running?: boolean;
};

export type PhaseId = "launch" | "testing" | "scaling" | "hyper" | "flop";

export const PHASES: { id: PhaseId; code: string; label: string; color: string }[] = [
  { id: "launch", code: "1", label: "Lancement", color: "#4f8fd6" },
  { id: "testing", code: "2", label: "Testing", color: "#e0913c" },
  { id: "scaling", code: "3", label: "Scaling", color: "#8f6fd6" },
  { id: "hyper", code: "4", label: "Hyper-scaling", color: "#2f9e75" },
  { id: "flop", code: "5", label: "Flop", color: "#d65f5f" },
];

export const STAGES: Stage[] = [
  { id: "input", code: "1.1", label: "Product Input", airtable: "PRODUCT INPUT", phase: "launch" },
  { id: "add-store", code: "1.2", label: "To Add on Store", airtable: "PRODUCT(S) TO ADD ON STORE", phase: "launch" },
  { id: "page-review", code: "1.3", label: "Page To Review", airtable: "PRODUCT PAGE(S) TO REVIEW", phase: "launch" },
  { id: "creatives", code: "1.4", label: "Creative to Create", airtable: "PRODUCT(S) TO CREATE CREATIVES", phase: "launch" },
  { id: "creatives-review", code: "1.5", label: "Creative to Review", airtable: "PRODUCT CREATIVES TO REVIEW", phase: "launch" },
  { id: "testing-start", code: "2.1", label: "Testing to Start", airtable: "PRODUCT TESTING ADS TO START", phase: "testing" },
  { id: "testing-running", code: "2.2", label: "Testing Running", airtable: "TESTING ADS RUNNING", phase: "testing", running: true },
  { id: "scaling-creatives", code: "3.1", label: "Scaling Creatives to Create", airtable: "PRODUCT(S) TO CREATE CREATIVES FOR SCALING", phase: "scaling" },
  { id: "scaling-review", code: "3.2", label: "Scaling Creatives Review", airtable: "PRODUCT(S) CREATIVES FOR SCALING TO REVIEW", phase: "scaling" },
  { id: "scaling-start", code: "3.3", label: "Scaling-Testing to Start", airtable: "PRODUCT TO PUT ON SCALING-TESTING", phase: "scaling" },
  { id: "scaling-running", code: "3.4", label: "Scaling-Testing Running", airtable: "SCALING-TESTING RUNNING", phase: "scaling", running: true },
  { id: "hyper-start", code: "4.1", label: "Hyper to Start", airtable: "PRODUCT TO PUT ON HYPER-SCALING", phase: "hyper" },
  { id: "hyper-running", code: "4.2", label: "Hyper Scaling Running", airtable: "HYPER-SCALING RUNNING", phase: "hyper", running: true },
  { id: "flop", code: "5.1", label: "FLOP", airtable: "FLOP", phase: "flop" },
];

export const STAGE_BY_ID = new Map(STAGES.map((stage) => [stage.id, stage]));

/** L'étape qui suit, dans l'ordre du flux ; null après Hyper Scaling Running et pour Flop. */
export function nextStage(id: StageId): StageId | null {
  if (id === "flop" || id === "hyper-running") return null;
  const index = STAGES.findIndex((stage) => stage.id === id);
  const next = STAGES[index + 1];
  return next && next.id !== "flop" ? next.id : null;
}

export type StatusId = "todo" | "update" | "done" | "fail";

export const STATUSES: { id: StatusId; label: string; airtable: string; color: string }[] = [
  { id: "todo", label: "TO DO", airtable: "TO DO", color: "#4f8fd6" },
  { id: "update", label: "TO UPDATE", airtable: "TO UPDATE", color: "#e0913c" },
  { id: "done", label: "DONE-OK", airtable: "DONE-OK", color: "#2f9e75" },
  { id: "fail", label: "FAIL-CUT", airtable: "FAIL-CUT", color: "#d65f5f" },
];

export type PriorityId = "ultra" | "high" | "medium" | "low" | "pending";

/** Rangées de la plus urgente à la moins urgente (ordre de tri). */
export const PRIORITIES: { id: PriorityId; label: string; airtable: string; color: string }[] = [
  { id: "ultra", label: "ULTRA HIGH", airtable: "ULTRA HIGH", color: "#b4232c" },
  { id: "high", label: "HIGH", airtable: "HIGH", color: "#e0484f" },
  { id: "medium", label: "MEDIUM", airtable: "MEDIUM", color: "#e58a6a" },
  { id: "low", label: "LOW", airtable: "LOW", color: "#c9a3a0" },
  { id: "pending", label: "PENDING", airtable: "PENDING", color: "#d6b43c" },
];

export type PlatformId = "facebook" | "tiktok";

export const PLATFORMS: { id: PlatformId; label: string; airtable: string; color: string }[] = [
  { id: "facebook", label: "Facebook", airtable: "FACEBOOK", color: "#3b6fd6" },
  { id: "tiktok", label: "TikTok", airtable: "TIKTOK", color: "#1f2b30" },
];

export type VideoStatusId = "" | "todo" | "pending" | "delivered";
export const VIDEO_STATUSES: { id: Exclude<VideoStatusId, "">; label: string; airtable: string; color: string }[] = [
  { id: "todo", label: "To do", airtable: "ToDo", color: "#e0913c" },
  { id: "pending", label: "In progress", airtable: "Pending", color: "#d6b43c" },
  { id: "delivered", label: "Delivered", airtable: "Livred", color: "#2f9e75" },
];

export type RefillId = "" | "todo" | "done";
export const REFILLS: { id: Exclude<RefillId, "">; label: string; airtable: string; color: string }[] = [
  { id: "todo", label: "To do", airtable: "ToDo", color: "#d6b43c" },
  { id: "done", label: "Done", airtable: "Done", color: "#2f9e75" },
];

/** Les champs texte d'un produit, dans l'ordre des colonnes Airtable. */
export const TEXT_FIELDS = [
  "name",
  "originalLink",
  "spyLink",
  "outputLink",
  "originalPrice",
  "salePrice",
  "drivePictures",
  "driveVideos",
  "script",
  "refillNotes",
  "tiktokAccounts",
  "facebookAccounts",
  "scalingTestingLink",
  "hyperScalingLink",
  "scalingPictures",
  "notes",
] as const;

export type TextField = (typeof TEXT_FIELDS)[number];

export type HistoryEntry = {
  at: string;
  who: string;
  /** « stage » : changement d'étape ; « status » : changement de statut ; « create » : ajout. */
  kind: "create" | "stage" | "status";
  from: string | null;
  to: string;
  /** Vrai quand l'automatisation a fait le changement (DONE-OK → étape suivante, FAIL-CUT → Flop). */
  auto?: boolean;
};

export type PipelineProduct = Record<TextField, string> & {
  id: string;
  stage: StageId;
  status: StatusId;
  priority: PriorityId | "";
  platforms: PlatformId[];
  videoStatus: VideoStatusId;
  refill: RefillId;
  refill2: RefillId;
  /** L'identifiant de l'enregistrement Airtable d'origine (import), pour ne pas l'importer deux fois. */
  airtableId?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  /** Date d'entrée dans l'étape actuelle (pour « depuis X jours »). */
  stageSince: string;
  history: HistoryEntry[];
};

/** Ce qu'un client peut changer d'un coup sur un produit. */
export type ProductPatch = Partial<Pick<PipelineProduct, TextField | "stage" | "status" | "priority" | "platforms" | "videoStatus" | "refill" | "refill2">>;

const STAGE_IDS = new Set<string>(STAGES.map((s) => s.id));
const STATUS_IDS = new Set<string>(STATUSES.map((s) => s.id));
const PRIORITY_IDS = new Set<string>(PRIORITIES.map((p) => p.id));
const PLATFORM_IDS = new Set<string>(PLATFORMS.map((p) => p.id));
const VIDEO_IDS = new Set<string>(["", ...VIDEO_STATUSES.map((v) => v.id)]);
const REFILL_IDS = new Set<string>(["", ...REFILLS.map((r) => r.id)]);

/** Garde seulement les champs connus et valides d'un patch venu du navigateur ; null si rien de valable. */
export function sanitizePatch(input: unknown): ProductPatch | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const patch: ProductPatch = {};
  for (const key of TEXT_FIELDS) {
    if (typeof raw[key] === "string") patch[key] = (raw[key] as string).slice(0, key === "notes" || key === "script" ? 20_000 : 4_000);
  }
  if (typeof raw.name === "string") patch.name = raw.name.trim().slice(0, 300);
  if (typeof raw.stage === "string" && STAGE_IDS.has(raw.stage)) patch.stage = raw.stage as StageId;
  if (typeof raw.status === "string" && STATUS_IDS.has(raw.status)) patch.status = raw.status as StatusId;
  if (typeof raw.priority === "string" && (raw.priority === "" || PRIORITY_IDS.has(raw.priority))) patch.priority = raw.priority as PriorityId | "";
  if (Array.isArray(raw.platforms)) patch.platforms = [...new Set(raw.platforms.filter((p): p is PlatformId => typeof p === "string" && PLATFORM_IDS.has(p)))];
  if (typeof raw.videoStatus === "string" && VIDEO_IDS.has(raw.videoStatus)) patch.videoStatus = raw.videoStatus as VideoStatusId;
  if (typeof raw.refill === "string" && REFILL_IDS.has(raw.refill)) patch.refill = raw.refill as RefillId;
  if (typeof raw.refill2 === "string" && REFILL_IDS.has(raw.refill2)) patch.refill2 = raw.refill2 as RefillId;
  return Object.keys(patch).length ? patch : null;
}

export type AutomationResult = { product: PipelineProduct; moved: { from: StageId; to: StageId } | null };

/**
 * Applique un patch puis les automatisations, comme Airtable :
 *   - statut passé à DONE-OK → étape suivante et statut TO DO (rien après Hyper Scaling Running) ;
 *   - statut passé à FAIL-CUT → étape FLOP.
 * L'historique garde chaque changement d'étape et de statut, avec son auteur.
 */
export function applyPatch(current: PipelineProduct, patch: ProductPatch, who: string, now = new Date().toISOString()): AutomationResult {
  const product: PipelineProduct = { ...current, ...patch, history: [...current.history] };
  let moved: AutomationResult["moved"] = null;

  if (patch.stage && patch.stage !== current.stage) {
    product.history.push({ at: now, who, kind: "stage", from: current.stage, to: patch.stage });
    product.stageSince = now;
  }
  // Comme dans Airtable, mais aussi quand le produit était déjà en DONE-OK (cliquer « Done » le fait toujours avancer).
  if (patch.status && (patch.status !== current.status || patch.status === "done" || patch.status === "fail")) {
    if (patch.status !== current.status) product.history.push({ at: now, who, kind: "status", from: current.status, to: patch.status });
    if (patch.status === "done") {
      const next = nextStage(product.stage);
      if (next) {
        product.history.push({ at: now, who, kind: "stage", from: product.stage, to: next, auto: true });
        moved = { from: product.stage, to: next };
        product.stage = next;
        product.status = "todo";
        product.stageSince = now;
      }
    } else if (patch.status === "fail" && product.stage !== "flop") {
      product.history.push({ at: now, who, kind: "stage", from: product.stage, to: "flop", auto: true });
      moved = { from: product.stage, to: "flop" };
      product.stage = "flop";
      product.stageSince = now;
    }
  }
  product.history = product.history.slice(-200);
  product.updatedAt = now;
  product.updatedBy = who;
  return { product, moved };
}

export function emptyProduct(id: string, who: string, now = new Date().toISOString()): PipelineProduct {
  const text = Object.fromEntries(TEXT_FIELDS.map((key) => [key, ""])) as Record<TextField, string>;
  return {
    ...text,
    id,
    stage: "input",
    status: "todo",
    priority: "",
    platforms: [],
    videoStatus: "",
    refill: "",
    refill2: "",
    createdAt: now,
    createdBy: who,
    updatedAt: now,
    updatedBy: who,
    stageSince: now,
    history: [{ at: now, who, kind: "create", from: null, to: "input" }],
  };
}

/** Correspondance des valeurs Airtable (nom de l'option) vers nos identifiants, pour l'import. */
export function fromAirtable<T extends { id: string; airtable: string }>(list: T[], name: unknown): T["id"] | null {
  if (typeof name !== "string") return null;
  const wanted = name.trim().toUpperCase();
  return list.find((item) => item.airtable.toUpperCase() === wanted)?.id ?? null;
}

/* ------------------------------------------------------------------ */
/* Colonnes des vues, recopiées des vues Airtable (0.0 → 5.1)          */
/* ------------------------------------------------------------------ */

export type ColumnKey = TextField | "stage" | "status" | "priority" | "platforms" | "videoStatus" | "refill" | "refill2";

/** Les colonnes, avec le nom exact du champ dans Airtable ; la largeur est un minimum (le tableau s'étire sur grand écran). */
export const COLUMNS: Record<ColumnKey, { label: string; kind: "name" | "text" | "link" | "long" | "price" | "select" | "platforms"; width: number }> = {
  name: { label: "Product name", kind: "name", width: 160 },
  stage: { label: "Stage", kind: "select", width: 124 },
  status: { label: "Status", kind: "select", width: 88 },
  priority: { label: "Priority", kind: "select", width: 102 },
  originalLink: { label: "Original Product Link", kind: "link", width: 92 },
  spyLink: { label: "Creatives/SpyTool Link", kind: "link", width: 92 },
  outputLink: { label: "Product Output Link", kind: "link", width: 92 },
  platforms: { label: "Ads Platform", kind: "platforms", width: 70 },
  originalPrice: { label: "Original Price", kind: "price", width: 72 },
  salePrice: { label: "Sale Price", kind: "price", width: 70 },
  drivePictures: { label: "Creative Drive Picture", kind: "link", width: 92 },
  driveVideos: { label: "Creative Drive Video", kind: "link", width: 92 },
  script: { label: "Script Video", kind: "long", width: 116 },
  videoStatus: { label: "Video Statut", kind: "select", width: 92 },
  refill: { label: "Refill Static", kind: "select", width: 86 },
  refill2: { label: "Refill Static 2", kind: "select", width: 92 },
  refillNotes: { label: "Notes Refill", kind: "text", width: 120 },
  tiktokAccounts: { label: "TikTok Ad Account(s)", kind: "text", width: 108 },
  facebookAccounts: { label: "Facebook Ad Account(s)", kind: "text", width: 112 },
  scalingTestingLink: { label: "Scaling-Testing Creatives Link", kind: "link", width: 104 },
  hyperScalingLink: { label: "Hyper-Scaling Creatives Link", kind: "link", width: 104 },
  scalingPictures: { label: "Creative Picture Scalling", kind: "link", width: 100 },
  notes: { label: "Notes", kind: "long", width: 140 },
};

const BASE: ColumnKey[] = ["name", "stage", "status", "priority", "originalLink", "spyLink", "outputLink", "platforms", "originalPrice", "salePrice"];
const CREATIVES: ColumnKey[] = ["drivePictures", "driveVideos", "script", "videoStatus"];

/** Les colonnes visibles de chaque vue, dans l'ordre d'Airtable. */
export const VIEW_COLUMNS: Record<"all" | StageId, ColumnKey[]> = {
  all: [...BASE, ...CREATIVES, "refill"],
  input: ["name", "stage", "status", "priority", "originalLink", "spyLink", "platforms", "originalPrice", "salePrice"],
  "add-store": [...BASE, "refill"],
  "page-review": [...BASE, "drivePictures", "driveVideos", "script"],
  creatives: [...BASE, "drivePictures", "script", "driveVideos", "videoStatus", "refill"],
  "creatives-review": [...BASE, ...CREATIVES],
  "testing-start": [...BASE, "drivePictures", "script", "driveVideos", "videoStatus"],
  "testing-running": [...BASE, ...CREATIVES, "refill"],
  "scaling-creatives": [...BASE, "drivePictures", "script", "driveVideos", "videoStatus"],
  "scaling-review": [...BASE, "drivePictures", "script", "driveVideos", "videoStatus"],
  "scaling-start": [...BASE, ...CREATIVES],
  "scaling-running": [...BASE, ...CREATIVES, "refill", "refillNotes"],
  "hyper-start": [...BASE, "tiktokAccounts", "facebookAccounts", "hyperScalingLink", ...CREATIVES],
  "hyper-running": [...BASE, ...CREATIVES, "refill"],
  flop: [...BASE, "tiktokAccounts", "facebookAccounts", "scalingTestingLink", "hyperScalingLink", "drivePictures", "driveVideos", "script", "scalingPictures", "videoStatus", "refill", "refill2", "refillNotes"],
};
