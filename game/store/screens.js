// Makes the store pictures from the real web build. Needs Playwright.
// Usage: npm run export:web -- --output-dir /tmp/web && node store/screens.js /tmp/web store/images
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [, , WEB, OUT] = process.argv;
const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'states.json')));
const LEVELS = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/levels.json')));
const font = fs.readFileSync(path.join(__dirname, '../node_modules/@expo-google-fonts/gabarito/800ExtraBold/Gabarito_800ExtraBold.ttf')).toString('base64');
const icon = fs.readFileSync(path.join(__dirname, '../assets/icon.png')).toString('base64');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };

const album = Object.fromEntries('1 3 7 103 303 107 f 207 307 703 707 10107 10307 30303 20702 f0f 70707'.split(' ').map((k, i) => [k, 1 + (i % 4)]));
const DATA = { v: 1, solved: [...Array(48).keys()].filter((i) => i !== 41), album, best: 1284, games: 9, results: [], endless: null, seen: ['usedNow', 'usedNow', 'growIt', 'growIt', 'cutEarned', 'cutEarned'] };

const SHOTS = [
  { id: 'twin', bg: '#1C9C6B', en: 'Find the twin', tr: 'Eşini bul', data: { endless: S.pair.g }, run: async (p, d) => { await d.open('endless'); await d.drag(S.pair.m, 7); await p.mouse.up(); await p.waitForTimeout(370); } },
  { id: 'fuse', bg: '#3552DB', en: 'Pieces that touch become one', tr: 'Değen parçalar birleşir', data: { endless: S.pair.g }, run: async (p, d) => { await d.open('endless'); await d.drag(S.pair.m, 7); await p.waitForTimeout(250); } },
  { id: 'won', bg: '#EE7FAB', dark: true, en: 'Clear the board', tr: 'Tahtayı boşalt', run: async (p, d) => d.open('levels'), level: 89, solve: true },
  { id: 'stones', bg: '#A32652', en: 'Every fifth pair leaves a stone', tr: 'Her beşinci çift bir taş bırakır', data: { endless: S.stones }, run: async (p, d) => d.open('endless') },
  { id: 'levels', bg: '#F2583E', en: '120 levels, all solvable', tr: '120 bölüm, hepsi çözülebilir', run: async (p, d) => d.open('levels') },
  { id: 'cut', bg: '#8A3DB2', en: 'One cut leaves two twins', tr: 'Tek kesik, iki eş', run: async (p, d) => d.open('levels'), level: 35 },
  { id: 'shapes', bg: '#F7B02A', dark: true, en: '56 shapes to find', tr: 'Bulunacak 56 şekil', run: async (p, d) => d.open('shapes') },
  { id: 'calm', bg: '#160E19', theme: 'dark', en: 'No ads. Works offline.', tr: 'Reklam yok, internet gerekmez', run: async () => {} },
];
const NAMES = { endless: /^(Endless|Sonsuz)\./, levels: /^(Levels|Bölümler)\./, shapes: /^(Shapes|Şekiller)\./ };

(async () => {
  const server = http.createServer((q, a) => {
    const f = path.join(WEB, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
    fs.readFile(f, (e, b) => { if (e) { a.statusCode = 404; return a.end(); } a.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); a.end(b); });
  });
  await new Promise((r) => server.listen(8155, r));
  const browser = await chromium.launch();
  const shoot = async (html, w, h, file) => {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<style>@font-face{font-family:G;src:url(data:font/ttf;base64,${font})}*{box-sizing:border-box;margin:0}body{font-family:G;overflow:hidden}</style>${html}`);
    await p.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file });
    await p.close();
  };
  const job = async (s, i, lang) => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 800 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true, locale: lang === 'tr' ? 'tr-TR' : 'en-GB' });
    const p = await ctx.newPage();
    const data = { ...DATA, ...s.data, settings: { theme: s.theme ?? 'light', lang: 'system', sound: false, haptics: false, numbers: false, calm: false } };
    if (s.level) data.solved = [...Array(s.level - 1).keys()];
    await p.addInitScript((d) => localStorage.setItem('tipatip/1', d), JSON.stringify(data));
    await p.goto('http://localhost:8155/');
    await p.waitForTimeout(800);
    const d = {
      open: async (n) => { await p.getByRole('button', { name: NAMES[n] }).click(); await p.waitForTimeout(600); },
      drag: async (m, W) => {
        const a = await p.getByTestId(`piece-${m.slot}`).boundingBox();
        const b = await p.getByTestId('board').boundingBox();
        const u = b.width / W;
        const xs = m.cells.map((c) => c % W);
        const ys = m.cells.map((c) => Math.floor(c / W));
        const pw = Math.max(...xs) - Math.min(...xs) + 1;
        const ph = Math.max(...ys) - Math.min(...ys) + 1;
        const x = b.x + (Math.min(...xs) + pw / 2) * u;
        const y = b.y + (Math.min(...ys) + ph / 2) * u + (ph * u) / 2 + 46;
        await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
        await p.mouse.down();
        for (let k = 1; k <= 10; k++) { await p.mouse.move(a.x + a.width / 2 + ((x - a.x - a.width / 2) * k) / 10, a.y + a.height / 2 + ((y - a.y - a.height / 2) * k) / 10); await p.waitForTimeout(16); }
      },
    };
    await s.run(p, d);
    if (s.level) {
      const name = new RegExp(`^(Level|Bölüm) ${s.level}$`);
      await p.getByRole('button', { name }).click();
      await p.waitForTimeout(500);
      // Only for levels whose pieces fit without a turn.
      if (s.solve) {
        const { b, p: tray, a } = LEVELS[s.level - 1];
        const free = [...tray];
        for (const [kind, ...cells] of a) {
          const slot = free.indexOf(kind);
          free[slot] = null;
          await d.drag({ slot, cells }, b.indexOf('/'));
          await p.mouse.up();
          await p.waitForTimeout(250);
        }
        await p.waitForTimeout(1800);
      }
    }
    const shot = (await p.screenshot()).toString('base64');
    await ctx.close();
    const ink = s.dark ? '#2B1830' : '#FFF8F2';
    for (const [store, w, h] of [['play', 1080, 1920], ['ios', 1290, 2796]]) {
      const pad = w * 0.075;
      const size = w * 0.094;
      const top = h * 0.045 + (store === 'ios' ? h * 0.02 : 0);
      const pw = Math.min(w * (store === 'ios' ? 0.88 : 0.8), ((h - top - size * 2.9) / 800) * 412 * 1.0);
      await shoot(
        `<body style="background:${s.bg};width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center"><h1 style="color:${ink};font-size:${size}px;line-height:1.14;padding:${top}px ${pad}px 0;height:${top + size * 2.55}px;display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance">${s[lang]}</h1><img src="data:image/png;base64,${shot}" style="width:${pw}px;border-radius:${pw * 0.09}px;border:${pw * 0.022}px solid #2B1830;margin-top:${size * 0.3}px"></body>`,
        w, h, path.join(OUT, store, lang, `${i + 1}-${s.id}.png`),
      );
    }
  };
  for (const lang of ['en', 'tr']) await Promise.all(SHOTS.map((s, i) => job(s, i, lang)));
  for (const [lang, line] of [['en', 'Find the twin'], ['tr', 'Eşini bul']])
    await shoot(`<body style="background:#3552DB;width:1024px;height:500px;display:flex;align-items:center;gap:44px;padding-left:70px"><img src="data:image/png;base64,${icon}" style="width:380px;height:380px;margin:0 -20px"><div style="color:#FFF8F2"><div style="font-size:150px;line-height:1">Tıpatıp</div><div style="font-size:52px;line-height:1.3;color:#F7B02A">${line}</div></div></body>`, 1024, 500, path.join(OUT, 'play', lang, 'feature.png'));
  await browser.close();
  server.close();
})();
