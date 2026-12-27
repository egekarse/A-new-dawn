/** on: saving. out: Google Play Games is there, but the player is not signed in. none: nothing to save to. */
export type CloudState = 'on' | 'out' | 'none';
export type Cloud = {
  /** The last answer. */
  now: () => CloudState;
  /** Asks again, and tells whoever watches. */
  state: () => Promise<CloudState>;
  watch: (f: (s: CloudState) => void) => () => void;
  signIn: () => Promise<boolean>;
  /** Reads the copy, joins it with this device and writes the result back. True when that worked. */
  sync: () => Promise<boolean>;
  /** Deletes the copy. The progress on this device stays. */
  clear: () => Promise<boolean>;
  start: () => void;
};
