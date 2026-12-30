/**
 * Which reminders to send and when. No UI and no phone in here. Everything is planned on the device each time the game is
 * opened or left, so whatever was planned before is replaced and a reminder never talks about something that is over.
 */
import { REWARDS } from '../shop/rules';

export type NoteKey = 'daily' | 'streak' | 'lives' | 'level' | 'best' | 'album' | 'coffee' | 'where' | 'turn' | 'scissors' | 'fingers' | 'break' | 'offer' | 'reward' | 'again' | 'chest';
export type Note = { at: number; key: NoteKey; to: 'home' | 'daily' | 'levels' | 'endless' | 'album' | 'shop'; n?: number };

export type State = {
  now: number;
  /** The player agreed to reminders, and to news of an offer. */
  remind: boolean;
  offers: boolean;
  /** Days in a row, and whether today's game is done. */
  streak: number;
  playedToday: boolean;
  /** The next reward for opening the game: in how many days it waits, and which of the seven it is. null: none yet. */
  reward: { day: number; n: number } | null;
  /** When all lives are back. null: none is missing. */
  fullAt: number | null;
  /** The next level to play, null after the last one. */
  level: number | null;
  best: number;
  /** Shapes still missing in the album. */
  missing: number;
  /** When the Ultimate pack goes off sale. null: it is not on sale. */
  offerEnd: number | null;
  /** When reminders of the last days have come. The plan is made anew each time, so it has to be told. */
  sent: readonly number[];
};

const HOUR = 3_600_000;
/** Nothing comes sooner than this after the game was last open. */
const REST = 2 * HOUR;
/** Two reminders are at least this far apart. A phone that sleeps delivers late, and close ones would then come together. */
const APART = 3 * HOUR;
/** Someone who stays away longer than this has said no in their own way. */
export const DAYS = 14;
/** One in the first span and one in the second, at a time drawn anew for every day. Local hours, never at night. */
const SPANS = [
  [10, 14],
  [17, 21.5],
] as const;

/** The reward of a day the player has not been here yet. It takes the place of another reminder, so there are still two a day. */
function rewardOn(r: State['reward'], day: number): Omit<Note, 'at'> | null {
  if (!r || day < r.day) return null;
  if (day === r.day) return { key: REWARDS[r.n - 1]!.chest ? 'chest' : 'reward', to: 'home' };
  // From then on a friendly call to come back, and only every third day, because it stays the same.
  return (day - r.day - 1) % 3 ? null : { key: 'again', to: 'home' };
}

const at = (now: number, day: number, hour: number) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, Math.floor(hour), Math.round((hour % 1) * 60)).getTime();
};

/** Once for each offer: about three hours before the end, or the evening before when that would be at night. */
function offerAt(s: State): number | null {
  if (!s.offers || s.offerEnd === null) return null;
  let when = s.offerEnd - 3 * HOUR;
  const d = new Date(when);
  const hour = d.getHours() + d.getMinutes() / 60;
  if (hour < 10) when = at(when, -1, 20);
  else if (hour > 21.5) when = at(when, 0, 21);
  return when > s.now + REST && s.sent.every((q) => when - q >= APART) ? when : null;
}

/** A free time in a span of a day. null: it has had its reminder, the player was just here, or the offer is too close and takes its place. */
function timeIn(s: State, day: number, [from, to]: readonly [number, number], offer: number | null, rand: () => number): number | null {
  const open = at(s.now, day, from);
  const end = at(s.now, day, to);
  if (s.sent.some((q) => q >= open && q <= end)) return null;
  let a = Math.max(open, s.now + REST, ...s.sent.map((q) => q + APART));
  let b = end;
  if (offer !== null && offer - APART < b && offer + APART > a) {
    // Before the offer or after it, wherever there is more room.
    if (offer - APART - a >= b - offer - APART) b = offer - APART;
    else a = offer + APART;
  }
  return b < a ? null : a + rand() * (b - a);
}

export function plan(s: State, rand: () => number = Math.random): Note[] {
  const out: Note[] = [];
  const offer = offerAt(s);
  if (s.remind) {
    const pool: Omit<Note, 'at'>[] = [
      { key: 'coffee', to: 'home' },
      { key: 'where', to: 'home' },
      { key: 'turn', to: 'home' },
      { key: 'scissors', to: 'endless' },
      { key: 'fingers', to: 'home' },
      { key: 'break', to: 'levels' },
      // Twice as often as the others.
      { key: 'daily', to: 'daily' },
      { key: 'daily', to: 'daily' },
    ];
    if (s.level !== null) pool.push({ key: 'level', to: 'levels', n: s.level });
    if (s.best) pool.push({ key: 'best', to: 'endless', n: s.best });
    if (s.missing) pool.push({ key: 'album', to: 'album', n: s.missing });
    let bag: typeof pool = [];
    let last = '';
    /** Everything comes up once before anything comes back, and never twice in a row. */
    const draw = () => {
      if (bag.every((n) => n.key === last)) bag.push(...pool);
      let i = Math.floor(rand() * bag.length);
      while (bag[i]!.key === last) i = (i + 1) % bag.length;
      const [n] = bag.splice(i, 1);
      last = n!.key;
      return n!;
    };
    let livesTold = s.fullAt === null;
    for (let day = 0; day < DAYS; day++) {
      let reward = rewardOn(s.reward, day);
      const times = SPANS.map((span) => timeIn(s, day, span, offer, rand)).filter((t) => t !== null);
      times.forEach((when, i) => {
        // The days in a row can only be saved on the first day that is still open.
        if (i === times.length - 1 && s.streak > 1 && day === (s.playedToday ? 1 : 0)) out.push({ at: when, key: 'streak', to: 'daily', n: s.streak });
        else if (reward) {
          out.push({ at: when, ...reward });
          last = reward.key;
          reward = null;
        } else if (!livesTold && s.level !== null && when > s.fullAt!) {
          livesTold = true;
          out.push({ at: when, key: 'lives', to: 'levels', n: s.level });
        } else out.push({ at: when, ...draw() });
      });
    }
  }
  if (offer !== null) out.push({ at: offer, key: 'offer', to: 'shop' });
  return out.sort((a, b) => a.at - b.at);
}

/** Asked for the first time once someone clearly likes the game, a second time a week later, and never again. */
const ASK_LEVELS = 8;
export const mayAsk = (a: { asks: number; askedAt: number }, solved: number, now: number) => solved >= ASK_LEVELS && a.asks < 2 && (!a.asks || now - a.askedAt >= 7 * 24 * HOUR);
