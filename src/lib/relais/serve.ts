/**
 * Servir une pièce jointe au navigateur : en aperçu quand c'est sans risque
 * (PDF, image, texte, son, vidéo), sinon en téléchargement.
 *
 * Une pièce jointe vient de n'importe qui : un .html ou un .svg ouvert sur
 * notre domaine lirait la session de la personne connectée. Ceux-là partent
 * toujours en téléchargement, et le reste est servi sans exécution possible.
 */

const PREVIEW = /^(application\/pdf|image\/(png|jpe?g|gif|webp|bmp|avif|heic|heif)|text\/plain|text\/csv|audio\/[\w.+-]+|video\/[\w.+-]+)$/i;

const BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  mov: "video/quicktime",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
};

/** Le vrai type d'un fichier : celui annoncé, ou d'après l'extension s'il est vague. */
export function typeOf(filename: string, announced?: string) {
  const clean = (announced ?? "").split(";")[0].trim().toLowerCase();
  if (clean && clean !== "application/octet-stream" && clean !== "binary/octet-stream") return clean;
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXT[ext] ?? "application/octet-stream";
}

export function canPreview(contentType: string) {
  return PREVIEW.test(contentType);
}

export function fileResponse(content: Uint8Array, filename: string, announced: string | undefined, download: boolean) {
  const contentType = typeOf(filename, announced);
  const inline = !download && canPreview(contentType);
  const ascii = filename.replace(/[^\x20-\x7e]+/g, "_").replace(/["\\]/g, "_") || "piece-jointe";
  const headers: Record<string, string> = {
    "Content-Type": contentType.startsWith("text/") ? `${contentType}; charset=utf-8` : contentType,
    "Content-Length": String(content.byteLength),
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=600",
  };
  // Le lecteur PDF du navigateur ne tourne pas dans une page « sandbox » : le PDF n'exécute rien chez nous.
  if (contentType !== "application/pdf") headers["Content-Security-Policy"] = "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'";
  return new Response(new Uint8Array(content), { headers });
}
