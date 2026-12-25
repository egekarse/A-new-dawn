# Karış

Your hand is a tape measure. Karış learns how long your hand span is, turns a count of spans into a
length with an honest range, and tells you whether a thing fits through your door, lift or hallway.
"Karış" is the Turkish word for a hand span.

What makes it different:

- **It measures with you.** Spans, thumbs, steps, a sheet of paper, a bank card or the phone's screen.
- **It learns.** Check one count against a real tape and it corrects how long it thinks your hand is.
- **It never pretends.** Every number has a range built to hold the true length about nine times in
  ten. "Too close to call" is a real answer, and it names the one measurement worth doing again.

Everything stays on the phone. There is no account, no server and no internet permission, so it costs
nothing to run.

## Run it

You need Node 22.13 or newer in the 22 line, 24.3 or newer in the 24 line, or 26 and up.

```
git clone https://github.com/egekarse/A-new-dawn && cd A-new-dawn/everyday-app
npm ci
npm run web               # opens in the browser
npm start                 # shows a code: scan it with Expo Go on an Android phone or iPhone
```

`npm start` needs an Expo Go that knows SDK 58, and the phone on the same Wi-Fi.

## Check it

```
npm run typecheck
npm test                              # engine, saved data, languages, colours
npx vitest run --silent=false         # the same, and prints the accuracy figures
npm run page                          # builds the web version into page/
npm run e2e                           # walks through page/ in a browser
```

`npm run e2e` tests the last `npm run page`, not the source. It uses a Playwright installed once for the whole
computer, to keep it out of the app:

```
npm i -g playwright && npx playwright install chromium
NODE_PATH=$(npm root -g) npm run e2e
NODE_PATH=$(npm root -g) node store/make.cjs    # draws the store pictures again
```

## Put it on a phone

**Android, no tools needed:** GitHub builds an APK for every pull request. Open the pull request's *Checks*, then
the *Karış* run, and download `karis-apk` at the bottom. The same run walks the app through on an emulator.

**Android, on your own computer**, with the Android SDK and Java 17:

```
npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleRelease
adb install app/build/outputs/apk/release/app-release.apk
```

It is signed with the public debug key, so it is for trying out and not for the store. `prebuild` also rewrites the
`android` and `ios` scripts in `package.json`; undo that with `git checkout package.json`.

Release builds have no internet permission. A development build needs it to load code from your computer:
`KARIS_DEV=1 npx expo prebuild --platform android && npx expo run:android`

**iPhone:** on a Mac with Xcode, `npx expo run:ios`. Nobody has run Karış on an iPhone yet.

## Where things are

| Folder | What is in it |
| --- | --- |
| `App.tsx` | Loading, the three tabs, looks and languages. |
| `src/engine` | The maths: poses, openings, corners, ranges, learning. No React. |
| `src/draw` | The drawings, made from the same poses the maths finds. |
| `src/screens` | Measure, fit, notebook, your hand, settings. |
| `src/ui` | Colours, type, buttons, panels. |
| `src/store` | Saved data, one JSON document on the phone. |
| `src/i18n` | Every word in the app, in English and Turkish. |
| `test` | Tests of the engine, saved data, words and colours. |
| `e2e` | `run.cjs` walks the web version, `device.py` walks the APK on an emulator. |
| `scripts` | Turns the web build into a folder that works from any address. |
| `store` | Draws the store pictures. |
| `docs` | Why this product, store text, privacy, launch steps, the real-hand test. |

The checks on GitHub are in `../.github/workflows/everyday-app.yml`. Before changing anything, read
[AGENTS.md](AGENTS.md): one page on how the parts hang together.

## How sure is it?

Only simulations so far, no real people. `docs/field-test.md` is the first real check.

- `test/engine.test.ts`: with ordinary bad habits (marks that overlap, a hand that tires, a smaller stretch on
  a door frame, a lost count) the range holds the true length about 89% of the time. With habits twice as
  bad it is about 62%. The allowance for this is `SETTING` in `src/engine/hand.ts`.
- `test/homes.test.ts`: made-up homes and things measured by those hands, each side counted once. The test runs
  1,500 of each; these figures are from 12,000. With a span set on paper about 80% of the answers were clear and
  20% "too close to call". With a hand only guessed from height, 62% were clear. "It fits" was wrong about 0.7%
  of the time, usually by 2 to 4 cm.
- Three in four of those wrong yeses rested on one lost count or a guessed hand. The app keeps the answer and says
  what it rests on. Calling them all too close would have taken the clear answers from about 86% to 73% in a
  milder set of homes, for the sake of 3 in a thousand.

Not covered by the maths: handles, radiators and door leaves in the way, soft things that squash,
curved stairs. The app says to leave a little extra.

Icon shapes are from Lucide (ISC). Fonts are Gabarito and Figtree (SIL Open Font License).
