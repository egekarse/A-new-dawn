# Twinzle

A block puzzle where shapes cancel out. Until version 7 it was called Tıpatıp in Turkish.

1. Pieces that touch become one shape.
2. Two shapes that match leave the board. Turned and mirrored copies match too.
3. Each shape pairs only once per game, so you have to build bigger ones.
4. A pair of four squares or more earns a cut. Scissors remove one square.
5. In Endless and Daily every fifth pair leaves a stone. Nothing sticks to it and it never goes away. Each stone is also a silent checkpoint: after a lost Endless game the player can go on from the last stone, with new pieces.
6. In the chapter Layers some squares hold two sheets of paper. Twins leave with the upper one; the lower one stays and may have a twin of its own, so one piece can set off a chain.

315 levels in 21 chapters, an endless game, a daily game that is the same for everyone with a calendar to catch up on missed days, and an album of all 56 shapes up to six squares. English and Turkish. Works offline, has no account and no server. Free, with rare ads, lives and a shop.

## Run it

```sh
# Node 22 or newer
npm install
npm run web          # in the browser
npx expo run:android # on a phone or emulator, needs Android Studio
npm run check        # types and tests
```

Every push that touches `game/` also builds an APK in GitHub Actions: open the run, download `tipatip-apk`. It is signed with the public debug key, so it is for trying the game and not for a store.

The same run plays the APK on an Android emulator, and a second one plays a build on an iPhone and an iPad simulator. Both keep pictures of every step as `tipatip-phone` and `tipatip-iphone`.

## Where things are

| Path | What |
| --- | --- |
| `src/engine/` | The rules, without any UI. Tests sit next to them. |
| `src/useGame.ts` | Runs a game on screen: undo, effects, sounds, saving. |
| `src/ui/` | Paper shapes, board, tray, layout, theme. |
| `src/screens/` | One file for each screen. `Level` and `Long` (Endless and Daily) share `Table`, the board with its tray. `App.tsx` switches between screens. |
| `src/store.ts` | Everything that is saved, as one JSON document on the device. |
| `src/days.ts` | Dates, days in a row and the calendar grid. |
| `src/i18n.ts` | All text, English and Turkish. |
| `src/music.ts`, `modules/audio-focus/` | The music, and the phone's word on whether the player listens to something else. The piece itself is `assets/music/tune.mp3`. |
| `src/remind/`, `src/cloud/` | Reminders, and saving to the player's own account. |
| `src/data/levels.json`, `layers.json` | The levels, each with one proven solution. The second file is chapter 11, "Layers". |
| `src/data/goals.json` | The goal of each daily game until late 2031, from `python3 tools/bots.py goals`. Run it again after changing the rules or the dealing. |
| `tools/` | Generators for levels, sounds and icons, bots for the balance, the emulator test. None run at build time. |
| `store/` | Store text, screenshots and privacy text. |

## New levels

Saved games know a level by its number, so the first 150 stay as they are and new ones go to the end.

```sh
python3 tools/more-levels.py 60   # levels 166 to 315: generate, measure with bots, pick. About twelve minutes
npm test                          # replays every solution
```

| Chapter | Generator | What is proven for every level |
| --- | --- | --- |
| Mirrors | 12 | No solution works without mirrored twins. |
| Two at once | 13 | No solution works without a cut that frees two pairs. |
| Letters | 14 | Empty boards. In order they spell TWINZLE, TIPATIP and a heart. |
| Second look | 15 | The used-up shapes block at least half of the answers, and at most eight are left. |
| Islands | 19 | The board is in parts, and all of them are needed. |
| Right moment | 16 | Pieces in order, and one cut that is needed. |
| Tight squeeze | 20 | Some piece fits nowhere until a pair has left. |
| Giants | 17 | Every solution is a single pair of eight squares or more. |
| One way | 21 and the others | Exactly one solution, down to the order of the moves. |
| Grand finale | 18 | Can be solved the way it was built. Too large to try all moves. |

Inside each of these chapters the difficulty rises in three waves: levels 5, 10 and 15 are peaks, and the level after a peak is a rest.

The first 150 came from the same generator, picked by `tools/pick-levels.mjs`:

```sh
g++ -O3 -std=c++20 -o /tmp/levelgen tools/levelgen.cpp
/tmp/levelgen 6 1 60 > /tmp/6.jsonl   # generator, seed, seconds
# chapters by generator number: 9 small doubles, 10 boards with a shape, 11 pieces in order
ONLY=6 node tools/pick-levels.mjs /tmp/*.jsonl
```

The chapter "Layers" has a generator of its own, because its solver has to know about the second sheet. Its fifteen levels were picked by hand from the candidates, by how unlikely it is to solve them by luck, few solutions, and whether taking every pair at once fails.

```sh
g++ -O3 -march=native -std=c++20 -w -o /tmp/layers tools/layers.cpp
/tmp/layers gen 1 60 5 5 3 3   # seed, seconds, width, height, pieces, pairs
/tmp/layers compare 8          # two sheets against walls and pushes, the other rules that were tried
```

On equal boards with two moves, 66% of the levels with two sheets have at most four solutions (18% with the old rules, 22% with walls, 4% with pushing shapes), and random play needs about four times as many tries as with the old rules. Two sheets are also the only one of the three where one move can set off several pairs.

## Balance

```sh
python3 tools/bots.py          # endless games with bots of different skill
python3 tools/bots.py levels   # how hard each level is for solvers without the answer
```

With the rules as they are, random play lasts 26 pieces, a casual player 45 and a strong planner about 260. Among equally strong planners, one that waits for larger pairs scores about 28% more than one that always pairs at once. Without stones both would score the same, and a strong game would last 500 pieces. Run the bots again after a change to the rules, the board, the deal or the scissors. Levels rise in difficulty from chapter to chapter and inside each chapter from the second on.

## Lives, ads and the shop

All numbers are in `src/shop/rules.ts`, with tests. The first chapter is free of everything. From level 16 on failing a level takes a life at that moment, and so does starting over halfway; undoing the failure or starting again after it costs nothing more, and without a life no level can be played. An attempt has five undos. Lives grow back every 15 minutes up to five. A level that is left waits as it is, so leaving neither costs a life nor saves one. Endless and Daily never cost a life. Hints are earned, watched for or bought. Opening the game brings a reward once a day (`REWARDS`), after three solved levels: lives, hints or some minutes of unlimited lives, and a chest on the seventh day in a row. An ad by choice doubles it. A missed day starts the row over. There are never more rewards than days since the first one, so changing the phone's clock brings none on top. Finishing the daily game on time several days in a row brings gifts of its own (`GIFTS`), two of them out of a chest. The texts call the one a reward and the other a gift.

An ad between levels needs three finished levels and four minutes since the last one, and never makes anyone wait. A lost Endless game counts as a long game, so only the time applies there; the ad follows the tap that goes on or starts again, and a game that never reached a stone ends without one. All other ads are by choice: one brings a hint or a set of undos, two bring a life (`LIFE_ADS`). The Ultimate pack is on sale for 24 hours at a time. The first offer comes after two days and 20 solved levels, the next ones 2, 3 and then every 5 days after the last one ended. Only this pack holds hours of unlimited lives. When the day's reward is still to be had, the offer comes after it. It comes up once, on the home screen, when the game is opened after at least four hours away, and never for someone who has removed the ads. `billing.native.ts` and `ads.native.ts` talk to the stores and to AdMob; the browser and builds with `EXPO_PUBLIC_TEST_SHOP=1` have a shop where nothing is charged. Purchases are not checked by a server, so a cheater can only cheat for themselves.

## Reminders

`src/remind/plan.ts` decides what is sent and when, with tests: two a day at random times between 10:00 and 21:30 local time, for the next 14 days, one of them about the daily reward while it waits, and one shortly before an open Ultimate offer ends. The texts of the daily reward and the daily puzzle are in `src/remind/texts.ts`, one line each, picked by chance and never the same twice in a row. The phone's own scheduler sends them, so there is no push server. Everything is planned again whenever the game is opened or left, which also takes back what is no longer true. The game asks once someone has solved eight levels, a second time a week later, and never again. Reminders and offers have a switch each, because Apple wants consent for promotions (guideline 4.5.4).

## Saving to the player's account

`modules/cloud-save` keeps one small text in the player's iCloud key-value store or in Google Play Games' saved games. No server, no cost, no account of ours. `src/cloud/merge.ts` joins two devices without losing a purchase. Nothing crosses between iPhone and Android; that would need a server and real accounts, with account deletion in the app and on the web.

## Showing the rules

The first level is guided step by step in `Level.tsx`. Every new rule has a card with a small moving board in `src/data/lessons.ts`, shown once.

## Before a store release

- Play Games: in the Play Console, set up Play Games Services for the app, add the credentials for its signing keys, turn on saved games and put the project id into `PLAY_GAMES_ID` in `app.config.js`. Until then Android shows no sign-in and saves only on the device. Try it on a real phone with a tester account; no emulator run covers it.
- iCloud: `eas build` turns iCloud on for the app id at Apple, because of the entitlements in `app.config.js`.
- iPhone test build: `npx eas-cli build -p ios --profile testflight --auto-submit` in this folder. The app id, the signing files and the app in App Store Connect (6852518624) exist since 26 December 2026. The build shows Google's test ads. It counts against the free iPhone builds of the Expo account.
- iPhone store build with live ads: the same command with `--profile production`. That profile sets `STORE_BUILD=1`.

- The package name is `com.aegeanworks.tipatip` in both stores. It cannot change any more.
- Android bundle: a commit with `[bundle]` in its message makes `game.yml` build one and leave it, not signed for Play, on the branch `game-bundle`. `tools/sign-bundle.sh` fetches it and signs it with the upload key. The key is not in this repository and must never be. Raise `versionCode` in `app.json` for every upload. `[bundle store]` builds with live ads; plain `[bundle]` keeps Google's test ads and is meant for the internal and the closed test. In such a build seven taps on the version line in the settings bring up demo mode.
- Set `STORE_BUILD=1` for store builds. Only then are the live AdMob ids used; every other build shows Google's test ads. It also refuses to include the test shop.
- AdMob: the ids are in (`app.config.js` and `src/shop/ids.ts`). Turn on the consent message for Europe under Privacy & messaging.
- Create the products from `PRODUCTS` in `src/shop/rules.ts` with the same ids in both stores: `ultimate` and `no_ads` are bought once (non-consumable), the others are consumable. The app shows the prices the stores report.
- Answer the data safety and app privacy forms for AdMob, and publish `store/privacy.md` at a public address.
- Create a release key, or let Expo or Google Play manage one.

The look follows the design files of the game: pictures in `src/ui/art.ts` (the app shows PNGs made from them: run `node --experimental-strip-types tools/pictures.mjs` after a change), colours in `src/ui/theme.ts`. A few plain signs in `src/ui/Icon.tsx` are from Lucide (ISC). The font is DM Sans (SIL OFL). Sounds are synthesised by `tools/sounds.py`.
