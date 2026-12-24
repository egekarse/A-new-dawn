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

In a simulation (`test/decisive.test.ts`) 1,500 made-up people measured a doorway by hand and checked a
thing 30 to 110 cm wide against it. With a span set on paper, the answer was clear 90% of the time, and a
clear answer was right more than 99% of the time. Real hands may differ from the simulated ones: the
model assumes that one placement wanders by 2 to 5%. Nobody has tested that on real people yet.

Not covered by the maths: handles, radiators and door leaves in the way, soft things that squash,
curved stairs. The app says to leave a little extra.

Icon shapes are from Lucide (ISC). Fonts are Gabarito and Figtree (SIL Open Font License).
