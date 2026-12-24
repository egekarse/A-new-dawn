/** Runs one game on screen: rules, undo, effects, sounds and saving. The rules themselves live in engine/. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { blobsOf, fit, pieceCells, place, preview, snip, status, type Game, type Outcome, type Preview } from './engine/game';
import { feel } from './feel';
import { play } from './sound';
import { pairSound } from './soundFiles';
import { update } from './store';
import { MEET_MS, PAIR_MS, type Fx } from './ui/Board';
import type { Landing } from './ui/Tray';

const PAIR_GAP = 300;

/** The nearest spot within reach where the piece fits. */
export function snapTo(g: Game, slot: number, x: number, y: number): { at: Landing; cells: number[] } | null {
  const p = g.tray[slot];
  if (!p) return null;
  let best: { at: Landing; cells: number[] } | null = null;
  let far = 0.85;
  for (const cx of [Math.floor(x), Math.floor(x) + 1])
    for (const cy of [Math.floor(y), Math.floor(y) + 1]) {
      const d = Math.hypot(cx - x, cy - y);
      if (d >= far) continue;
      const cells = fit(g, p, cx, cy);
      if (cells) {
        best = { at: { x: cx, y: cy }, cells };
        far = d;
      }
    }
  return best;
}

export function useGame({
  start,
  undoDepth,
  label,
  onChange,
}: {
  start: Game;
  /** How many steps can be taken back. */
  undoDepth: number;
  label: (o: Outcome['pairs'][number]) => string;
  onChange?: (g: Game) => void;
}) {
  const [game, setGame] = useState(start);
  const [past, setPast] = useState<Game[]>([]);
  const [fx, setFx] = useState<Fx[]>([]);
  const [hover, setHover] = useState<Preview | null>(null);
  const [cutting, setCutting] = useState(false);
  const [newShapes, setNewShapes] = useState<string[]>([]);
  /** Set once the last animation is through. */
  const [settled, setSettled] = useState(true);
  const live = useRef(game);
  const fxId = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const change = useRef(onChange);
  change.current = onChange;

  const later = useCallback((ms: number, f: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      f();
    }, ms);
    timers.current.add(id);
  }, []);
  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const show = useCallback((g: Game) => {
    live.current = g;
    setGame(g);
    change.current?.(g);
  }, []);

  const apply = useCallback(
    (o: Outcome, fade: Fx | null) => {
      const before = live.current;
      setPast((p) => [...p, before].slice(-undoDepth));
      show(o.game);
      setHover(null);
      const add: Fx[] = fade ? [fade] : [];
      o.pairs.forEach((pair, i) => {
        const delay = i * PAIR_GAP;
        add.push({ id: ++fxId.current, kind: 'pair', pair, delay, label: label(pair) });
        later(delay + MEET_MS - 20, () => {
          play(pairSound(pair.size));
          feel.pair();
          if (pair.family) later(260, () => play('family'));
        });
      });
      if (add.length) {
        const ids = new Set(add.map((f) => f.id));
        setFx((f) => [...f, ...add]);
        later((o.pairs.length ? PAIR_MS + 400 : 260) + (o.pairs.length - 1) * PAIR_GAP, () => setFx((f) => f.filter((q) => !ids.has(q.id))));
      }
      if (o.pairs.length)
        update((d) => {
          const album = { ...d.album };
          const fresh = o.pairs.map((p) => p.key).filter((k) => !album[k]);
          for (const p of o.pairs) album[p.key] = (album[p.key] ?? 0) + 1;
          if (fresh.length) setNewShapes((n) => [...n, ...fresh]);
          return { album };
        });
      const s = status(o.game);
      if (s === 'won' || s === 'over') {
        setSettled(false);
        later((o.pairs.length ? PAIR_MS + (o.pairs.length - 1) * PAIR_GAP : 0) + 320, () => {
          setSettled(true);
          play(s === 'won' ? 'win' : 'over');
        });
      } else setSettled(true);
      if (o.game.snips === 0) setCutting(false);
    },
    [label, later, show, undoDepth],
  );

  const onGrab = useCallback(() => {
    play('lift');
    feel.tick();
    setCutting(false);
  }, []);

  const onHover = useCallback((slot: number, x: number, y: number) => {
    const s = snapTo(live.current, slot, x, y);
    setHover((h) => {
      if (!s) return null;
      if (h && h.cells.length === s.cells.length && h.cells.every((c, i) => c === s.cells[i])) return h;
      return preview(live.current, s.cells);
    });
  }, []);

  const onDrop = useCallback((slot: number, x: number, y: number): Landing | null => {
    const s = snapTo(live.current, slot, x, y);
    if (!s) setHover(null);
    return s?.at ?? null;
  }, []);

  const onLand = useCallback(
    (slot: number, at: Landing) => {
      const g = live.current;
      const p = g.tray[slot];
      const cells = p && fit(g, p, at.x, at.y);
      if (!cells) return;
      const old = blobsOf(g);
      const o = place(g, slot, cells);
      const parts = [{ cells, size: cells.length }];
      for (const b of old.values()) if (o.blob.includes(b[0]!)) parts.push({ cells: b, size: b.length });
      play(o.joined ? 'fuse' : 'drop');
      if (o.joined) feel.fuse();
      else feel.drop();
      apply(o, { id: ++fxId.current, kind: 'fade', parts });
    },
    [apply],
  );

  const onTurn = useCallback(
    (slot: number) => {
      const g = live.current;
      const p = g.tray[slot];
      if (!p) return;
      const tray = g.tray.slice();
      tray[slot] = { ...p, rot: (p.rot + 1) % 4 };
      play('turn');
      feel.tick();
      show({ ...g, tray });
    },
    [show],
  );

  const onCut = useCallback(
    (cell: number) => {
      const g = live.current;
      if (g.snips <= 0 || g.cells[cell]! <= 0) {
        feel.no();
        return;
      }
      play('snip');
      feel.fuse();
      setCutting(false);
      apply(snip(g, cell), { id: ++fxId.current, kind: 'fade', parts: [{ cells: [cell], size: blobsOf(g).get(g.cells[cell]!)!.length }] });
    },
    [apply],
  );

  const reset = useCallback(
    (g: Game) => {
      clearTimers();
      setFx([]);
      setHover(null);
      setCutting(false);
      setSettled(true);
      show(g);
    },
    [clearTimers, show],
  );

  const undo = useCallback(
    (steps = 1) => {
      if (!past.length) return;
      const i = Math.max(0, past.length - steps);
      play('turn');
      reset(past[i]!);
      setPast(past.slice(0, i));
    },
    [past, reset],
  );

  const restart = useCallback(
    (g: Game) => {
      reset(g);
      setPast([]);
      setNewShapes([]);
    },
    [reset],
  );

  const state = useMemo(() => status(game), [game]);
  return { game, past, fx, hover, cutting, setCutting, newShapes, state, settled, onGrab, onHover, onDrop, onLand, onTurn, onCut, undo, restart };
}

/** Turns the tray piece so that it matches the cells it should cover. */
export function rotFor(g: Game, slot: number, cells: readonly number[]): number {
  const p = g.tray[slot]!;
  const x = Math.min(...cells.map((c) => c % g.w));
  const y = Math.min(...cells.map((c) => Math.floor(c / g.w)));
  const goal = cells.map((c) => `${(c % g.w) - x},${Math.floor(c / g.w) - y}`).sort().join(' ');
  for (let rot = 0; rot < 4; rot++)
    if (pieceCells({ ...p, rot }).map((q) => q.join()).sort().join(' ') === goal) return rot;
  return p.rot;
}
