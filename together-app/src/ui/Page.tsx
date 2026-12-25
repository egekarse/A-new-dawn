import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Txt } from './parts';
import { useStore } from './store';
import { useTheme } from './theme';

export function Page({ title, onBack, right, wide, children }: { title: string; wide?: boolean; onBack: () => void; right?: React.ReactNode; children: React.ReactNode }) {
  const t = useTheme();
  const { s } = useStore();
  const inset = useSafeAreaInsets();
  const { scale } = useWindowDimensions();
  return (
    <View key={scale} style={{ flex: 1, backgroundColor: t.bg, paddingLeft: inset.left, paddingRight: inset.right }}>
      <View style={{ width: '100%', maxWidth: wide ? 988 : 628, alignSelf: 'center', paddingTop: inset.top + 6, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', minHeight: 56 + inset.top }}>
        <IconButton name="back" label={s.back} onPress={onBack} />
        <Txt kind="head" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>
        {right}
      </View>
      {children}
    </View>
  );
}
