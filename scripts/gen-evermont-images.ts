import { writeFile } from "fs/promises";
import { createTask, getTask } from "../src/lib/kie";

// Usage ponctuel : npx tsx --env-file=.env.local scripts/gen-evermont-images.ts [modèle]
const MODEL = process.argv[2] || "gpt-image-2-text-to-image";
const STYLE =
  "Unposed candid photo taken on an iPhone 15 Pro, natural daylight, true-to-life colors, slight grain, real skin texture with pores and small imperfections, natural hair flyaways, slightly imperfect framing, a little everyday clutter, no studio lighting, no retouching, no HDR glow, not a stock photo. Bright minimalist American studio with white walls, light oak wood and a few deep crimson red accents. No visible text, no logos, no watermarks, screens show only blurred abstract shapes.";
const SHOTS: Array<[string, string, string]> = [
  ["hero", "3:4", "A confident woman growth strategist in her early thirties wearing a deep red knit sweater, sitting on the edge of a white desk, laughing while talking with a male colleague in his twenties who holds a tablet, laptops and coffee cups around them."],
  ["audit", "4:3", "Over-the-shoulder view of a media buyer reviewing a grid of short vertical video ad thumbnails on a large monitor, a red notebook and a pen next to the keyboard, his hand on the mouse."],
  ["ugc", "3:4", "A young woman creator filming herself unboxing a small product with a phone on a handheld gimbal in a bright kitchen, a teammate holding a small LED panel light, both smiling."],
  ["meeting", "16:9", "A small team of four people of mixed backgrounds standing around a high oak table reviewing printed ad mockups and a laptop, red sticky notes on the table, one man pointing at a print, natural light from tall windows."],
  ["founder", "3:4", "A Latino e-commerce founder in his thirties standing in his small warehouse holding an open shipping box, smiling at the camera, metal shelves of packaged products behind him."],
  ["call", "4:3", "A woman account manager in her late twenties on a video call at a tidy desk, wearing wireless earbuds, gesturing while she talks, laptop open, a red ceramic mug and a plant nearby."],
  ["desk", "16:9", "Overhead flat lay of an agency desk: open laptop, a phone showing a blurred social feed, printed report pages with simple colored bar charts, a red pen, sticky notes and a latte."],
  ["studio", "16:9", "Wide shot of a bright minimalist agency studio with white walls, a deep red accent wall, light oak desks, people working on laptops, plants and large windows, soft afternoon light."],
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
        await writeFile(`public/agency/evermont/${name}.src`, Buffer.from(await res.arrayBuffer()));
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
