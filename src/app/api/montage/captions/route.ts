import { execFile } from "child_process";
import { mkdir, readFile, rm, stat } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { promisify } from "util";
import ffmpegPath from "ffmpeg-static";
import { NextResponse } from "next/server";
import { STORAGE_ROOT } from "@/lib/storage-root";
import { createKieTask, getKieTask, isKieDone, isKieFailed, uploadBase64 } from "@/lib/studio/kie";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const run = promisify(execFile);
const MEDIA_DIR = path.join(STORAGE_ROOT, "data", "media");
const TMP = path.join(STORAGE_ROOT, ".msgate-cache", "tmp");

type Body = { clips?: Array<{ url: string; in: number; out: number }> };
type Word = { text: string; start: number; end: number };

/** Un média envoyé par /api/upload : seulement nos fichiers, jamais un chemin libre. */
function mediaPath(url: string) {
  const name = /^\/api\/media\/([A-Za-z0-9]+\.[A-Za-z0-9]+)$/.exec(url)?.[1];
  if (!name) throw new Error(`Média invalide : ${url}`);
  return path.join(MEDIA_DIR, name);
}

async function hasAudio(file: string) {
  let text = "";
  try {
    text = (await run(ffmpegPath as string, ["-hide_banner", "-i", file], { maxBuffer: 8 * 1024 * 1024 })).stderr;
  } catch (error) {
    text = String((error as { stderr?: string }).stderr ?? "");
  }
  return /Stream #.*Audio:/.test(text);
}

/**
 * Les sous-titres automatiques du Montage.
 *
 * La voix du montage (les clips coupés, mis bout à bout, sans la musique) est
 * extraite en un seul fichier son, puis transcrite par ElevenLabs chez Kie, qui
 * rend chaque mot avec son début et sa fin. Les temps sont donc déjà ceux du
 * montage : la page n'a plus qu'à regrouper les mots en lignes.
 */
export async function POST(request: Request) {
  if (!ffmpegPath) return NextResponse.json({ error: "ffmpeg introuvable sur le serveur" }, { status: 500 });
  const body = (await request.json().catch(() => null)) as Body | null;
  const clips = (body?.clips ?? []).filter((clip) => clip.out - clip.in > 0.05);
  if (!clips.length) return NextResponse.json({ error: "Ajoute au moins un clip." }, { status: 400 });

  const out = path.join(TMP, `${randomUUID().replace(/-/g, "")}.m4a`);
  try {
    await mkdir(TMP, { recursive: true });
    const files = clips.map((clip) => mediaPath(clip.url));
    for (const file of files) await stat(file);
    const audio = await Promise.all(files.map(hasAudio));
    if (!audio.some(Boolean)) return NextResponse.json({ error: "Ces vidéos n'ont pas de son : rien à sous-titrer." }, { status: 400 });

    const args: string[] = ["-y", "-hide_banner"];
    files.forEach((file) => args.push("-i", file));
    const filters = clips.map((clip, index) =>
      audio[index]
        ? `[${index}:a]atrim=start=${clip.in.toFixed(3)}:end=${clip.out.toFixed(3)},asetpts=PTS-STARTPTS,aresample=16000,aformat=channel_layouts=mono[a${index}]`
        : `anullsrc=channel_layout=mono:sample_rate=16000,atrim=duration=${(clip.out - clip.in).toFixed(3)}[a${index}]`
    );
    filters.push(`${clips.map((_, index) => `[a${index}]`).join("")}concat=n=${clips.length}:v=0:a=1[voice]`);
    args.push("-filter_complex", filters.join(";"), "-map", "[voice]", "-c:a", "aac", "-b:a", "64k", out);
    await run(ffmpegPath, args, { maxBuffer: 16 * 1024 * 1024, timeout: 120_000 });

    const url = await uploadBase64(`data:audio/mp4;base64,${(await readFile(out)).toString("base64")}`, `montage-voix-${Date.now()}.m4a`);
    const taskId = await createKieTask("elevenlabs/speech-to-text", { audio_url: url });
    let result = "";
    for (let tries = 0; tries < 80; tries += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const task = (await getKieTask(taskId)) as { state?: string; raw?: { resultJson?: string; failMsg?: string } };
      if (isKieFailed(task.state)) throw new Error(task.raw?.failMsg || "La transcription a échoué chez Kie.");
      if (isKieDone(task.state)) {
        result = task.raw?.resultJson ?? "";
        break;
      }
    }
    if (!result) throw new Error("La transcription met trop de temps, réessaie.");

    const parsed = JSON.parse(result) as { resultObject?: { language_code?: string; words?: Array<{ text?: string; start?: number; end?: number; type?: string }> } };
    const words: Word[] = (parsed.resultObject?.words ?? [])
      .filter((word) => word.type === "word" && word.text?.trim() && typeof word.start === "number" && typeof word.end === "number")
      .map((word) => ({ text: word.text!.trim(), start: word.start!, end: word.end! }));
    if (!words.length) return NextResponse.json({ error: "Aucune parole trouvée dans ces vidéos." }, { status: 422 });
    return NextResponse.json({ words, language: parsed.resultObject?.language_code ?? "" });
  } catch (error) {
    const err = error as { stderr?: string; message?: string };
    const detail = String(err.message || err.stderr || "").split("\n").slice(-3).join(" ").trim();
    return NextResponse.json({ error: detail || "Sous-titres impossibles" }, { status: 500 });
  } finally {
    await rm(out, { force: true }).catch(() => undefined);
  }
}
