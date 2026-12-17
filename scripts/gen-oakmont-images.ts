// Usage ponctuel : npx tsx --env-file=.env.local scripts/gen-oakmont-images.ts
import { writeFile } from "fs/promises";
import { createTask, getTask } from "../src/lib/kie";

const STYLE =
  "Candid editorial photo shot on iPhone 15 Pro, natural light, realistic skin, shallow depth of field, modern bright US creative agency office with white walls and warm orange accents, no visible text, no logos, no watermarks.";
const SHOTS: Array<[string, string, string]> = [
  ["hero", "16:9", "Two young marketers (a woman and a man, diverse) collaborating at a standing desk, large monitor showing colorful abstract ad performance charts, laughing, motion and energy."],
  ["strategy", "4:5", "Media buyer in her late twenties reviewing campaign dashboards on a laptop, notebook with handwritten funnel sketch, coffee cup, focused smile."],
  ["creator", "4:5", "Content creator filming a vertical short-form video of a skincare product with a smartphone on a small tripod and a ring light, behind-the-scenes."],
  ["team", "16:9", "Small diverse team meeting around a white table with laptops and sticky notes, whiteboard with arrows, afternoon sun, collaborative atmosphere."],
  ["call", "4:5", "Agency strategist on a video call with a client, wearing headphones, warm desk lamp, friendly gesture, laptop screen slightly visible."],
  ["ecommerce", "4:5", "Flat lay of an e-commerce brand shoot: product boxes, smartphone showing an online store, packaging tape, orange and white props, overhead view."],
  ["office", "16:9", "Wide shot of a bright minimalist agency workspace with plants, orange accent wall, people working at desks in the background, golden hour."],
];

async function main() {
  const tasks = await Promise.all(
    SHOTS.map(async ([name, ratio, prompt]) => ({ name, id: await createTask("nano-banana-2", { prompt: `${prompt} ${STYLE}`, aspect_ratio: ratio, resolution: "2K", output_format: "jpg" }) })),
  );
  console.log("tâches lancées", tasks.length);
  const pending = new Map(tasks.map((task) => [task.name, task.id]));
  for (let round = 0; round < 90 && pending.size; round++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    for (const [name, id] of [...pending]) {
      const task = await getTask(id).catch(() => null);
      if (!task) continue;
      if (task.state === "success" && task.resultUrls[0]) {
        const res = await fetch(task.resultUrls[0]);
        await writeFile(`public/agency/oakmont/${name}.jpg`, Buffer.from(await res.arrayBuffer()));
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
