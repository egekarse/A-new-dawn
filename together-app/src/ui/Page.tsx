import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Txt } from './parts';
import { useStore } from './store';
import { useTheme } from './theme';

export function Page({ title, onBack, right, children }: { title: string; onBack: () => void; right?: React.ReactNode; children: React.ReactNode }) {
  const t = useTheme();
  const { s } = useStore();
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingLeft: inset.left, paddingRight: inset.right }}>
      <View style={{ paddingTop: inset.top + 6, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', minHeight: 56 + inset.top }}>
        <IconButton name="back" label={s.back} onPress={onBack} />
        <Txt kind="head" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>
        {right}
      </View>
      {children}
    </View>
  );
}
