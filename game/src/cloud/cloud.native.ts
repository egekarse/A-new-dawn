/** Saves to the player's own account: iCloud on Apple devices, Google Play Games on Android. There is no server of ours. */
import { NativeModule, requireOptionalNativeModule } from 'expo';
import { flush, getData, update } from '../store';
import { merge, noted, parse, saveOf, type Link } from './merge';
import type { Cloud, CloudState } from './types';

declare class Native extends NativeModule<{ onChange: () => void }> {
  state(): Promise<'on' | 'out' | 'none'>;
  signIn(): Promise<boolean>;
  /** Android only. */
  player?(): Promise<string>;
  picture?(): Promise<string | null>;
  read(): Promise<string>;
  write(text: string): Promise<void>;
  clear(): Promise<void>;
}
const native = requireOptionalNativeModule<Native>('CloudSave');

const freshLink = (): Link => ({ dev: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, epoch: 0, parts: {} });

let known: CloudState = 'none';
const watchers = new Set<(s: CloudState) => void>();
async function look(): Promise<CloudState> {
  const s = native ? await native.state().catch(() => 'none' as const) : 'none';
  if (s !== known) {
    known = s;
    watchers.forEach((f) => f(s));
  }
  return s;
}

/** Google signs the player in by itself while the game starts, and says nothing when that is done. So it is asked again a few times. */
const AGAIN = [1500, 3000, 6000, 12_000, 25_000];
async function signedIn(i = 0) {
  if ((await look()) === 'on') return void cloud.sync();
  if (i < AGAIN.length) setTimeout(() => void signedIn(i + 1), AGAIN[i]);
}

let busy: Promise<boolean> | null = null;
let listening = false;
async function run(): Promise<boolean> {
  if (!native || !getData().settings.cloud || (await look()) !== 'on') return false;
  // A failed read ends here, so that a copy is never replaced unseen.
  const raw = await native.read();
  const far = raw ? parse(raw) : null;
  if (raw && !far) return false;
  update((d) => {
    const link = noted(d.link ?? freshLink(), d.wallet);
    if (!far) return { link };
    const m = merge(d, link, far, Date.now());
    return { ...m.data, link: m.link };
  });
  const d = getData();
  const text = JSON.stringify(saveOf(d, d.link!));
  if (text !== raw) await native.write(text);
  flush();
  return true;
}

export const cloud: Cloud = {
  now: () => known,
  state: look,
  watch: (f) => {
    watchers.add(f);
    return () => void watchers.delete(f);
  },
  signIn: async () => (native ? native.signIn().catch(() => false) : false),
  player: async (f) => {
    const name = await native?.player?.().catch(() => '');
    if (!name) return;
    f({ name, picture: null });
    const picture = await native?.picture?.().catch(() => null);
    if (picture) f({ name, picture });
  },
  sync: () => (busy ??= run().catch(() => false).finally(() => (busy = null))),
  clear: async () => {
    if (!native) return false;
    await busy;
    return native.clear().then(
      () => true,
      () => false,
    );
  },
  start: () => {
    // Another device of the same account has written something.
    if (!listening) native?.addListener('onChange', () => cloud.sync());
    listening = true;
    void signedIn();
  },
};
