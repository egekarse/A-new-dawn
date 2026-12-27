/** Which of the six lines stands under the heading of a solved level. The texts are in i18n.ts: `won` the headings, `flawless` with a star, `cleared` without. */

/** Lines that would say again what a heading says, in English or Turkish, by the place of the heading in `won`. */
const SAME: Record<'flawless' | 'cleared', Record<number, number[]>> = {
  // Perfect match! / flawless, perfect. Muhteşem! / Mükemmel çözüm!
  flawless: { 0: [1, 2, 3, 5], 4: [2] },
  // Perfect match! / All matched! And no praise under praise: Nicely done! / Beautifully done!, Harikasın! / Harika iş!
  cleared: { 0: [2], 1: [4], 2: [4], 3: [4], 4: [4] },
};
/** Not under "Matched shapes: Complete!" or another finished chapter: Level complete!, All matched! */
const AFTER_CHAPTER = [1, 2];

/** `heading`: its place in `won`, or null when the heading names the finished chapter. `luck` from 0 up to 1. */
export function lineUnder({ star, heading, luck }: { star: boolean; heading: number | null; luck: number }): number {
  const no = heading === null ? (star ? [] : AFTER_CHAPTER) : (SAME[star ? 'flawless' : 'cleared'][heading] ?? []);
  const lines = [0, 1, 2, 3, 4, 5].filter((i) => !no.includes(i));
  return lines[Math.floor(luck * lines.length)]!;
}
