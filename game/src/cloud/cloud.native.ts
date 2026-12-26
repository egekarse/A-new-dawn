/** Saves to the player's own account: iCloud on Apple devices, Google Play Games on Android. There is no server of ours. */
import { NativeModule, requireOptionalNativeModule } from 'expo';
import { flush, getData, update } from '../store';
import { merge, noted, parse, saveOf, type Link } from './merge';
import type { Cloud } from './types';

declare class Native extends NativeModule<{ onChange: () => void }> {
  state(): Promise<'on' | 'out' | 'none'>;
  signIn(): Promise<boolean>;
  read(): Promise<string>;
  write(text: string): Promise<void>;
  clear(): Promise<void>;
}
const native = requireOptionalNativeModule<Native>('CloudSave');

const freshLink = (): Link => ({ dev: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, epoch: 0, parts: {} });

let busy: Promise<boolean> | null = null;
let listening = false;
async function run(): Promise<boolean> {
  if (!native || !getData().settings.cloud || (await native.state()) !== 'on') return false;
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
  state: async () => (native ? native.state().catch(() => 'none' as const) : 'none'),
  signIn: async () => (native ? native.signIn().catch(() => false) : false),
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
    cloud.sync();
  },
};
