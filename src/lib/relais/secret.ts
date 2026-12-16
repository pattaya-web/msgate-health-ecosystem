import crypto from "node:crypto";

/**
 * Les mots de passe des boîtes de Relais, chiffrés avant d'être posés sur le
 * disque (AES-256-GCM).
 *
 * Le closer garde le sien en clair dans son fichier (src/lib/closer/store.ts) ;
 * ici il y a une boîte par client et le fichier part dans les copies de
 * secours toutes les quinze minutes, alors on chiffre. La clé est dérivée de
 * `RELAIS_KEY` si elle existe, sinon de `AUTH_SECRET` — déjà en place en
 * production — pour n'avoir aucune variable de plus à poser dans Coolify.
 *
 * Conséquence à connaître : changer `AUTH_SECRET` sans poser `RELAIS_KEY`
 * rend les mots de passe illisibles, et il faut les retaper.
 */

function key(): Buffer {
  const material = process.env.RELAIS_KEY || process.env.AUTH_SECRET || "";
  if (!material) throw new Error("Relais : ni RELAIS_KEY ni AUTH_SECRET ne sont posées.");
  // scrypt : une clé de 32 octets à partir d'un secret de n'importe quelle longueur.
  return crypto.scryptSync(material, "relais-mailbox-v1", 32);
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

export function decryptSecret(payload: string): string {
  const [ivPart, tagPart, dataPart] = payload.split(":");
  if (!ivPart || !tagPart || !dataPart) throw new Error("Mot de passe illisible (format).");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(ivPart, "base64"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, "base64")), decipher.final()]).toString("utf8");
}

/** Vrai quand le chiffrement est utilisable (sinon : aucune boîte ne peut être ajoutée). */
export function secretReady() {
  return Boolean(process.env.RELAIS_KEY || process.env.AUTH_SECRET);
}
