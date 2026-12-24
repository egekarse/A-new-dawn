# Karış: notes for whoever changes it next

Expo SDK 58, React Native, TypeScript. No server, no accounts, no network. Read `README.md` first.

- `src/engine/` is plain TypeScript with no React in it. All lengths are millimetres. Every rule about
  measuring and fitting lives here and has tests in `test/`. Change a rule there, never in a screen.
- `src/i18n/en.ts` sets the shape, `tr.ts` must match it. A test checks that. Turkish is written, not
  translated: read it aloud.
- `src/store/model.ts` reads saved data and imported copies through `readState`, which trusts nothing.
  If the saved shape changes, keep reading version 1.
- Colours come from `src/ui/theme.ts`. Blue is only ever the tape, brown is only ever the thing being
  moved. A test keeps every text colour readable in all three looks.
- Navigation is three tabs and a stack of panels (`src/ui/panels.tsx`). There are no routes on purpose:
  the app runs from any address on the web, and nothing depends on links.
- Animations use React Native's own `Animated`. No animation library, so upgrades stay simple.

Before you finish: `npm run typecheck && npm test && npm run page && npm run e2e`.
