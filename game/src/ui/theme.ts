import { createContext, useContext } from 'react';

export type ThemeName = 'light' | 'dark';

export type Theme = {
  name: ThemeName;
  bg: string;
  /** Board and card surface. */
  surface: string;
  /** Empty squares of the board. */
  well: string;
  ink: string;
  soft: string;
  line: string;
  stone: string;
  stoneEdge: string;
  /** Paper colour per number of cells; the last one is for anything larger. */
  paper: readonly string[];
  /** Text on paper colours. */
  onPaper: string;
  accent: string;
};

const PAPER = ['#F7B02A', '#F2583E', '#EE7FAB', '#3552DB', '#1C9C6B', '#8A3DB2', '#2BA5D9'] as const;

export const THEMES: Record<ThemeName, Theme> = {
  light: {
    name: 'light',
    bg: '#F9EAE1',
    surface: '#F1DACE',
    well: '#E8CCBE',
    ink: '#2B1830',
    soft: '#755D70',
    line: '#E3C6B8',
    stone: '#AD8F81',
    stoneEdge: '#866A5D',
    paper: [...PAPER, '#A32652'],
    onPaper: '#FFF8F2',
    accent: '#3552DB',
  },
  dark: {
    name: 'dark',
    bg: '#160E19',
    surface: '#231828',
    well: '#312337',
    ink: '#F8E9E1',
    soft: '#B09BAF',
    line: '#382840',
    stone: '#675272',
    stoneEdge: '#40304B',
    paper: ['#F7B43A', '#F15F46', '#EC83AE', '#5A76F0', '#2AA878', '#A25BCB', '#3DADDF', '#C24673'],
    onPaper: '#FFF8F2',
    accent: '#5A76F0',
  },
};

/** Shapes not found yet: visible, but clearly not paper. */
export const offColor = (t: Theme) => mix(t.well, t.ink, 0.13);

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
export const edgeOf = (color: string) => mix(color, '#1B0A20', 0.32);

export const ThemeContext = createContext<Theme>(THEMES.light);
export const useTheme = () => useContext(ThemeContext);

export const FONT = { regular: 'Gabarito_500Medium', bold: 'Gabarito_700Bold', heavy: 'Gabarito_800ExtraBold' } as const;

/** Standard movement time. */
export const T = 220;
