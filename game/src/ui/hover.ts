/** The preview of the piece in the air. It changes with every cell the finger passes, so only what shows it is drawn again, never the whole screen. */
import { useEffect, useRef, useState } from 'react';
import type { Preview } from '../engine/game';

export type Hover = { now: Preview | null; set: (next: Preview | null) => void; on: (f: () => void) => () => void };

export function newHover(): Hover {
  const all = new Set<() => void>();
  const hover: Hover = {
    now: null,
    set(next) {
      if (next === hover.now) return;
      hover.now = next;
      all.forEach((f) => f());
    },
    on(f) {
      all.add(f);
      return () => void all.delete(f);
    },
  };
  return hover;
}

/**
 * What `pick` finds in the preview. Only a different answer draws the caller again, so pick as little as is needed.
 * On purpose not useSyncExternalStore: that draws ahead of the state set next to it, and the preview would be gone a moment before the piece is there.
 */
export function useHover<T>(hover: Hover, pick: (p: Preview | null) => T): T {
  const how = useRef(pick);
  how.current = pick;
  const [, set] = useState<{ v: T }>(() => ({ v: pick(hover.now) }));
  useEffect(() => {
    const look = () => {
      const v = how.current(hover.now);
      set((old) => (Object.is(old.v, v) ? old : { v }));
    };
    look();
    return hover.on(look);
  }, [hover]);
  return pick(hover.now);
}
