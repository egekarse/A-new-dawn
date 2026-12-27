export const SOUNDS = {
  turn: require('../assets/sounds/turn.mp3'),
  lift: require('../assets/sounds/lift.mp3'),
  drop: require('../assets/sounds/drop.mp3'),
  fuse: require('../assets/sounds/fuse.mp3'),
  snip: require('../assets/sounds/snip.mp3'),
  pair1: require('../assets/sounds/pair1.mp3'),
  pair2: require('../assets/sounds/pair2.mp3'),
  pair3: require('../assets/sounds/pair3.mp3'),
  pair4: require('../assets/sounds/pair4.mp3'),
  pair5: require('../assets/sounds/pair5.mp3'),
  pair6: require('../assets/sounds/pair6.mp3'),
  pair7: require('../assets/sounds/pair7.mp3'),
  pair8: require('../assets/sounds/pair8.mp3'),
  win: require('../assets/sounds/win.mp3'),
  family: require('../assets/sounds/family.mp3'),
  over: require('../assets/sounds/over.mp3'),
  tap: require('../assets/sounds/tap.mp3'),
  fly: require('../assets/sounds/fly.mp3'),
  stamp: require('../assets/sounds/stamp.mp3'),
  star: require('../assets/sounds/star.mp3'),
  new: require('../assets/sounds/new.mp3'),
  start: require('../assets/sounds/start.mp3'),
  hint: require('../assets/sounds/hint.mp3'),
  restart: require('../assets/sounds/restart.mp3'),
  open: require('../assets/sounds/open.mp3'),
  close: require('../assets/sounds/close.mp3'),
  back: require('../assets/sounds/back.mp3'),
  on: require('../assets/sounds/on.mp3'),
  off: require('../assets/sounds/off.mp3'),
  no: require('../assets/sounds/no.mp3'),
  layer: require('../assets/sounds/layer.mp3'),
  streak: require('../assets/sounds/streak.mp3'),
  gain: require('../assets/sounds/gain.mp3'),
  chest: require('../assets/sounds/chest.mp3'),
  pack1: require('../assets/sounds/pack1.mp3'),
  pack2: require('../assets/sounds/pack2.mp3'),
  pack3: require('../assets/sounds/pack3.mp3'),
  pack4: require('../assets/sounds/pack4.mp3'),
  rise: require('../assets/sounds/rise.mp3'),
  reveal: require('../assets/sounds/reveal.mp3'),
} as const satisfies Record<string, number>;

/** The music. Where it comes from: assets/music/README.md. */
export const TUNE: number = require('../assets/music/tune.mp3');
/** The same with the wood of the letters in its first bar, for the opening and the first round. */
export const OPENING: number = require('../assets/music/opening.mp3');

export type SoundName = keyof typeof SOUNDS;
export const pairSound = (size: number) => `pair${Math.min(size, 8)}` as SoundName;
