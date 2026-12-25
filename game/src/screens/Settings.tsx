import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { fill, useStrings } from '../i18n';
import { resetProgress, setSetting, useStore, type Settings } from '../store';
import { ads } from '../shop/ads';
import { Btn, Sheet } from '../ui/controls';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import { useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Page } from './Page';

function Choice<T extends string | boolean>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: 18, gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Txt kind="button">{label}</Txt>
      <View style={{ flexDirection: 'row', backgroundColor: t.surface, borderRadius: 16, padding: 4 }}>
        {options.map(([v, name]) => {
          const on = v === value;
          return (
            <Pressable
              key={String(v)}
              onPress={() => onPick(v)}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: on }}
              style={{ flexGrow: 1, flexShrink: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: on ? t.accent : 'transparent' }}
            >
              <Txt kind="small" center color={on ? t.onPaper : t.ink} style={{ fontSize: 15, lineHeight: 20 }}>
                {name}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function SettingsScreen({ go }: { go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const v = useStore((d) => d.settings);
  const [ask, setAsk] = useState(false);
  const [choices, setChoices] = useState<(() => void) | null>(null);
  useEffect(() => void ads.choices().then((f) => setChoices(() => f)), []);
  const flag = (label: string, k: 'sound' | 'haptics' | 'numbers' | 'calm' | 'taps') => (
    <Choice label={label} value={v[k]} options={[[true, s.on], [false, s.off]]} onPick={(x) => setSetting(k, x)} />
  );
  return (
    <>
      <Page title={s.settings} go={go} max={480}>
        <Choice<Settings['theme']> label={s.theme} value={v.theme} options={[['system', s.system], ['light', s.light], ['dim', s.dim], ['dark', s.dark]]} onPick={(x) => setSetting('theme', x)} />
        <Choice<Settings['lang']> label={s.language} value={v.lang} options={[['system', s.system], ['en', 'English'], ['tr', 'Türkçe']]} onPick={(x) => setSetting('lang', x)} />
        {flag(s.sound, 'sound')}
        {Platform.OS !== 'web' && flag(s.haptics, 'haptics')}
        {flag(s.numbers, 'numbers')}
        {flag(s.calm, 'calm')}
        {flag(s.taps, 'taps')}
        <Txt kind="small" style={{ marginTop: -10, marginBottom: 18 }}>
          {s.tapsNote}
        </Txt>
        <Txt kind="title" style={{ marginTop: 14, marginBottom: 8, fontSize: 22, lineHeight: 30 }}>
          {s.howTo}
        </Txt>
        {s.how.map((line) => (
          <Txt key={line} style={{ marginBottom: 10 }}>
            {line}
          </Txt>
        ))}
        <Txt kind="title" style={{ marginTop: 14, marginBottom: 8, fontSize: 22, lineHeight: 30 }}>
          {s.privacy}
        </Txt>
        <Txt style={{ marginBottom: 20 }}>{s.privacyBody}</Txt>
        {choices && <Btn label={s.adChoices} quiet onPress={choices} style={{ marginBottom: 12 }} />}
        <Btn label={s.reset} quiet onPress={() => setAsk(true)} />
        <Txt kind="small" center style={{ marginTop: 20 }}>
          {fill('Tıpatıp {v}', { v: Constants.expoConfig?.version ?? '' })}
        </Txt>
      </Page>
      <Presence>
        {ask && (
          <Sheet onClose={() => setAsk(false)}>
            <Txt kind="title">{s.reset}</Txt>
            <Txt>{s.resetAsk}</Txt>
            <Btn
              label={s.del}
              color={t.paper[1]}
              onPress={() => {
                resetProgress();
                setAsk(false);
              }}
            />
            <Btn label={s.cancel} quiet onPress={() => setAsk(false)} />
          </Sheet>
        )}
      </Presence>
    </>
  );
}
