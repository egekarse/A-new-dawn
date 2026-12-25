import { expect, it } from 'vitest';
// @ts-expect-error Node types are not installed; only this test reads a file.
import fs from 'node:fs';

// Read the colours from the source, because the theme file itself imports native modules.
const src = fs.readFileSync(new URL('../src/ui/theme.ts', import.meta.url), 'utf8');
const palettes = [...src.matchAll(/const (light|dim|dark): Palette = \{([\s\S]*?)\n\};/g)].map(([, name, body]) => ({
  name: name!, c: Object.fromEntries([...body!.matchAll(/(\w+): '(#[0-9A-F]{6})'/gi)].map((m) => [m[1]!, m[2]!])) as Record<string, string>,
}));
const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

it('keeps every text colour readable in all three looks', () => {
  expect(palettes.length).toBe(3);
  const pairs: [string, string][] = [
    ['ink', 'ground'], ['ink', 'surface'], ['ink', 'sunk'], ['ink', 'quiet'], ['soft', 'ground'], ['soft', 'surface'], ['soft', 'sunk'], ['ink', 'wash'],
    ['link', 'ground'], ['link', 'surface'], ['link', 'wash'], ['onTape', 'tape'], ['onTapeSoft', 'tape'], ['ground', 'ink'],
    ['ok', 'okWash'], ['warn', 'warnWash'], ['bad', 'badWash'], ['ok', 'surface'], ['warn', 'surface'], ['bad', 'surface'], ['bad', 'ground'], ['warn', 'ground'],
    ['ink', 'okWash'], ['ink', 'warnWash'], ['ink', 'badWash'],
  ];
  const low = palettes.flatMap(({ name, c }) => pairs.filter(([a, b]) => ratio(c[a]!, c[b]!) < 4.5).map(([a, b]) => `${name} ${a} on ${b}: ${ratio(c[a]!, c[b]!).toFixed(2)}`));
  expect(low).toEqual([]);
});
