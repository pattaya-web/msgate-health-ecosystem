import { writeFile } from "fs/promises";
import sharp from "sharp";
import { createTask, getTask } from "../src/lib/kie";

// Usage ponctuel : npx tsx --env-file=.env.local scripts/gen-sage-images.ts [modèle]
// Photos du site d'agence SageResearch Growth (SAGERESEARCH OKH LLC), accents violets.
const MODEL = process.argv[2] || "gpt-image-2-text-to-image";
const STYLE =
  "Unposed candid photo taken on an iPhone 15 Pro, natural daylight, true-to-life colors, slight grain, real skin texture with pores and small imperfections, natural hair flyaways, slightly imperfect framing, a little everyday clutter, no studio lighting, no retouching, no HDR glow, not a stock photo. Modern American office with white walls, pale concrete floor, light birch wood and a few deep violet and lavender accents. No visible text, no logos, no watermarks, screens show only blurred abstract shapes.";
const ONLY = process.argv[3] ? new Set(process.argv[3].split(",")) : null;
const ALL: Array<[string, string, string]> = [
  ["hero", "3:4", "A Black woman growth strategist in her thirties in a lavender blazer standing at a glass wall covered with sticky notes and a hand-drawn upward curve, explaining a plan to two colleagues seated at a table with laptops, everyone engaged and relaxed."],
  ["workshop", "16:9", "A small team of five people of mixed backgrounds around a long birch table in a workshop, one man drawing a simple funnel on a whiteboard, violet sticky notes, laptops and coffee cups, late morning light from big windows."],
  ["b2b", "4:3", "A business owner in his fifties with a short grey beard on a video call in his small manufacturing company office, factory floor visible through the window behind him, notebook open, smiling while he listens."],
  ["b2c", "3:4", "A young woman founder of a small skincare brand packing orders at a wooden table in her bright home studio, shipping boxes and tissue paper, her phone propped up showing a blurred social feed."],
  ["analyst", "4:3", "Over-the-shoulder view of a media buyer in his twenties reviewing colorful bar and line charts on two monitors, a violet notebook and a pen next to the keyboard, his hand on the mouse, soft daylight."],
  ["call", "4:3", "A friendly account manager in her late twenties wearing a headset, taking a phone call at a tidy desk, laughing, laptop open, a violet ceramic mug and a small plant nearby."],
  ["handshake", "16:9", "Two people shaking hands across a meeting table after a meeting in a bright modern office, a laptop and printed pages on the table, a colleague smiling in the background, candid moment."],
  ["city", "16:9", "Wide view from inside a modern open-plan office looking toward large windows with a small American downtown skyline at golden hour, a few people working at desks, violet chairs, warm light."],
];
const SHOTS = ONLY ? ALL.filter(([name]) => ONLY.has(name)) : ALL;

async function main() {
  const started = await Promise.all(
    SHOTS.map(async ([name, ratio, prompt]) => {
      try {
        return { name, id: await createTask(MODEL, { prompt: `${prompt} ${STYLE}`, aspect_ratio: ratio, resolution: "2K" }) };
      } catch (error) {
        console.log("refusé", name, ratio, error instanceof Error ? error.message : error);
        return null;
      }
    }),
  );
  const tasks = started.filter((task): task is { name: string; id: string } => Boolean(task));
  console.log("tâches lancées", tasks.length);
  const pending = new Map(tasks.map((task) => [task.name, task.id]));
  for (let round = 0; round < 160 && pending.size; round++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    for (const [name, id] of [...pending]) {
      const task = await getTask(id).catch(() => null);
      if (!task) continue;
      if (task.state === "success" && task.resultUrls[0]) {
        const res = await fetch(task.resultUrls[0]);
        const buffer = Buffer.from(await res.arrayBuffer());
        await writeFile(`public/agency/sage/${name}.webp`, await sharp(buffer).resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer());
        console.log("ok", name, task.creditsConsumed);
        pending.delete(name);
      } else if (task.state === "fail") {
        console.log("échec", name, task.failMsg);
        pending.delete(name);
      }
    }
  }
  console.log("restants", [...pending.keys()].join(",") || "aucun");
}
void main();
