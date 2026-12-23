import { readDB, writeDB } from "@/lib/db";
import { warmThumb } from "@/lib/thumbs";
import type { Generation } from "@/lib/types";
import { downloadToMedia } from "./media";

/**
 * Garde les résultats sur le serveur.
 *
 * KIE héberge les images et vidéos générées sur des adresses temporaires
 * (tempfile.*) qu'il efface au bout de quelques jours : la galerie gardait la
 * ligne mais plus le fichier. Dès qu'une génération réussit, ses fichiers
 * sont recopiés dans data/media et la génération pointe sur la copie
 * (`resultUrls`), l'adresse d'origine restant dans `remoteUrls`.
 *
 * Travail de fond : la réponse au navigateur ne l'attend pas, et un échec
 * (réseau) est simplement retenté au prochain sondage.
 */

const g = globalThis as unknown as { __studioKeep?: Map<string, number> };
/** id de génération → heure du dernier essai (en cours ou raté). */
const tried = (g.__studioKeep ??= new Map<string, number>());
const RETRY_MS = 5 * 60_000;
/** Au-delà, le fichier a de toute façon disparu chez KIE : inutile d'insister. */
const MAX_AGE_MS = 14 * 24 * 3600_000;

const isRemote = (url: string) => /^https?:\/\//.test(url);

function needsKeeping(gen: Generation) {
  if (gen.state !== "success" || !gen.resultUrls?.some(isRemote)) return false;
  return Date.now() - new Date(gen.updatedAt || gen.createdAt).getTime() < MAX_AGE_MS;
}

async function keep(id: string) {
  const gen = readDB().generations.find((x) => x.id === id);
  if (!gen || !needsKeeping(gen)) return;
  const local: string[] = [];
  for (const url of gen.resultUrls) {
    // `trusted` : l'adresse vient de la réponse de KIE, pas d'un utilisateur.
    local.push(isRemote(url) ? (await downloadToMedia(url, { trusted: true })).url : url);
  }
  // La base a pu bouger pendant le téléchargement : on repart de la ligne du moment.
  const db = readDB();
  const fresh = db.generations.find((x) => x.id === id);
  if (!fresh) return;
  fresh.remoteUrls = gen.resultUrls.filter(isRemote);
  fresh.resultUrls = local;
  writeDB(db);
  for (const url of local) warmThumb(url);
  tried.delete(id);
}

/** Lance la copie d'une génération réussie (sans attendre). */
export function keepResults(gen: Generation) {
  if (!needsKeeping(gen)) return;
  const last = tried.get(gen.id) ?? 0;
  if (Date.now() - last < RETRY_MS) return;
  tried.set(gen.id, Date.now());
  void keep(gen.id).catch(() => {
    /* retenté au prochain sondage, passé RETRY_MS */
  });
}

/** Rattrapage : les réussites récentes encore hébergées chez KIE (callback, essai raté), trois à la fois. */
export function keepPending(gens: Generation[]) {
  let started = 0;
  for (const gen of gens) {
    if (started >= 3) break;
    if (!needsKeeping(gen) || Date.now() - (tried.get(gen.id) ?? 0) < RETRY_MS) continue;
    keepResults(gen);
    started += 1;
  }
}
