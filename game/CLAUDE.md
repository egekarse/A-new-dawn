# Tıpatıp

- Keep rules in `src/engine/` free of UI, and cover them in `engine.test.ts`. Run `npm run check` before you finish.
- Navigation is one state value in `App.tsx`, on purpose: the game has six screens and no links.
- Positions on the play screen come from `src/ui/layout.ts`, never from measuring. Check 360x640, 412x915, 720x720 and 1280x800 after a layout change.
- A saved game is plain JSON under `tipatip/1`. When a field changes, keep old saves loading.
- The shape key in `src/engine/shape.ts` and in `tools/levelgen.cpp` must stay the same.
- Expo changes often. Look up the docs for the SDK in `package.json` before using an API.
- All text lives in `src/i18n.ts`, in both languages. Check that Turkish fits.
