/** The music: one piece that begins with the opening and goes round and round, softly and behind everything else. It makes way for whatever the player listens to. */
import { NativeModule, requireOptionalNativeModule } from 'expo';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import { ruled } from './sound';
import { OPENING, TUNE } from './soundFiles';

declare class Focus extends NativeModule<{ onChange: (e: { others: boolean }) => void }> {
  /** Nobody else is making a sound. */
  free(): boolean;
  /** Tells the phone that music starts here, so that it says when somebody else's does. False when the phone refuses. */
  take(): boolean;
  give(): void;
}
/** Missing in the browser. */
const focus = requireOptionalNativeModule<Focus>('AudioFocus');

/** Its loudest moments stay 7 dB below a match. */
const LOUD = 0.45;
const COME = 1500;
const GO = 300;
/** With the opening it is a title: so loud, so long, and in so much time it steps back behind the game. */
const TITLE = 0.9;
const STAY = 2200;
const BACK = 2600;
/** So long the opening waits for it: until it is loaded, and then until it is heard. */
const WAIT = 300;
/** Until a change is on the screen. */
const SEEN = 25;

const now = { wanted: false, ad: false, away: false, /** A browser plays nothing before the first touch. */ touched: Platform.OS !== 'web' };
let player: AudioPlayer | null = null;
let on = false;
let level = 0;
/** The player's own choice, on top of all that. */
let gain = 1;
/** It is loaded for the opening, which has not begun yet. */
let first = false;
let fading: ReturnType<typeof setInterval> | undefined;
let looking: ReturnType<typeof setTimeout> | undefined;

function fade(p: AudioPlayer, to: number, ms: number, then = () => {}, stay = 0) {
  clearInterval(fading);
  const [from, begun] = [level, Date.now() + stay];
  const step = () => {
    const k = ms ? Math.max(0, Math.min(1, (Date.now() - begun) / ms)) : 1;
    level = from + (to - from) * k;
    p.volume = level * gain;
    if (k < 1) return;
    clearInterval(fading);
    then();
  };
  fading = setInterval(step, 40);
  step();
}

const alone = () => focus?.free() ?? true;

/** Starts once nobody else was heard twice, a second apart: the next song of a playlist may be a moment away. It tries for a
    while, because the end of an ad and, on Android, the sounds of the game count as somebody else. */
function look(tries = 12, quiet = false) {
  clearTimeout(looking);
  if (on || !now.wanted || now.ad || now.away || !now.touched) return;
  const free = alone();
  if (free && quiet && (focus?.take() ?? true)) {
    // Without the opening, no wood of its letters.
    if (first) plain();
    return fade(start(), LOUD, COME);
  }
  if (tries > 0) looking = setTimeout(look, 1000, tries - 1, free);
}

function load(piece: number) {
  // On iPhone the sound session would close after every sound of the game, and the phone would no longer say when others stop.
  const p = createAudioPlayer(piece, { updateInterval: 60_000, keepAudioSessionActive: true });
  p.loop = piece === TUNE;
  p.volume = level = 0;
  return (player = p);
}

/** The piece without the wood of the letters, for every round after the first. */
function plain() {
  first = false;
  if (!player) return;
  player.replace(TUNE);
  player.loop = true;
  player.volume = level * gain;
}

function start() {
  on = true;
  const p = player ?? load(TUNE);
  p.volume = level * gain;
  p.play();
  return p;
}

function stop(ms: number, then = () => {}) {
  clearTimeout(looking);
  on = false;
  const p = player;
  if (!p) return;
  fade(p, 0, ms, () => {
    p.pause();
    then();
  });
}

// The claim stays when others take over for a moment. Only so does the phone say when they are done.
focus?.addListener('onChange', (e) => (e.others ? on && stop(GO) : look()));

export const music = {
  /** Loads the piece with the wood of the letters in its first bar. Not over what the player listens to. */
  ready: () => {
    if (player || !now.touched || !alone()) return;
    first = true;
    const p = load(OPENING);
    p.addListener('playbackStatusUpdate', (s) => {
      if (!s.didJustFinish) return;
      plain();
      if (on) p.play();
    });
  },
  /**
   * The letters of the opening move to the first bar. Every phone takes a time of its own until something is heard, so the picture waits and
   * starts where the music is by then: `go` gets that place, in ms. Without the music it starts at once. What comes back is for whoever
   * leaves before the end.
   */
  open: (go: (from: number) => void) => {
    const p = player;
    let id: ReturnType<typeof setTimeout> | undefined;
    let due = Date.now() + WAIT;
    let begun = false;
    const watch = () => {
      const early = Date.now() < due;
      const again = () => void (id = setTimeout(watch, 12));
      if (!p || (!begun && !first)) return go(0);
      if (!begun) {
        if (early && !(ruled() && p.isLoaded)) return again();
        // Too late for the letters. Then it comes in as it does without them.
        if (!early || !(focus?.take() ?? true)) return go(0);
        begun = true;
        first = false;
        due = Date.now() + WAIT;
        level = TITLE;
        fade(start(), LOUD, BACK, undefined, STAY);
        return again();
      }
      const at = p.currentTime * 1000 || 0;
      // On a silent phone it does not play at all.
      if (early && !at && p.playing) return again();
      go(at && at + SEEN);
    };
    watch();
    return () => {
      clearTimeout(id);
      if (begun && on) fade(p!, LOUD, GO);
    };
  },
  /** 1 is as loud as it was made. */
  loud: (to: number) => {
    gain = to;
    if (player) player.volume = level * gain;
  },
  want: (yes: boolean) => {
    now.wanted = yes;
    if (yes) return look();
    focus?.give();
    stop(GO, () => {
      player?.remove();
      player = null;
    });
  },
  /** An ad has its own sound. */
  ad: (yes: boolean) => {
    now.ad = yes;
    if (!yes) return look();
    focus?.give();
    stop(GO);
  },
  /** Another app is in front, or the screen is off. Nothing fades here, because Android holds all timers there. */
  away: (yes: boolean) => {
    now.away = yes;
    if (!yes) return look();
    focus?.give();
    stop(0);
  },
  /** For every new screen. Android does not tell when the phone leaves silent mode, or when somebody who took over for good has stopped. */
  again: () => (on && !player?.playing ? player?.play() : look()),
};

if (!now.touched)
  window.addEventListener(
    'pointerdown',
    () => {
      now.touched = true;
      look();
    },
    { capture: true, once: true },
  );
