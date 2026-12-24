import { getLocales } from 'expo-localization';
import { en, type Strings } from './en';
import { tr } from './tr';

export type Lang = 'en' | 'tr';
export type { Strings };

export function deviceLang(): Lang {
  return getLocales()[0]?.languageCode === 'tr' ? 'tr' : 'en';
}

export const strings = (l: Lang): Strings => (l === 'tr' ? tr : en);
