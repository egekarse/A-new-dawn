import { Text, type TextProps, type TextStyle } from 'react-native';
import { FONT, useTheme } from './theme';

type Kind = 'hero' | 'title' | 'number' | 'button' | 'body' | 'small';

const KINDS: Record<Kind, TextStyle> = {
  // Line heights leave room for İ, Ğ and descenders.
  hero: { fontFamily: FONT.heavy, fontSize: 40, lineHeight: 52, letterSpacing: -0.8 },
  title: { fontFamily: FONT.heavy, fontSize: 25, lineHeight: 34, letterSpacing: -0.4 },
  number: { fontFamily: FONT.heavy, fontSize: 38, lineHeight: 48, letterSpacing: -0.8 },
  button: { fontFamily: FONT.heavy, fontSize: 17, lineHeight: 23, letterSpacing: -0.2 },
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23, letterSpacing: -0.1 },
  small: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 19, letterSpacing: -0.1 },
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
