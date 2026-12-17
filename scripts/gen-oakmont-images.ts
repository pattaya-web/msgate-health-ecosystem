import { writeFile } from "fs/promises";
import { createTask, getTask } from "../src/lib/kie";

// Usage ponctuel : npx tsx --env-file=.env.local scripts/gen-oakmont-images.ts [modèle]
const MODEL = process.argv[2] || "gpt-image-2-text-to-image";
const STYLE =
  "Unposed candid photo taken on an iPhone 15 Pro by a coworker, natural window daylight, true-to-life colors, slight grain, real skin texture with pores and small imperfections, natural hair flyaways, slightly imperfect framing, everyday clutter, no studio lighting, no retouching, no HDR glow, not a stock photo. Modern bright American creative agency office with white walls and a few warm orange accents. No visible text, no logos, no watermarks.";
const SHOTS: Array<[string, string, string]> = [
  ["hero", "3:4", "Two marketers in their late twenties (a Black woman with curly hair and a South Asian man with glasses) standing at a desk, laughing while looking at a large monitor with colorful abstract performance charts, coffee mugs and a notebook on the desk."],
  ["strategy", "3:4", "A woman media buyer in her late twenties in a knit cardigan, working on a laptop showing campaign dashboards, a paper notebook with a hand-drawn funnel next to her, a half-finished iced coffee, she smiles at something on screen."],
  ["creator", "3:4", "Behind the scenes of a content creator filming a vertical video of a skincare bottle with a phone on a small tripod and a ring light on a wooden table, a teammate partially visible in the foreground."],
  ["team", "4:3", "Five coworkers of mixed backgrounds around a white meeting table with laptops and colorful sticky notes, one woman pointing at the notes, others listening, whiteboard with arrows behind them, late afternoon light."],
  ["call", "3:4", "A woman strategist in her thirties with headphones on a video call, gesturing while she talks, laptop open, warm desk lamp, plants and shelves blurred behind her."],
  ["ecommerce", "4:3", "Overhead shot of a small e-commerce brand packing table: kraft and white shipping boxes with tissue paper, tape, scissors, a phone showing an online store, hands packing an order."],
  ["office", "16:9", "Wide shot of a bright open-plan agency office with an orange accent wall, plants, people working at desks with laptops, large windows with city view, golden hour light."],
];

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
  for (let round = 0; round < 120 && pending.size; round++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    for (const [name, id] of [...pending]) {
      const task = await getTask(id).catch(() => null);
      if (!task) continue;
      if (task.state === "success" && task.resultUrls[0]) {
        const res = await fetch(task.resultUrls[0]);
        await writeFile(`public/agency/oakmont/${name}.src`, Buffer.from(await res.arrayBuffer()));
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
