// Makes the store pictures from the real web build. Needs Playwright.
// ONLY=pictures leaves out the shop pictures for Apple's reviewers, SHOT=match makes one picture only.
// Usage: npm run export:web -- --output-dir /tmp/web && node store/screens.js /tmp/web store/images
// play: phones. ios: iPhone 6.9 inch. ipad: iPad 13 inch, which Apple asks for because the game runs on iPads.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { piece, streak, glow, svg } = require('./art');

const [, , WEB, OUT] = process.argv;
const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'states.json')));
const LEVELS = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/levels.json')));
const font = fs.readFileSync(path.join(__dirname, '../node_modules/@expo-google-fonts/dm-sans/800ExtraBold/DMSans_800ExtraBold.ttf')).toString('base64');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };

const album = Object.fromEntries('1 3 7 103 303 107 f 207 307 703 707 10107 10307 30303 20702 f0f 70707'.split(' ').map((k, i) => [k, 1 + (i % 4)]));
const DATA = { v: 1, solved: [...Array(48).keys()].filter((i) => i !== 41), album, best: 1284, games: 9, results: [], endless: null, seen: ['privacy', 'star', 'match', 'turn', 'mirror', 'once', 'cut', 'bridge', 'lives', 'stone', 'both', 'order', 'layers', 'fifth', 'usedNow', 'usedNow', 'growIt', 'growIt', 'cutEarned', 'cutEarned', 'stoneLeft', 'stoneLeft'] };

/** An Endless game from a drawing of the board: a letter for each shape, # for an obstacle. */
const board = (rows, tray, used, score) => ({ mode: 'endless', w: 7, h: 7, cells: [...rows.join('')].map((c) => (c === '.' ? 0 : c === '#' ? -1 : c.charCodeAt(0))), nextId: 300, tray: tray.map(([kind, rot], i) => ({ id: 200 + i, kind, rot })), deck: null, rng: 5, used, score, snips: 3, placed: 60, log: [2, 4, 3, 1, 6, 5, 3] });
const TWIN = { g: board(['AA...BB', 'A..C..B', 'A.CCC..', 'A......', '.......', 'DD..#.E', 'DDDD.EE'], [['L', 0], ['2', 1], ['1', 0]], ['3', 'f', '303', '306'], 486), m: { slot: 1, cells: [20, 27] } };
const FUSE = { g: board(['A...BBB', 'AA..B..', 'A...B..', 'A......', '..CCC.E', 'DD....E', '.DD#.EE'], [['1', 0], ['L', 0], ['2', 1]], ['3', '303', '10f', '30f'], 742), m: { slot: 1, cells: [16, 17, 23] } };
const WALLET = { lives: 5, since: 0, freeUntil: 0, ultimate: false, noAds: false, starter: false, hints: 5, receipts: [], day: '', rewards: 0, extra: 0, extraUntil: 0, giftDay: '', giftRow: 3, giftFrom: '', gifts: 1, lifeAds: 0, lastAd: 0, sinceAd: 0, born: 0, seen: 0, offers: 0, offerAt: 0 };
const PACKS = { ultimate: 'The Full Set', big_pack: 'Big Haul', small_pack: 'Pocketful', starter: 'Welcome Pack', lives_5: '5 Lives', hints_5: '5 Hints', no_ads: 'Remove ads' };
const SHOTS = [
  { id: 'match', color: '#2350B0', en: ['Build a twin.', 'Watch it vanish.'], tr: ['Eşini oluştur.', 'İkisi de yok olsun.'], data: { endless: TWIN.g }, run: async (p, d) => { await d.open('endless'); await d.drag(TWIN.m, 7); await p.mouse.up(); await p.waitForTimeout(110); } },
  { id: 'merge', color: '#07806A', en: ['Join pieces.', 'Create new shapes.'], tr: ['Parçaları birleştir.', 'Yeni şekiller oluştur.'], data: { endless: FUSE.g }, run: async (p, d) => { await d.open('endless'); await d.drag(FUSE.m, 7); await p.waitForTimeout(250); } },
  { id: 'cut', color: '#A3246C', en: ['One clever cut.', 'Two matching shapes.'], tr: ['Tek bir kesim.', 'İki eş şekil.'], run: async (p, d) => d.open('levels'), level: 35 },
  { id: 'levels', color: '#C5432B', en: ['Hundreds of', 'clever puzzles.'], tr: ['Yüzlerce', 'zekâ bulmacası.'], run: async (p, d) => d.open('levels') },
  { id: 'win', color: '#7E3BB8', en: ['Clear the board.', 'Feel the win.'], tr: ['Oyun alanını temizle.', 'Zaferin tadını çıkar.'], run: async (p, d) => d.open('levels'), level: 130, solve: true },
  { id: 'collect', color: '#8F6000', en: ['Discover shapes.', 'Complete your collection.'], tr: ['Şekilleri keşfet.', 'Koleksiyonunu tamamla.'], run: async (p, d) => d.open('shapes') },
  { id: 'modes', color: '#2350B0', en: ['Play your way.', 'Classic · Daily · Endless'], tr: ['Tarzını seç.', 'Klasik · Günlük · Sonsuz'], run: async () => {} },
];
const NAMES = { endless: /^(Endless|Sonsuz)\./, levels: /^(Levels|Bölümler)\. /, shapes: /^(Trophies|Kupalar)\./ };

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
  const job = async (s, i, lang, dev) => {
    const ctx = await browser.newContext({ viewport: { width: dev.w, height: dev.h }, deviceScaleFactor: dev.scale, hasTouch: true, isMobile: true, locale: lang === 'tr' ? 'tr-TR' : 'en-US', timezoneId: lang === 'tr' ? 'Europe/Istanbul' : 'America/New_York' });
    const p = await ctx.newPage();
    const data = { ...DATA, ...s.data, settings: { lang: 'system', sound: false, haptics: false, numbers: false, calm: false } };
    if (s.level) data.solved = [...Array(s.level - 1).keys()];
    // Today's reward is taken, so its window stays away.
    const day = new Date().toLocaleDateString('sv', { timeZone: lang === 'tr' ? 'Europe/Istanbul' : 'America/New_York' });
    data.wallet = { ...WALLET, giftDay: day, giftFrom: day, born: Date.now(), seen: Date.now() };
    await p.addInitScript((d) => localStorage.setItem('tipatip/1', d), JSON.stringify(data));
    await p.goto('http://localhost:8155/');
    await p.waitForTimeout(2800);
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
        const y = b.y + (Math.min(...ys) + ph / 2) * u;
        // A held piece runs ahead of the finger and hangs above it: GAIN and GAP in src/ui/Tray.tsx.
        const dx = (x - a.x - a.width / 2) / 1.4;
        const dy = (y + (ph * u) / 2 + 32 - a.y - a.height / 2) / 1.4;
        await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
        await p.mouse.down();
        for (let k = 1; k <= 10; k++) { await p.mouse.move(a.x + a.width / 2 + (dx * k) / 10, a.y + a.height / 2 + (dy * k) / 10); await p.waitForTimeout(16); }
      },
    };
    await s.run(p, d);
    if (s.level) {
      const name = new RegExp(`(Level|Bölüm) ${s.level}$`);
      await p.getByRole('button', { name }).first().click();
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
        await p.waitForTimeout(2800);
      }
    }
    const shot = (await p.screenshot()).toString('base64');
    await ctx.close();
    for (const [store, w, h] of dev.out) {
      const pad = w * 0.065;
      const top = h * (store === 'ios' ? 0.034 : 0.03);
      const longest = Math.max(...s[lang].map((t) => t.length));
      const size = w * (store === 'ipad' ? 0.062 : Math.min(0.086, 1.5 / longest));
      // The same card in every picture, so nothing jumps from one to the next.
      const card = w * (store === 'ipad' ? 0.195 : 0.265);
      const gap = h * 0.022;
      const edge = w * (store === 'ipad' ? 0.011 : 0.016);
      const room = h - top - card - gap * 2.1;
      const pw = Math.min(w * 0.86, ((room - 2 * edge) / dev.h) * dev.w + 2 * edge);
      const ph = ((pw - 2 * edge) / dev.w) * dev.h + 2 * edge;
      const y = top + card + gap;
      const x = (w - pw) / 2;
      const u = w * 0.062;
      const back = svg(w, h, [glow(0, y + ph * 0.86, w * 0.42, h * 0.16, 0.95), glow(w, y + ph * 0.8, w * 0.42, h * 0.16, 0.95), glow(w * 0.12, top, w * 0.4, h * 0.09, 0.8), glow(w * 0.9, top + card, w * 0.36, h * 0.09, 0.8), streak(w * 0.02, y + ph * 0.72, w * 0.16, -62), streak(w * 0.98, y + ph * 0.6, w * 0.15, -118), streak(w * 0.36, top * 1.05, w * 0.12, -160, '#FFF3D6'), streak(w * 0.66, top * 0.95, w * 0.12, -22, '#FFF3D6'), streak(w * 0.035, y + ph * 0.3, w * 0.12, -80, '#fff', 0.7), streak(w * 0.965, y + ph * 0.24, w * 0.12, -100, '#fff', 0.7)].join(''));
      // The pieces lie over the corners of the card and the phone, where the pictures hold no text.
      const front = svg(w, h, [piece('v', 'pink', pad * 0.95, top + card * 0.06, u * 0.9, -16), piece('two', 'coral', w - pad * 0.9, top + card * 0.97, u, -18), piece('one', 'blue', w - pad * 0.8, top + card * 0.02, u * 0.75, 18), piece('one', 'yellow', x * 0.75, y + ph * 0.9, u * 1.15, 18), piece('one', 'aqua', x + pw * 0.05, y + ph * 0.985, u * 0.8, 40), piece('s', 'green', w - x * 0.72, y + ph * 0.95, u * 0.95, 0)].join('')).replace(/<rect width="[^"]+" height="[^"]+" fill="url\(#sky\)"\/>/, '');
      await shoot(
        `<body style="width:${w}px;height:${h}px;position:relative">${back}<div style="position:absolute;left:${pad}px;right:${pad}px;top:${top}px;height:${card}px;border-radius:${size * 0.62}px;background:#FFF9F1;box-shadow:0 ${size * 0.08}px 0 #E6D9C8,0 ${size * 0.25}px ${size * 0.5}px #1C5C8C44;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:${size}px;line-height:1.16;letter-spacing:-.02em;white-space:nowrap;color:#2B1840"><div>${s[lang][0]}</div><div style="color:${s.color}">${s[lang][1]}</div></div><img src="data:image/png;base64,${shot}" style="position:absolute;left:${x}px;top:${y}px;width:${pw}px;height:${ph}px;border-radius:${pw * (store === 'ipad' ? 0.045 : 0.1)}px;border:${edge}px solid #2B1830;box-shadow:0 ${w * 0.012}px ${w * 0.04}px #1C5C8C66">${front}</body>`,
        w, h, path.join(OUT, store, lang, `${i + 1}-${s.id}.png`),
      );
    }
  };
  if (process.env.ONLY !== 'pictures') {
  // One plain picture for each thing on sale, for Apple's reviewers only.
  for (const [n, id] of ['starter', 'small_pack', 'big_pack', 'ultimate', 'lives_5', 'hints_5', 'no_ads'].entries()) {
    const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, locale: 'en-US', timezoneId: 'America/New_York' });
    const p = await ctx.newPage();
    const now = Date.now();
    const day = new Date().toLocaleDateString('sv', { timeZone: 'America/New_York' });
    const data = { ...DATA, settings: { lang: 'system', sound: false, haptics: false }, wallet: { ...WALLET, giftDay: day, giftFrom: day, born: now, seen: now, ...(id === 'ultimate' && { offers: 1, offerAt: now }) } };
    await p.addInitScript((d) => localStorage.setItem('tipatip/1', d), JSON.stringify(data));
    await p.goto('http://localhost:8155/');
    await p.waitForTimeout(2800);
    await p.getByRole('button', { name: 'Shop' }).click();
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: new RegExp(`^${PACKS[id]}`) }).first().click();
    await p.waitForTimeout(2500);
    fs.mkdirSync(path.join(OUT, 'review'), { recursive: true });
    await p.screenshot({ path: path.join(OUT, 'review', `${n + 1}-${id}.png`) });
    await ctx.close();
  }
  }
  const DEVICES = [
    { w: 412, h: 760, scale: 2.6, out: [['play', 1080, 1920]] },
    { w: 412, h: 866, scale: 3, out: [['ios', 1320, 2868]] },
    { w: 834, h: 1042, scale: 2.1, out: [['ipad', 2064, 2752]] },
  ];
  const jobs = [];
  for (const dev of DEVICES) for (const lang of ['en', 'tr']) for (const [i, s] of SHOTS.entries()) if (!process.env.SHOT || process.env.SHOT === s.id) jobs.push([s, i, lang, dev]);
  // The first picture catches a movement, so nothing else runs beside it.
  for (const j of jobs.filter((x) => x[0].id === 'match')) await job(...j);
  const rest = jobs.filter((x) => x[0].id !== 'match');
  await Promise.all([0, 1, 2, 3].map(async () => { while (rest.length) await job(...rest.shift()); }));
  // The game's own lettering, taken from the home screen.
  const home = await browser.newPage({ viewport: { width: 412, height: 800 }, deviceScaleFactor: 4 });
  const today = new Date().toLocaleDateString('sv');
  await home.addInitScript((d) => localStorage.setItem('tipatip/1', d), JSON.stringify({ ...DATA, settings: { lang: 'en', sound: false, haptics: false }, wallet: { ...WALLET, giftDay: today, giftFrom: today, born: Date.now(), seen: Date.now() } }));
  await home.goto('http://localhost:8155/');
  await home.waitForTimeout(4000);
  const word = home.getByRole('heading', { name: 'Twinzle' }).first();
  await word.evaluate((e) => { for (let x = e.parentElement; x; x = x.parentElement) x.style.setProperty('background', 'transparent', 'important'); });
  const at = await word.boundingBox();
  const lettering = (await home.screenshot({ omitBackground: true, clip: { x: at.x - 5, y: at.y - 5, width: at.width + 10, height: at.height + 10 } })).toString('base64');
  const BANNER = { en: ['Match shapes.', 'Clear the board.'], tr: ['Şekilleri eşleştir.', 'Oyun alanını temizle.'] };
  for (const lang of ['en', 'tr']) {
    const art = svg(1024, 500, [glow(748, 215, 330, 250, 1), streak(640, 90, 74, -140), streak(700, 74, 60, -112), streak(800, 76, 70, -62), streak(858, 92, 60, -38), streak(610, 330, 78, 152), streak(880, 330, 78, 28, '#D6FBFF'), piece('l', 'coral', 658, 246, 90), piece('r', 'blue', 840, 246, 90), piece('v', 'pink', 548, 72, 34, -16), piece('one', 'blue', 762, 42, 24, 18), piece('two', 'coral', 948, 66, 32, -18), piece('one', 'yellow', 560, 412, 36, 20), piece('one', 'aqua', 646, 456, 26, 40), piece('s', 'green', 930, 416, 32)].join(''));
    await shoot(`<body style="width:1024px;height:500px;position:relative">${art}<div style="position:absolute;left:56px;top:0;height:500px;width:440px;display:flex;flex-direction:column;justify-content:center"><img src="data:image/png;base64,${lettering}" style="width:430px;display:block"><div style="margin-top:26px;font-size:37px;line-height:1.2;letter-spacing:-.02em;white-space:nowrap;color:#2B1840"><div style="color:#1F49A8">${BANNER[lang][0]}</div><div>${BANNER[lang][1]}</div></div></div></body>`, 1024, 500, path.join(OUT, 'play', lang, 'feature.png'));
  }
  await browser.close();
  server.close();
})();
