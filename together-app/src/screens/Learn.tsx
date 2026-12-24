import React, { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { STRETCH } from '../core/save';
import { TileArtView } from '../ui/Board';
import { Tilt } from '../ui/Tilt';
import { Button, IconButton, Rise, Segments, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { BOARD, useTheme } from '../ui/theme';

/** The table from above: where red and blue sit. */
function Seats({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Rect x={58} y={36} width={56} height={104} rx={5} fill={BOARD.tile} stroke={BOARD.both} strokeWidth={3} />
      <Path d="M78 152L62 40h48L94 152z" fill={BOARD.red} opacity={0.42} />
      <Path d="M130 80L62 58v60l68-22z" fill={BOARD.blue} opacity={0.5} />
      <Path d="M74 150h24v6h6v14h16v14H52v-14h16v-14h6z" fill={BOARD.red} />
      <Path d="M128 76v24h6v6h14v16h14V54h-14v16h-14v6z" fill={BOARD.blue} />
    </Svg>
  );
}

export function Learn({ onDone, onClose, first }: { onDone: () => void; onClose: () => void; first: boolean }) {
  const t = useTheme();
  const { s, save, set } = useStore();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const wide = width >= 640 && width > height * 0.85;
  const paneW = wide ? width * 0.5 : width;
  const paneH = wide ? height : height * 0.48;
  const art = Math.min(paneW - 60, paneH - inset.top - 80, 380);
  const titles = [s.learn.tryTitle, s.learn.flatTitle, s.learn.leanTitle];
  const texts = [s.learn.try, s.learn.flat, s.learn.lean];

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: t.bg }}>
      <View style={{ width: paneW, height: paneH, backgroundColor: BOARD.bg, alignItems: 'center', justifyContent: 'center', paddingTop: step === 2 ? 0 : inset.top }}>
        {step === 0 && <Tilt size={art} />}
        {step === 1 && <Rise><Seats size={art + 30} /></Rise>}
        {step === 2 && (
          <Rise>
            <TileArtView key={save.settings.lean} tile={{ red: 'open', blue: 'open' }} w={paneW - 24} h={paneH - (wide ? 24 : inset.top + 16)} stretch={STRETCH[save.settings.lean]} cover={0.1} pad={6} />
          </Rise>
        )}
        <View style={{ position: 'absolute', top: inset.top + 2, left: 4 }}>
          <IconButton name={step ? 'back' : 'close'} label={step ? s.back : s.skip} color={BOARD.text} onPress={() => (step ? setStep(step - 1) : onClose())} />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 12, flexGrow: 1, justifyContent: wide ? 'center' : 'flex-start' }}>
          <Rise key={step} style={{ gap: 10, maxWidth: 480, paddingBottom: 8, width: '100%', alignSelf: 'center' }}>
            <Txt kind="title" accessibilityRole="header">{titles[step]}</Txt>
            <Txt>{texts[step]}</Txt>
            {step === 2 && (
              <>
                <Txt kind="small" color={t.soft}>{s.learn.leanTall}</Txt>
                <Segments label={s.set.lean} value={save.settings.lean} onChange={(v) => set({ lean: v as 0 | 1 | 2 })} options={s.lean.map((label, i) => ({ value: i, label }))} />
              </>
            )}
          </Rise>
        </ScrollView>
        <View style={{ paddingHorizontal: 24, paddingBottom: inset.bottom + 20, maxWidth: 528, width: '100%', alignSelf: 'center' }}>
          <Button label={step < 2 ? s.next : first ? s.learn.start : s.done} onPress={() => (step < 2 ? setStep(step + 1) : onDone())} />
        </View>
      </View>
    </View>
  );
}
