# Twinzle

- Keep rules in `src/engine/` free of UI, and cover them in `engine.test.ts`. Run `npm run check` before you finish.
- Navigation is one state value in `App.tsx`, on purpose: the game has eight screens and no links.
- Positions on the play screen come from `src/ui/layout.ts`, never from measuring. Check 360x640, 412x915, 720x720 and 1280x800 after a layout change.
- A saved game is plain JSON under `tipatip/1`. When a field changes, keep old saves loading.
- The shape key in `src/engine/shape.ts` and in `tools/levelgen.cpp` must stay the same.
- Expo changes often. Look up the docs for the SDK in `package.json` before using an API.
- What costs a life, when an ad may show and what the packs hold is in `src/shop/rules.ts` only. Hand out a purchase before finishing it with the store, never after.
- The game is called Twinzle in every language. It was Tıpatıp in Turkish until version 7, so the package name, the save key and the web address still say `tipatip`. They stay. The Turkish word "tıpatıp" (exactly alike) in the texts is no name.
- All text lives in `src/i18n.ts`, in both languages. Check that Turkish fits.
- Everything sold opens in `src/ui/PackWindow.tsx`; only its button starts a purchase, and a chest opens only after `done`. `src/ui/till.ts` holds the counters back until the hearts land; the wallet has them already.
