import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";

/**
 * Les exports du Montage, suivis sur le serveur.
 *
 * Un export tourne en tâche de fond : la page peut être fermée, le rendu
 * continue et la vidéo attend au retour. On garde le dernier export de chaque
 * espace (Montage général, Moosha…) sur le disque permanent.
 */

export type MontageExport = {
  id: string;
  status: "running" | "done" | "error";
  startedAt: string;
  finishedAt?: string;
  url?: string;
  width?: number;
  height?: number;
  fps?: number;
  duration?: number;
  error?: string;
};

type Store = Record<string, MontageExport>;

const FILE = path.join(STORAGE_ROOT, ".msgate-cache", "montage-exports.json");

/** Les rendus en cours dans ce processus : un export « en cours » absent d'ici a été coupé par un redémarrage. */
const g = globalThis as unknown as { __montageRunning?: Set<string>; __montageExportQueue?: Promise<unknown> };
const running = (g.__montageRunning ??= new Set<string>());

async function load(): Promise<Store> {
  try {
    return JSON.parse(await readFile(FILE, "utf8")) as Store;
  } catch {
    return {};
  }
}

/** Les écritures passent une par une : deux exports qui finissent ensemble ne s'écrasent pas. */
function update(change: (store: Store) => void): Promise<void> {
  const next = (g.__montageExportQueue ?? Promise.resolve()).then(async () => {
    const store = await load();
    change(store);
    await mkdir(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${process.pid}.${Math.random().toString(36).slice(2, 10)}.tmp`;
    await writeFile(tmp, JSON.stringify(store));
    await rename(tmp, FILE);
  });
  g.__montageExportQueue = next.catch(() => undefined);
  return next;
}

/** Le dernier export d'un espace, ou null. Un rendu coupé par un redémarrage du serveur est marqué en échec. */
export async function latestExport(key: string): Promise<MontageExport | null> {
  const job = (await load())[key];
  if (!job) return null;
  if (job.status === "running" && !running.has(job.id)) {
    const failed: MontageExport = { ...job, status: "error", finishedAt: new Date().toISOString(), error: "Le serveur a redémarré pendant l'export : relance-le." };
    await update((store) => {
      if (store[key]?.id === job.id) store[key] = failed;
    }).catch(() => undefined);
    return failed;
  }
  return job;
}

export function isRunning(id: string) {
  return running.has(id);
}

/**
 * Lance un rendu en tâche de fond et renvoie tout de suite sa fiche.
 * `work` fabrique la vidéo ; son résultat (ou son erreur) est noté à la fin.
 */
export async function startExport(
  key: string,
  id: string,
  work: () => Promise<{ url: string; width: number; height: number; fps: number; duration: number }>
): Promise<MontageExport> {
  const job: MontageExport = { id, status: "running", startedAt: new Date().toISOString() };
  running.add(id);
  await update((store) => {
    store[key] = job;
  });
  void work()
    .then((result) => ({ ...job, ...result, status: "done" as const, finishedAt: new Date().toISOString() }))
    .catch((error: unknown) => ({ ...job, status: "error" as const, finishedAt: new Date().toISOString(), error: error instanceof Error ? error.message : "Rendu impossible" }))
    .then(async (done) => {
      // Un export plus récent du même espace a pris la place : on ne l'écrase pas.
      await update((store) => {
        if (store[key]?.id === id) store[key] = done;
      }).catch(() => undefined);
      running.delete(id);
    });
  return job;
}
