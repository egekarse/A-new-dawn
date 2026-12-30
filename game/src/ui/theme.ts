import { createContext, useContext } from 'react';

export type Theme = {
  /** What everything lies on. */
  bg: string;
  /** Board and card surface. */
  surface: string;
  /** The hard lower edge of a surface that can be pressed. */
  under: string;
  /** White cards: groups of settings, trophies. */
  raised: string;
  /** Empty squares of the board. */
  well: string;
  ink: string;
  soft: string;
  line: string;
  stone: string;
  stoneEdge: string;
  /** Paper colour per number of cells; the last one is for anything larger. */
  paper: readonly string[];
  /** The same colours for cards and buttons that carry words. */
  card: readonly string[];
  /** Text on paper colours. */
  onPaper: string;
  /** Text on the pale and the yellow cards. */
  print: string;
  /** For words. Buttons take a card colour. */
  accent: string;
  /** A level that is solved: face, edge, words. */
  done: readonly [string, string, string];
  /** The round buttons below the tray: face and edge. */
  help: { undo: readonly [string, string]; hint: readonly [string, string] };
};

/** Every colour of the pieces comes from the design files. */
const PAPER = ['#FFB320', '#FB593D', '#F05491', '#3F58F4', '#0AB187', '#9149D8', '#23B9D6', '#B52C63'] as const;
/** The same colours for cards and buttons: calmer, and dark enough for the words on them. */
const CARD = ['#FFD153', '#F9563C', '#E2487F', '#374DE0', '#048C74', '#8541CC', '#23C7AC', '#A32652'] as const;

/** The ground of every screen. The splash screen in app.json has the same colour. A drawn ground would go behind the screens in App.tsx. */
const GROUND = '#9CC8DB';

/** Windows and cards that lie over a screen: warm paper on the blue ground. */
export const WINDOW: Theme = {
  paper: PAPER,
  card: CARD,
  onPaper: '#FFF8EF',
  print: '#251C3A',
  bg: '#FFF6EE',
  surface: '#F2E5DB',
  under: '#E2D5CB',
  raised: '#FFFFFF',
  well: '#E8D7CA',
  ink: '#281A38',
  soft: '#776477',
  line: '#EADBD0',
  stone: '#B09B92',
  stoneEdge: '#8A756E',
  accent: '#374BE3',
  done: ['#D4F3E7', '#ADDDCC', '#067858'],
  help: { undo: ['#BFF3E8', '#A7D6D2'], hint: ['#FFEAB2', '#DFCEA3'] },
};

/** The one theme of the game. The squares of the board are lighter on the ground than on the paper of a window, where they would not be seen. */
export const THEME: Theme = { ...WINDOW, bg: GROUND, surface: '#FFF8F0', under: '#6FA2BA', soft: '#46405A', line: '#7CADC3', well: '#EEE8E0', stone: '#A29A94', stoneEdge: '#7F7772', done: ['#D4F3E7', '#7DB5A6', '#067858'] };

/** Shapes not found yet: visible, but clearly not paper. */
export const offColor = (t: Theme) => mix(t.well, t.ink, 0.1);

/** Which paper colour each chapter has. */
export const CHAPTER_PAPER = [3, 1, 5, 4, 7, 2, 6, 0, 5, 3, 4, 1, 0, 6, 2, 3, 7, 0, 5, 4, 1] as const;

export const paperFor = (t: Theme, size: number) => t.paper[Math.min(size, t.paper.length) - 1]!;

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);

/** Mixes two #rrggbb colours; k = 0 gives a, k = 1 gives b. */
export function mix(a: string, b: string, k: number): string {
  let out = '#';
  for (let i = 0; i < 3; i++) out += Math.round(channel(a, i) * (1 - k) + channel(b, i) * k).toString(16).padStart(2, '0');
  return out;
}
/** The cut edge of the paper, seen under the face. */
export const edgeOf = (color: string) => mix(color, '#24204A', 0.22);
/** A used-up shape: pale paper with stripes, and a number that can be read on both. */
export const usedOf = (t: Theme, color: string) => ({ paper: mix(color, t.well, 0.5), stripe: mix(color, t.well, 0.78), ink: mix(color, '#000000', 0.4) });
/** The outline of the name on the home screen. */
export const inkOf = (color: string) => mix(color, '#000000', 0.48);

export const ThemeContext = createContext<Theme>(THEME);
export const useTheme = () => useContext(ThemeContext);

export const FONT = { regular: 'DMSans_600SemiBold', bold: 'DMSans_700Bold', heavy: 'DMSans_800ExtraBold' } as const;

/** Standard movement time. */
export const T = 220;
