// Makes every sound in the app from scratch, so there is nothing to license.
import { writeFileSync } from 'node:fs';
const R = 32000;
const out = (name, s) => {
  let peak = 0; for (const v of s) peak = Math.max(peak, Math.abs(v));
  const b = Buffer.alloc(44 + s.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + s.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(s.length * 2, 40);
  s.forEach((v, i) => b.writeInt16LE(Math.round((v / peak) * 0.8 * 32767), 44 + i * 2));
  writeFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url), b);
};
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const buf = (sec) => new Float64Array(Math.round(sec * R));
// Plucked string (Karplus-Strong), like a bağlama.
const pluck = (s, at, hz, gain = 1, keep = 0.994) => {
  const n = Math.round(R / hz); const ring = Array.from({ length: n }, rnd);
  for (let i = 1; i < n; i++) ring[i] = (ring[i] + ring[i - 1]) / 2;
  const start = Math.round(at * R);
  for (let i = start; i < s.length; i++) {
    const k = (i - start) % n; const v = ring[k];
    ring[k] = ((v + ring[(k + 1) % n]) / 2) * keep;
    s[i] += v * gain * Math.min(1, (s.length - i) / (R * 0.05));
  }
};
// The loom's beater: a short wooden knock.
const knock = (s, at, hz, gain = 1, len = 0.05) => {
  const start = Math.round(at * R);
  for (let i = 0; i + start < s.length; i++) {
    const t = i / R; const e = Math.exp(-t / (len / 3));
    if (e < 0.0005) break;
    s[start + i] += gain * e * (Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.sin(2 * Math.PI * hz * 2.7 * t) + 0.25 * rnd() * Math.exp(-t / 0.004));
  }
};
const D = 293.66; const hicaz = [1, 16 / 15, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 16 / 9, 2].map((x) => x * D);
let s;
s = buf(0.12); knock(s, 0, 620); out('tap', s);
s = buf(0.16); knock(s, 0, 420, 1, 0.08); out('beat', s);
s = buf(0.7); knock(s, 0, 300, 0.5); pluck(s, 0.01, hicaz[4]); pluck(s, 0.09, hicaz[7]); out('good', s);
s = buf(0.4); pluck(s, 0, hicaz[7], 1, 0.985); out('step', s);
s = buf(0.45); knock(s, 0, 130, 1, 0.16); pluck(s, 0.01, D / 2, 0.8, 0.96); pluck(s, 0.03, (D / 2) * 16 / 15, 0.8, 0.96); out('snag', s);
s = buf(2.2); [0, 2, 3, 4, 5, 4, 7].forEach((k, i) => pluck(s, i * 0.13, hicaz[k], 0.8)); pluck(s, 0.78, D / 2, 0.8, 0.997); [0, 0.26, 0.52, 0.78].forEach((t) => knock(s, t, 300, 0.4)); out('finish', s);
