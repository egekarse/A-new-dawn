import React, { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { STRETCH } from '../core/save';
import { TileArtView } from '../ui/Board';
import { feel } from '../ui/feel';
import { useBack } from '../ui/back';
import { Tilt } from '../ui/Tilt';
import { Button, IconButton, Rise, Segments, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { LIGHT_BOARD, useBoard, useTheme } from '../ui/theme';

type Quiz = { red: number; blue: number; redRow: number[]; blueRow: number[] };
const upTo = (n: number) => Math.floor(Math.random() * n);
/** Two numbers to read, each with three wrong ones beside it. */
function makeQuiz(): Quiz {
  const mix = (a: number[]) => { for (let i = a.length - 1; i > 0; i--) { const j = upTo(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const all = mix([2, 3, 4, 5, 6, 7, 8, 9]);
  return { red: all[0], blue: all[1], redRow: mix([all[0], ...all.slice(2, 5)]), blueRow: mix([all[1], ...all.slice(5, 8)]) };
}

/** Shoulders and a head, seen from above, facing up. The middle of the shoulders is at 0,0. */
const PERSON = 'M-9 -14h18v5h5v13h-5v4h-18v-4h-5v-13h5zM-26 0h8v8h36v-8h8v5h5v13h-62v-13h5z';

/** The table from above: where red and blue sit round this very screen. */
function Seats({ size, ratio, red, blue }: { size: number; ratio: number; red: string; blue: string }) {
  const BOARD = useBoard();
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
  const BOARD = useBoard();
  const { s, save, set } = useStore();
  const { width, height, scale } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  useBack(() => { if (!step) return false; setStep(step - 1); });
  const wide = width >= 640 && width > height * 0.85;
  const paneW = wide ? width * 0.5 : width;
  const paneH = wide ? height : height * (height < 700 ? (step === 3 ? 0.31 : 0.37) : 0.48);
  const art = Math.min(paneW - 60, paneH - inset.top - 80, 380);
  const titles = [s.learn.tryTitle, s.learn.flatTitle, s.learn.leanTitle, s.learn.checkTitle];
  const texts = [s.learn.try, s.learn.flat, s.learn.lean, s.learn.check];
  const last = titles.length - 1;

  const [quiz, setQuiz] = useState(makeQuiz);
  const [read, setRead] = useState({ red: false, blue: false });
  const [hint, setHint] = useState('');
  const answer = (side: 'red' | 'blue', n: number) => {
    if (n === quiz[side]) {
      feel('good');
      const next = { ...read, [side]: true };
      setRead(next);
      setHint(next.red && next.blue ? s.learn.checkYes : '');
      return;
    }
    feel('snag');
    // The first miss turns the board light. Later ones make the pictures easier to read from higher up.
    const { lean } = save.settings;
    const dark = BOARD !== LIGHT_BOARD;
    setHint([s.learn.checkNo, dark ? s.learn.checkLight : lean > 0 ? s.learn.checkLean : ''].join(' ').trim());
    if (dark) set({ board: 'light' });
    else if (lean > 0) set({ lean: (lean - 1) as 0 | 1 | 2 });
    // A new pair, so that the right number cannot be found by trying them all.
    setQuiz(makeQuiz());
    setRead({ red: false, blue: false });
  };

  return (
    <View key={scale} style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: t.bg }}>
      <View style={{ width: paneW, height: paneH, backgroundColor: BOARD.bg, alignItems: 'center', justifyContent: 'center', paddingTop: step === 2 ? 0 : inset.top }}>
        {step === 0 && <Tilt size={art} />}
        {step === 1 && <Rise><Seats size={art + 30} ratio={width / height} red={s.red} blue={s.blue} /></Rise>}
        {step === 2 && (
          <Rise>
            <TileArtView key={save.settings.lean} tile={{ red: 'open', blue: 'open' }} w={paneW - 24} h={paneH - (wide ? 24 : inset.top + 16)} stretch={STRETCH[save.settings.lean]} cover={0.1} pad={6} />
          </Rise>
        )}
        {step === 3 && (
          <Rise key={`${quiz.red}${quiz.blue}${BOARD.bg}`}>
            <TileArtView tile={{ red: `d${quiz.red}`, blue: `d${quiz.blue}` }} w={Math.min(paneW - 60, 420)} h={paneH - inset.top - (wide ? 60 : 24)} stretch={STRETCH[save.settings.lean]} cover={0} pad={6} />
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
            {/* The answer takes the place of the question, so small screens hold both. */}
            {step === 3 && hint ? <Txt kind="label" accessibilityLiveRegion="polite">{hint}</Txt> : <Txt>{texts[step]}</Txt>}
            {step === 2 && (
              <Txt kind="small" color={t.soft}>{s.learn.leanTall}</Txt>
            )}
          </Rise>
        </ScrollView>
        <View style={{ paddingHorizontal: 24, paddingBottom: inset.bottom + 20, maxWidth: 528, width: '100%', alignSelf: 'center', gap: 12, paddingTop: 8 }}>
          {step === 2 && <Segments label={s.set.lean} value={save.settings.lean} onChange={(v) => set({ lean: v as 0 | 1 | 2 })} options={s.lean.map((label, i) => ({ value: i, label }))} />}
          {step === 3 && (['red', 'blue'] as const).map((side) => (
            <View key={side} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Txt kind="label" color={t[side]} style={{ width: 68 }} numberOfLines={1} adjustsFontSizeToFit>{s[side]}</Txt>
              {quiz[side === 'red' ? 'redRow' : 'blueRow'].map((n) => {
                const on = read[side] && n === quiz[side];
                return (
                  <Pressable key={n} testID={`read-${side}-${n}`} disabled={read[side]} accessibilityRole="button" accessibilityLabel={`${s[side]}: ${n}`} accessibilityState={{ selected: on }} onPress={() => answer(side, n)}
                    style={({ pressed }) => ({ flex: 1, minHeight: 46, borderRadius: 4, borderWidth: 2, borderColor: t[side], alignItems: 'center', justifyContent: 'center', opacity: read[side] && !on ? 0.3 : 1, backgroundColor: on ? t[side] : pressed ? t.press : t.card })}>
                    {/* Blue reads the phone from the right edge, so its row is turned that way. */}
                    <Txt kind="head" color={on ? t.bg : t.ink} style={side === 'blue' && { transform: [{ rotate: '-90deg' }] }}>{n}</Txt>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Button label={step < last ? s.next : first ? s.learn.start : s.done} onPress={() => {
            if (step === last) { onDone(); return; }
            // The stretch may have changed, so the reading check starts afresh.
            if (step + 1 === last) { setQuiz(makeQuiz()); setRead({ red: false, blue: false }); setHint(''); }
            setStep(step + 1);
          }} />
        </View>
      </View>
    </View>
  );
}
