import { NextResponse } from "next/server";
import { createKieTask, getKieTask, isKieDone, isKieFailed } from "@/lib/studio/kie";
import { keepImagesIn } from "@/lib/ecom-sites/media-store";
import { getBankPage, updateBankPage } from "@/lib/bank-pages/store";
import { bankImagePrompt } from "@/lib/bank-pages/images";
import { BANK_IMAGE_SLOTS, templateOf, type BankImageSlot } from "@/lib/bank-pages/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MODEL = "nano-banana-pro";
const SLOT_IDS = BANK_IMAGE_SLOTS.map((slot) => slot.id) as BankImageSlot[];
const RATIO = Object.fromEntries(BANK_IMAGE_SLOTS.map((slot) => [slot.id, slot.ratio])) as Record<BankImageSlot, string>;
const TRANSIENT = /rate|limit|429|timeout|busy|saturé|too many|frequency|fetch failed|ECONN/i;

type Body = {
  action?: "generate" | "status" | "remove";
  pageId?: string;
  /** Les emplacements à (re)générer ; tous si absent. */
  slots?: string[];
  /** La consigne photo, en français ; gardée sur la page. */
  brief?: string;
  slot?: string;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Les photos de la page agence, générées par le Studio IA (Kie, crédits de
 * Mady) en Nano Banana Pro 2K.
 *
 * - generate : lance une génération par emplacement et note les tâches sur la page ;
 * - status : relève les tâches finies, recopie les images sur notre disque
 *   (les adresses Kie expirent) et les pose sur la page ;
 * - remove : retire la photo d'un emplacement.
 *
 * Les tâches vivent sur la page : fermer l'onglet ne perd rien, la relève
 * reprend à la prochaine ouverture.
 */
export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  }
  if (!body.pageId) return NextResponse.json({ error: "pageId requis" }, { status: 400 });
  const page = await getBankPage(body.pageId);
  if (!page) return NextResponse.json({ error: "Page introuvable" }, { status: 404 });

  if (body.action === "remove") {
    const slot = body.slot as BankImageSlot;
    if (!SLOT_IDS.includes(slot)) return NextResponse.json({ error: "Emplacement inconnu" }, { status: 400 });
    const images = { ...(page.images ?? {}) };
    delete images[slot];
    return NextResponse.json({ page: await updateBankPage(page.id, { images }) });
  }

  if (body.action === "generate") {
    if (typeof body.brief === "string") await updateBankPage(page.id, { imageBrief: body.brief.slice(0, 2000) });
    const slots = (body.slots?.length ? body.slots : SLOT_IDS).filter((slot): slot is BankImageSlot => SLOT_IDS.includes(slot as BankImageSlot));
    if (!slots.length) return NextResponse.json({ error: "Aucun emplacement valide" }, { status: 400 });

    const template = templateOf(page);
    const started: Partial<Record<BankImageSlot, string>> = {};
    const errors: Partial<Record<BankImageSlot, string>> = {};
    for (const [index, slot] of slots.entries()) {
      if (index > 0) await wait(400);
      try {
        started[slot] = await createKieTask(MODEL, {
          prompt: bankImagePrompt(page, slot, template),
          aspect_ratio: RATIO[slot],
          resolution: "2K",
          output_format: "png",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Génération impossible";
        errors[slot] = TRANSIENT.test(message) ? "Kie saturé — relance cette photo dans un instant" : message;
      }
    }
    // Relu après les appels : une relève qui a tourné entre-temps n'est pas écrasée.
    const fresh = (await getBankPage(page.id)) ?? page;
    const updated = await updateBankPage(page.id, { imageTasks: { ...(fresh.imageTasks ?? {}), ...started } });
    if (!Object.keys(started).length) {
      return NextResponse.json({ error: Object.values(errors)[0] ?? "Génération impossible", errors, page: updated }, { status: 502 });
    }
    return NextResponse.json({ page: updated, errors });
  }

  if (body.action === "status") {
    const tasks = Object.entries(page.imageTasks ?? {}) as Array<[BankImageSlot, string]>;
    if (!tasks.length) return NextResponse.json({ page, errors: {}, pending: 0 });

    const done: Partial<Record<BankImageSlot, { taskId: string; url: string | null; error?: string }>> = {};
    await Promise.all(
      tasks.map(async ([slot, taskId]) => {
        try {
          const task = await getKieTask(taskId);
          if (isKieDone(task.state) && task.urls[0]) {
            done[slot] = { taskId, url: await keepImagesIn(task.urls[0]) };
          } else if (isKieFailed(task.state) || (isKieDone(task.state) && !task.urls[0])) {
            done[slot] = { taskId, url: null, error: task.failMsg || "La génération a échoué" };
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : "";
          // Une limite de cadence ne veut pas dire que la tâche a échoué : on repassera.
          if (!TRANSIENT.test(message)) done[slot] = { taskId, url: null, error: message || "Statut illisible" };
        }
      })
    );

    const errors: Partial<Record<BankImageSlot, string>> = {};
    const fresh = (await getBankPage(page.id)) ?? page;
    const images = { ...(fresh.images ?? {}) };
    const imageTasks = { ...(fresh.imageTasks ?? {}) };
    let changed = false;
    for (const [slot, result] of Object.entries(done) as Array<[BankImageSlot, { taskId: string; url: string | null; error?: string }]>) {
      // Une régénération relancée entre-temps a remplacé la tâche : on ne touche à rien.
      if (imageTasks[slot] !== result.taskId) continue;
      delete imageTasks[slot];
      if (result.url) images[slot] = result.url;
      else errors[slot] = result.error ?? "La génération a échoué";
      changed = true;
    }
    const updated = changed ? await updateBankPage(page.id, { images, imageTasks }) : fresh;
    return NextResponse.json({ page: updated, errors, pending: Object.keys(imageTasks).length });
  }

  return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
}
