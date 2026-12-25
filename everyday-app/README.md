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

```
npm ci
npx expo start            # Expo Go, or press w for the browser
npm test                  # engine, saved data, languages, colours
npm run page              # web build into page/, works from any address
npm run e2e               # browser checks of page/ (needs Playwright installed globally)
```

An APK for a phone is built by GitHub Actions on every pull request (`karis-apk`). To build one yourself,
with the Android SDK installed:

```
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```

Release builds have no internet permission. For a development build, set `KARIS_DEV=1` before prebuild.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/engine` | The maths: poses, openings, corners, ranges, learning. No React. |
| `src/draw` | The drawings, made from the same poses the maths finds. |
| `src/screens` | Measure, fit, notebook, your hand, settings. |
| `src/ui` | Colours, type, buttons, panels. |
| `src/store` | Saved data, one JSON document on the phone. |
| `docs` | Why this product, store text, privacy, launch steps. |

## How sure is it?

Only simulations so far, no real people. `docs/field-test.md` is the first real check.

- `test/engine.test.ts`: with ordinary bad habits (marks that overlap, a hand that tires, a smaller stretch on
  a door frame, a lost count) the range holds the true length about 89% of the time. With habits twice as
  bad it is about 62%. The allowance for this is `SETTING` in `src/engine/hand.ts`.
- `test/homes.test.ts`: 1,500 made-up homes and things measured by those hands. "It fits" was wrong 0.3 to
  0.5% of the time, usually by 2 or 3 cm. About 21% of the answers were "too close to call" with a span set
  on paper, 38% with a hand only guessed from height.

Not covered by the maths: handles, radiators and door leaves in the way, soft things that squash,
curved stairs. The app says to leave a little extra.

Icon shapes are from Lucide (ISC). Fonts are Gabarito and Figtree (SIL Open Font License).
