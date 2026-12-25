// Makes the store pictures from the real app: `npm run page && node store/make.cjs`.
// Needs Playwright installed globally. Writes PNG files into store/out/.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'page');
const out = path.join(__dirname, 'out');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : q.url);
  fs.readFile(f, (e, d) => (e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'text/plain' }).end(d)));
});
const font = (n) => `url(data:font/ttf;base64,${fs.readFileSync(path.join(root, 'fonts', n)).toString('base64')})`;

const tape = (mm) => ({ mm, err: 3, how: 'tape' });
const label = (mm) => ({ mm, err: 5, how: 'listed' });
const words = {
  en: ['Your hand is a\ntape measure', 'Will it get in?', 'Honest when\nit is close', 'See how to\ncarry it', 'Measure home\nonce', 'In the shop,\ncompare', 'It learns\nyour hand'],
  tr: ['Metren zaten\nelinde', 'İçeri girer mi?', 'Kesin değilse\nsöyler', 'Nasıl taşınacağını\ngör', 'Evi bir kez\nölç, yeter', 'Mağazada\nkarşılaştır', 'Elini gitgide\ndaha iyi tanır'],
};
const grounds = ['#F3F2EE', '#D7A667', '#2A5BD7', '#F3F2EE', '#182036', '#D7A667', '#2A5BD7'];

/** Seven screens of the app, in one language. Phone size in points; pictures come out at `dpr`. */
async function screens(browser, url, lang, w, h, dpr) {
  const tr = lang === 'tr';
  const make = async (theme) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, locale: tr ? 'tr-TR' : 'en-GB', reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    const id = (x) => p.locator(`[data-testid="${x}"]:visible`).last();
    await p.goto(url);
    await id('start-go').click(); await id('height').fill('178'); await id('height-next').click(); await id('start-skip').click();
    await id('tab-fit').click(); await id('example').click(); await p.waitForTimeout(500);
    await p.evaluate(([theme2, stairs, stairsName]) => {
      const s = JSON.parse(localStorage['karis.v1']);
      const u = { ...s.hand.span, mm: 213, se: 0.012, wander: 0.026, from: 'tries', tries: [211, 215, 213], checks: [{ count: 4.5, mm: 962, at: 1 }, { count: 6, mm: 1274, at: 2 }] };
      s.hand.span = { ...u, base: { mm: 213, se: 0.02, wander: 0.03 } };
      s.settings.theme = theme2;
      s.places.push({ id: 'st', name: stairsName, kind: 'stairs', createdAt: 0, m: stairs });
      s.way.splice(1, 0, 'st');
      localStorage['karis.v1'] = JSON.stringify(s);
    }, [theme, { w: tape(1050), h: tape(2100) }, tr ? 'Merdiven' : 'Stairs']);
    await p.reload(); await p.waitForTimeout(800);
    return { p, id, ctx };
  };
  const name = (n) => new RegExp(`^${n}:`);
  const pics = [];
  const { p, id, ctx } = await make('light');
  const snap = async (q = p) => { await q.waitForTimeout(900); pics.push(`data:image/png;base64,${(await q.screenshot()).toString('base64')}`); };
  for (let i = 0; i < 4; i++) await id('hop-field').click();
  await id('part-0.5').click();
  await snap();
  await id('tab-fit').click();
  await snap();
  await p.getByRole('button', { name: name(tr ? 'Dış kapı' : 'Front door') }).click();
  await snap();
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.getByRole('button', { name: name(tr ? 'Merdiven' : 'Stairs') }).click();
  await snap();
  await ctx.close();
  const d = await make('dark');
  await d.id('tab-book').click();
  await snap(d.p);
  await d.ctx.close();
  const l = await make('light');
  await l.id('tab-measure').click();
  await l.p.getByRole('button', { name: tr ? 'Kayıtlı bir ölçüyle karşılaştır' : 'Compare with a size you kept' }).last().click(); await l.p.waitForTimeout(400);
  await l.p.getByRole('button', { name: tr ? /^Mutfak boşluğu, Genişlik/ : /^Kitchen gap, Width/ }).last().click(); await l.p.waitForTimeout(400);
  for (let i = 0; i < 3; i++) await l.id('hop-field').click();
  await snap(l.p);
  await l.p.getByRole('button', { name: tr ? 'Ayarlar' : 'Settings', exact: true }).last().click(); await l.p.waitForTimeout(300);
  await l.p.getByRole('button', { name: tr ? 'Elinin ölçüsü' : 'Your hand', exact: true }).last().click();
  await snap(l.p);
  await l.ctx.close();
  return pics;
}

const css = () => `@font-face{font-family:G;src:${font('Gabarito_700Bold.ttf')}}*{box-sizing:border-box;margin:0}body{font-family:G;overflow:hidden}`;

/** A row of hand spans running on from one picture to the next. */
function spans(i, W, r, on, off) {
  const step = r * 2 + r * 0.06;
  const shift = -((i * W) % (step * 2));
  let s = '';
  for (let k = 0; k * step < W + step * 3; k++) s += `<path d="M${shift + k * step} ${r}a${r} ${r} 0 0 1 ${r * 2} 0z" fill="${k % 2 ? off : on}"/>`;
  return `<svg width="${W}" height="${r}" style="display:block">${s}</svg>`;
}

function card(i, W, H, text, pic, w, h) {
  const g = grounds[i];
  const dark = g === '#2A5BD7' || g === '#182036';
  const r = W * 0.083;
  const [on, off] = g === '#2A5BD7' ? ['#fff', '#7F9FEF'] : g === '#D7A667' ? ['#2A5BD7', '#8FA9E8'] : ['#2A5BD7', '#7F9FEF'];
  const pw = W * 0.8;
  const top = H * 0.265;
  return `<style>${css()}body{width:${W}px;height:${H}px;background:${g};color:${dark ? '#fff' : '#182036'}}
  h1{position:absolute;left:${W * 0.1}px;right:${W * 0.06}px;top:${H * 0.05}px;font-size:${W * 0.105}px;line-height:1.06;white-space:pre-line;letter-spacing:-.01em}
  .s{position:absolute;left:0;top:${top - r}px}
  .t{position:absolute;left:0;right:0;top:${top}px;height:${W * 0.016}px;background:${on}}
  img{position:absolute;left:${(W - pw) / 2}px;top:${top + W * 0.075}px;width:${pw}px;height:${(pw * h) / w}px;border-radius:${W * 0.06}px;outline:${W * 0.014}px solid ${g === '#182036' ? '#39435F' : '#182036'}}</style>
  <h1>${text}</h1><div class="s">${spans(i, W, r, on, off)}</div><div class="t"></div><img src="${pic}">`;
}

(async () => {
  fs.rmSync(out, { recursive: true, force: true });
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const sets = [
    { dir: 'play-phone', W: 1080, H: 2160, w: 390, h: 844 },
    { dir: 'iphone', W: 1320, H: 2868, w: 402, h: 874 },
  ];
  await Promise.all(['en', 'tr'].map(async (lang) => {
    for (const s of sets) {
      const pics = await screens(browser, url, lang, s.w, s.h, 3);
      const dir = path.join(out, lang, s.dir);
      fs.mkdirSync(dir, { recursive: true });
      const p = await browser.newPage({ viewport: { width: s.W, height: s.H } });
      for (const [i, pic] of pics.entries()) {
        await p.setContent(card(i, s.W, s.H, words[lang][i], pic, s.w, s.h));
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: path.join(dir, `${i + 1}.png`) });
      }
      await p.close();
    }
    // An unfolded phone or small tablet, plain.
    const wide = await screens(browser, url, lang, 768, 960, 2);
    const dir = path.join(out, lang, 'tablet');
    fs.mkdirSync(dir, { recursive: true });
    wide.forEach((x, i) => fs.writeFileSync(path.join(dir, `${i + 1}.png`), Buffer.from(x.split(',')[1], 'base64')));
    // The wide banner on Google Play.
    const p = await browser.newPage({ viewport: { width: 1024, height: 500 } });
    const line = lang === 'tr' ? 'Metren zaten elinde' : 'Your hand is a tape measure';
    await p.setContent(`<style>${css()}body{width:1024px;height:500px;background:#2A5BD7;color:#fff}h1{position:absolute;left:72px;top:84px;font-size:128px;line-height:1.1}p{position:absolute;left:76px;top:236px;font-size:40px}.s{position:absolute;left:72px;bottom:92px}.t{position:absolute;left:72px;right:0;bottom:62px;height:22px;background:#fff}</style>
      <h1>Karış</h1><p>${line}</p><div class="s">${spans(0, 952, 66, '#fff', '#7F9FEF')}</div><div class="t"></div>`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(out, lang, 'play-banner.png') });
    await p.close();
  }));
  const p = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await p.setContent(`<style>*{margin:0}</style><img width=512 height=512 src="data:image/png;base64,${fs.readFileSync(path.join(__dirname, '..', 'assets', 'icon.png')).toString('base64')}">`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(out, 'play-icon-512.png') });
  await browser.close();
  server.close();
})();
