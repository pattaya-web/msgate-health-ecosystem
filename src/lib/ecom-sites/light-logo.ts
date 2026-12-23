import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { LIGHT_LOGO, getEcomSiteBySlug } from "@/lib/ecom-sites/store";
import type { EcomSite } from "@/lib/ecom-sites/types";
import { MEDIA_DIR } from "@/lib/thumbs";

/**
 * Le logo servi en fichier léger au lieu d'être collé dans la page.
 *
 * Un logo généré est un PNG de 2 à 3 Mo gardé en data URL dans la boutique :
 * il repartait en entier dans chaque page (3,7 Mo) et dans chaque ouverture de
 * l'éditeur. On en tire une fois une version de 600 px de large, transparence
 * comprise, servie par /api/media et gardée en cache par le navigateur.
 * L'original ne bouge pas dans la boutique : les packagings s'en servent.
 */

const run = promisify(execFile);
const known = new Map<string, Promise<string | null>>();
/** Évite de rehacher 3 Mo à chaque page : l'adresse suit la boutique tant que son logo est le même. */
const bySite = new WeakMap<EcomSite, { source: string; url: string }>();

async function write(source: string, file: string) {
  const out = path.join(MEDIA_DIR, file);
  if (await fs.stat(out).catch(() => null)) return `/api/media/${file}`;
  const base = path.join(MEDIA_DIR, `.${file}.${process.pid}`);
  try {
    await fs.mkdir(MEDIA_DIR, { recursive: true });
    await fs.writeFile(`${base}.src`, Buffer.from(source.slice(source.indexOf(",") + 1), "base64"));
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", `${base}.src`, "-frames:v", "1", "-vf", "scale='min(600,iw)':-2", `${base}.png`], { timeout: 30_000 });
    await fs.rename(`${base}.png`, out);
    return `/api/media/${file}`;
  } catch {
    // Format que ffmpeg ne lit pas (SVG) : la page garde le logo d'origine.
    return null;
  } finally {
    await Promise.all([`${base}.src`, `${base}.png`].map((name) => fs.rm(name, { force: true }).catch(() => undefined)));
  }
}

export async function withLightLogo(site: EcomSite): Promise<EcomSite> {
  const source = site.logoDataUrl;
  // En dessous, l'image collée dans la page coûte moins qu'une requête de plus.
  if (!source?.startsWith("data:image/") || source.length < 20_000) return site;
  let url = bySite.get(site)?.source === source ? bySite.get(site)!.url : null;
  if (!url) {
    const file = `logo${createHash("sha1").update(source).digest("hex")}.png`;
    let job = known.get(file);
    if (!job) {
      job = write(source, file);
      known.set(file, job);
    }
    url = await job;
    if (!url || !LIGHT_LOGO.test(url)) return site;
    bySite.set(site, { source, url });
  }
  return { ...site, logoDataUrl: url };
}

/** La boutique telle que ses pages publiques l'affichent. */
export async function getStorefrontSite(slug: string) {
  const site = await getEcomSiteBySlug(slug);
  return site ? withLightLogo(site) : null;
}
