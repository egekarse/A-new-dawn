import Constants from 'expo-constants';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform, Pressable, View } from 'react-native';
import { DEMO } from '../demo';
import { feel, pressed as answer } from '../feel';
import { fill, useStrings, turkishHere } from '../i18n';
import { resetProgress, setSetting, useStore, type Settings } from '../store';
import { ready } from '../sound';
import { cloud } from '../cloud/cloud';
import { remind } from '../remind/remind';
import { ads } from '../shop/ads';
import { TEST_SHOP } from '../shop/ids';
import { Btn, Drawer, Toggle } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { Logo } from '../ui/Logo';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import { useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Rules } from '../ui/Rules';
import { Page } from './Page';

/** The public address, the same as in the privacy text. */
const MAIL = 'aegeanworks.studio@gmail.com';

const Head = ({ children, first }: { children: string; first?: boolean }) => (
  <Txt kind="title" accessibilityRole="header" style={{ fontSize: 20, lineHeight: 28, marginTop: first ? 0 : 24, marginBottom: 10 }}>
    {children}
  </Txt>
);

/** Rows that belong together, with a thin line between them. */
function Group({ children }: { children: ReactNode }) {
  const t = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={{ backgroundColor: t.raised, borderRadius: 17, paddingHorizontal: 18 }}>
      {rows.map((row, i) => (
        <View key={i} style={i ? { borderTopWidth: 1.5, borderColor: t.line } : undefined}>
          {row}
        </View>
      ))}
    </View>
  );
}

/** A row with a switch. */
function Flag({ label, note, value, onPick }: { label: string; note?: string; value: boolean; onPick: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => {
        // The switch itself makes the sound.
        feel.key();
        onPick(!value);
      }}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={note}
      accessibilityState={{ checked: value }}
      style={{ minHeight: 60, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 14 }}
    >
      <View style={{ flex: 1 }}>
        <Txt kind="button">{label}</Txt>
        {note && <Txt kind="small">{note}</Txt>}
      </View>
      <Toggle on={value} />
    </Pressable>
  );
}

/** A row that leads somewhere. */
function Row({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        answer();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => ({ minHeight: 58, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}
    >
      <Txt kind="button" style={{ flex: 1 }}>
        {label}
      </Txt>
      {value && <Txt kind="small" style={{ fontSize: 16, lineHeight: 21 }}>{value}</Txt>}
      <Icon name="next" size={19} color={t.ink} />
    </Pressable>
  );
}

/** Saving to the player's own account. Shown only where there is one to save to. */
function CloudChoice() {
  const s = useStrings();
  const on = useStore((d) => d.settings.cloud);
  const [state, setState] = useState(cloud.now);
  const [cleared, setCleared] = useState(false);
  // The sign-in at the start may still be on its way, and the player can also sign in or out in Google's own app.
  useEffect(() => {
    const off = cloud.watch((q) => {
      setState(q);
      if (q === 'on') cloud.sync();
    });
    const ask = () => void cloud.state().then(setState);
    ask();
    const id = setInterval(() => cloud.now() === 'out' && ask(), 3000);
    const app = AppState.addEventListener('change', (q) => q === 'active' && ask());
    return () => (off(), clearInterval(id), app.remove());
  }, []);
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
    <View style={{ marginTop: 14 }}>
      {state === 'out' ? (
        <>
          <Btn label={s.cloudSignIn} onPress={signIn} />
          <Txt kind="small" style={{ marginTop: 8 }}>
            {s.cloudGoogleNote}
          </Txt>
        </>
      ) : (
        <Group>
          <Flag label={apple ? s.cloudApple : s.cloudGoogle} note={cleared ? s.cloudCleared : apple ? s.cloudAppleNote : s.cloudGoogleNote} value={on} onPick={set} />
        </Group>
      )}
      {state === 'on' && !cleared && <Btn label={s.cloudClear} quiet onPress={clear} style={{ marginTop: 10 }} />}
    </View>
  );
}

export function SettingsScreen({ go }: { go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const v = useStore((d) => d.settings);
  const [ask, setAsk] = useState(false);
  useEffect(() => (ready('on'), ready('off')), []);
  const [rules, setRules] = useState(false);
  // Testers of a closed test should play the real thing, so seven taps on the version bring up the demo switch.
  const [secret, setSecret] = useState(false);
  const taps = useRef(0);
  const knock = () => {
    if (++taps.current >= 7) setSecret(true);
  };
  const [choices, setChoices] = useState<(() => void) | null>(null);
  useEffect(() => void ads.choices().then((f) => setChoices(() => f)), []);
  const flag = (label: string, k: 'sound' | 'music' | 'haptics' | 'numbers' | 'calm' | 'taps' | 'demo', note?: string) => <Flag label={label} note={note} value={v[k]} onPick={(x) => setSetting(k, x)} />;
  const [blocked, setBlocked] = useState(false);
  const notes = (label: string, k: 'remind' | 'offers', note?: string) => (
    <Flag
      label={label}
      note={note}
      value={v[k]}
      onPick={async (x) => {
        const ok = !x || (await remind.ask());
        setBlocked(!ok);
        if (ok) setSetting(k, x);
        remind.sync();
      }}
    />
  );
  const [read, setRead] = useState<'how' | 'privacy' | 'lang' | null>(null);
  const langs: [Settings['lang'], string][] = [['system', s.system], ['en', 'English'], ['tr', 'Türkçe']];
  return (
    <>
      <Page title={s.settings} go={go} max={480}>
        <Head first>{s.soundAnd}</Head>
        <Group>
          {flag(s.sound, 'sound')}
          {flag(s.music, 'music')}
          {Platform.OS !== 'web' && flag(s.haptics, 'haptics')}
        </Group>
        <Head>{s.inGame}</Head>
        <Group>
          {flag(s.numbers, 'numbers')}
          {flag(s.calm, 'calm')}
          {flag(s.taps, 'taps', s.tapsNote)}
          {DEMO && (secret || v.demo) && flag(s.demo, 'demo', s.demoNote)}
        </Group>
        {remind.can && (
          <>
            <Head>{s.remind}</Head>
            <Group>
              {notes(s.remind, 'remind', blocked ? s.remindBlocked : s.remindNote)}
              {notes(s.remindOffers, 'offers')}
            </Group>
            {blocked && <Btn label={s.phoneSettings} quiet onPress={() => Linking.openSettings()} style={{ marginTop: 12 }} />}
            {TEST_SHOP && v.remind && <Btn label={s.remindTry} quiet onPress={remind.sample} style={{ marginTop: 12 }} />}
          </>
        )}
        <CloudChoice />
        <View style={{ marginTop: 24, marginBottom: 20 }}>
          <Group>
            {(v.lang === 'tr' || turkishHere()) && <Row label={s.language} value={langs.find(([k]) => k === v.lang)![1]} onPress={() => setRead('lang')} />}
            <Row label={s.rules} onPress={() => setRules(true)} />
            <Row label={s.howTo} onPress={() => setRead('how')} />
            <Row label={s.privacy} onPress={() => setRead('privacy')} />
          </Group>
        </View>
        {choices && <Btn label={s.adChoices} quiet onPress={choices} style={{ marginBottom: 12 }} />}
        <Btn label={s.writeUs} quiet onPress={() => Linking.openURL(`mailto:${MAIL}?subject=${encodeURIComponent(`${s.game} ${Constants.expoConfig?.version ?? ''} (${Platform.OS} ${Platform.Version ?? ''})`)}`).catch(() => {})} style={{ marginBottom: 12 }} />
        <Btn label={s.reset} quiet onPress={() => setAsk(true)} />
        <View style={{ alignItems: 'center', marginTop: 28 }}>
          <Logo u={9} />
        </View>
        <Txt kind="small" center style={{ marginTop: 12 }} suppressHighlighting onPress={DEMO ? knock : undefined}>
          {fill('{game} {v}', { game: s.game, v: Constants.expoConfig?.version ?? '' })}
        </Txt>
      </Page>
      <Presence>
        {read && (
          <Drawer onClose={() => setRead(null)}>
            <Txt kind="title">{read === 'how' ? s.howTo : read === 'privacy' ? s.privacy : s.language}</Txt>
            {read === 'how' && s.how.map((line) => <Txt key={line}>{line}</Txt>)}
            {read === 'privacy' && <Txt>{s.privacyBody}</Txt>}
            {read === 'lang' &&
              langs.map(([k, name]) => (
                <Btn
                  key={k}
                  label={name}
                  icon={v.lang === k ? 'check' : undefined}
                  quiet={v.lang !== k}
                  onPress={() => {
                    setSetting('lang', k);
                    setRead(null);
                  }}
                />
              ))}
            {read !== 'lang' && <Btn label={s.close} quiet onPress={() => setRead(null)} />}
          </Drawer>
        )}
      </Presence>
      <Rules open={rules} drawer onClose={() => setRules(false)} />
      <Presence>
        {ask && (
          <Drawer onClose={() => setAsk(false)}>
            <Txt kind="title">{s.reset}</Txt>
            <Txt>{s.resetAsk}</Txt>
            <Btn
              label={s.del}
              color={t.card[1]}
              onPress={() => {
                resetProgress();
                setAsk(false);
              }}
            />
            <Btn label={s.cancel} quiet onPress={() => setAsk(false)} />
          </Drawer>
        )}
      </Presence>
    </>
  );
}
