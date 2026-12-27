import Constants from 'expo-constants';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, Linking, Platform, Pressable, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { DEMO } from '../demo';
import { feel, pressed as answer } from '../feel';
import { fill, useStrings, turkishHere } from '../i18n';
import { gainOf, getData, resetProgress, setSetting, useStore, type Settings } from '../store';
import { music } from '../music';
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
import { edgeOf, offColor, useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Rules } from '../ui/Rules';
import { Page } from './Page';

/** The public address, the same as in the privacy text. */
const MAIL = 'aegeanworks.studio@gmail.com';
const POLICY = 'https://tipatip-oyun.web.app/gizlilik';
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

/** The sign of a row, on a little key in its colour. Crossed out and pale while it is off. */
function Sign({ icon, color, on, deep = 3 }: { icon: IconName; color: string; on: boolean; deep?: number }) {
  const t = useTheme();
  return (
    <Slab face={on ? color : t.surface} edge={on ? undefined : t.under} r={13} deep={deep} style={{ width: 46, height: 43, marginTop: 3 - deep, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ opacity: on ? 1 : 0.6 }}>
        <Icon name={icon} size={27} color={on ? t.onPaper : t.soft} />
      </View>
      {!on && <View style={{ position: 'absolute', width: 34, height: 7, borderRadius: 4, borderWidth: 2, borderColor: t.surface, backgroundColor: t.card[1], transform: [{ rotate: '45deg' }] }} />}
    </Slab>
  );
}

const KNOB = 30;

/** Sound or music with a bar. The sign turns it off, and back on as loud as it was. */
function Loud({ k, icon, label, color }: { k: 'sound' | 'music'; icon: IconName; label: string; color: string }) {
  const t = useTheme();
  const on = useStore((d) => d.settings[k]);
  const level = useStore((d) => d.settings[`${k}Level`]);
  const shown = on ? level : 0;
  const v = useSharedValue(shown);
  const w = useSharedValue(0);
  const held = useSharedValue(0);
  /** Where the bar stood before the finger came, for when it is pulled down to nothing. */
  const before = useRef(level);
  useEffect(() => {
    if (!held.value) v.value = withTiming(shown, { duration: 160 });
  }, [shown, v, held]);
  const grab = () => (before.current = level);
  const slide = (x: number) => {
    if (k !== 'music') return;
    if (x > 0 && !getData().settings.music) (setSetting('musicLevel', x), setSetting('music', true));
    music.loud(gainOf(x));
  };
  const set = (x: number) => {
    const to = Math.round(x * 100) / 100;
    setSetting(`${k}Level`, to > 0.03 ? to : before.current);
    setSetting(k, to > 0.03);
    feel.key();
    if (to > 0.03 && k === 'sound') play('on');
    held.value = 0;
    v.value = withTiming(to > 0.03 ? to : 0, { duration: 120 });
  };
  const turn = () => {
    setSetting(k, !on);
    feel.key();
    if (!on && k === 'sound') play('on');
  };
  const at = (x: number) => {
    'worklet';
    return Math.max(0, Math.min(1, (x - KNOB / 2) / Math.max(1, w.value - KNOB)));
  };
  // The page scrolls under a finger that goes up or down.
  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    maxPointers: 1,
    onActivate: (e) => {
      'worklet';
      held.value = 1;
      v.value = at(e.x);
      scheduleOnRN(grab);
    },
    onUpdate: (e) => {
      'worklet';
      if (!held.value) return;
      v.value = at(e.x);
      scheduleOnRN(slide, v.value);
    },
    onDeactivate: (e) => {
      'worklet';
      if (held.value) scheduleOnRN(set, at(e.x));
    },
  });
  const tap = useTapGesture({
    maxDuration: 1200,
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) scheduleOnRN(set, at(e.x));
    },
  });
  const gesture = useCompetingGestures(pan, tap);
  const fill = useAnimatedStyle(() => ({ width: KNOB + v.value * Math.max(0, w.value - KNOB) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * Math.max(0, w.value - KNOB) }] }));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 }}>
      <Pressable onPress={turn} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} hitSlop={8}>
        {({ pressed }) => <Sign icon={icon} color={color} on={on} deep={pressed ? 1 : 3} />}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt kind="button" style={{ fontSize: 16, lineHeight: 20 }}>
          {label}
        </Txt>
        <GestureDetector gesture={gesture}>
          <View
            onLayout={(e) => (w.value = e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(shown * 100) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => {
              before.current = level;
              set(Math.max(0, Math.min(1, shown + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))));
            }}
            style={{ height: 40, justifyContent: 'center' }}
          >
            <View style={{ height: 18, borderRadius: 9, backgroundColor: offColor(t), overflow: 'hidden' }}>
              <Animated.View style={[{ height: 18, borderRadius: 9, backgroundColor: color }, fill]} />
            </View>
            <Animated.View style={[{ position: 'absolute', left: 0, width: KNOB }, knob]}>
              <Slab face="#FFFFFF" edge={edgeOf(color)} r={KNOB / 2} deep={3} style={{ height: KNOB, borderWidth: 3, borderColor: color }} />
            </Animated.View>
          </View>
        </GestureDetector>
      </View>
    </View>
  );
}

function Vibration({ color }: { color: string }) {
  const s = useStrings();
  const on = useStore((d) => d.settings.haptics);
  return (
    <Pressable
      onPress={() => {
        setSetting('haptics', !on);
        feel.key();
      }}
      accessibilityRole="switch"
      accessibilityLabel={s.haptics}
      accessibilityState={{ checked: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 }}
    >
      <Sign icon="vibration" color={color} on={on} />
      <Txt kind="button" style={{ flex: 1, fontSize: 16 }}>
        {s.haptics}
      </Txt>
      <Toggle on={on} />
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
    <View style={{ alignSelf: 'center', marginTop: 10, borderWidth: 1.5, borderColor: RED, borderRadius: 14, paddingHorizontal: 12, paddingTop: 7, paddingBottom: 3 }}>
      <View style={{ position: 'absolute', top: -10, left: 0, right: 0, alignItems: 'center' }}>
        <Txt kind="small" accessibilityRole="header" color={RED} style={{ fontSize: 12.5, lineHeight: 18, paddingHorizontal: 7, backgroundColor: t.bg }}>
          {s.danger}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 8 }}>{children}</View>
    </View>
  );
}

/** Looks small, but the finger gets a full height of 46. */
function Delete({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        answer();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ minHeight: 46, justifyContent: 'center' }}
    >
      {({ pressed }) => (
        <Slab face={RED} r={10} deep={pressed ? 0 : 2} style={{ marginTop: pressed ? 2 : 0, minHeight: 30, paddingHorizontal: 13, paddingVertical: 5, justifyContent: 'center' }}>
          <Txt kind="small" center color={t.onPaper} style={{ fontSize: 13.5, lineHeight: 18 }}>
            {label}
          </Txt>
        </Slab>
      )}
    </Pressable>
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
  /** What is about to be deleted. */
  const [ask, setAsk] = useState<'progress' | 'cloud' | null>(null);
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
  const [read, setRead] = useState<'privacy' | 'lang' | null>(null);
  const langs: [Settings['lang'], string][] = [['system', s.system], ['en', 'English'], ['tr', 'Türkçe']];
  return (
    <>
      <Page title={s.settings} go={go} max={480}>
        <View style={{ gap: 14 }}>
          <CloudCard {...save} />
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
            <Loud k="sound" icon="sound" label={s.sound} color={t.card[3]!} />
            <Loud k="music" icon="music" label={s.music} color={t.card[5]!} />
            {Platform.OS !== 'web' && <Vibration color={t.card[1]!} />}
          </Group>
          <Group>
            {flag(s.numbers, 'numbers')}
            {flag(s.calm, 'calm')}
            {DEMO && (secret || v.demo) && flag(s.demo, 'demo', s.demoNote)}
          </Group>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Tile label={s.howTo} onPress={() => setRules(true)} />
            <Tile label={s.privacy} onPress={() => setRead('privacy')} />
            <Tile label={s.writeUs} onPress={() => Linking.openURL(`mailto:${MAIL}?subject=${encodeURIComponent(`${s.game} ${Constants.expoConfig?.version ?? ''} (${Platform.OS} ${Platform.Version ?? ''})`)}`).catch(() => {})} />
            {(v.lang === 'tr' || turkishHere()) && <Tile label={s.language} value={langs.find(([k]) => k === v.lang)![1]} onPress={() => setRead('lang')} />}
            {choices && <Tile label={s.adChoices} onPress={choices} />}
          </View>
          <Danger>
            <Delete label={s.reset} onPress={() => setAsk('progress')} />
            {save.state === 'on' && !save.cleared && <Delete label={s.cloudClear} onPress={() => setAsk('cloud')} />}
          </Danger>
        </View>
        <Txt kind="small" center style={{ marginTop: 16 }} suppressHighlighting onPress={DEMO ? knock : undefined}>
          {fill('{game} {v}', { game: s.game, v: Constants.expoConfig?.version ?? '' })}
        </Txt>
      </Page>
      <Presence>
        {read && (
          <Drawer onClose={() => setRead(null)}>
            <Txt kind="title">{read === 'privacy' ? s.privacy : s.language}</Txt>
            {read === 'privacy' && (
              <>
                {s.privacyBody.map(([head, text]) => (
                  <View key={head} style={{ gap: 2 }}>
                    <Txt kind="button" accessibilityRole="header">
                      {head}
                    </Txt>
                    <Txt>{text}</Txt>
                  </View>
                ))}
                <Pressable onPress={() => void Linking.openURL(POLICY).catch(() => {})} accessibilityRole="link" hitSlop={8} style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                  <Txt style={{ textDecorationLine: 'underline' }}>{s.privacyAll}</Txt>
                </Pressable>
              </>
            )}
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
          <Drawer onClose={() => setAsk(null)}>
            <Txt kind="title">{ask === 'cloud' ? s.cloudClear : s.reset}</Txt>
            <Txt>{ask === 'progress' ? s.resetAsk : Platform.OS === 'ios' ? s.cloudClearApple : s.cloudClearGoogle}</Txt>
            <Btn
              label={s.del}
              color={RED}
              onPress={() => {
                if (ask === 'cloud') save.clear();
                else resetProgress();
                setAsk(null);
              }}
            />
            <Btn label={s.cancel} quiet onPress={() => setAsk(null)} />
          </Drawer>
        )}
      </Presence>
    </>
  );
}
