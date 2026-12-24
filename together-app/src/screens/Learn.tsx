import React, { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { STRETCH } from '../core/save';
import { TileArtView } from '../ui/Board';
import { useBack } from '../ui/back';
import { Tilt } from '../ui/Tilt';
import { Button, IconButton, Rise, Segments, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { BOARD, useTheme } from '../ui/theme';

/** Shoulders and a head, seen from above, facing up. The middle of the shoulders is at 0,0. */
const PERSON = 'M-9 -14h18v5h5v13h-5v4h-18v-4h-5v-13h5zM-26 0h8v8h36v-8h8v5h5v13h-62v-13h5z';

/** The table from above: where red and blue sit round this very screen. */
function Seats({ size, ratio, red, blue }: { size: number; ratio: number; red: string; blue: string }) {
  const long = 96;
  const w = ratio < 1 ? long * ratio : long;
  const h = ratio < 1 ? long : long / ratio;
  const x = 88 - w / 2;
  const y = 74 - h / 2;
  return (
    <View>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Rect x={x} y={y} width={w} height={h} rx={5} fill={BOARD.tile} stroke={BOARD.both} strokeWidth={3} />
        <Path d={`M82 ${y + h + 14}L${x + 4} ${y + 4}h${w - 8}L94 ${y + h + 14}z`} fill={BOARD.red} opacity={0.42} />
        <Path d={`M${x + w + 14} 68L${x + 4} ${y + 4}v${h - 8}L${x + w + 14} 80z`} fill={BOARD.blue} opacity={0.5} />
        <Path d={PERSON} transform={`translate(88 ${y + h + 28})`} fill={BOARD.red} />
        <Path d={PERSON} transform={`translate(${x + w + 28} 74) rotate(-90)`} fill={BOARD.blue} />
      </Svg>
      <Txt kind="small" color={BOARD.text} style={{ position: 'absolute', left: 0, width: size * 0.88, textAlign: 'center', top: ((y + h + 50) / 200) * size }}>{red}</Txt>
      <Txt kind="small" color={BOARD.text} style={{ position: 'absolute', left: ((x + w + 50) / 200) * size, top: (74 / 200) * size - 10 }}>{blue}</Txt>
    </View>
  );
}

export function Learn({ onDone, onClose, first }: { onDone: () => void; onClose: () => void; first: boolean }) {
  const t = useTheme();
  const { s, save, set } = useStore();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  useBack(() => { if (!step) return false; setStep(step - 1); });
  const wide = width >= 640 && width > height * 0.85;
  const paneW = wide ? width * 0.5 : width;
  const paneH = wide ? height : height * (height < 700 ? 0.37 : 0.48);
  const art = Math.min(paneW - 60, paneH - inset.top - 80, 380);
  const titles = [s.learn.tryTitle, s.learn.flatTitle, s.learn.leanTitle];
  const texts = [s.learn.try, s.learn.flat, s.learn.lean];

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: t.bg }}>
      <View style={{ width: paneW, height: paneH, backgroundColor: BOARD.bg, alignItems: 'center', justifyContent: 'center', paddingTop: step === 2 ? 0 : inset.top }}>
        {step === 0 && <Tilt size={art} />}
        {step === 1 && <Rise><Seats size={art + 30} ratio={width / height} red={s.red} blue={s.blue} /></Rise>}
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
              <Txt kind="small" color={t.soft}>{s.learn.leanTall}</Txt>
            )}
          </Rise>
        </ScrollView>
        <View style={{ paddingHorizontal: 24, paddingBottom: inset.bottom + 20, maxWidth: 528, width: '100%', alignSelf: 'center', gap: 12, paddingTop: 8 }}>
          {step === 2 && <Segments label={s.set.lean} value={save.settings.lean} onChange={(v) => set({ lean: v as 0 | 1 | 2 })} options={s.lean.map((label, i) => ({ value: i, label }))} />}
          <Button label={step < 2 ? s.next : first ? s.learn.start : s.done} onPress={() => (step < 2 ? setStep(step + 1) : onDone())} />
        </View>
      </View>
    </View>
  );
}
