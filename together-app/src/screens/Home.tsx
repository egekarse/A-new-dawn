import React, { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock } from '../core/i18n';
import { Mode, RunMode, Tightness, dayKey, dayNumber } from '../core/levels';
import { STRETCH, bestKey, streak } from '../core/save';
import { TileArtView } from '../ui/Board';
import { feel } from '../ui/feel';
import { Icon, IconName, Motif, Rise, Segments, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { BOARD, BoardContext, useTheme } from '../ui/theme';

export type Place = 'kilim' | 'words' | 'settings' | 'note';
const MODE_MOTIF: Record<Mode, string> = { match: 'goz', trail: 'kus', thread: 'suyolu', race: 'yildiz' };

/** Three tiles that change every day, drawn by the same code as the game. */
const HERO = [['yildiz', 'pitrak'], ['kocboynuzu', 'goz'], ['n12', 'tarak'], ['goz', 'sandikli'], ['akrep', 'yildiz'], ['bereket', 'kurtizi'], ['bukagi', 'n16']];

export function Home({ onPlay, onOpen }: { onPlay: (m: RunMode) => void; onOpen: (p: Place) => void }) {
  const t = useTheme();
  const { s, save, set } = useStore();
  const { width, height, scale } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()));
    const id = setInterval(check, 30000);
    const sub = AppState.addEventListener('change', check);
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  const wide = width >= 640;
  const no = dayNumber(today);
  const doneToday = save.daily[today];
  const run = streak(save.daily, today);
  const heroW = wide ? Math.min(width * 0.42, 520) : width;
  const heroH = wide ? height : Math.min(200, height * 0.21) + inset.top;
  const cols = wide ? 2 : 3;
  const rows = wide ? Math.max(3, Math.round(heroH / (heroW / 2 / 0.8))) : 1;

  // The picture at the top stays dark, whichever board is played on.
  const hero = (
    <BoardContext.Provider value={BOARD}>
    <View style={{ width: heroW, height: heroH, backgroundColor: BOARD.bg, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', paddingTop: wide ? 0 : inset.top }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      {Array.from({ length: cols * rows }, (_, i) => {
        const [red, blue] = HERO[(((no + i) % HERO.length) + HERO.length) % HERO.length];
        const w = heroW / cols;
        const h = (wide ? heroH : heroH - inset.top) / rows;
        return <View key={i} style={{ width: w, height: h }}><TileArtView tile={{ red, blue }} w={w} h={h} stretch={STRETCH[1]} cover={1} pad={4} /></View>;
      })}
    </View>
    </BoardContext.Provider>
  );

  const body = (
    <View style={[st.body, { paddingBottom: inset.bottom + 20, paddingTop: wide ? inset.top + 24 : 12, paddingRight: 20 + (wide ? inset.right : 0) }]}>
      <Rise>
        <Txt kind="hero" accessibilityRole="header">İkilim</Txt>
        <Txt color={t.soft} style={{ marginTop: -4 }}>{s.tagline}</Txt>
      </Rise>

      <Rise delay={40}>
        <Pressable testID="daily" accessibilityRole="button" onPress={() => { feel('tap'); onPlay('daily'); }} style={({ pressed }) => [st.daily, { backgroundColor: t.gold, opacity: pressed ? 0.85 : 1 }]}>
          <View style={{ flex: 1 }}>
            <Txt kind="head" color={t.onGold}>{s.today}</Txt>
            <Txt kind="small" color={t.onGold}>
              {s.todayNo(no)}  ·  {doneToday ? s.todayDone(clock(doneToday.ms)) : s.todayOpen}
            </Txt>
            {run > 1 && <Txt kind="small" color={t.onGold}>{s.streak(run)}</Txt>}
          </View>
          <Icon name={doneToday ? 'check' : 'go'} size={28} color={t.onGold} />
        </Pressable>
      </Rise>

      <Rise delay={80} style={{ gap: 10 }}>
        <Txt kind="label" style={{ marginTop: 4, marginBottom: -4 }}>{s.weave}</Txt>
        <Segments label={s.weave} value={save.settings.tight} onChange={(v) => set({ tight: v as Tightness })} options={s.tight.map((label, i) => ({ value: i, label }))} />
        <View style={st.modes}>
          {(['match', 'trail', 'thread', 'race'] as Mode[]).map((m) => {
            const best = save.best[bestKey(m, save.settings.tight)];
            return (
              <Pressable key={m} testID={`mode-${m}`} accessibilityRole="button" accessibilityLabel={`${s.modes[m].name}. ${s.modes[m].line}`} onPress={() => { feel('tap'); onPlay(m); }}
                style={({ pressed }) => [st.mode, { backgroundColor: pressed ? t.press : t.card, borderColor: t.line }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Motif id={MODE_MOTIF[m]} size={30} color={m === 'trail' || m === 'thread' ? t.blue : t.red} />
                  {best !== undefined && <Txt kind="small" color={t.soft}>{s.bestWas(clock(best))}</Txt>}
                </View>
                <View>
                  <Txt kind="head">{s.modes[m].name}</Txt>
                  <Txt kind="small" color={t.soft}>{s.modes[m].line}</Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Pressable testID="open-note" accessibilityRole="button" onPress={() => { feel('tap'); onOpen('note'); }} style={({ pressed }) => [st.mode, { flexBasis: 'auto', minHeight: 64, flexDirection: 'row', alignItems: 'center', backgroundColor: pressed ? t.press : t.card, borderColor: t.line }]}>
          <Icon name="note" size={28} />
          <View style={{ flex: 1 }}>
            <Txt kind="head">{s.note.name}</Txt>
            <Txt kind="small" color={t.soft}>{s.note.line}</Txt>
          </View>
        </Pressable>
      </Rise>

      <Rise delay={120} style={{ flexDirection: 'row', gap: 8 }}>
        {([['kilim', 'kilim', s.ourKilim], ['words', 'words', s.ourWords], ['settings', 'gear', s.settings]] as [Place, IconName, string][]).map(([p, icon, label]) => (
          <Pressable key={p} testID={`open-${p}`} accessibilityRole="button" onPress={() => { feel('tap'); onOpen(p); }} style={({ pressed }) => [st.link, pressed && { backgroundColor: t.press }]}>
            <Icon name={icon} />
            <Txt kind="small" numberOfLines={1} adjustsFontSizeToFit>{label}</Txt>
          </Pressable>
        ))}
      </Rise>
    </View>
  );

  return wide ? (
    <View key={scale} style={{ flex: 1, flexDirection: 'row', backgroundColor: t.bg }}>
      {hero}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>{body}</ScrollView>
    </View>
  ) : (
    <ScrollView key={scale} style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ flexGrow: 1 }}>{hero}{body}</ScrollView>
  );
}

const st = StyleSheet.create({
  body: { width: '100%', maxWidth: 560, paddingHorizontal: 20, gap: 14, alignSelf: 'center' },
  daily: { borderRadius: 4, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mode: { flexBasis: '47%', flexGrow: 1, minHeight: 116, borderRadius: 4, borderWidth: 1.5, padding: 13, gap: 12 },
  link: { flex: 1, minHeight: 64, borderRadius: 4, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
});
