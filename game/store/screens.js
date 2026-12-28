// Makes the store pictures from the real web build. Needs Playwright.
// Usage: npm run export:web -- --output-dir /tmp/web && node store/screens.js /tmp/web store/images
// play: phones. ios: iPhone 6.9 inch. ipad: iPad 13 inch, which Apple asks for because the game runs on iPads.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const [, , WEB, OUT] = process.argv;
const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'states.json')));
const LEVELS = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/levels.json')));
const font = fs.readFileSync(path.join(__dirname, '../node_modules/@expo-google-fonts/dm-sans/800ExtraBold/DMSans_800ExtraBold.ttf')).toString('base64');
const icon = fs.readFileSync(path.join(__dirname, '../assets/icon.png')).toString('base64');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };

const album = Object.fromEntries('1 3 7 103 303 107 f 207 307 703 707 10107 10307 30303 20702 f0f 70707'.split(' ').map((k, i) => [k, 1 + (i % 4)]));
const DATA = { v: 1, solved: [...Array(48).keys()].filter((i) => i !== 41), album, best: 1284, games: 9, results: [], endless: null, seen: ['privacy', 'star', 'match', 'turn', 'mirror', 'once', 'cut', 'bridge', 'lives', 'stone', 'both', 'order', 'layers', 'fifth', 'usedNow', 'usedNow', 'growIt', 'growIt', 'cutEarned', 'cutEarned', 'stoneLeft', 'stoneLeft'] };

// No shape is used up yet, so nothing on the board is striped.
S.pair.g.used = [];
const WALLET = { lives: 5, since: 0, freeUntil: 0, ultimate: false, noAds: false, starter: false, hints: 5, receipts: [], day: '', rewards: 0, extra: 0, extraUntil: 0, giftDay: '', giftRow: 3, giftFrom: '', gifts: 1, lifeAds: 0, lastAd: 0, sinceAd: 0, born: 0, seen: 0, offers: 0, offerAt: 0 };
const PACKS = { ultimate: 'The Full Set', big_pack: 'Big Haul', small_pack: 'Pocketful', starter: 'First Match', lives_5: '5 Lives', hints_5: '5 Hints', no_ads: 'Remove ads' };
const SHOTS = [
  { id: 'twin', bg: '#1C9C6B', en: 'Make a twin, both vanish', tr: 'Eşini kur, ikisi de kalksın', data: { endless: S.pair.g }, run: async (p, d) => { await d.open('endless'); await d.drag(S.pair.m, 7); await p.mouse.up(); await p.waitForTimeout(370); } },
  { id: 'fuse', bg: '#3552DB', en: 'Pieces that touch become one', tr: 'Değen parçalar birleşir', data: { endless: S.pair.g }, run: async (p, d) => { await d.open('endless'); await d.drag(S.pair.m, 7); await p.waitForTimeout(250); } },
  { id: 'won', bg: '#EE7FAB', dark: true, en: 'Clear the board', tr: 'Tahtayı boşalt', run: async (p, d) => d.open('levels'), level: 130, solve: true },
  { id: 'stones', bg: '#A32652', en: 'Every fifth pair leaves a stone', tr: 'Her beşinci çift bir taş bırakır', data: { endless: S.stones }, run: async (p, d) => d.open('endless') },
  { id: 'levels', bg: '#F2583E', en: '315 levels, all solvable', tr: '315 bölüm, hepsi çözülebilir', run: async (p, d) => d.open('levels') },
  { id: 'cut', bg: '#8A3DB2', en: 'One cut leaves two twins', tr: 'Tek kesik, iki eş', run: async (p, d) => d.open('levels'), level: 35 },
  { id: 'shapes', bg: '#F7B02A', dark: true, en: '56 shapes to find', tr: 'Bulunacak 56 şekil', run: async (p, d) => d.open('shapes') },
  { id: 'home', bg: '#2B3A8C', en: 'No internet needed', tr: 'İnternet gerekmez', run: async () => {} },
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
    const ink = s.dark ? '#2B1830' : '#FFF8F2';
    for (const [store, w, h] of dev.out) {
      const pad = w * 0.075;
      const size = w * (store === 'ipad' ? 0.07 : 0.094);
      const top = h * 0.045 + (store === 'ios' ? h * 0.02 : 0);
      const pw = Math.min(w * (store === 'ios' ? 0.88 : 0.8), ((h - top - size * 2.9) / dev.h) * dev.w);
      await shoot(
        `<body style="${s[lang] ? '' : 'justify-content:center;'}background:${s.bg};width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center">${s[lang] && `<h1 style="color:${ink};font-size:${size}px;line-height:1.14;padding:${top}px ${pad}px 0;height:${top + size * 2.55}px;display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance">${s[lang]}</h1>`}<img src="data:image/png;base64,${shot}" style="width:${pw}px;border-radius:${pw * (store === 'ipad' ? 0.045 : 0.09)}px;border:${pw * (store === 'ipad' ? 0.014 : 0.022)}px solid #2B1830;margin-top:${s[lang] ? size * 0.3 : 0}px"></body>`,
        w, h, path.join(OUT, store, lang, `${i + 1}-${s.id}.png`),
      );
    }
  };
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
  const DEVICES = [
    { w: 412, h: 800, scale: 2.5, out: [['play', 1080, 1920], ['ios', 1290, 2796]] },
    { w: 1032, h: 1290, scale: 1.7, out: [['ipad', 2064, 2752]] },
  ];
  for (const dev of DEVICES) for (const lang of ['en', 'tr']) for (const [i, s] of SHOTS.entries()) await job(s, i, lang, dev);
  for (const lang of ['en', 'tr'])
    await shoot(`<body style="background:#F9EAE1;width:1024px;height:500px;display:flex;align-items:center;gap:44px;padding-left:70px"><img src="data:image/png;base64,${icon}" style="width:380px;height:380px;margin:0 -20px"><div style="color:#2B1830;font-size:150px;line-height:1;padding-bottom:14px">${lang === 'tr' ? 'Tıpatıp' : 'Twinzle'}</div></body>`, 1024, 500, path.join(OUT, 'play', lang, 'feature.png'));
  await browser.close();
  server.close();
})();
