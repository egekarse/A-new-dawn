/** Draws the stand-in for the payment sheet over everything. Only the test shop calls it; on a real phone Google or Apple shows its own. */
import { useEffect, useSyncExternalStore } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStrings } from '../i18n';
import { payStage, type Paying } from '../shop/testPay';
import { Btn } from './controls';
import { usePrices } from './Goods';
import { Txt } from './text';
import { ThemeContext, WINDOW } from './theme';

function Pay({ p }: { p: Paying }) {
  const s = useStrings();
  const inset = useSafeAreaInsets();
  const { prices } = usePrices();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (p.done('cancelled'), true));
    return () => sub.remove();
  }, [p]);
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 99, justifyContent: 'flex-end', alignItems: 'center' }]} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} onPress={() => p.done('cancelled')} accessibilityLabel="" importantForAccessibility="no" />
      <View style={{ width: '100%', maxWidth: 520, backgroundColor: '#FFFFFF', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 22, paddingBottom: 18 + inset.bottom, gap: 10 }}>
        <Txt kind="title" accessibilityRole="header" style={{ fontSize: 19, lineHeight: 26 }}>
          {s.payTest}
        </Txt>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Txt kind="button">{s.packs[p.id]}</Txt>
          <Txt kind="button">{prices?.[p.id] ?? ''}</Txt>
        </View>
        <Txt kind="small">{`${s.payNote} ${s.testShop}`}</Txt>
        <Btn label={s.payYes} color={WINDOW.card[4]} onPress={() => p.done('paid')} style={{ marginTop: 6 }} />
        <Btn label={s.payWait} quiet onPress={() => p.done('pending')} />
        <Btn label={s.cancel} quiet onPress={() => p.done('cancelled')} />
      </View>
    </View>
  );
}

export function PayStage() {
  const p = useSyncExternalStore(payStage.subscribe, payStage.now, payStage.now);
  return p && <ThemeContext.Provider value={WINDOW}><Pay p={p} /></ThemeContext.Provider>;
}
