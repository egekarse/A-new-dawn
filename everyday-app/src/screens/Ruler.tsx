import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Platform, View, useWindowDimensions } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { CARD_LONG, CARD_SHORT } from '../engine/hand';
import { update, useStore } from '../store';
import { useEnv, useLayout } from '../ui/env';
import { Button, IconButton, Notice, T, web } from '../ui/kit';
import { FONT, RADIUS, useTheme } from '../ui/theme';

/** A foldable has two screens, and each needs its own match. */
const screenKey = (w: number, h: number) => `${Math.round(Math.min(w, h))}x${Math.round(Math.max(w, h))}`;

export function useScreenScale(): [number | null, (pxPerMm: number) => void] {
  const { width, height } = useWindowDimensions();
  const key = screenKey(width, height);
  const v = useStore((s) => s.screens[key]) ?? null;
  return [v, (n) => update((s) => ({ screens: { ...s.screens, [key]: n } }))];
}

const TOP = 28;

/** A line you slide down from a fixed start line. Works with a finger, the buttons or a screen reader. */
function Slide({ px, onPx, max, height, tick, step, label, text, card }: {
  px: number; onPx: (n: number) => void; max: number; height: number; tick: number; step: number; label: string; text: string; card?: number;
}) {
  const c = useTheme();
  const { t, f } = useEnv();
  const [w, setW] = useState(300);
  const now = useRef({ px, max, onPx, start: 0 });
  Object.assign(now.current, { px, max, onPx });
  const clamp = (n: number) => Math.max(1, Math.min(now.current.max, n));
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          now.current.start = now.current.px;
        },
        // Moves with the finger rather than jumping to it, so the finger never hides the line.
        onPanResponderMove: (_, g) => now.current.onPx(clamp(now.current.start + g.dy)),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // On a keyboard: arrows move the line, as on any slider.
  const onKey = (e: { key: string; preventDefault: () => void }) => {
    const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key];
    if (!by) return;
    e.preventDefault();
    onPx(clamp(px + by * step));
  };
  const y = TOP + px;
  const small = f.unit === 'cm' ? tick : (tick * 25.4) / 8;
  const n = Math.floor((height - TOP) / small);
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text }}
        {...browserSlider(px, max, text, onKey)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onPx(clamp(px + (e.nativeEvent.actionName === 'increment' ? tick : -tick)))}
        style={[{ flex: 1, height, borderRadius: RADIUS.m, overflow: 'hidden', backgroundColor: c.surface }, web({ userSelect: 'none' })]}>
        <Svg width={w} height={height} pointerEvents="none">
          {card ? (
            <Rect x={Math.max(0, (w - card) / 2)} y={TOP} width={Math.min(w, card)} height={px} rx={Math.min(12, px / 4)} fill={c.wash} />
          ) : (
            Array.from({ length: Math.min(n, 400) }, (_, i) => {
              const big = f.unit === 'cm' ? i % 10 === 0 : i % 8 === 0;
              const mid = f.unit === 'cm' ? i % 5 === 0 : i % 4 === 0;
              return <Line key={i} x1={0} x2={big ? 30 : mid ? 21 : 13} y1={TOP + i * small} y2={TOP + i * small} stroke={c.ink} strokeOpacity={big ? 0.9 : 0.45} strokeWidth={big ? 2 : 1} />;
            })
          )}
          {!card && Array.from({ length: Math.floor(n / (f.unit === 'cm' ? 10 : 8)) }, (_, i) => (
            <SvgText key={i} x={38} y={TOP + (i + 1) * small * (f.unit === 'cm' ? 10 : 8) + 5} fontFamily={FONT.mid} fontSize={14} fill={c.soft}>{i + 1}</SvgText>
          ))}
          <Line x1={0} x2={w} y1={TOP} y2={TOP} stroke={c.ink} strokeWidth={2} />
          <SvgText x={w - 12} y={TOP - 9} textAnchor="end" fontFamily={FONT.mid} fontSize={13} fill={c.soft}>{t.ruler.start}</SvgText>
          <Line x1={0} x2={w} y1={y} y2={y} stroke={c.tape} strokeWidth={3} />
          <Rect x={w / 2 - 26} y={y + 6} width={52} height={22} rx={11} fill={c.tape} />
          <Line x1={w / 2 - 9} x2={w / 2 + 9} y1={y + 14} y2={y + 14} stroke={c.onTape} strokeWidth={2} strokeLinecap="round" />
          <Line x1={w / 2 - 9} x2={w / 2 + 9} y1={y + 20} y2={y + 20} stroke={c.onTape} strokeWidth={2} strokeLinecap="round" />
        </Svg>
        {/* Only a band around the line takes the finger. Everywhere else the page still scrolls. */}
        <View {...pan.panHandlers} testID="ruler-line" style={[{ position: 'absolute', left: 0, right: 0, top: y - 40, height: 88 }, web({ touchAction: 'none', cursor: 'ns-resize' })]} />
      </View>
      <View style={{ gap: 8 }}>
        <IconButton icon="chevron-up" label={t.ruler.less} bg={c.surface} onPress={() => onPx(clamp(px - step))} />
        <IconButton icon="chevron-down" label={t.ruler.more} bg={c.surface} onPress={() => onPx(clamp(px + step))} />
      </View>
    </View>
  );
}

/** What a browser needs to treat the view as a slider. */
const browserSlider = (px: number, max: number, text: string, onKey: (e: never) => void): object =>
  Platform.OS === 'web'
    ? { tabIndex: 0, onKeyDown: onKey, 'aria-valuenow': Math.round(px), 'aria-valuemin': 0, 'aria-valuemax': Math.round(max), 'aria-valuetext': text, 'aria-orientation': 'vertical' }
    : {};

/** Ruler on the screen. Asks for a bank card once per screen, because phones do not know their own size. */
export function Ruler({ mm, onChange, height, body, children }: { mm: number; onChange: (mm: number) => void; height: number; body?: string; /** What to do with the length. Hidden until the screen has been matched. */ children?: ReactNode }) {
  const c = useTheme();
  const { t, f } = useEnv();
  const { wide } = useLayout();
  const [scale, setScale] = useScreenScale();
  const [matching, setMatching] = useState(false);
  const [guessed, setGuessed] = useState(scale ?? (wide ? 5.2 : 6.3));
  const max = height - TOP - 34;
  const over = !!scale && mm * scale > max;
  useEffect(() => {
    if (over) onChange(Math.floor(max / scale!));
  });
  if (!scale || matching) {
    // The card lies across the screen: its short side is short enough for any phone. The height
    // stays put while the line moves, or the line would lag behind the finger.
    const h = TOP + CARD_SHORT * 8 + 34;
    return (
      <View style={{ gap: 14 }}>
        <T kind="head">{t.ruler.calibrate}</T>
        <T color={c.soft}>{t.ruler.calibrateBody}</T>
        <Slide px={CARD_SHORT * guessed} onPx={(px) => setGuessed(px / CARD_SHORT)} max={h - TOP - 34} height={h} tick={guessed} step={0.5}
          label={t.ruler.line} text={`${Math.round(guessed * 10) / 10}`} card={CARD_LONG * guessed} />
        <Button title={t.ruler.matched} icon="check" onPress={() => { setScale(guessed); setMatching(false); }} />
      </View>
    );
  }
  const fine = { mm, err: 1, how: 'ruler' } as const;
  return (
    <View style={{ gap: 12 }}>
      <T color={c.soft}>{body ?? t.ruler.body}</T>
      <T kind="title" accessibilityLiveRegion="polite">{f.measure(fine)}</T>
      <Slide px={mm * scale} onPx={(px) => onChange(px / scale)} max={max} height={height} tick={scale} step={scale * (f.unit === 'cm' ? 0.5 : 25.4 / 16)} label={t.ruler.line} text={f.measure(fine)} />
      {mm * scale >= max - 1 && <Notice kind="small" color={c.warn}>{t.ruler.end}</Notice>}
      <Button kind="plain" title={t.ruler.redo} onPress={() => { setGuessed(scale); setMatching(true); }} />
      {children}
    </View>
  );
}
