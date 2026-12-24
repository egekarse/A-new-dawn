import { Text, type TextProps, type TextStyle } from 'react-native';
import { FONT, useTheme } from './theme';

type Kind = 'hero' | 'title' | 'number' | 'button' | 'body' | 'small';

const KINDS: Record<Kind, TextStyle> = {
  // Line heights leave room for İ, Ğ and descenders.
  hero: { fontFamily: FONT.heavy, fontSize: 44, lineHeight: 56 },
  title: { fontFamily: FONT.heavy, fontSize: 26, lineHeight: 34 },
  number: { fontFamily: FONT.heavy, fontSize: 40, lineHeight: 48, fontVariant: ['tabular-nums'] },
  button: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: FONT.regular, fontSize: 17, lineHeight: 24 },
  small: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19 },
};

export function Txt({ kind = 'body', color, center, style, ...rest }: TextProps & { kind?: Kind; color?: string; center?: boolean }) {
  const t = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={1.25}
      {...rest}
      style={[KINDS[kind], { color: color ?? (kind === 'small' ? t.soft : t.ink), textAlign: center ? 'center' : 'auto' }, style]}
    />
  );
}
