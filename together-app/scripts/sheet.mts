import { writeFileSync } from 'node:fs';
import { MOTIF_IDS, bitmap, DIGITS } from '../src/core/motifs';
import { plainPath } from '../src/core/weave';
const keys = [...MOTIF_IDS, ...Object.keys(DIGITS).map((d) => 'd' + d), 'knot', 'open', ...Array.from({ length: 21 }, (_, i) => 'x' + (i + 1))];
const S = 90;
const svg = keys.map((k, i) => `<g transform="translate(${(i % 16) * 112 + 10},${Math.floor(i / 16) * 125 + 10})"><path d="${plainPath(bitmap(k), S)}" fill="#F5ECDB"/><text y="106" fill="#aaa" font-size="12">${k}</text></g>`).join('');
writeFileSync(process.argv[2], `<body style="margin:0;background:#17130f"><svg width="1800" height="${Math.ceil(keys.length / 16) * 125 + 10}">${svg}</svg>`);
