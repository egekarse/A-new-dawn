import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { DEMO } from '../demo';
import { fill, useStrings, turkishHere } from '../i18n';
import { resetProgress, setSetting, useStore, type Settings } from '../store';
import { cloud } from '../cloud/cloud';
import { remind } from '../remind/remind';
import { ads } from '../shop/ads';
import { TEST_SHOP } from '../shop/ids';
import { Btn, Sheet } from '../ui/controls';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import { useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Page } from './Page';

/** The public address, the same as in the privacy text. */
const MAIL = 'aegeanworks.studio@gmail.com';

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

/** Saving to the player's own account. Shown only where there is one to save to. */
function CloudChoice() {
  const s = useStrings();
  const on = useStore((d) => d.settings.cloud);
  const [state, setState] = useState<'on' | 'out' | 'none'>('none');
  const [cleared, setCleared] = useState(false);
  useEffect(() => void cloud.state().then(setState), []);
  if (state === 'none') return null;
  const apple = Platform.OS === 'ios';
  const signIn = async () => {
    if (!(await cloud.signIn())) return;
    setSetting('cloud', true);
    setState('on');
    cloud.sync();
  };
  const set = (x: boolean) => {
    setSetting('cloud', x);
    setCleared(false);
    if (x) cloud.sync();
  };
  const clear = async () => {
    setSetting('cloud', false);
    setCleared(await cloud.clear());
  };
  return (
    <View style={{ marginBottom: 18 }}>
      {state === 'out' ? (
        <Btn label={s.cloudSignIn} icon="play" onPress={signIn} />
      ) : (
        <Choice label={apple ? s.cloudApple : s.cloudGoogle} value={on} options={[[true, s.on], [false, s.off]]} onPick={set} />
      )}
      <Txt kind="small" style={{ marginTop: state === 'out' ? 8 : -10 }}>
        {cleared ? s.cloudCleared : apple ? s.cloudAppleNote : s.cloudGoogleNote}
      </Txt>
      {state === 'on' && !cleared && <Btn label={s.cloudClear} quiet onPress={clear} style={{ marginTop: 10 }} />}
    </View>
  );
}

export function SettingsScreen({ go }: { go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const v = useStore((d) => d.settings);
  const [ask, setAsk] = useState(false);
  // Testers of a closed test should play the real thing, so seven taps on the version bring up the demo switch.
  const [secret, setSecret] = useState(false);
  const taps = useRef(0);
  const knock = () => {
    if (++taps.current >= 7) setSecret(true);
  };
  const [choices, setChoices] = useState<(() => void) | null>(null);
  useEffect(() => void ads.choices().then((f) => setChoices(() => f)), []);
  const flag = (label: string, k: 'sound' | 'music' | 'haptics' | 'numbers' | 'calm' | 'taps' | 'demo') => (
    <Choice label={label} value={v[k]} options={[[true, s.on], [false, s.off]]} onPick={(x) => setSetting(k, x)} />
  );
  const [blocked, setBlocked] = useState(false);
  const notes = (label: string, k: 'remind' | 'offers') => (
    <Choice
      label={label}
      value={v[k]}
      options={[[true, s.on], [false, s.off]]}
      onPick={async (x) => {
        const ok = !x || (await remind.ask());
        setBlocked(!ok);
        if (ok) setSetting(k, x);
        remind.sync();
      }}
    />
  );
  return (
    <>
      <Page title={s.settings} go={go} max={480}>
        <Choice<Settings['theme']> label={s.theme} value={v.theme} options={[['system', s.system], ['light', s.light], ['dark', s.dark]]} onPick={(x) => setSetting('theme', x)} />
        {(v.lang === 'tr' || turkishHere()) && <Choice<Settings['lang']> label={s.language} value={v.lang} options={[['system', s.system], ['en', 'English'], ['tr', 'Türkçe']]} onPick={(x) => setSetting('lang', x)} />}
        {flag(s.sound, 'sound')}
        {flag(s.music, 'music')}
        {Platform.OS !== 'web' && flag(s.haptics, 'haptics')}
        {remind.can && (
          <>
            {notes(s.remind, 'remind')}
            {notes(s.remindOffers, 'offers')}
            <Txt kind="small" style={{ marginTop: -10, marginBottom: 18 }}>
              {blocked ? s.remindBlocked : s.remindNote}
            </Txt>
            {blocked && <Btn label={s.phoneSettings} quiet onPress={() => Linking.openSettings()} style={{ marginBottom: 18 }} />}
            {TEST_SHOP && v.remind && <Btn label={s.remindTry} quiet onPress={remind.sample} style={{ marginBottom: 18 }} />}
          </>
        )}
        <CloudChoice />
        {flag(s.numbers, 'numbers')}
        {flag(s.calm, 'calm')}
        {flag(s.taps, 'taps')}
        <Txt kind="small" style={{ marginTop: -10, marginBottom: 18 }}>
          {s.tapsNote}
        </Txt>
        {DEMO && (secret || v.demo) && (
          <>
            {flag(s.demo, 'demo')}
            <Txt kind="small" style={{ marginTop: -10, marginBottom: 18 }}>
              {s.demoNote}
            </Txt>
          </>
        )}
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
        <Btn label={s.writeUs} quiet onPress={() => Linking.openURL(`mailto:${MAIL}?subject=${encodeURIComponent(`${s.game} ${Constants.expoConfig?.version ?? ''} (${Platform.OS} ${Platform.Version ?? ''})`)}`).catch(() => {})} style={{ marginBottom: 12 }} />
        <Btn label={s.reset} quiet onPress={() => setAsk(true)} />
        <Txt kind="small" center style={{ marginTop: 20 }} suppressHighlighting onPress={DEMO ? knock : undefined}>
          {fill('{game} {v}', { game: s.game, v: Constants.expoConfig?.version ?? '' })}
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
