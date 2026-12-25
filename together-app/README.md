# İkilim

One phone, two views. A game for two people who share a phone lying flat on a table.

Every tile looks like a piece of kilim. It holds two pictures: one stretched away from the bottom edge, one stretched away from the right edge. Lean down at the bottom edge and only the red picture looks right. Lean down at the right edge and only the blue one does. Neither of you can read the other's, so you have to talk.

The name joins *iki* (two) and *kilim*, and sounds like *ikilem* (dilemma).

## The games

| | |
|---|---|
| **Match** (Eşini Bul) | One tile shows the same motif to both. Find it, then press it together. |
| **Trail** (İz) | One says what they see on the gold tile. The other sees it somewhere else, taps it, and the trail goes on from there. |
| **Thread** (İplik) | Draw a line across. Each of you sees only half of the knots. |
| **Race** (Yarış) | Each side hunts a tile only they can read. First to 5. |
| **Daily weave** | Five rounds, the same for everyone that day, made from the date. |
| **Secret note** (Gizli not) | Not a game: two messages woven into one picture, to send. The other person tips their phone to read them. |

There are three levels. On Hard both pictures share one colour, so only the angle tells them apart. In Match past Easy the board closes after a few seconds and a tap opens it again, so studying it from above does not pay.

The guide ends with a reading check: each player taps the number they see. A wrong one turns the board light, which reads better under a reflection, and after that makes the stretch gentler. Both are in Settings and on the pause screen too. The pause screen also has help for a pair that is stuck.

## Run it

```sh
npm install
npm start            # Expo, on a phone or an emulator
npm run web          # in a browser
npm test             # puzzle rules, drawing, saves, both languages
npm run typecheck
```

On a computer nobody can lean over the screen, so there each edge is a button: hold it to tip the board. The same help can be switched on for phones in Settings.

Every push builds an Android file on GitHub and plays it on an emulator (`.github/workflows/together-app.yml`). The file is under Actions, in the run's artifacts, as `ikilim-apk`. It carries Android's public test signature: fine for trying on a phone, not for a store.

To build on your own machine with Android Studio:

```sh
npx expo prebuild --platform android --clean
npx expo run:android --variant release
```

The release build asks for no internet permission. `npm run android` keeps it, because a development build fetches its code from your computer; run the `prebuild` line again when you switch between the two.

## How it is put together

- `src/core` has no user interface and is where the rules live. `weave.ts` is the stretching, `levels.ts` makes and checks every board, `motifs.ts` holds the drawings, `note.ts` the letters and the secret note, `kilim.ts` weaves the history, `save.ts` reads and writes one JSON record, `i18n.ts` has every word in English and Turkish.
- `src/ui` has the shared pieces, `src/screens` one file per screen, `App.tsx` the navigation.
- `scripts/play.mts` plays every mode in a browser with two simulated players. `scripts/phone.py` plays the app on an Android emulator with real two-finger touches. `scripts/store.mts` makes the store pictures from the real app. `scripts/icons.mts` and `scripts/sounds.mjs` make the icon and the sounds, so nothing needs a licence. The two fonts are under the SIL Open Font License.
- There is no server, no account, no advertising and no analytics. It costs nothing to run.

`docs/research.md` says why this idea was chosen and what else exists. `store/` has the listing text and pictures.
