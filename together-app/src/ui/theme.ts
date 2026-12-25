import { createContext, useContext } from 'react';
import { TextStyle } from 'react-native';

export type Theme = {
  name: 'light' | 'dim' | 'dark';
  bg: string; card: string; line: string; ink: string; soft: string;
  red: string; blue: string; gold: string; onGold: string; press: string;
};

export const THEMES: Record<Theme['name'], Theme> = {
  light: { name: 'light', bg: '#EFE6D6', card: '#FBF5EA', line: '#D9CBB2', ink: '#221811', soft: '#6B5A49', red: '#B3301F', blue: '#235093', gold: '#E3A42E', onGold: '#221811', press: '#E4D8C2' },
  dim: { name: 'dim', bg: '#2B221B', card: '#372C23', line: '#4C3E32', ink: '#F4EADA', soft: '#C0AE99', red: '#F0705A', blue: '#84AEEC', gold: '#E9AE3B', onGold: '#221811', press: '#443629' },
  dark: { name: 'dark', bg: '#120E0A', card: '#1E1813', line: '#352B22', ink: '#F4EADA', soft: '#AD9C89', red: '#EF6A54', blue: '#7EA9EA', gold: '#E9AE3B', onGold: '#1A130D', press: '#2A221B' },
};

/** The dark board is the look of the app: the best in the evening, when nothing shines on the glass. `lit` lies behind a marked tile. */
export const BOARD = { bg: '#14100C', tile: '#1C1712', line: '#3A3028', red: '#E8492F', blue: '#4583E0', both: '#FCF3E0', cross: '#D99A33', gold: '#F0B43C', text: '#F4EADA', soft: '#B5A48F', lit: '#1C1712' };

/** At a low angle glass is half a mirror. Dark pictures on a bright board keep about twice the contrast under a reflection (docs/research.md). */
export const LIGHT_BOARD: typeof BOARD = { bg: '#F3ECDF', tile: '#FFFFFF', line: '#CDBFA8', red: '#CF3418', blue: '#1B4796', both: '#120D09', cross: '#D08A1E', gold: '#A05F00', text: '#221811', soft: '#6B5A49', lit: '#FFDC80' };
export const BoardContext = createContext(BOARD);
export const useBoard = () => useContext(BoardContext);

export const ThemeContext = createContext<Theme>(THEMES.light);
export const useTheme = () => useContext(ThemeContext);

export const FONT = { head: 'Gabarito_700Bold', heavy: 'Gabarito_800ExtraBold', body: 'SchibstedGrotesk_400Regular', mid: 'SchibstedGrotesk_500Medium', bold: 'SchibstedGrotesk_700Bold' };

/** Line heights leave room for İ, Ğ and descenders. */
export const TYPE: Record<'hero' | 'title' | 'head' | 'body' | 'label' | 'small', TextStyle> = {
  hero: { fontFamily: FONT.heavy, fontSize: 46, lineHeight: 58 },
  title: { fontFamily: FONT.head, fontSize: 28, lineHeight: 36 },
  head: { fontFamily: FONT.head, fontSize: 20, lineHeight: 27 },
  body: { fontFamily: FONT.body, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: FONT.mid, fontSize: 14, lineHeight: 20 },
};

export const SPEED = 220;
