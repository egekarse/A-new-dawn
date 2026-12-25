/**
 * Plays the built web app with two simulated players (real multi-touch), and takes pictures.
 *   npx expo export --platform web && npx tsx scripts/play.mts <out folder> [case]
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { Run, RunMode, Tightness, dailyRun, dayKey, makeRun } from '../src/core/levels';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = process.argv[2] ?? '/tmp/shots';
const only = process.argv[3];
mkdirSync(out, { recursive: true });
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.wav': 'audio/wav' };
const server = createServer((q, r) => {
  const f = join('dist', decodeURIComponent((q.url ?? '/').split('?')[0]));
  const path = existsSync(f) && !f.endsWith('/') ? f : 'dist/index.html';
  r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
});
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as { port: number }).port}/`;
const SEED = Math.floor(0.37 * 2 ** 31);
const browser = await chromium.launch();
const bad: string[] = [];
const check = (ok: unknown, what: string) => { if (!ok) bad.push(what); console.log(`${ok ? 'ok ' : 'BAD'} ${what}`); };

type Opt = { w?: number; h?: number; lang?: 'en' | 'tr'; theme?: string; learned?: boolean; tight?: Tightness; save?: object; reduced?: boolean };
async function open(name: string, o: Opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w ?? 390, height: o.h ?? 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: o.lang === 'tr' ? 'tr-TR' : 'en-GB', reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage();
  p.on('pageerror', (e: Error) => check(false, `${name}: page error ${e.message}`));
  p.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') check(false, `${name}: console ${m.text().slice(0, 200)}`); });
  await p.addInitScript(([data]: [string | null]) => { Math.random = () => 0.37; if (data && !localStorage.getItem('ikilim.save')) localStorage.setItem('ikilim.save', data); },
    [o.learned === false ? null : JSON.stringify({ v: 1, learned: true, settings: { theme: o.theme ?? 'light', tight: o.tight ?? 0, lang: o.lang ?? 'en' }, ...o.save })]);
  await p.goto(url);
  await p.waitForSelector('text=/İkilim|one tile|bir karede/i');
  await p.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(p);
  const touch = (type: string, pts: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ ...q, id })) });
  const shot = (n: string) => p.screenshot({ path: join(out, `${name}-${n}.png`) });
  return { p, touch, shot, ctx };
}
type Session = Awaited<ReturnType<typeof open>>;
const board = async ({ p }: Session) => (await p.waitForSelector('[data-testid=board]')).boundingBox();

async function play(g: Session, run: Run, name: string, opts: { slip?: boolean; shots?: boolean } = {}) {
  const { p, touch, shot } = g;
  let red = 0; let blue = 0;
  for (let i = 0; i < run.rounds.length; i++) {
    const round = run.rounds[i];
    if (i === 0 || run.mode === 'daily') {
      await p.waitForSelector('[data-testid=seat-red]');
      await p.waitForTimeout(260);
      if (opts.shots) await shot(`${i}-ready`);
      await sit(p, 'red');
      await sit(p, 'blue');
    }
    await p.waitForSelector('[data-testid=board]');
    await p.waitForTimeout(600);
    const b = await board(g);
    const n = round.tiles.length;
    // Read the grid from the page rather than trusting our own sums.
    const lefts = await p.$$eval('[data-testid=board] > div', (d: HTMLElement[], k: number) => d.slice(0, k).map((x) => { const r = x.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }), n);
    if (lefts.length !== n) { check(false, `${name}: ${lefts.length} tiles, expected ${n}`); return; }
    if (opts.shots) await shot(`${i}-${round.kind}`);
    const at = (k: number) => lefts[k];
    if (round.kind === 'match') {
      const press = async (k: number) => {
        await touch('touchStart', [{ x: at(k).x - 14, y: at(k).y }]);
        if (i === 0 && opts.shots) { await p.waitForTimeout(80); await shot('one-finger'); }
        await touch('touchStart', [{ x: at(k).x - 14, y: at(k).y }, { x: at(k).x + 14, y: at(k).y + 8 }]);
        await touch('touchEnd', []);
      };
      if (opts.slip && i === 1) {
        await press((round.answer + 1) % n);
        await p.waitForTimeout(400);
        await shot('wrong');
        await p.waitForTimeout(1800);
      }
      await press(round.answer);
      await p.waitForTimeout(350);
      if (opts.shots && i < 2) await shot(`${i}-found`);
      await p.waitForTimeout(1300);
    } else if (round.kind === 'trail') {
      if (opts.slip && i === 0) { await touch('touchStart', [at(round.order[2])]); await touch('touchEnd', []); await p.waitForTimeout(100); await shot('astray'); await p.waitForTimeout(500); }
      for (const [k, tile] of round.order.slice(1).entries()) {
        await touch('touchStart', [at(tile)]); await touch('touchEnd', []); await p.waitForTimeout(40);
        if (opts.shots && k === 1) { await p.waitForTimeout(100); await shot(`${i}-trail-on`); }
      }
      await p.waitForTimeout(800);
    } else if (round.kind === 'thread') {
      if (opts.slip && i === 0) {
        // Follow the way red alone thinks is open, straight into blue's knot.
        const wrong = round.path.findIndex((q, k) => k < round.path.length - 1 && [q - round.cols, q + 1, q - 1].some((m) => round.tiles[m] && (round.tiles[m].red === 'knot' || round.tiles[m].blue === 'knot') && Math.abs((m % round.cols) - (q % round.cols)) + Math.abs(Math.floor(m / round.cols) - Math.floor(q / round.cols)) === 1));
        const q = round.path[wrong];
        const m = [q - round.cols, q + 1, q - 1].find((z) => round.tiles[z] && (round.tiles[z].red === 'knot' || round.tiles[z].blue === 'knot') && Math.abs((z % round.cols) - (q % round.cols)) + Math.abs(Math.floor(z / round.cols) - Math.floor(q / round.cols)) === 1)!;
        const pts = [...round.path.slice(0, wrong + 1), m];
        await touch('touchStart', [at(pts[0])]);
        for (const z of pts.slice(1)) await touch('touchMove', [at(z)]);
        await touch('touchEnd', []);
        await p.waitForTimeout(200);
        await shot('knot');
        await p.waitForTimeout(900);
      }
      await touch('touchStart', [at(round.path[0])]);
      for (let k = 1; k < round.path.length; k++) {
        const a = at(round.path[k - 1]); const z = at(round.path[k]);
        for (let f = 1; f <= 4; f++) await touch('touchMove', [{ x: a.x + ((z.x - a.x) * f) / 4, y: a.y + ((z.y - a.y) * f) / 4 }]);
        if (opts.shots && k === round.path.length - 2) await shot(`${i}-drawing`);
      }
      await touch('touchEnd', []);
      await p.waitForTimeout(1100);
    } else {
      const redWins = i % 3 !== 1;
      if (opts.slip && i === 0) {
        const miss = round.tiles.findIndex((_, k) => k !== round.redAt && k !== round.blueAt);
        await touch('touchStart', [at(miss)]); await touch('touchEnd', []);
        await p.waitForTimeout(1150);
      }
      await touch('touchStart', [at(redWins ? round.redAt : round.blueAt)]); await touch('touchEnd', []);
      if (redWins) red++; else blue++;
      await p.waitForTimeout(300);
      if (opts.shots && i < 2) await shot(`${i}-point`);
      await p.waitForTimeout(1250);
      if (red === 5 || blue === 5) break;
    }
    void b;
  }
  await p.waitForSelector('[data-testid=figure]', { timeout: 4000 }).catch(() => {});
  const figure = await p.textContent('[data-testid=figure]').catch(() => null);
  check(figure, `${name}: reaches the result (${figure})`);
  await p.waitForTimeout(1500);
  if (opts.shots) await shot('result');
  const save = await p.evaluate(() => JSON.parse(localStorage.getItem('ikilim.save')!));
  check(save.bands.length >= 1 && save.bands[0].mode === run.mode, `${name}: row saved, snags ${save.bands[0]?.snags}`);
  return save;
}

/** By place, not by element: on phones the edges let touches through to the screen below. */
async function sit(p: any, side: string) {
  const r = (await (await p.waitForSelector(`[data-testid=seat-${side}]`)).boundingBox())!;
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
}

const cases: Record<string, () => Promise<void>> = {
  async first() {
    const g = await open('first', { learned: false });
    await g.shot('learn1'); await g.p.waitForTimeout(1700); await g.shot('learn1-red'); await g.p.waitForTimeout(3700); await g.shot('learn1-blue');
    await g.p.click('text=Next'); await g.p.waitForTimeout(400); await g.shot('learn2');
    await g.p.click('text=Next'); await g.p.waitForTimeout(400); await g.shot('learn3');
    await g.p.click('text=Next'); await g.p.waitForTimeout(400); await g.shot('learn4');
    // Try the numbers until both are right. A wrong one brings a light board, or a gentler stretch, and brings new numbers.
    const eased = () => g.p.evaluate(() => { const s = JSON.parse(localStorage.getItem('ikilim.save') ?? '{}').settings; return s?.board === 'light' || s?.lean === 0; });
    let tries = 0;
    // Math.random is fixed here, so the numbers come back the same and a wrong one stays wrong.
    const wrong = new Set<string>();
    for (let k = 0; k < 60; k++) {
      const left = (await g.p.$$eval('[data-testid^=read-]', (b: HTMLElement[]) => b.filter((x) => x.getAttribute('aria-disabled') !== 'true' && !(x as HTMLButtonElement).disabled).map((x) => x.dataset.testid!))) as string[];
      if (!left.length) break;
      const pick = left.find((x) => !wrong.has(x))!;
      await g.p.click(`[data-testid=${pick}]`); tries++; await g.p.waitForTimeout(60);
      if (!(await g.p.$eval(`[data-testid=${pick}]`, (b: HTMLElement) => b.hasAttribute('disabled') || b.getAttribute('aria-disabled') === 'true').catch(() => false))) wrong.add(pick);
      if (tries === 1) { await g.p.waitForTimeout(300); await g.shot('learn4-first'); }
    }
    await g.p.waitForTimeout(300); await g.shot('learn4-done');
    check(await g.p.isVisible('text=You are ready'), `first: both can read after ${tries} tries`);
    check(tries === 2 || (await eased()), 'first: a wrong number makes the pictures easier to read');
    await g.p.click('text=Play a first game');
    await play(g, makeRun('match', 0, SEED), 'first', { shots: true, slip: true });
    await g.p.fill('[data-testid=word]', 'şaşkın İğne'); await g.p.waitForTimeout(200); await g.shot('naming'); await g.p.click('text=Save'); await g.p.waitForTimeout(300); await g.shot('named');
    const w = await g.p.evaluate(() => JSON.parse(localStorage.getItem('ikilim.save')!).words);
    check(Object.values(w)[0] === 'şaşkın İğne', 'first: word saved');
    await g.p.click('text=Home'); await g.p.waitForTimeout(500); await g.shot('home');
    await g.p.click('[data-testid=open-words]'); await g.p.waitForTimeout(400); await g.shot('words');
    await g.p.reload(); await g.p.waitForTimeout(900);
    check(await g.p.isVisible('text=Our kilim'), 'first: opens at home the second time');
    await g.ctx.close();
  },
  async trail() { const g = await open('trail', { tight: 1 }); await g.p.click('[data-testid=mode-trail]'); await play(g, makeRun('trail', 1, SEED), 'trail', { shots: true, slip: true }); await g.ctx.close(); },
  async thread() { const g = await open('thread', { tight: 1, lang: 'tr', theme: 'dim' }); await g.shot('home'); await g.p.click('[data-testid=mode-thread]'); await play(g, makeRun('thread', 1, SEED), 'thread', { shots: true, slip: true }); await g.ctx.close(); },
  /** What the last screen offers after each kind of game. */
  async after() {
    const g = await open('after', { tight: 0 }); await g.p.click('[data-testid=mode-thread]'); await play(g, makeRun('thread', 0, SEED), 'after', {}); await g.shot('clean');
    await g.p.click('text=Try Medium'); await g.p.waitForSelector('[data-testid=seat-red]'); await g.p.waitForTimeout(300);
    check(await g.p.evaluate(() => JSON.parse(localStorage.getItem('ikilim.save')!).settings.tight === 1), 'after: a clean game offers the next level'); await g.ctx.close();
  },
  async race() { const g = await open('race', { tight: 1, theme: 'dark' }); await g.shot('home'); await g.p.click('[data-testid=mode-race]'); await play(g, makeRun('race', 1, SEED), 'race', { shots: true, slip: true }); await g.ctx.close(); },
  async daily() {
    const g = await open('daily', { lang: 'tr' }); await g.p.click('[data-testid=daily]');
    const save = await play(g, dailyRun(dayKey(new Date())), 'daily', { shots: true });
    check(save?.daily[dayKey(new Date())], 'daily: result kept'); await g.ctx.close();
  },
  /** One thumb is already down on the red edge at every tap. */
  async resting() {
    const g = await open('resting', { tight: 0 }); const run = makeRun('trail', 0, SEED); await g.p.click('[data-testid=mode-trail]');
    for (const side of ['red', 'blue']) await sit(g.p, side);
    await g.p.waitForSelector('[data-testid=board]'); await g.p.waitForTimeout(600);
    const thumb = { x: 60, y: g.p.viewportSize()!.height - 24 };
    for (const round of run.rounds) {
      if (round.kind !== 'trail') continue;
      const at = await g.p.$$eval('[data-testid=board] > div', (d: HTMLElement[], k: number) => d.slice(0, k).map((x) => { const r = x.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }), round.tiles.length);
      for (const k of round.order.slice(1)) { await g.touch('touchStart', [thumb]); await g.touch('touchStart', [thumb, at[k]]); await g.touch('touchEnd', []); await g.p.waitForTimeout(40); }
      await g.p.waitForTimeout(1300);
    }
    check(await g.p.waitForSelector('[data-testid=figure]', { timeout: 3000 }).catch(() => null), 'resting: a thumb on the edge does not block the board'); await g.ctx.close();
  },
  /** The board closes by itself, and a tap opens it without choosing a tile. */
  async looks() {
    const g = await open('looks', { tight: 1, lang: 'tr' }); await g.p.click('[data-testid=mode-match]'); await g.p.waitForTimeout(300); await g.shot('ready');
    await sit(g.p, 'red'); await sit(g.p, 'blue'); await g.p.waitForSelector('[data-testid=board]'); await g.p.waitForTimeout(5000); await g.shot('half');
    await g.p.waitForSelector('[data-testid=reopen]', { timeout: 7000 }); check(!(await g.p.$('[data-testid=board]')), 'looks: the board closes'); await g.p.waitForTimeout(300); await g.shot('closed');
    await g.p.touchscreen.tap(120, 200); await g.p.waitForSelector('[data-testid=board]'); await g.p.waitForTimeout(300);
    check(!(await g.p.textContent('body')).includes('Aynı değil'), 'looks: opening does not choose a tile'); await g.ctx.close();
  },
  /** Every way out of being stuck: help in each mode, a found knot that stays marked, a light board from the pause screen. */
  async stuck() {
    for (const mode of ['match', 'trail', 'thread', 'race'] as const) {
      const g = await open(`stuck-${mode}`, { tight: 1, theme: 'dark', lang: mode === 'trail' ? 'tr' : 'en' }); const run = makeRun(mode, 1, SEED); const r = run.rounds[0];
      await g.p.click(`[data-testid=mode-${mode}]`); await sit(g.p, 'red'); await sit(g.p, 'blue'); await g.p.waitForSelector('[data-testid=board]'); await g.p.waitForTimeout(500);
      const at = async (k: number) => (await g.p.$$eval('[data-testid=board] > div', (d: HTMLElement[]) => d.map((x) => { const b = x.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })))[k];
      if (r.kind === 'match') { await g.touch('touchStart', [await at(0), await at(1)]); await g.p.waitForTimeout(100); check((await g.p.textContent('body')).includes('Two different tiles'), 'stuck: two different tiles are pointed out'); await g.shot('differ'); await g.touch('touchEnd', []); }
      if (r.kind === 'thread') for (let n = 0; n < 3; n++) {
        // Walk the way until a knot lies beside it, and step into that one.
        const shut = (k: number) => r.tiles[k]?.red === 'knot' || r.tiles[k]?.blue === 'knot';
        const beside = (q: number) => [q - r.cols, q + r.cols, q % r.cols ? q - 1 : -1, (q + 1) % r.cols ? q + 1 : -1].filter((m) => m >= 0 && m < r.tiles.length && shut(m));
        const all = r.path.flatMap((q, k) => beside(q).map((m) => [k, m])).filter(([, m], i, a) => a.findIndex((z) => z[1] === m) === i);
        if (!all[n]) break;
        await g.touch('touchStart', [await at(r.path[0])]); for (const k of r.path.slice(1, all[n][0] + 1)) await g.touch('touchMove', [await at(k)]);
        await g.touch('touchMove', [await at(all[n][1])]); await g.touch('touchEnd', []); await g.p.waitForTimeout(1100);
        if (n === 2) { await g.shot('knots'); check(await g.p.isVisible('[data-testid=stuck]'), 'stuck: help shows itself after three snags'); }
      }
      await g.p.click(`[aria-label=${mode === 'trail' ? 'Duraklatıldı' : 'Paused'}]`); await g.p.waitForTimeout(350); await g.shot('paused');
      if (mode === 'match') { await g.p.click('text=Light board'); await g.p.waitForTimeout(100); await g.shot('paused-light'); }
      await g.p.click('[data-testid=help]'); await g.p.waitForTimeout(600); await g.shot('helped');
      if (r.kind === 'trail') { await g.touch('touchStart', [await at(r.order[1])]); await g.touch('touchEnd', []); await g.p.waitForTimeout(200); await g.shot('helped-on'); }
      if (r.kind === 'thread') { const half = r.path.slice(Math.ceil(r.path.length / 2) - 1); await g.touch('touchStart', [await at(half[0])]); for (const k of half.slice(1)) await g.touch('touchMove', [await at(k)]); await g.touch('touchEnd', []); await g.p.waitForTimeout(1600); check(await g.p.getAttribute('[role=progressbar]', 'aria-label') === '2 of 4', 'stuck: the drawn half can be finished'); }
      await g.ctx.close();
    }
  },
  async note() {
    const g = await open('note', { lang: 'tr' }); await g.p.click('[data-testid=open-note]'); await g.p.waitForTimeout(400); await g.shot('empty');
    await g.p.fill('[data-testid=note-red]', 'seni seviyorum'); await g.p.fill('[data-testid=note-blue]', 'ben de seni ❤️'); await g.p.waitForTimeout(200); await g.shot('typed');
    for (const who of ['red', 'blue']) {
      const b = (await (await g.p.$(`[data-testid=note-look-${who}]`))!.boundingBox())!;
      await g.touch('touchStart', [{ x: b.x + 20, y: b.y + 20 }]); await g.p.waitForTimeout(500); await g.shot(who); await g.touch('touchEnd', []); await g.p.waitForTimeout(400);
    }
    const [file] = await Promise.all([g.p.waitForEvent('download', { timeout: 5000 }), g.p.click('text=Paylaş')]);
    await file.saveAs(join(out, 'note-card.png')); check(true, 'note: picture saved'); await g.ctx.close();
  },
  async tight() { const g = await open('tight', { tight: 2 }); await g.p.click('[data-testid=mode-match]'); await play(g, makeRun('match', 2, SEED), 'tight', { shots: true }); await g.ctx.close(); },
};
for (const mode of ['trail', 'thread'] as const) cases[`${mode}2`] = async () => { const g = await open(`${mode}2`, { tight: 2 }); await g.p.click(`[data-testid=mode-${mode}]`); await play(g, makeRun(mode, 2, SEED), `${mode}2`, { shots: true }); await g.ctx.close(); };

await Promise.all(Object.entries(cases).filter(([k]) => !only || only.split(',').includes(k)).map(([k, f]) => f().catch((e) => check(false, `${k}: ${String(e).slice(0, 300)}`))));
await browser.close();
server.close();
console.log(bad.length ? `\n${bad.length} problems` : '\nAll good');
process.exit(bad.length ? 1 : 0);
