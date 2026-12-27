/** The music: one piece that goes round and round, softly and behind everything else. It makes way for whatever the player listens to. */
import { NativeModule, requireOptionalNativeModule } from 'expo';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import { TUNE } from './soundFiles';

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

const now = { wanted: false, ad: false, away: false, /** A browser plays nothing before the first touch. */ touched: Platform.OS !== 'web' };
let player: AudioPlayer | null = null;
let on = false;
let level = 0;
let fading: ReturnType<typeof setInterval> | undefined;
let looking: ReturnType<typeof setTimeout> | undefined;

function fade(p: AudioPlayer, to: number, ms: number, then = () => {}) {
  clearInterval(fading);
  const [from, begun] = [level, Date.now()];
  const step = () => {
    const k = ms ? Math.min(1, (Date.now() - begun) / ms) : 1;
    p.volume = level = from + (to - from) * k;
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
  if (free && quiet && (focus?.take() ?? true)) return start();
  if (tries > 0) looking = setTimeout(look, 1000, tries - 1, free);
}

function start() {
  on = true;
  if (!player) {
    // On iPhone the sound session would close after every sound of the game, and the phone would no longer say when others stop.
    player = createAudioPlayer(TUNE, { updateInterval: 60_000, keepAudioSessionActive: true });
    player.loop = true;
    level = 0;
  }
  player.volume = level;
  player.play();
  fade(player, LOUD, COME);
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
  /** Nobody else is making a sound. */
  alone,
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
