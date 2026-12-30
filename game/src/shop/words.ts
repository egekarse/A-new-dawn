/** What a gift or a reward holds, in words, one for each kind. */
import { fill, type Strings } from '../i18n';
import type { Gift } from './rules';

export const giftWords = (s: Strings, g: Gift) => [g.lives && fill(g.lives === 1 ? s.nLife : s.nLives, { n: g.lives }), g.hints && fill(g.hints === 1 ? s.nHint : s.nHints, { n: g.hints }), g.minutes && fill(s.minutes, { n: g.minutes })].filter((q) => typeof q === 'string');
