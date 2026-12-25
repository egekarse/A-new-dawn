# Tıpatıp

A block puzzle where shapes cancel out. The name is Turkish for "exactly alike".

1. Pieces that touch become one shape.
2. Two shapes that match leave the board. Turned and mirrored copies match too.
3. Each shape pairs only once per game, so you have to build bigger ones.
4. A pair of four squares or more earns a cut. Scissors remove one square.

120 levels, an endless game, a daily game that is the same for everyone, and an album of all 56 shapes up to six squares. English and Turkish. Works offline, collects nothing, has no server.

## Run it

```sh
npm install
npm run web          # in the browser
npx expo run:android # on a phone or emulator, needs Android Studio
npm run check        # types and tests
```

Every push that touches `game/` also builds an APK in GitHub Actions: open the run, download `tipatip-apk`. It is signed with the public debug key, so it is for trying the game and not for a store.

## Where things are

| Path | What |
| --- | --- |
| `src/engine/` | The rules, without any UI. Tests sit next to them. |
| `src/useGame.ts` | Runs a game on screen: undo, effects, sounds, saving. |
| `src/ui/` | Paper shapes, board, tray, layout, theme. |
| `src/screens/` | Home, play, levels, album, settings. `App.tsx` switches between them. |
| `src/i18n.ts` | All text, English and Turkish. |
| `src/data/levels.json` | The levels, each with one proven solution. |
| `tools/` | Generators for levels, sounds and icons. None run at build time. |
| `store/` | Store text, screenshots and privacy text. |

## New levels

```sh
g++ -O3 -std=c++20 -o /tmp/levelgen tools/levelgen.cpp
/tmp/levelgen 6 1 60 > /tmp/6.jsonl   # chapter, seed, seconds
node tools/pick-levels.mjs /tmp/*.jsonl
npm test                              # replays every solution
```

## Before a store release

- Pick the final package name in `app.json` (`com.tipatip.game` is a placeholder). It cannot change after the first upload.
- Set `STORE_BUILD=1` for store builds. It removes the internet permission.
- Create a release key, or let Expo or Google Play manage one.

Icons in `src/ui/Icon.tsx` are from Lucide (ISC). The font is Gabarito (SIL OFL). Sounds are synthesised by `tools/sounds.py`.
