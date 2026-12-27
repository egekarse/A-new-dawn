/** What a solved level says: a heading that cheers (`won` in i18n.ts) and below it a line on what was achieved, `flawless` with a star, `cleared` without. Both by chance. */

/** Lines that would say the heading again: Muhteşem! / Mükemmel çözüm!, and "Matched shapes: Complete!" / Level complete!, All matched! */
const no = (star: boolean, heading: number, chapter: boolean): number[] => (star ? (heading === 1 && !chapter ? [2] : []) : chapter ? [1, 2] : []);

/** `luck`: two numbers from 0 up to 1. `chapter`: the heading names the finished chapter instead. */
export function praise({ star, chapter, headings, lines, luck }: { star: boolean; chapter: boolean; headings: number; lines: number; luck: readonly [number, number] }) {
  const heading = Math.floor(luck[0] * headings);
  const left = Array.from({ length: lines }, (_, i) => i).filter((i) => !no(star, heading, chapter).includes(i));
  return { heading, line: left[Math.floor(luck[1] * left.length)]! };
}
