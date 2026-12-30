import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStrings } from '../i18n';
import { IconBtn } from '../ui/controls';
import { Txt } from '../ui/text';
import type { Go, Route } from './nav';

/** A scrolling page with a title and a way back. */
export function Page({ title, go, children, max = 560, offset, onScroll, up = { name: 'home' }, right, top }: { title: string; go: Go; children: ReactNode; max?: number; offset?: number; /** Hears how far down the page is. */ onScroll?: (y: number) => void; up?: Route; right?: ReactNode; /** Stays above what scrolls. */ top?: ReactNode }) {
  const s = useStrings();
  const i = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tight = !!right && width < 380;
  return (
    <View style={{ flex: 1, paddingTop: i.top + 10, paddingLeft: i.left, paddingRight: i.right }}>
      <View style={{ paddingHorizontal: 16, width: '100%', maxWidth: max + 32, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: tight ? 10 : 14, paddingBottom: 10 }}>
        <IconBtn name="back" label={s.back} onPress={() => go(up)} />
        <Txt kind="title" accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={tight ? 1 : 1.25} style={[{ flexShrink: 1 }, tight && { fontSize: 19 }]}>
          {title}
        </Txt>
        {right && <View style={{ marginLeft: 'auto' }}>{right}</View>}
      </View>
      {top && <View style={{ paddingHorizontal: 16, width: '100%', maxWidth: max + 32, alignSelf: 'center', paddingBottom: 10 }}>{top}</View>}
      <ScrollView onScroll={onScroll && ((e) => onScroll(e.nativeEvent.contentOffset.y))} scrollEventThrottle={32} contentOffset={offset ? { x: 0, y: offset } : undefined} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: i.bottom + 40, width: '100%', maxWidth: max + 32, alignSelf: 'center' }}>
        {children}
      </ScrollView>
    </View>
  );
}
