import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, KeyboardAvoidingView, Platform, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock } from '../core/i18n';
import { Mode, RunMode, Tightness, dayNumber } from '../core/levels';
import { MOTIFS } from '../core/motifs';
import type { Finished } from '../core/save';
import { BandView, Fringe, bandHeight } from '../ui/Band';
import { useBack } from '../ui/back';
import { shareText } from '../ui/share';
import { Button, Motif, Rise, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { TYPE, useTheme } from '../ui/theme';

export function Result({ result, onAgain, onHome }: { result: Finished; onAgain: (mode: RunMode, tight: Tightness) => void; onHome: () => void }) {
  const t = useTheme();
  const { s, save, setWord, reduced } = useStore();
  const { width, scale } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const { band } = result;
  const w = Math.min(width - 40, 520);
  const h = bandHeight(w);
  const grow = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => { if (!reduced) Animated.timing(grow, { toValue: 1, duration: 1100, delay: 150, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(); }, [grow, reduced]);

  // Ask about one motif only, and only one that has no word yet.
  const ask = useMemo(() => band.motifs.find((m) => m in MOTIFS && !save.words[m] && !s.motifs[m]) ?? band.motifs.find((m) => m in MOTIFS && !save.words[m]) ?? null, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const keep = () => { if (!ask || !text.trim()) return; setWord(ask, text); setSaved(true); Keyboard.dismiss(); };

  // A name typed but not saved is kept too.
  const then = (next: () => void) => () => { if (!saved) keep(); next(); };
  useBack(then(onHome));

  // What to offer next: a step up after a clean game, and another way to play after the daily set.
  const up = band.mode !== 'race' && band.mode !== 'daily' && band.snags === 0 && band.tight < 2 ? ((band.tight + 1) as Tightness) : null;
  const other = (['race', 'trail', 'thread', 'match'] as Mode[])[dayNumber(band.day) % 4];
  const off = result.before !== null && !result.isBest ? Math.round((band.ms - result.before) / 1000) : 0;
  const race = band.score;
  const title = race ? (race[0] > race[1] ? s.redWins : s.blueWins) : s.resultTitle;

  return (
    <KeyboardAvoidingView key={scale} style={{ flex: 1, backgroundColor: t.bg }} behavior="padding" enabled={Platform.OS !== 'web'}>
    <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: inset.top + 28, paddingBottom: inset.bottom + 24, paddingHorizontal: 20 }}>
      <View style={{ width: w, alignSelf: 'center', gap: 22 }}>
        <Rise><Txt kind="title" accessibilityRole="header" color={race ? (race[0] > race[1] ? t.red : t.blue) : t.ink}>{title}</Txt></Rise>
        <View>
          <Fringe width={w} color={t.soft} />
          {/* Woven upwards: the cover slides away row by row. */}
          <View style={{ width: w, height: h, overflow: 'hidden' }}>
            <BandView band={band} width={w} />
            <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h, backgroundColor: t.bg, borderBottomWidth: 5, borderBottomColor: t.gold, transform: [{ translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [0, -h - 6] }) }] }} />
          </View>
          <Fringe width={w} color={t.soft} />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 18, rowGap: 2 }}>
          <Txt testID="figure" style={[TYPE.hero, { color: t.ink, fontVariant: ['tabular-nums'] }]}>{race ? `${race[0]}–${race[1]}` : clock(band.ms)}</Txt>
          {!race && <Txt color={t.soft}>{s.snags(band.snags)}</Txt>}
          {result.isBest ? <Txt kind="label" color={t.red}>{s.best}</Txt> : result.before !== null && <Txt color={t.soft}>{off > 0 && off <= 15 ? s.nearBest(off) : s.bestWas(clock(result.before))}</Txt>}
        </View>

        {ask && (
          <View style={{ backgroundColor: t.card, borderRadius: 4, borderWidth: 1.5, borderColor: t.line, padding: 16, flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <Motif id={ask} size={64} color={t.ink} />
            <View style={{ flex: 1, gap: 8 }}>
              <Txt kind="label">{saved ? `“${save.words[ask] ?? text.trim()}”` : s.nameAsk}</Txt>
              {saved ? <Txt kind="small" color={t.soft}>{s.nameSaved}</Txt> : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput testID="word" value={text} onChangeText={setText} onSubmitEditing={keep} maxLength={40} returnKeyType="done" placeholder={s.namePlaceholder} placeholderTextColor={t.soft} accessibilityLabel={s.nameAsk}
                    style={[TYPE.body, { lineHeight: undefined, flex: 1, minWidth: 0, outlineWidth: 0, minHeight: 46, color: t.ink, borderWidth: 1.5, borderRadius: 4, borderColor: t.soft, backgroundColor: t.bg, paddingHorizontal: 12, paddingVertical: 8 }]} />
                  {!!text.trim() && <Button label={s.save} onPress={keep} style={{ minHeight: 46, paddingHorizontal: 14, paddingVertical: 8 }} />}
                </View>
              )}
            </View>
          </View>
        )}

        <View style={{ gap: 10 }}>
          {band.mode === 'daily' ? (
            <Button icon="share" label={copied ? s.copied : s.share} onPress={() => shareText(s.shareDaily(dayNumber(band.day), clock(band.ms), band.snags)).then((r) => r === 'copied' && setCopied(true))} />
          ) : up !== null ? <Button label={s.tryNext(s.tight[up])} icon="go" onPress={then(() => onAgain(band.mode, up))} /> : (
            <Button label={race ? s.rematch : s.again} icon="go" onPress={then(() => onAgain(band.mode, band.tight))} />
          )}
          {race && <Txt kind="small" color={t.soft} style={{ textAlign: 'center' }}>{s.swap}</Txt>}
          {band.mode === 'daily' && <Button tone="plain" label={s.oneMore(s.modes[other].name)} onPress={then(() => onAgain(other, save.settings.tight))} />}
          {up !== null && <Button tone="plain" label={s.again} onPress={then(() => onAgain(band.mode, band.tight))} />}
          <Button tone="plain" label={s.home} onPress={then(onHome)} />
        </View>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
