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
} as const satisfies Record<string, number>;

/** The music. Where it comes from: assets/music/README.md. */
export const TUNE: number = require('../assets/music/tune.mp3');

export type SoundName = keyof typeof SOUNDS;
export const pairSound = (size: number) => `pair${Math.min(size, 8)}` as SoundName;
