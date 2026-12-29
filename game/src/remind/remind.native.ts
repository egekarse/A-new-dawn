/** Puts the plan into the phone's own scheduler. Nothing is sent over the network and there is no push server. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { nextLevel } from '../data/levels';
import { dayKey, shift, streakOf } from '../days';
import { FAMILIES } from '../engine/game';
import { fill, num, stringsNow } from '../i18n';
import { giftDue, giftNow, grown, LIFE_MS, MAX_LIVES, offerLeft } from '../shop/rules';
import { getData } from '../store';
import { plan, type Note } from './plan';
import { NOTHING, say, TEXTS, type Kind, type Said } from './texts';
import type { Reminders } from './types';

// While the game is open nothing has to call the player back to it.
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }) });

function planNow(sent: readonly number[]): Note[] {
  const d = getData();
  const now = Date.now();
  const w = grown(d.wallet, now);
  const next = nextLevel(new Set(d.solved));
  const left = offerLeft(w, now);
  const day = [0, 1].find((q) => giftDue(w, d.solved.length, shift(dayKey(), q)));
  return plan({
    now,
    remind: d.settings.remind,
    offers: d.settings.offers,
    streak: streakOf(d.results),
    playedToday: d.results.some((r) => r.day === dayKey()),
    reward: day === undefined ? null : { day, n: giftNow(w, shift(dayKey(), day)) },
    fullAt: w.lives >= MAX_LIVES ? null : w.since + (MAX_LIVES - w.lives) * LIFE_MS,
    level: d.solved.includes(next) ? null : next + 1,
    best: d.best,
    missing: FAMILIES.flat().filter((k) => !d.album[k]).length,
    offerEnd: left ? now + left : null,
    sent,
  });
}

/** A sample on its way must not be planned away when the player leaves the game to see it. */
let sampleTill = 0;

/** Which texts were sent, so that none comes twice in a row. Not part of the progress: it belongs to this phone. */
const SAID = 'tipatip/said';

async function said(): Promise<Said> {
  try {
    return { ...NOTHING, ...JSON.parse((await AsyncStorage.getItem(SAID)) ?? '{}') };
  } catch {
    return NOTHING;
  }
}

/** The times of the last plan. Those that have passed by the next one have come, and count for their day. */
const TIMES = 'tipatip/reminded';

async function times(): Promise<number[]> {
  try {
    const all: unknown = JSON.parse((await AsyncStorage.getItem(TIMES)) ?? '[]');
    return Array.isArray(all) ? all.filter((q): q is number => typeof q === 'number') : [];
  } catch {
    return [];
  }
}

async function send(n: Note & { text?: number }) {
  const { s, lang } = stringsNow();
  const end = new Date(Date.now() + offerLeft(getData().wallet, Date.now()));
  const t = [end.getHours(), end.getMinutes()].map((q) => String(q).padStart(2, '0')).join(':');
  const [title, body] = n.text === undefined ? s.notes[n.key as Exclude<Note['key'], Kind>].map((q) => fill(q, { n: num(n.n ?? 0, lang), t })) : [TEXTS[n.key as Kind][n.text]![lang]];
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { to: n.to } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: n.key === 'offer' ? 'offer' : 'play' },
  });
}

async function write() {
  if (Date.now() < sampleTill) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = Date.now();
  const sent = (await times()).filter((q) => q <= now && q > now - 2 * 86_400_000);
  await AsyncStorage.setItem(TIMES, JSON.stringify(sent));
  const { remind: on, offers } = getData().settings;
  if ((!on && !offers) || !(await Notifications.getPermissionsAsync()).granted) return;
  const { s } = stringsNow();
  await Notifications.setNotificationChannelAsync('play', { name: s.remind, importance: Notifications.AndroidImportance.DEFAULT });
  await Notifications.setNotificationChannelAsync('offer', { name: s.remindOffers, importance: Notifications.AndroidImportance.DEFAULT });
  const next = say(planNow(sent), await said(), getData().results.length > 0, now);
  await AsyncStorage.setItem(TIMES, JSON.stringify([...sent, ...next.notes.map((n) => n.at)]));
  await AsyncStorage.setItem(SAID, JSON.stringify(next.said));
  for (const n of next.notes) await send(n);
}

/** One plan is written at a time, and only the newest one that waits. */
let busy = false;
let again = false;
async function sync() {
  if (busy) return void (again = true);
  busy = true;
  await write().catch(() => {});
  busy = false;
  if (again) {
    again = false;
    sync();
  }
}

export const remind: Reminders = {
  can: true,
  sync,
  ask: async () => {
    try {
      const { s } = stringsNow();
      // Android only shows its question once a channel exists.
      await Notifications.setNotificationChannelAsync('play', { name: s.remind, importance: Notifications.AndroidImportance.DEFAULT });
      return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
    } catch {
      return false;
    }
  },
  sample: () => {
    sampleTill = Date.now() + 20_000;
    send({ at: Date.now() + 10_000, key: 'daily', to: 'daily', text: 0 });
  },
  onTap: (f) => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const to = r?.notification.request.content.data?.to;
      if (typeof to !== 'string') return;
      Notifications.clearLastNotificationResponse();
      f(to as Note['to']);
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  },
};
