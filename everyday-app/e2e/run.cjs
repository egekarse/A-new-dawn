// Browser checks of the real app. Build first with `npm run page`, then `npm run e2e`.
// Uses the Playwright that is installed globally; it is not a dependency of the app.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'page');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (f.endsWith(path.sep)) f += 'index.html';
  fs.readFile(f, (e, d) => (e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'text/plain' }).end(d)));
});

const KEY = 'karis.v1';
const tests = [];
const test = (name, opts, fn) => tests.push({ name, opts, fn });
const ok = (x, why) => { if (!x) throw new Error(why); };
const eq = (a, b, why) => ok(a === b, `${why}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);

function tools(p) {
  const id = (x) => p.locator(`[data-testid="${x}"]:visible`).last();
  const btn = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).last();
  const saved = async () => { await p.waitForTimeout(320); return JSON.parse(await p.evaluate((k) => localStorage.getItem(k), KEY)); };
  const start = async (h = '175') => {
    await id('start-go').click(); await id('height').fill(h); await id('height-next').click(); await id('start-skip').click();
  };
  const settle = () => p.waitForTimeout(280);
  return { id, btn, saved, start, settle };
}

test('first run, counting, undo, averaging and learning from a tape', {}, async (p) => {
  const { id, btn, saved, start, settle } = tools(p);
  await start('175');
  for (let i = 0; i < 5; i++) await id('hop-field').click();
  eq(await id('reading').innerText(), '105 cm', 'five spans of 21 cm');
  await btn('Take one back').click();
  eq(await id('reading').innerText(), '84 cm', 'undo');
  await id('part-0.5').click();
  await btn('Count again').click();
  await id('hop-field').click();
  eq(await id('reading').innerText(), '95 cm', 'a second count that has only begun changes nothing');
  ok(await p.getByText('Count 2: 1 span').isVisible(), 'but shows how far it is');
  for (let i = 0; i < 3; i++) await id('hop-field').click();
  ok(await p.getByText('Average of 2 counts').isVisible(), 'shows the average');
  await btn('Use a tape').click(); await settle();
  await id('tape-input').fill('30'); await id('tape-save').click();
  ok(await p.getByText('That is a long way off').isVisible(), 'warns about a slip');
  eq((await saved()).hand.span.checks.length, 0, 'a slip is not learned');
  await id('tape-input').fill('86'); await id('tape-save').click(); await settle();
  const s = await saved();
  eq(s.hand.span.checks.length, 1, 'check kept');
  ok(s.hand.span.se < s.hand.span.base.se / 1.5, 'surer after a check');
  ok(await p.getByText(/Your span is .* shorter/).isVisible(), 'says what it learned');
  eq(await id('reading').innerText(), '86 cm', 'the tape wins');
});

test('hand-measured door is too close to call, and measuring again settles it', {}, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start(); await id('tab-fit').click(); await id('example').click();
  ok((await id('verdict').innerText()).includes('Too close to call'), 'unsure at first');
  await p.getByRole('button', { name: /^Front door:/ }).click(); await settle();
  ok(await p.getByText('Most of the doubt comes from one measurement: Opening width.').isVisible(), 'names the measurement');
  await id('remeasure').click(); await settle();
  await p.getByRole('radio', { name: 'Card' }).last().click();
  for (let i = 0; i < 11; i++) await id('hop-field').click();
  await id('measure-save').click(); await settle();
  await p.keyboard.press('Escape'); await settle();
  ok(/It gets in/.test(await id('verdict').innerText()), 'now it gets in: ' + (await id('verdict').innerText()));
  eq((await saved()).places.find((x) => x.id === 'ex-door').m.w.how, 'card', 'saved on the door');
});

test('saving to a new place, asking before losing changes, and reading it back after a restart', {}, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start();
  for (let i = 0; i < 4; i++) await id('hop-field').click();
  await id('measure-save').click(); await settle();
  await btn(/^A place/).click(); await btn('Stairs').click(); await btn('Stair width').click(); await settle();
  await p.keyboard.press('Escape'); await settle();
  ok(await p.getByText('Save your changes?').isVisible(), 'asks first');
  await btn('Save').click(); await settle();
  let s = await saved();
  eq(s.places.length, 1, 'kept'); eq(s.way.length, 1, 'stairs are on the way in');
  await id('tab-fit').click();
  ok(await p.getByText('Not measured yet').first().isVisible(), 'incomplete places say so');
  await p.waitForTimeout(600); await p.reload(); await p.waitForTimeout(700);
  await id('tab-book').click();
  ok(await p.getByRole('button', { name: /^Stairs/ }).isVisible(), 'still there after a restart');
});

test('screen ruler: match a card, then measure', {}, async (p) => {
  const { id, btn, start, saved, settle } = tools(p);
  await start();
  await p.getByRole('radio', { name: 'Screen' }).click();
  const line = p.getByLabel('Blue line');
  const b = await line.boundingBox();
  const h = await id('ruler-line').boundingBox(); await p.mouse.move(h.x + 100, h.y + 40); await p.mouse.down(); await p.mouse.move(h.x + 100, h.y, { steps: 5 }); await p.mouse.up();
  await btn('It matches').click();
  const s = await saved();
  const px = Object.values(s.screens)[0];
  ok(Math.abs(px - (6.3 - 40 / 53.98)) < 0.05, `scale follows the finger: ${px}`);
  await btn('A little more').click(); await btn('Save').click(); await settle();
  await btn(/^Just save the length/).click(); await p.keyboard.type('Bolt'); await p.keyboard.press('Enter');
  const n = (await saved()).notes[0];
  eq(n.name, 'Bolt', 'note name'); ok(Math.abs(n.m.mm - 30.5) < 0.6, `ruler length ${n.m.mm}`);
});

test('setting the span with paper and a card', {}, async (p) => {
  const { id, btn, saved, settle } = tools(p);
  await id('start-go').click(); await id('height').fill('175'); await id('height-next').click(); await id('start-check').click(); await settle();
  await btn(/^Paper and a bank card/).click(); await btn('It matches').click();
  await btn(/^One more try/).click(); await btn('A little less').click(); await btn(/^One more try/).click();
  await btn('Use these').click(); await settle();
  const s = await saved();
  eq(s.hand.span.from, 'tries', 'from paper'); eq(s.hand.span.tries.length, 2, 'two tries');
  ok(s.hand.span.mm > 208 && s.hand.span.mm < 212, `starts near the expected hand: ${s.hand.span.mm}`);
  eq(s.started, true, 'goes straight to work');
});

test('fit screen: bad numbers, keeping a thing, and opening it from the notebook', {}, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start(); await id('tab-fit').click(); await id('example').click();
  await id('dim-w').fill('abc');
  ok(await p.getByText('Type the width, depth and height').isVisible(), 'asks for the number');
  eq(await id('dim-w').getAttribute('aria-invalid'), 'true', 'marks the field');
  await id('dim-w').fill('60'); await id('dim-d').fill('60'); await id('dim-h').fill('85');
  eq((await id('verdict').innerText()).split('\n')[0], 'It gets in', 'a washer-sized box gets in');
  await btn('Save this thing').click(); await settle(); await p.keyboard.type('Old washer'); await p.keyboard.press('Enter'); await settle();
  eq((await saved()).items[0].name, 'Old washer', 'kept');
  await p.getByRole('radio', { name: 'Fridge' }).click();
  await id('tab-book').click(); await btn(/^Old washer/).click(); await settle(); await btn('See if it fits').click(); await settle();
  eq(await id('dim-h').inputValue(), '85', 'back on the fit screen');
  await btn('Biggest that will go in').click(); await settle();
  ok(await p.getByText(/^Sofa:/).isVisible(), 'shop list');
});

test('copy, wipe and bring back; other files are refused', {}, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start(); await id('tab-fit').click(); await id('example').click();
  const copy = JSON.stringify(await saved());
  await btn('Settings').click(); await settle();
  const [dl] = await Promise.all([p.waitForEvent('download'), btn('Save a copy').click()]);
  const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  eq(file.places.length, 5, 'the copy has the places');
  await btn('Delete everything').click(); await settle(); await btn('Delete everything').click(); await settle();
  ok(await id('start-go').isVisible(), 'starts over'); eq((await saved()).places.length, 0, 'gone');
  await id('start-look').click(); await btn('Settings').click(); await settle(); await btn('Bring back a copy').click(); await settle();
  await id('import-text').fill('{"v":1}'); await id('import-go').click();
  ok(await p.getByText('does not look like a Karış copy').isVisible(), 'refuses other files');
  await id('import-text').fill(copy); await id('import-go').click(); await settle();
  eq((await saved()).places.length, 5, 'back');
});

test('unreadable saved data is put aside, not lost', { before: { [KEY]: '{"v":1,"settings":' } }, async (p) => {
  const { id } = tools(p);
  ok(await id('start-go').isVisible(), 'starts fresh');
  ok(await p.getByText('could not be read').isVisible(), 'says so');
  eq(await p.evaluate(() => localStorage.getItem('karis.unreadable')), '{"v":1,"settings":', 'the old text is kept');
});

test('an unmeasured door on the way in is never called a fit', {}, async (p) => {
  const { id, btn, start, settle } = tools(p);
  await start(); await id('tab-fit').click(); await id('add-place').click(); await settle();
  await p.getByLabel('Opening width, cm').fill('300'); await id('place-save').click(); await settle();
  ok(/Measure this first: Front door/.test(await id('verdict').innerText()), 'asks for the missing side');
  eq(await btn('Biggest that will go in').count(), 0, 'no shopping list from an unmeasured door');
});

test('typed sizes, browser back, one step back while saving, and deleting from the inside', {}, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start(); for (let i = 0; i < 3; i++) await id('hop-field').click();
  await id('measure-save').click(); await settle(); await btn(/^A place/).click(); await btn('Stairs').click();
  await p.keyboard.press('Escape'); await settle(); ok(await btn('Lift').isVisible(), 'one step back');
  await btn('Stairs').click(); await btn('Stair width').click(); await settle();
  await p.goBack(); await settle(); await btn("Don't save").click(); await settle();
  ok(/^6\d cm$/.test(await id('reading').innerText()), 'the count survives a change of mind');
  await id('tab-fit').click(); await id('dim-w').fill('180'); await p.getByRole('radio', { name: 'Table' }).click();
  eq(await id('dim-w').inputValue(), '180', 'typed sizes stay');
  await id('example').click(); await btn(/^Front door:/).click(); await settle();
  await p.goBack(); await settle(); await p.waitForTimeout(300); ok(await btn(/^Front door:/).isVisible(), 'back closes the panel, not the app');
  await btn(/^Front door:/).click(); await settle(); await btn('Change this place').click(); await settle(); await btn('Delete').click(); await settle(); await btn('Delete').click(); await settle(); await p.waitForTimeout(400);
  eq((await saved()).places.length, 4, 'deleted'); eq(await p.getByRole('dialog').count(), 0, 'and no empty page left');
});

test('comparing a new length with one kept at home', {}, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start(); eq(await btn('Compare with a size you kept').count(), 0, 'not offered with nothing kept');
  await id('tab-fit').click(); await id('example').click(); await id('tab-measure').click();
  await btn('Compare with a size you kept').click(); await settle(); await btn('Kitchen gap, Width, 72 cm').click(); await settle();
  await btn('Compare with: Kitchen gap, width, 72 cm').waitFor();
  await id('hop-field').click(); await btn(/^Kitchen gap, width, 72 cm: Shorter by \d+ to \d+ cm$/).waitFor();
  for (let i = 0; i < 5; i++) await id('hop-field').click();
  await btn(/: Longer by/).waitFor(); eq((await saved()).against, 'p:ex-niche:w', 'remembered');
  await btn(/^Kitchen gap, width/).click(); await settle(); await btn('Stop comparing').click(); await settle();
  await btn('Compare with a size you kept').waitFor();
});

test('nothing is lost or invented: fractions, kept things that change, and a double tap', { locale: 'en-US' }, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start('5\'11'); eq((await saved()).settings.unit, 'in', 'an American browser starts in inches');
  await p.getByRole('radio', { name: 'Screen' }).click(); eq(await btn(/^Save$/).count(), 0, 'no length to save before the card is matched');
  await id('tab-book').click(); await btn('Add place').click(); await settle();
  await p.getByLabel('Opening width, in').fill('32 1//2'); await id('place-save').click(); await p.getByText('One of the lengths cannot be read').waitFor(); await p.getByText('Type a length like 32.5 or 32 1/2').waitFor();
  await p.getByLabel('Opening width, in').fill('32 1/2'); await p.getByLabel('Opening height, in').fill('80'); await id('place-save').dblclick(); await settle();
  ok(await btn('Add thing').isVisible(), 'still on the notebook'); ok(Math.abs((await saved()).places[0].m.w.mm - 825.5) < 0.01, 'a fraction is read');
  await id('tab-fit').click(); await btn('Save this thing').click(); await p.keyboard.type('Couch'); await p.keyboard.press('Enter'); await settle();
  await id('tab-book').click(); await btn(/^Couch/).click(); await btn('Edit').click(); await settle(); await p.getByRole('dialog').getByLabel('Width, in', { exact: true }).fill('70'); await btn('Save').click(); await settle();
  await id('tab-fit').click(); eq(await id('dim-w').inputValue(), '70', 'the fit screen follows');
  await p.getByRole('radio', { name: 'Sofa' }).focus(); await p.keyboard.press('ArrowRight'); eq(await p.getByRole('radio', { name: 'Fridge' }).getAttribute('aria-checked'), 'true', 'arrows choose');
});

test('a changed example place stays, moving twice, and Enter twice', {}, async (p) => {
  const { id, btn, start, settle, saved } = tools(p);
  await start(); await id('tab-fit').click(); await id('example').click(); await id('tab-book').click();
  const b = await btn('Move down: Lift').boundingBox(); for (let i = 0; i < 2; i++) { await p.mouse.click(b.x + 18, b.y + 18); await p.waitForTimeout(150); }
  eq((await saved()).way.join(), 'ex-door,ex-corner,ex-lift', 'two taps in one spot move one place twice');
  await btn(/^Front door/).click(); await settle(); await p.getByLabel('Opening width, cm').fill('91'); await id('place-save').click(); await settle();
  await btn('Remove the example home').click(); const s = await saved(); eq(s.places.length, 1, 'the changed door is kept'); eq(s.way.join(), 'ex-door', 'and stays on the way in');
  await id('tab-measure').click(); await id('hop-field').click(); await id('measure-save').click(); await settle(); await btn(/^Just save/).click(); await p.keyboard.type('Rug');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await settle(); eq((await saved()).notes.length, 1, 'saved once');
  await id('tab-fit').click(); await btn('Details').click(); await p.getByLabel('Comes off: Height, cm').fill('1o'); await btn('Save this thing').click(); await p.getByText('One of the lengths cannot be read').waitFor();
});

test('height in metres, and focus that goes in and comes back', {}, async (p) => {
  const { id, btn, settle, saved } = tools(p);
  await id('start-go').click(); await id('height').fill('1,75'); await id('height-next').click(); await id('start-skip').click();
  ok(Math.abs((await saved()).hand.span.mm - 210) < 1, 'metres understood');
  await btn('Settings').focus(); await p.keyboard.press('Enter'); await settle();
  eq(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Settings', 'dialog named and focused');
  eq(await p.evaluate(() => document.activeElement.getAttribute('role')), 'dialog', 'dialog has focus');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  eq(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Settings', 'focus returns');
});

test('works without a hand, in inches, by keyboard alone', {}, async (p) => {
  const { id, btn, settle, saved } = tools(p);
  await id('start-look').focus(); await p.keyboard.press('Enter'); await settle();
  ok(await p.getByText('Set up your hand').isVisible(), 'offers to set it up');
  await p.getByRole('radio', { name: 'Paper' }).focus(); await p.keyboard.press('Enter');
  await id('hop-field').focus(); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  eq(await id('reading').innerText(), '59.4 cm', 'two A4 sheets');
  await btn('Settings').focus(); await p.keyboard.press('Enter'); await settle();
  await p.getByRole('radio', { name: 'Inches' }).focus(); await p.keyboard.press('Enter');
  await p.keyboard.press('Escape'); await settle();
  eq(await id('reading').innerText(), '23.4 in', 'same length in inches');
  eq((await saved()).settings.unit, 'in', 'kept');
});

// Every main screen at every size and language: nothing cut off, nothing sideways, small targets named.
const SIZES = [[320, 568], [344, 882], [390, 844], [673, 841], [768, 820], [844, 390], [1024, 768]];
for (const [w, h] of SIZES)
  for (const lang of ['en', 'tr'])
    test(`layout ${w}x${h} ${lang}`, { w, h, lang }, async (p) => {
      const { id, btn, settle } = tools(p);
      const tr = lang === 'tr';
      const check = async (where) => {
        await settle();
        const bad = await p.evaluate(() => {
          const out = [];
          const vw = innerWidth;
          if (document.documentElement.scrollWidth > vw) out.push('page scrolls sideways');
          const hidden = (e) => e.closest('[inert]') || !e.checkVisibility({ opacityProperty: false });
          for (const e of document.querySelectorAll('div,span,h1,h2,h3')) {
            if (hidden(e)) continue;
            const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
            if (!own) continue;
            const r = e.getBoundingClientRect();
            if (!r.width) continue;
            if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('cut off: ' + e.textContent);
            // Sideways scrollers may run past the edge; nothing else may.
            let s = e.parentElement;
            while (s && !/auto|scroll/.test(getComputedStyle(s).overflowX)) s = s.parentElement;
            if ((!s || s.scrollWidth <= s.clientWidth + 1) && (r.right > vw + 1 || r.left < -1)) out.push('past the edge: ' + e.textContent);
            // Text must stay inside the box that clips it, unless that box scrolls.
            let c = e.parentElement;
            while (c && getComputedStyle(c).overflowY === 'visible') c = c.parentElement;
            if (c && getComputedStyle(c).overflowY === 'hidden' && c !== document.body) {
              const b = c.getBoundingClientRect();
              if (r.bottom > b.bottom + 1 || r.top < b.top - 1) out.push('clipped: ' + e.textContent);
            }
          }
          for (const e of document.querySelectorAll('button,[role=button],[role=radio],[role=switch],[role=tab],input,textarea')) {
            if (hidden(e)) continue;
            const r = e.getBoundingClientRect();
            if (r.width && (r.height < 28 || r.width < 28)) out.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${e.getAttribute('aria-label')}`);
            if (!(e.getAttribute('aria-label') || e.textContent.trim())) out.push('no name: ' + e.outerHTML.slice(0, 80));
          }
          return [...new Set(out)];
        });
        ok(!bad.length, `${where}: ${bad.slice(0, 6).join(' | ')}`);
      };
      await check('hello'); await id('start-go').click(); await check('height');
      await id('height').fill('175'); await id('height-next').click(); await check('guess'); await id('start-skip').click(); await check('measure');
      for (let i = 0; i < 4; i++) await id('hop-field').click(); await id('part-0.5').click(); await check('count');
      await btn(tr ? 'Metreyle doğrula' : 'Use a tape').click(); await check('tape'); await p.keyboard.press('Escape'); await settle();
      await id('measure-save').click(); await check('save'); await p.keyboard.press('Escape'); await settle();
      await p.getByRole('radio', { name: tr ? 'Ekran' : 'Screen' }).click(); await check('ruler');
      await id('tab-fit').click(); await check('fit empty'); await id('example').click(); await check('fit');
      await btn(tr ? 'Ayrıntılar' : 'Details').click(); await check('fit more');
      for (const n of tr ? ['Dış kapı', 'Asansör', 'Koridor köşesi', 'Bagaj'] : ['Front door', 'Lift', 'Hallway corner', 'Car boot']) {
        await p.getByRole('button', { name: new RegExp(`^${n}:`) }).click(); await check(n); await p.keyboard.press('Escape'); await settle();
      }
      await btn(tr ? 'En büyük ne girer?' : 'Biggest that will go in').click(); await check('limits'); await p.keyboard.press('Escape'); await settle();
      await id('tab-book').click(); await check('book');
      await btn(new RegExp(tr ? '^Dış kapı' : '^Front door')).click(); await check('place'); await p.keyboard.press('Escape'); await settle();
      await btn(tr ? 'Eşya ekle' : 'Add thing').click(); await check('thing'); await p.keyboard.press('Escape'); await settle();
      await btn(tr ? 'Ayarlar' : 'Settings').click(); await check('settings');
      await btn(tr ? 'Elinin ölçüsü' : 'Your hand').click(); await check('hand'); await id('set-span').click(); await check('set span');
      await btn(new RegExp(tr ? '^Kâğıt ve' : '^Paper and')).click(); await check('paper');
    });

(async () => {
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const only = process.argv[2];
  const queue = tests.filter((t) => !only || t.name.includes(only));
  let failed = 0;
  const work = async () => {
    for (let t; (t = queue.shift()); ) {
      const { w = 390, h = 844, lang = 'en', before } = t.opts;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: t.opts.locale ?? (lang === 'tr' ? 'tr-TR' : 'en-GB'), reducedMotion: 'reduce' });
      const p = await ctx.newPage();
      p.setDefaultTimeout(6000);
      const noise = [];
      p.on('pageerror', (e) => noise.push(e.message));
      p.on('console', (m) => m.type() === 'error' && noise.push(m.text()));
      if (before) await p.addInitScript((b) => { for (const [k, v] of Object.entries(b)) if (!sessionStorage.seen) localStorage.setItem(k, v); sessionStorage.seen = 1; }, before);
      try {
        await p.goto(url); await p.waitForSelector('[data-testid="start-go"]');
        await t.fn(p);
        ok(!noise.length, `console: ${noise[0]}`);
        console.log(`ok    ${t.name}`);
      } catch (e) {
        failed++;
        console.log(`FAIL  ${t.name}\n      ${e.message.split('\n').slice(0, 4).join('\n      ')}`);
        fs.mkdirSync(path.join(__dirname, '..', 'shots'), { recursive: true });
        await p.screenshot({ path: path.join(__dirname, '..', 'shots', `fail-${t.name.replace(/\W+/g, '-').slice(0, 50)}.png`) }).catch(() => {});
      }
      await ctx.close();
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
