import { afterEach, expect, it, vi } from 'vitest';
const far = { answer: 'out', reads: 0, writes: 0 };
vi.mock('expo', () => ({ NativeModule: class {}, requireOptionalNativeModule: () => ({ state: async () => far.answer, signIn: async () => true, read: async () => (far.reads++, ''), write: async () => void far.writes++, clear: async () => {}, addListener: () => {} }) }));
vi.mock('../store', () => {
  let d: Record<string, unknown> = { settings: { cloud: true }, link: null, solved: [], stars: [], album: {}, best: 0, results: [], seen: [], wallet: { lives: 5, hints: 3, extra: 0, receipts: [] } };
  return { flush: () => {}, getData: () => d, update: (f: (q: typeof d) => typeof d) => (d = { ...d, ...f(d) }) };
});
afterEach(() => void vi.useRealTimers());

it('saves as soon as Google has signed the player in, also when that takes a while after the start', async () => {
  vi.useFakeTimers();
  const { cloud } = await import('./cloud.native');
  const seen: string[] = [];
  cloud.watch((s) => seen.push(s));
  cloud.start();
  await vi.advanceTimersByTimeAsync(4000);
  expect([cloud.now(), far.reads]).toEqual(['out', 0]);
  far.answer = 'on';
  await vi.advanceTimersByTimeAsync(7000);
  expect(cloud.now()).toBe('on');
  expect(seen).toEqual(['out', 'on']);
  expect([far.reads, far.writes]).toEqual([1, 1]);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(far.reads).toBe(1);
});
