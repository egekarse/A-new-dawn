import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BoardChoice, ThemeChoice } from '../core/save';
import type { Lang } from '../core/i18n';
import { Page } from '../ui/Page';
import { feel } from '../ui/feel';
import { Button, Icon, Rise, Segments, Toggle, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { useTheme } from '../ui/theme';

export const VERSION = '1.0.0';

export function SettingsScreen({ onBack, onHow, onPrivacy }: { onBack: () => void; onHow: () => void; onPrivacy: () => void }) {
  const t = useTheme();
  const { s, save, lang, set, clear } = useStore();
  const inset = useSafeAreaInsets();
  const [sure, setSure] = useState(false);
  const v = save.settings;
  const Link = ({ label, onPress }: { label: string; onPress: () => void }) => (
    <Pressable accessibilityRole="button" onPress={() => { feel('tap'); onPress(); }} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Txt kind="label" style={{ flex: 1 }}>{label}</Txt><Icon name="go" size={18} color={t.soft} />
    </Pressable>
  );
  return (
    <Page title={s.settings} onBack={onBack}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 24, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
        <View style={{ gap: 10 }}>
          <Txt kind="label">{s.set.language}</Txt>
          <Segments<Lang> label={s.set.language} value={lang} onChange={(x) => set({ lang: x })} options={[{ value: 'en', label: 'English' }, { value: 'tr', label: 'Türkçe' }]} />
        </View>
        <View style={{ gap: 10 }}>
          <Txt kind="label">{s.set.theme}</Txt>
          <Segments<ThemeChoice> label={s.set.theme} value={v.theme} onChange={(x) => set({ theme: x })} options={(['system', 'light', 'dim', 'dark'] as const).map((x) => ({ value: x, label: s.set.themes[x] }))} />
        </View>
        <View style={{ gap: 10 }}>
          <View><Txt kind="label">{s.set.board}</Txt><Txt kind="small" color={t.soft}>{s.set.boardNote}</Txt></View>
          <Segments<BoardChoice> label={s.set.board} value={v.board} onChange={(x) => set({ board: x })} options={(['auto', 'light', 'dark'] as const).map((x) => ({ value: x, label: s.set.boards[x] }))} />
        </View>
        <View style={{ gap: 10 }}>
          <View><Txt kind="label">{s.set.lean}</Txt><Txt kind="small" color={t.soft}>{s.set.leanNote}</Txt></View>
          <Segments label={s.set.lean} value={v.lean} onChange={(x) => set({ lean: x as 0 | 1 | 2 })} options={s.lean.map((label, i) => ({ value: i, label }))} />
        </View>
        <View>
          <Toggle label={s.set.together} note={s.set.togetherNote} value={v.together} onChange={(x) => set({ together: x })} />
          <Toggle label={s.set.tilt} note={s.set.tiltNote} value={v.tilt} onChange={(x) => set({ tilt: x })} />
          <Toggle label={s.set.sound} value={v.sound} onChange={(x) => set({ sound: x })} />
          <Toggle label={s.set.haptics} value={v.haptics} onChange={(x) => set({ haptics: x })} />
        </View>
        <View style={{ borderTopWidth: 1, borderColor: t.line, paddingTop: 8 }}>
          <Link label={s.set.how} onPress={onHow} />
          <Link label={s.set.privacy} onPress={onPrivacy} />
        </View>
        {sure ? (
          <Rise style={{ backgroundColor: t.card, borderRadius: 4, padding: 18, gap: 14 }}>
            <Txt>{s.set.clearAsk}</Txt>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button tone="plain" style={{ flex: 1 }} label={s.set.clearNo} onPress={() => setSure(false)} />
              <Button style={{ flex: 1 }} label={s.set.clearYes} onPress={() => { clear(); setSure(false); }} />
            </View>
          </Rise>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => { feel('tap'); setSure(true); }} style={{ minHeight: 56, justifyContent: 'center' }}>
            <Txt kind="label" color={t.red}>{s.set.clear}</Txt>
            <Txt kind="small" color={t.soft}>{s.set.clearNote}</Txt>
          </Pressable>
        )}
        <Txt kind="small" color={t.soft}>İkilim  ·  {s.set.version} {VERSION}</Txt>
      </ScrollView>
    </Page>
  );
}

export function Privacy({ onBack }: { onBack: () => void }) {
  const { s } = useStore();
  const inset = useSafeAreaInsets();
  return (
    <Page title={s.set.privacy} onBack={onBack}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: inset.bottom + 32, gap: 16, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
        {s.privacy.map((p) => <Txt key={p}>{p}</Txt>)}
      </ScrollView>
    </Page>
  );
}
