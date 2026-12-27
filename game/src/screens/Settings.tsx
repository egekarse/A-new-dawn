import Constants from 'expo-constants';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, Linking, Platform, Pressable, View } from 'react-native';
import { DEMO } from '../demo';
import { feel, pressed as answer } from '../feel';
import { fill, useStrings, turkishHere } from '../i18n';
import { resetProgress, setSetting, useStore, type Settings } from '../store';
import { play, ready } from '../sound';
import { cloud } from '../cloud/cloud';
import type { Player } from '../cloud/types';
import { remind } from '../remind/remind';
import { ads } from '../shop/ads';
import { TEST_SHOP } from '../shop/ids';
import { Btn, Drawer, Slab, Toggle } from '../ui/controls';
import { Icon, type IconName } from '../ui/Icon';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import { edgeOf, useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Rules } from '../ui/Rules';
import { Page } from './Page';

/** The public address, the same as in the privacy text. */
const MAIL = 'aegeanworks.studio@gmail.com';
/** Only for what deletes something. Darker than the red of the pieces. */
const RED = '#B3202E';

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

/** Sound, music or vibration: a big key, in colour while it is on. */
function Key({ k, icon, label, color }: { k: 'sound' | 'music' | 'haptics'; icon: IconName; label: string; color: string }) {
  const t = useTheme();
  const on = useStore((d) => d.settings[k]);
  const was = useRef(on);
  useEffect(() => {
    if (was.current !== on) play(on ? 'on' : 'off');
    was.current = on;
  }, [on]);
  return (
    <Pressable
      onPress={() => {
        setSetting(k, !on);
        feel.key();
      }}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      style={{ flex: 1 }}
    >
      {({ pressed }) => (
        // A key that is off lies lower.
        <Slab face={on ? color : t.surface} edge={on ? undefined : t.under} deep={pressed ? 1 : on ? 4 : 2} style={{ height: 96, marginTop: pressed ? 3 : on ? 0 : 2, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <View style={{ opacity: on ? 1 : 0.6 }}>
            <Icon name={icon} size={38} color={on ? t.onPaper : t.soft} />
          </View>
          {!on && <View style={{ position: 'absolute', top: 31, width: 44, height: 8, borderRadius: 4, borderWidth: 2, borderColor: t.surface, backgroundColor: t.card[1], transform: [{ rotate: '45deg' }] }} />}
          <Txt kind="small" center color={on ? t.onPaper : t.ink} numberOfLines={2} maxFontSizeMultiplier={1.1} style={{ fontSize: 14.5, lineHeight: 18 }}>
            {label}
          </Txt>
        </Slab>
      )}
    </Pressable>
  );
}

/** A small key that leads somewhere. Two stand side by side. */
function Tile({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        answer();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={{ flexGrow: 1, flexBasis: '46%' }}
    >
      {({ pressed }) => (
        <Slab face={t.surface} edge={t.under} r={16} deep={pressed ? 0 : 2} style={{ minHeight: 52, marginTop: pressed ? 2 : 0, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt kind="button" style={{ flex: 1, fontSize: 16 }}>
            {label}
          </Txt>
          {value && <Txt kind="small" style={{ fontSize: 15 }}>{value}</Txt>}
          <Icon name="next" size={16} color={t.soft} />
        </Slab>
      )}
    </Pressable>
  );
}

/** What cannot be taken back stands in a red frame, with its name on the edge. */
function Danger({ children }: { children: ReactNode }) {
  const t = useTheme();
  const s = useStrings();
  return (
    <View style={{ marginTop: 14, borderWidth: 2, borderColor: RED, borderRadius: 20, paddingHorizontal: 14, paddingTop: 22, paddingBottom: 14 }}>
      <View style={{ position: 'absolute', top: -13, left: 0, right: 0, alignItems: 'center' }}>
        <Txt kind="small" accessibilityRole="header" color={RED} style={{ fontSize: 15, lineHeight: 24, paddingHorizontal: 10, backgroundColor: t.bg }}>
          {s.danger}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>
    </View>
  );
}

/** Saving to the player's own account. */
function useCloud() {
  const on = useStore((d) => d.settings.cloud);
  const [state, setState] = useState(cloud.now);
  const [cleared, setCleared] = useState(false);
  const [player, setPlayer] = useState<Player | null>(null);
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
  useEffect(() => {
    let here = true;
    setPlayer(null);
    if (state === 'on') cloud.player((p) => here && setPlayer(p));
    return () => void (here = false);
  }, [state]);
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
  return { on, state, cleared, player, signIn, set, clear };
}

/** Shown only where there is an account to save to. */
function CloudCard({ on, state, cleared, player, signIn, set }: ReturnType<typeof useCloud>) {
  const s = useStrings();
  const t = useTheme();
  if (state === 'none') return null;
  const apple = Platform.OS === 'ios';
  const about = apple ? s.cloudAppleNote : s.cloudGoogleNote;
  if (state === 'on') {
    const flag = <Flag label={apple ? s.cloudApple : s.cloudGoogle} note={cleared ? s.cloudCleared : on || !apple ? undefined : about} value={on} onPick={set} />;
    if (!player) return <Group>{flag}</Group>;
    return (
      <Slab face={t.raised} edge={edgeOf(t.card[4]!)}>
        <View accessible accessibilityLabel={`${player.name}, Google Play Games`} style={{ backgroundColor: t.card[4], borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 62, height: 62, borderRadius: 31, borderWidth: 3, borderColor: t.onPaper, backgroundColor: t.card[3], overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {player.picture ? (
              <Image source={{ uri: player.picture }} style={{ width: 56, height: 56 }} />
            ) : (
              <Txt kind="title" color={t.onPaper} maxFontSizeMultiplier={1}>
                {[...player.name][0]!.toUpperCase()}
              </Txt>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Txt kind="title" color={t.onPaper} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} maxFontSizeMultiplier={1.2}>
              {player.name}
            </Txt>
            <Txt kind="small" color={t.onPaper}>
              Google Play Games
            </Txt>
          </View>
        </View>
        <View style={{ paddingHorizontal: 18 }}>{flag}</View>
      </Slab>
    );
  }
  return (
    <Pressable
      onPress={() => {
        answer();
        signIn();
      }}
      accessibilityRole="button"
      accessibilityLabel={s.cloudSignIn}
      accessibilityHint={about}
    >
      {({ pressed }) => (
        <Slab face={t.card[4]!} deep={pressed ? 1 : 3} style={{ marginTop: pressed ? 2 : 0, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Txt kind="button" color={t.onPaper}>
              {s.cloudSignIn}
            </Txt>
            <Txt kind="small" color={t.onPaper}>
              {about}
            </Txt>
          </View>
          <Icon name="next" size={20} color={t.onPaper} />
        </Slab>
      )}
    </Pressable>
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
  const flag = (label: string, k: 'numbers' | 'calm' | 'demo', note?: string) => <Flag label={label} note={note} value={v[k]} onPick={(x) => setSetting(k, x)} />;
  const [blocked, setBlocked] = useState(false);
  const notify = async (x: boolean) => {
    const ok = !x || (await remind.ask());
    setBlocked(!ok);
    if (ok) {
      setSetting('remind', x);
      // Offers need a yes of their own, which the card of the offer asks for. So this switch only ever turns them off.
      if (!x) setSetting('offers', false);
    }
    remind.sync();
  };
  const save = useCloud();
  const [read, setRead] = useState<'how' | 'privacy' | 'lang' | null>(null);
  const langs: [Settings['lang'], string][] = [['system', s.system], ['en', 'English'], ['tr', 'Türkçe']];
  return (
    <>
      <Page title={s.settings} go={go} max={480}>
        <View style={{ gap: 14 }}>
          <CloudCard {...save} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Key k="sound" icon="sound" label={s.sound} color={t.card[3]!} />
            <Key k="music" icon="music" label={s.music} color={t.card[5]!} />
            {Platform.OS !== 'web' && <Key k="haptics" icon="vibration" label={s.haptics} color={t.card[1]!} />}
          </View>
          {remind.can && (
            <>
              <Group>
                <Flag label={s.notify} note={blocked ? s.remindBlocked : undefined} value={v.remind || v.offers} onPick={notify} />
              </Group>
              {blocked && <Btn label={s.phoneSettings} quiet onPress={() => Linking.openSettings()} />}
              {TEST_SHOP && v.remind && <Btn label={s.remindTry} quiet onPress={remind.sample} />}
            </>
          )}
          <Group>
            {flag(s.numbers, 'numbers')}
            {flag(s.calm, 'calm')}
            {DEMO && (secret || v.demo) && flag(s.demo, 'demo', s.demoNote)}
          </Group>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Tile label={s.howTo} onPress={() => setRead('how')} />
            <Tile label={s.rules} onPress={() => setRules(true)} />
            <Tile label={s.privacy} onPress={() => setRead('privacy')} />
            <Tile label={s.writeUs} onPress={() => Linking.openURL(`mailto:${MAIL}?subject=${encodeURIComponent(`${s.game} ${Constants.expoConfig?.version ?? ''} (${Platform.OS} ${Platform.Version ?? ''})`)}`).catch(() => {})} />
            {(v.lang === 'tr' || turkishHere()) && <Tile label={s.language} value={langs.find(([k]) => k === v.lang)![1]} onPress={() => setRead('lang')} />}
            {choices && <Tile label={s.adChoices} onPress={choices} />}
          </View>
          <Danger>
            <Btn label={s.reset} color={RED} onPress={() => setAsk(true)} style={{ flexGrow: 1, flexBasis: '46%' }} />
            {save.state === 'on' && !save.cleared && <Btn label={s.cloudClear} color={RED} onPress={save.clear} style={{ flexGrow: 1, flexBasis: '46%' }} />}
          </Danger>
        </View>
        <Txt kind="small" center style={{ marginTop: 16 }} suppressHighlighting onPress={DEMO ? knock : undefined}>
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
              color={RED}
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
