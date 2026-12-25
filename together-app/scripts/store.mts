/** Makes the store pictures from the real app: npx tsx scripts/store.mts (after scripts/build-web.sh) */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { Band } from '../src/core/kilim';
import { STRINGS } from '../src/core/i18n';
import { cardSvg, noteCard, noteText } from '../src/core/note';
import { MOTIF_IDS } from '../src/core/motifs';
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.wav': 'audio/wav' };
const server = createServer((q, r) => {
  const f = join('web-app', decodeURIComponent((q.url ?? '/').slice(1).split('?')[0] || 'index.html'));
  if (!existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'access-control-allow-origin': '*' }).end(readFileSync(f));
});
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as { port: number }).port}/`;
const font = (n: string) => `data:font/ttf;base64,${readFileSync(`node_modules/@expo-google-fonts/${n}.ttf`).toString('base64')}`;
const FACE = `@font-face{font-family:G;src:url(${font('gabarito/800ExtraBold/Gabarito_800ExtraBold')})}@font-face{font-family:S;src:url(${font('schibsted-grotesk/500Medium/SchibstedGrotesk_500Medium')})}`;
const browser = await chromium.launch();

const pick = (i: number) => [0, 7, 19, 27].map((k) => MOTIF_IDS[(i * 5 + k) % MOTIF_IDS.length]);
const bands: Band[] = Array.from({ length: 14 }, (_, i) => ({ id: `b${i}`, mode: (['match', 'race', 'thread', 'daily', 'trail'] as const)[i % 5], tight: (i % 3) as 0 | 1 | 2, day: '2026-12-24', ms: 60000, snags: i % 3, seed: 900 + i * 31, motifs: pick(i), ...(i % 5 === 1 ? { score: [5, 3] as [number, number] } : {}) }));
const WORDS = {
  en: { n13: 'grumpy cat', goz: 'baklava', kocboynuzu: 'angry ant', n8: 'grandma’s house', pitrak: 'dizzy sun', kus: 'chicken', n16: 'four doughnuts' },
  tr: { n13: 'küskün kedi', goz: 'baklava', kocboynuzu: 'kızgın karınca', n8: 'babaannemin evi', pitrak: 'şaşkın güneş', kus: 'tavuk', n16: 'dört simit' },
};
const TEXT = {
  en: [['One phone.<br>Two views.', 'Lay it flat between you.'], ['Red sees<br>this', 'from the bottom edge'], ['Blue sees<br>this', 'from the right edge. So talk.'], ['Four games<br>in one weave', 'And a new daily set for everyone'], ['Every game<br>weaves a row', 'Your kilim grows as you play'], ['Name what<br>you both saw', 'A dictionary only you two speak'], ['Two notes,<br>one picture', 'Send a note they must tip to read']],
  tr: [['Tek telefon.<br>İki bakış.', 'Aranıza düz koyun.'], ['Kırmızı<br>bunu görür', 'alt kenardan'], ['Mavi<br>bunu görür', 'sağ kenardan. Hadi konuşun.'], ['Bir dokumada<br>dört oyun', 'Üstüne her gün herkese aynı yeni set'], ['Her oyun<br>bir sıra dokur', 'Oynadıkça kiliminiz büyür'], ['Gördüğünüze<br>ad verin', 'Yalnızca ikinizin bildiği bir sözlük'], ['Bir resimde<br>iki mesaj', 'Telefonu yatıran okur']],
};

const NOTE = { en: ['Dinner?', 'My place'], tr: ['Seni seviyorum', 'Ben de seni ♥'] };
const SAID = {
  en: ['“House, tree,<br>cat, heart.”', '“Heart, cat,<br>tree, house.”'],
  tr: ['“Ev, ağaç,<br>kedi, kalp.”', '“Kalp, kedi,<br>ağaç, ev.”'],
};
const said = (t: string, top: number) => `<div class="a" style="top:${top}px;text-align:center;font:104px/1.2 G">${t}</div>`;

async function shots(lang: 'en' | 'tr') {
  const c = await browser.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p = await c.newPage();
  await p.addInitScript(([l, b, w]: [string, Band[], Record<string, string>]) => {
    Math.random = () => 0.127685;
    localStorage['ikilim.save'] = JSON.stringify({ v: 1, learned: true, settings: { lang: l, theme: 'light', board: 'dark', tight: 0 }, bands: b, met: Object.keys(w), words: w, best: { 'match-0': 58000, 'trail-0': 31000, 'thread-0': 44000 }, daily: {} });
  }, [lang, bands, WORDS[lang]]);
  await p.goto(url);
  await p.waitForSelector('[data-testid=daily]');
  await p.waitForTimeout(500);
  const out: Record<string, string> = {};
  const take = async (k: string) => { out[k] = `data:image/png;base64,${(await p.screenshot()).toString('base64')}`; };
  await take('home');
  for (const k of ['kilim', 'words']) { await p.tap(`[data-testid=open-${k}]`); await p.waitForTimeout(300); await take(k); await p.tap(`[aria-label=${lang === 'tr' ? 'Geri' : 'Back'}]`); await p.waitForTimeout(200); }
  await p.tap('[data-testid=open-note]'); await p.waitForTimeout(300);
  await p.fill('[data-testid=note-red]', NOTE[lang][0]); await p.fill('[data-testid=note-blue]', NOTE[lang][1]); await p.waitForTimeout(200);
  out.note = cardSvg(noteCard(noteText(NOTE[lang][0], lang), noteText(NOTE[lang][1], lang), STRINGS[lang].note.how, lang));
  await p.tap(`[aria-label=${lang === 'tr' ? 'Geri' : 'Back'}]`); await p.waitForTimeout(200);
  await p.tap('[data-testid=mode-race]'); await p.waitForTimeout(200);
  await p.tap('[data-testid=seat-red]'); await p.tap('[data-testid=seat-blue]');
  await p.waitForSelector('[data-testid=board]'); await p.waitForTimeout(400);
  await take('board');
  await c.close();
  return out;
}

const phone = (src: string, w: number, extra = '') => `<img src="${src}" style="width:${w}px;border-radius:${w * 0.09}px;border:${w * 0.022}px solid #2A2119;display:block;${extra}">`;
const CSS = `${FACE}*{box-sizing:border-box}body{margin:0;width:1080px;height:2160px;overflow:hidden;font-family:S;position:relative}h1{font:148px/1.08 G;margin:0;letter-spacing:-1px}p{font:50px/1.35 S;margin:30px 0 0}.t{position:absolute;left:84px;right:60px;top:120px}.a{position:absolute;left:0;right:0;display:flex;justify-content:center}`;
const GROUND = [['#14100C', '#FCF3E0'], ['#B3301F', '#FCF3E0'], ['#235093', '#FCF3E0'], ['#E3A42E', '#221811'], ['#EFE6D6', '#221811'], ['#2B221B', '#F4EADA'], ['#46603A', '#FCF3E0']];
for (const lang of ['en', 'tr'] as const) {
  mkdirSync(`store/${lang}`, { recursive: true });
  const s = await shots(lang);
  const pics = [
    `<div class="a" style="top:640px">${phone(s.board, 660)}</div>`,
    `<div class="a" style="top:280px;perspective:2600px;perspective-origin:50% 30%"><div style="transform:rotateX(71deg);transform-origin:50% 50%">${phone(s.board, 800)}</div></div>${said(SAID[lang][0], 1800)}`,
    `<div class="a" style="top:760px;perspective:2600px;perspective-origin:50% 30%"><div style="transform:rotateX(67deg) rotate(90deg);transform-origin:50% 50%">${phone(s.board, 470)}</div></div>${said(SAID[lang][1], 1560)}`,
    `<div class="a" style="top:640px">${phone(s.home, 740)}</div>`,
    `<div class="a" style="top:640px">${phone(s.kilim, 740)}</div>`,
    `<div class="a" style="top:640px">${phone(s.words, 740)}</div>`,
    `<div class="a" style="top:720px"><div style="zoom:.84">${s.note}</div></div>`,
  ];
  mkdirSync(`store/${lang}/iphone`, { recursive: true });
  // Google Play takes 1080 x 2160. The App Store wants 1320 x 2868 for the 6.9 inch iPhone.
  for (const [dir, width, height] of [['', 1080, 2160], ['iphone/', 1320, 2868]] as const) for (let i = 0; i < 7; i++) {
    const p = await browser.newPage({ viewport: { width, height } });
    const [bg, ink] = GROUND[i];
    await p.setContent(`<style>${CSS}body{background:${bg};color:${ink};height:${(height * 1080) / width}px;zoom:${width / 1080}}${dir && i > 2 ? 'img{zoom:1.1}' : ''}</style><div class="t"><h1>${TEXT[lang][i][0]}</h1><p>${TEXT[lang][i][1]}</p></div>${pics[i]}`);
    await p.waitForTimeout(200);
    await p.screenshot({ path: `store/${lang}/${dir}${i + 1}.png` });
    await p.close();
  }
  const f = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await f.setContent(`<style>${FACE}body{margin:0;width:1024px;height:500px;overflow:hidden;background:#14100C;color:#FCF3E0;position:relative}h1{font:124px/1.15 G;margin:0}p{font:34px/1.3 S;margin:6px 0 0}</style><div style="position:absolute;left:64px;top:140px"><h1>İkilim</h1><p>${TEXT[lang][0][0].replace('<br>', ' ')}</p></div><div style="position:absolute;right:20px;top:-190px;perspective:1300px"><div style="transform:rotateX(38deg) rotateZ(-24deg)">${phone(s.board, 400)}</div></div>`);
  await f.waitForTimeout(200);
  await f.screenshot({ path: `store/${lang}/feature.png` });
}
await browser.close();
server.close();
