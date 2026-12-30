/** Signs in one colour, and the painted pictures that stand for the same things. Star, bell, calendar, scissors, cog and copy come from Lucide (ISC licence, lucide.dev). */
import { memo } from 'react';
import { Image, Text, View } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { ART, type ArtName } from './art';
import { PICTURES } from './pictures';
import { FONT, THEME, useTheme } from './theme';

const PRINT = THEME.print;

export const PLAY = 'M11 13.5Q11 3.5 19.8 8.5L56 28Q63 32 56 36L19.8 55.5Q11 60.5 11 50.5Z';
/** The lock as one shape, for pictures that hold many. */
export const LOCK = 'M20 26h24a9.2 9.2 0 0 1 9.2 9.2v13.6a9.2 9.2 0 0 1 -9.2 9.2h-24a9.2 9.2 0 0 1 -9.2 -9.2v-13.6a9.2 9.2 0 0 1 9.2 -9.2zM13.5 30V22.4A18.5 18.5 0 0 1 50.5 22.4V30H42V22.4A10 10 0 0 0 22 22.4V30Z';

/** box: the size it is drawn in. line: drawn with a pen of this width. fill: cut out. */
type Sign = { box: 24 | 64; line?: [string, number]; fill?: string };
const SIGNS = {
  back: { box: 64, line: ['M40 12L22 30Q20 32 22 34L40 52', 9.4] },
  next: { box: 64, line: ['M24 13L41 30Q43 32 41 34L24 51', 8.8] },
  restart: { box: 64, line: ['M11 27A21 21 0 1 1 15 45', 7.6], fill: 'M6.5 11Q6.5 6 10.6 9.4L27.6 24Q31 27.6 26 28.4L9 30Q6 30 6 27Z' },
  play: { box: 64, fill: PLAY },
  ad: { box: 64, line: ['M14 13h36a8 8 0 0 1 8 8v22a8 8 0 0 1 -8 8h-36a8 8 0 0 1 -8 -8v-22a8 8 0 0 1 8 -8z', 6], fill: 'M25.5 24Q25.5 20 29 22L42 30Q45 32 42 34L29 42Q25.5 44 25.5 40Z' },
  grid: { box: 64, line: ['M12.8 9h10.4a3.8 3.8 0 0 1 3.8 3.8v10.4a3.8 3.8 0 0 1 -3.8 3.8h-10.4a3.8 3.8 0 0 1 -3.8 -3.8v-10.4a3.8 3.8 0 0 1 3.8 -3.8zM12.8 37h10.4a3.8 3.8 0 0 1 3.8 3.8v10.4a3.8 3.8 0 0 1 -3.8 3.8h-10.4a3.8 3.8 0 0 1 -3.8 -3.8v-10.4a3.8 3.8 0 0 1 3.8 -3.8zM40.8 9h10.4a3.8 3.8 0 0 1 3.8 3.8v10.4a3.8 3.8 0 0 1 -3.8 3.8h-10.4a3.8 3.8 0 0 1 -3.8 -3.8v-10.4a3.8 3.8 0 0 1 3.8 -3.8zM40.8 37h10.4a3.8 3.8 0 0 1 3.8 3.8v10.4a3.8 3.8 0 0 1 -3.8 3.8h-10.4a3.8 3.8 0 0 1 -3.8 -3.8v-10.4a3.8 3.8 0 0 1 3.8 -3.8z', 5.4] },
  lock: { box: 64, line: ['M17.8 29.5V22.4A14.2 14.2 0 0 1 46.2 22.4V29.5', 8.5], fill: 'M20 26h24a9.2 9.2 0 0 1 9.2 9.2v13.6a9.2 9.2 0 0 1 -9.2 9.2h-24a9.2 9.2 0 0 1 -9.2 -9.2v-13.6a9.2 9.2 0 0 1 9.2 -9.2z' },
  close: { box: 64, line: ['M16 16L48 48M48 16L16 48', 8.5] },
  help: { box: 24, line: ['M7.4 8.2a4.7 4.7 0 0 1 9.2 1.3c0 3.1-4.5 3.5-4.5 6.4 M12.1 20.6h.01', 3.4] },
  check: { box: 64, line: ['M12 32L26 46L54 16', 11] },
  heart: { box: 64, fill: 'M32 15.4Q38 7 46.5 7C56.5 7 62 13.5 62 22.7C62 29.7 58.2 34.2 53.8 38.6L36.6 55.3Q32 59.6 27.4 55.3L10.2 38.6C5.8 34.2 2 29.7 2 22.7C2 13.5 7.5 7 17.5 7Q26 7 32 15.4Z' },
  undo: { box: 64, fill: 'M24 15H37C52 15 61 23.4 61 38C61 51.6 51 59 37 59H11Q4.1 59 4.1 52.6Q4.1 46 11 46H37Q47 46 47 37Q47 28 37 28H24V34.5Q24 41 18.8 36.4L4.2 25.5Q-.8 21.5 4.2 17.4L18.8 5Q24 .7 24 7.6Z' },
  infinity: { box: 64, line: ['M32 31L22.9 21Q20.3 18 16.4 18H13.5Q5.6 18 5.6 26V36Q5.6 44 13.5 44H16.4Q20.3 44 22.9 41L41.1 21Q43.7 18 47.6 18H50.5Q58.4 18 58.4 26V36Q58.4 44 50.5 44H47.6Q43.7 44 41.1 41Z', 9] },
  star: { box: 24, fill: 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z', line: ['M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z', 1.6] },
  bell: { box: 24, line: ['M10.268 21a2 2 0 0 0 3.464 0M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326', 2.6] },
  calendar: { box: 24, line: ['M8 2v4 M16 2v4 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2z M3 10h18', 2.6] },
  scissors: { box: 24, line: ['M3 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M8.12 8.12 12 12 M20 4 8.12 15.88 M3 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M14.8 14.8 20 20', 2.6] },
  settings: { box: 24, line: ['M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915 M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 2.6] },
  hint: { box: 24, line: ['M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5 M9 18h6 M10 22h4', 2.6] },
  shop: { box: 24, line: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z M3 6h18 M16 10a4 4 0 0 1-8 0', 2.6] },
  sound: { box: 24, line: ['M4.2 9.2v5.6h3.6l5 4.2V5l-5 4.2z M16.4 9.2a4 4 0 0 1 0 5.6 M19.2 6.4a8 8 0 0 1 0 11.2', 2.5], fill: 'M4.2 9.2v5.6h3.6l5 4.2V5l-5 4.2z' },
  music: { box: 24, line: ['M9 17.5V5.5l10.5-2v12', 2.5], fill: 'M9 5.5l10.5-2v4L9 9.5z M10.3 17.5a4 4 0 1 1-8 0a4 4 0 1 1 8 0z M20.8 15.5a4 4 0 1 1-8 0a4 4 0 1 1 8 0z' },
  vibration: { box: 24, line: ['M9 4h6a1.6 1.6 0 0 1 1.6 1.6v12.8a1.6 1.6 0 0 1 -1.6 1.6h-6a1.6 1.6 0 0 1 -1.6 -1.6v-12.8a1.6 1.6 0 0 1 1.6 -1.6z M4.2 8.5v7 M19.8 8.5v7 M1.4 10.5v3 M22.6 10.5v3', 2.5] },
  trophy: { box: 24, line: ['M6 9H4.5a2.5 2.5 0 0 1 0-5H6 M18 9h1.5a2.5 2.5 0 0 0 0-5H18 M4 22h16 M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22 M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22 M18 2H6v7a6 6 0 0 0 12 0V2Z', 2.6] },
} as const satisfies Record<string, Sign>;

export type IconName = keyof typeof SIGNS;

/** A picture from the design files. */
export const Art = memo(function Art({ name, size }: { name: ArtName; size: number }) {
  // Drawn once on the computer: painting these on the phone holds everything else up.
  return <Image source={PICTURES[name]} style={{ width: size, height: size }} fadeDuration={0} />;
});

/** Without a colour a thing that is painted comes as its picture. With one it is a plain sign, for words and buttons in one colour. */
export const Icon = memo(function Icon({ name, size = 24, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  if (color === undefined && name in PICTURES) return <Art name={name as ArtName} size={size} />;
  const { box, line, fill }: Sign = SIGNS[name];
  const ink = color ?? t.ink;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`}>
      {fill && <Path d={fill} fill={ink} fillRule="evenodd" />}
      {line && <Path d={line[0]} fill="none" stroke={ink} strokeWidth={line[1]} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  );
});

/** The picture of the scissors in its three layers: one blade, the other (the first is its mirror image), and the pin that holds them. */
const BLADES = (() => {
  const from = ART.scissors.indexOf('</defs>') + 7;
  const [head, body] = [ART.scissors.slice(0, from), ART.scissors.slice(from, -'</svg>'.length)];
  const pin = body.indexOf('<circle');
  const mirrored = '<g transform="translate(64 0) scale(-1 1)">'.length;
  const cut = mirrored + (pin - mirrored - '</g>'.length) / 2 + '</g>'.length;
  return [body.slice(0, cut), body.slice(cut, pin), body.slice(pin)].map((part) => `${head}${part}</svg>`);
})();
export const Blade = ({ part, size }: { part: 0 | 1 | 2; size: number }) => <SvgXml xml={BLADES[part]!} width={size} height={size} />;

/** The calendar with the number of a day on it. */
export function DayIcon({ day, size }: { /** YYYY-MM-DD */ day: string; size: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Art name="calendar" size={size} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: size * 0.41, height: size * 0.48, alignItems: 'center', justifyContent: 'center' }}>
        <Text allowFontScaling={false} style={{ fontFamily: FONT.heavy, fontSize: size * 0.4, lineHeight: size * 0.48, color: PRINT, letterSpacing: -size * 0.01 }}>
          {Number(day.slice(8))}
        </Text>
      </View>
    </View>
  );
}
