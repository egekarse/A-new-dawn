import { createContext, useContext } from 'react';
import { getState, useStore } from '../store';

/**
 * The look comes from moving day: blue painter's tape marking out the floor, brown card boxes,
 * plaster walls. Blue is only ever the tape, brown is only ever the thing being moved.
 */
export type Palette = {
  dark: boolean;
  ground: string; // the wall
  surface: string; // raised panels
  sunk: string; // fields
  quiet: string; // buttons that do not ask for attention
  ink: string;
  soft: string; // secondary text
  line: string;
  tape: string; // brand blue as a field of colour
  tapeDeep: string;
  tapeLight: string;
  onTape: string;
  onTapeSoft: string;
  link: string; // blue as text or icon on the ground
  wash: string; // very light blue, for a chosen item
  card: string; // box: lit face
  cardMid: string;
  cardDark: string;
  onCard: string;
  ok: string;
  warn: string;
  bad: string;
  okWash: string;
  warnWash: string;
  badWash: string;
  shade: string; // behind a panel
};

const light: Palette = {
  dark: false,
  ground: '#F3F2EE', surface: '#FFFFFF', sunk: '#E9E7E0', quiet: '#E4E1D8', ink: '#182036', soft: '#565E73', line: '#D9D6CC',
  tape: '#2A5BD7', tapeDeep: '#1E47B0', tapeLight: '#7C9EF0', onTape: '#FFFFFF', onTapeSoft: '#DCE6FF', link: '#2350C4', wash: '#E3EAFB',
  card: '#E8C795', cardMid: '#D3A869', cardDark: '#B5874A', onCard: '#3A2508',
  ok: '#17693F', warn: '#8A5300', bad: '#B3301F', okWash: '#DDEFE3', warnWash: '#F8E9CC', badWash: '#F9E0DB',
  shade: 'rgba(24,32,54,0.45)',
};

const dim: Palette = {
  dark: true,
  ground: '#2A3044', surface: '#353C53', sunk: '#232838', quiet: '#434B66', ink: '#F1EFE8', soft: '#BAC0D1', line: '#474F69',
  tape: '#2B5CD6', tapeDeep: '#234DB8', tapeLight: '#86A6F3', onTape: '#FFFFFF', onTapeSoft: '#DCE6FF', link: '#A5BEFA', wash: '#3A4A78',
  card: '#DDB87F', cardMid: '#C0945A', cardDark: '#96703F', onCard: '#2E1D06',
  ok: '#8AD8AC', warn: '#F0C06C', bad: '#FFA898', okWash: '#2C4B45', warnWash: '#514632', badWash: '#573B44',
  shade: 'rgba(12,15,24,0.6)',
};

const dark: Palette = {
  dark: true,
  ground: '#0F131E', surface: '#1A2030', sunk: '#0A0D15', quiet: '#252D42', ink: '#F1EFE8', soft: '#A5ADC2', line: '#2C3449',
  tape: '#2A58CF', tapeDeep: '#1D429F', tapeLight: '#7C9EF0', onTape: '#FFFFFF', onTapeSoft: '#DCE6FF', link: '#93B0F8', wash: '#1D2B52',
  card: '#D3AC72', cardMid: '#B0844C', cardDark: '#835F32', onCard: '#2A1A05',
  ok: '#77CF9D', warn: '#EBB65C', bad: '#FF9A88', okWash: '#15302A', warnWash: '#33291A', badWash: '#3A2024',
  shade: 'rgba(0,0,0,0.65)',
};

export const PALETTES = { light, dim, dark };
export type ThemeName = keyof typeof PALETTES;

export const ThemeContext = createContext<Palette>(light);
export const useTheme = () => useContext(ThemeContext);

export const FONT = {
  head: 'Gabarito_700Bold',
  headMid: 'Gabarito_600SemiBold',
  body: 'Figtree_400Regular',
  mid: 'Figtree_500Medium',
  strong: 'Figtree_600SemiBold',
} as const;

export const RADIUS = { s: 10, m: 16, l: 24 } as const;
/** One duration for everything that opens, closes or changes. */
export const MOTION = 220;

export const useThemeChoice = () => useStore((s) => s.settings.theme);
export const themeChoice = () => getState().settings.theme;
