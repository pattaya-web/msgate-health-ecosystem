import type { BankImageSlot, BankPage, BankTemplateId } from "@/lib/bank-pages/types";

/**
 * Les consignes des photos de la page agence.
 *
 * But : des photos qui passent pour de vraies prises de vue de l'équipe,
 * faites à l'iPhone 15 Pro par quelqu'un de la boîte — pas des photos de
 * banque d'images. Les six emplacements partagent la même équipe, le même
 * bureau et la même lumière, pour que la page tienne comme un seul reportage.
 */

const SCENES: Record<BankImageSlot, string> = {
  hero:
    "Wide candid shot of the small team at work in their open-plan office: three to four people around a large shared desk with laptops, one person standing and pointing at a big monitor showing blurred performance charts, others laughing or focused. Morning daylight from big windows. Feels like a real Tuesday, not a staged ad.",
  team:
    "Candid group moment: five team members gathered around a standing table during a quick stand-up, coffee cups, notebooks, one person mid-sentence, others listening and reacting naturally. Slight motion blur on a hand. Shot from a little distance as if by a colleague.",
  workspace:
    "Over-the-shoulder close shot of one team member working at a desk: laptop with blurred ad-manager style dashboards and creative thumbnails (no readable text), a notebook with handwritten arrows, a phone face-up, a half-finished coffee. Shallow depth of field, natural window light raking across the desk.",
  meeting:
    "Client meeting in a glass-walled meeting room: two people from the agency presenting to a founder across the table, a laptop turned toward the client, genuine engaged expressions, one person gesturing. Photographed through the glass door, with soft reflections.",
  portrait:
    "Environmental portrait of the founder in the office: relaxed, confident, slight genuine smile, arms loosely crossed or hand in pocket, leaning against a desk, colleagues softly out of focus in the background. Eye-level, natural light from the side.",
  city:
    "Street-level photo of the building and neighbourhood where the office is, at golden hour: warm low sun, palm trees or local trees, a few passers-by, cars, real signage blurred and unreadable. Feels like a phone photo taken walking back from lunch.",
};

const MOODS: Record<BankTemplateId, string> = {
  classic: "Bright, clean and airy colour grade.",
  editorial: "Soft, slightly warm film-like grade with gentle contrast, muted colours, magazine reportage feel.",
  noir: "Moody, lower-key light with deep shadows and pools of practical light, evening ambience, rich contrast.",
  bento: "Bright, crisp, modern-tech grade, white and light-wood surfaces, clean daylight.",
  bold: "Punchy, saturated colour, strong daylight with defined shadows, energetic.",
  atlas: "Polished corporate daylight, neutral colours, calm and trustworthy, premium office interior.",
};

/** La consigne envoyée au modèle d'image pour un emplacement. */
export function bankImagePrompt(page: Pick<BankPage, "brandName" | "city" | "region" | "country" | "tagline" | "imageBrief">, slot: BankImageSlot, template: BankTemplateId) {
  const place = [page.city, page.region, page.country].filter(Boolean).join(", ");
  return [
    `Candid documentary photograph for the website of ${page.brandName}, a ${page.tagline || "performance marketing"} agency based in ${place}.`,
    SCENES[slot],
    page.imageBrief?.trim() ? `OPERATOR DIRECTION (written in French — follow it, it overrides the defaults above where they conflict): ${page.imageBrief.trim()}` : "",
    "Same small, believable team across the whole series: mixed genders and backgrounds, ages roughly 25 to 45, smart-casual clothes (knitwear, overshirts, plain tees, no suits), real hairstyles. Office: modern but lived-in, plants, cables, sticky notes, books.",
    MOODS[template],
    "SHOT ON IPHONE 15 PRO main camera, 24mm, natural HDR, true-to-life colours, fine sensor noise in shadows, slight lens softness at the edges, real depth of field from the phone's portrait look only where it makes sense.",
    "PHOTOGRAPH, never an illustration, never a 3D render. Real skin with pores and small imperfections, real fabric creases, real reflections, consistent shadows from one light source.",
    "No text, no logos, no brand names, no watermarks, no captions anywhere in the image; every screen shows blurred, unreadable interfaces.",
    "AVOID: stock-photo posing, people looking at the camera with fake smiles, airbrushed plastic skin, symmetrical perfect faces, extra or fused fingers, distorted hands, over-saturated HDR, cinematic teal-orange, glowing rim light with no source.",
  ]
    .filter(Boolean)
    .join(" ");
}
