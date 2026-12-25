import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Brightness from 'expo-brightness';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, ScrollView, StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { clock, nameOf } from '../core/i18n';
import type { Band } from '../core/kilim';
import { COVER, LOOK_FOR, ONE_YARN, TrailRound, RACE_TO, RaceRound, Round, Run, ThreadRound, dayKey, motifsIn, neighbours, turnThread } from '../core/levels';
import { STRETCH } from '../core/save';
import { gridFor } from '../core/weave';
import { Board, Finger, Grid, Mark, OnFingers, TileArtView, tileAt, tileCentre, useScreenTouches } from '../ui/Board';
import { useBack } from '../ui/back';
import { feel } from '../ui/feel';
import { Button, IconButton, Motif, Rise, Segments, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { LIGHT_BOARD, SPEED, useBoard } from '../ui/theme';

type Phase = 'ready' | 'beats' | 'play' | 'reveal';
type Reveal = { kind: 'both'; motif: string } | { kind: 'wrong'; red: string; blue: string } | { kind: 'point'; side: 'red' | 'blue'; motif: string };
const PENALTY = 5000;
/** After this long on one round, or this many snags in it, the way to get help shows itself. */
const STUCK_MS = 60000;
const STUCK_SNAGS = 3;
/** The tile a trail has reached is gold, and the ones before it fade. */
const trailMarks = (round: TrailRound, steps: number): Record<number, Mark> =>
  Object.fromEntries(round.order.slice(0, steps + 1).map((tile, k) => [tile, k === steps ? 'good' : 'done']));
const startMarks = (round: Round) => (round.kind === 'trail' ? trailMarks(round, 0) : {});
/** Phones read touches from the whole screen, so nothing on it may catch them first. */
const onlyWeb = Platform.OS === 'web' ? 'auto' : 'none';
const noTouch = Platform.OS === 'web' && typeof window !== 'undefined' && !window.matchMedia?.('(any-pointer: coarse)').matches;

/** Text turned to face the person on the right. */
function Facing({ side, width, height, children }: { side: 'red' | 'blue'; width: number; height: number; children: React.ReactNode }) {
  if (side === 'red') return <View style={[st.centre, { width, height }]}>{children}</View>;
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[st.centre, { width: height, height: width, transform: [{ rotate: '-90deg' }] }]}>{children}</View>
    </View>
  );
}

export function Game({ run, onDone, onLeave }: { run: Run; onDone: (b: Band) => void; onLeave: () => void }) {
  const BOARD = useBoard();
  const { s, save, set, reduced } = useStore();
  const { width, height, scale } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const edge = run.rounds[at].kind === 'race' ? 108 : 60;
  // Clear of the strip where Android reads a swipe as "back".
  const left = Math.max(Platform.OS === 'android' ? 20 : 12, inset.left);
  const top = inset.top + 54;
  const area = { w: width - left - edge - inset.right, h: height - top - edge - inset.bottom };
  // Decided once a round, so that folding the phone halfway through cannot move the thread.
  const laid = useRef<{ at: number; round: Round } | null>(null);
  if (laid.current?.at !== at) {
    const r = run.rounds[at];
    const flat = r.kind === 'thread' && r.rows > r.cols && area.w / r.cols > (area.h / r.rows) * 1.35;
    laid.current = { at, round: flat ? turnThread(r) : r };
  }
  const round = laid.current!.round;
  const [phase, setPhase] = useState<Phase>('ready');
  const [seats, setSeats] = useState({ red: false, blue: false });
  const [beat, setBeat] = useState(0);
  const [paused, setPaused] = useState(false);
  const [marks, setMarks] = useState<Record<number, Mark>>(() => startMarks(run.rounds[0]));
  const [trail, setTrail] = useState<number[]>([]);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [note, setNote] = useState('');
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [snags, setSnags] = useState(0);
  const [shown, setShown] = useState(0);
  // Help: wrong tiles that have been hidden, and knots the line has run into.
  const [hidden, setHidden] = useState<number[]>([]);
  const [knots, setKnots] = useState<number[]>([]);
  const [begun, setBegun] = useState({ ms: 0, snags: 0 });
  // In Match past Easy the board closes after a few seconds, and anyone may open it again.
  const lookFor = round.kind === 'match' ? LOOK_FOR[run.tight] * 1000 : 0;
  const [shut, setShut] = useState(false);
  const fuse = useRef(new Animated.Value(1)).current;
  const burning = lookFor > 0 && phase === 'play' && !paused && !shut;
  useEffect(() => {
    if (!burning) return;
    fuse.setValue(1);
    Animated.timing(fuse, { toValue: 0, duration: lookFor, easing: Easing.linear, useNativeDriver: true }).start();
    const id = setTimeout(() => { setShut(true); setMarks({}); setNote(''); }, lookFor);
    return () => { clearTimeout(id); fuse.stopAnimation(); };
  }, [burning, lookFor, at, fuse]);
  const reopen = () => { game.lift = true; feel('tap'); setShut(false); };
  const together = save.settings.together;
  // A computer cannot be leaned over, so there the edges tilt the board.
  const tilts = save.settings.tilt || noTouch;
  const lean = useRef(new Animated.Value(0)).current;
  const [looking, setLooking] = useState<'red' | 'blue' | null>(null);
  const look = (side: 'red' | 'blue' | null) => {
    if (side) setLooking(side);
    Animated.timing(lean, { toValue: side ? 1 : 0, duration: reduced ? 0 : SPEED, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => { if (finished && !side) setLooking(null); });
  };

  const game = useRef({ spent: 0, since: 0, steps: 0, locked: false, trail: [] as number[], drawer: null as Finger['id'] | null, holder: null as Finger['id'] | null, seats: { red: false, blue: false }, lift: false, snags: 0, score: [0, 0] as [number, number] }).current;
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>()).current;
  const later = useCallback((ms: number, fn: () => void) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  }, [timers]);
  useEffect(() => () => timers.forEach(clearTimeout), [timers]);

  // The clock runs only while the board is open.
  const running = phase === 'play' && !paused;
  useEffect(() => {
    if (!running) return;
    game.since = Date.now();
    const id = setInterval(() => setShown(game.spent + Date.now() - game.since), 250);
    return () => { clearInterval(id); game.spent += Date.now() - game.since; };
  }, [running, game]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state !== 'active') setPaused(true); });
    return () => sub.remove();
  }, []);

  // Keep the screen on. Browsers may refuse, and that is fine.
  useEffect(() => {
    const on = activateKeepAwakeAsync('game').then(() => true, () => false);
    return () => { on.then((ok) => { if (ok) deactivateKeepAwake('game').catch(() => {}); }); };
  }, []);

  // Low angles eat light, so turn the screen up while playing and put it back afterwards.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let was: number | null = null;
    let live = true;
    const up = () => {
      // Android puts the phone's own setting back, so there is no need to read it, and reading can fail.
      if (Platform.OS === 'android') { was = 1; Brightness.setBrightnessAsync(1).catch(() => {}); return; }
      Brightness.getBrightnessAsync().then((b) => {
        if (!live || was !== null) return undefined;
        was = b;
        return Brightness.setBrightnessAsync(1);
      }).catch(() => {});
    };
    const back = () => {
      if (was === null) return;
      if (Platform.OS === 'android') Brightness.restoreSystemBrightnessAsync().catch(() => {});
      else Brightness.setBrightnessAsync(was).catch(() => {});
      was = null;
    };
    up();
    // On iPhones the change is for the whole phone, so undo it whenever the app is put away.
    const sub = AppState.addEventListener('change', (state) => (state === 'active' ? up() : back()));
    return () => { live = false; sub.remove(); back(); };
  }, []);

  const sit = (side: 'red' | 'blue') => {
    if (phase !== 'ready' || game.seats[side]) return;
    feel('tap');
    const next = { ...game.seats, [side]: true };
    game.seats = next;
    setSeats(next);
    if (!next.red || !next.blue) return;
    setPhase('beats');
    [0, 1, 2].forEach((i) => later(350 + i * 550, () => { feel('beat'); setBeat(i + 1); }));
    later(350 + 3 * 550, () => setPhase('play'));
  };

  const open = useCallback((i: number) => {
    game.steps = 0;
    game.trail = [];
    game.drawer = null;
    // Fingers still down from the last answer do not count here.
    game.lift = true;
    game.locked = false;
    setShut(false); setMarks(startMarks(run.rounds[i])); setTrail([]); setReveal(null); setNote('');
    setHidden([]); setKnots([]); setBegun({ ms: game.spent, snags: game.snags });
    setAt(i);
    // The edges turn into ready buttons here, so an edge still held would never be let go.
    if (run.mode === 'daily') { game.holder = null; lean.stopAnimation(); lean.setValue(0); setLooking(null); game.seats = { red: false, blue: false }; setSeats({ red: false, blue: false }); setBeat(0); setPhase('ready'); }
    else setPhase('play');
  }, [game, run, lean]);

  const finishRound = (wait: number) => {
    game.locked = true;
    setPhase('reveal');
    const raceOver = run.mode === 'race' && Math.max(...game.score) >= RACE_TO;
    later(wait, () => {
      if (at + 1 < run.rounds.length && !raceOver) { open(at + 1); return; }
      feel('finish');
      onDone({
        id: `${Date.now()}-${run.seed}`, mode: run.mode, tight: run.tight, day: run.day ?? dayKey(new Date()),
        ms: Math.round(game.spent + game.snags * PENALTY), snags: game.snags, seed: run.seed,
        motifs: motifsIn({ ...run, rounds: run.rounds.slice(0, at + 1) }),
        ...(run.mode === 'race' ? { score: game.score } : {}),
      });
    });
  };

  const snag = () => { feel('snag'); game.snags += 1; setSnags(game.snags); };

  const choose = (i: number) => {
    if (round.kind !== 'match' || hidden.includes(i)) return;
    const t = round.tiles[i];
    game.locked = true;
    if (i === round.answer) {
      feel('good');
      setMarks({ [i]: 'good' });
      setReveal({ kind: 'both', motif: t.red });
      finishRound(1500);
    } else {
      snag();
      setMarks({ [i]: 'bad' });
      game.lift = true;
      setReveal({ kind: 'wrong', red: t.red, blue: t.blue });
      setPhase('reveal');
      later(1900, () => { setReveal(null); setMarks({}); game.locked = false; setPhase('play'); });
    }
  };

  const onFingers: OnFingers = (now, kind, mouse, changed) => {
    // After a wrong pair, fingers still resting on the tile must not count again.
    if (shut) return;
    if (kind === 'down') game.lift = false;
    if (phase !== 'play' || paused || game.locked || looking) return;
    const tapped = kind === 'down' ? changed.map((f) => tileAt(grid, f.x, f.y)).filter((i) => i >= 0) : [];

    if (round.kind === 'match') {
      if (!together || mouse) { if (tapped.length) choose(tapped[0]); return; }
      if (game.lift) return;
      const on = now.map((f) => tileAt(grid, f.x, f.y)).filter((i) => i >= 0);
      const both = on.find((i, k) => on.indexOf(i) !== k);
      if (both !== undefined) { setNote(''); choose(both); return; }
      setMarks((m) => (Object.keys(m).join() === [...on].sort((a, b) => a - b).join() ? m : Object.fromEntries(on.map((i) => [i, 'touch' as Mark]))));
      setNote(on.length === 1 ? s.waitOther : on.length > 1 ? s.differ : '');
      return;
    }

    if (round.kind === 'trail') {
      for (const tile of tapped) trailTap(round, tile);
      return;
    }
    if (round.kind === 'race') { if (tapped.length) raceTap(round, tapped[0]); return; }

    // Thread: drag, or tap one tile at a time. Only the finger that is drawing counts, so others may point.
    if (kind === 'up') { if (!now.some((f) => f.id === game.drawer)) game.drawer = null; return; }
    if (kind === 'down') {
      for (const f of changed) if (step(round, tileAt(grid, f.x, f.y))) game.drawer = f.id;
      return;
    }
    const pen = now.find((f) => f.id === game.drawer);
    if (pen) step(round, tileAt(grid, pen.x, pen.y));
  };

  const trailTap = (round: TrailRound, tile: number) => {
      if (game.locked || hidden.includes(tile) || round.order.slice(0, game.steps + 1).includes(tile)) return;
      if (round.order[game.steps + 1] === tile) {
        game.steps += 1;
        const over = game.steps === round.order.length - 1;
        feel(over ? 'good' : 'step');
        setMarks(trailMarks(round, game.steps));
        setHidden([]);
        if (over) finishRound(750);
      } else {
        snag();
        setMarks((m) => ({ ...m, [tile]: 'bad' }));
        game.locked = true;
        later(450, () => { game.locked = false; setMarks((m) => { const n = { ...m }; delete n[tile]; return n; }); });
      }
  };

  const raceTap = (round: RaceRound, tile: number) => {
      if (hidden.includes(tile)) return;
      const side = tile === round.redAt ? 'red' : tile === round.blueAt ? 'blue' : null;
      if (!side) {
        feel('snag');
        game.locked = true;
        setMarks({ [tile]: 'bad' });
        setNote(s.nobody);
        later(1000, () => { game.locked = false; setMarks({}); setNote(''); });
        return;
      }
      game.score = side === 'red' ? [game.score[0] + 1, game.score[1]] : [game.score[0], game.score[1] + 1];
      setScore(game.score);
      feel('good');
      setMarks({ [tile]: 'good' });
      setReveal({ kind: 'point', side, motif: side === 'red' ? round.redTarget : round.blueTarget });
      finishRound(1400);
  };

  /** Take the line to a tile. True if it went there, or was there already. */
  const step = (round: ThreadRound, tile: number): boolean => {
    if (tile < 0 || game.locked) return false;
    const path = game.trail;
    const start = round.path[0];
    const goal = round.cols - 1;
    if (!path.length) {
      if (tile !== start) return false;
      game.trail = [start];
    } else if (tile === path[path.length - 1]) return true;
    else if (tile === path[path.length - 2]) game.trail = path.slice(0, -1);
    else if (path.includes(tile) || knots.includes(tile) || !neighbours(path[path.length - 1], round.cols, round.rows).includes(tile)) return false;
    else {
      const t = round.tiles[tile];
      if (t.red === 'knot' || t.blue === 'knot') {
        snag();
        game.locked = true;
        setTrail([...path, tile]);
        setMarks({ [tile]: 'bad' });
        setNote(s.startAgain);
        later(900, () => { game.trail = []; game.locked = false; setTrail([]); setMarks({}); setNote(''); setKnots((k) => [...k, tile]); });
        game.drawer = null;
        return false;
      }
      game.trail = [...path, tile];
    }
    feel('step');
    setTrail(game.trail);
    if (tile === goal) { feel('good'); finishRound(900); }
    return true;
  };

  const canHelp = round.kind === 'thread' ? game.trail.length < Math.ceil(round.path.length / 2) : !hidden.length;
  /** Hides part of the wrong tiles, or draws half of the way. It costs as much as a snag, but not in a race. */
  const help = () => {
    if (round.kind === 'thread') {
      game.trail = round.path.slice(0, Math.ceil(round.path.length / 2));
      setTrail(game.trail);
    } else {
      const keep = round.kind === 'match' ? [round.answer] : round.kind === 'race' ? [round.redAt, round.blueAt] : round.order.slice(0, game.steps + 2);
      const wrong = round.tiles.map((_, i) => i).filter((i) => !keep.includes(i));
      // From a shuffled list that stays the same, so that asking twice tells nothing more.
      const order = wrong.map((i) => [(i * 7919 + run.seed) % 101, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
      setHidden(order.slice(0, Math.max(1, Math.floor(wrong.length * 0.6))));
    }
    if (run.mode !== 'race') { game.snags += 1; setSnags(game.snags); }
    feel('step');
    setPaused(false);
  };
  const stuck = phase === 'play' && canHelp && (shown - begun.ms > STUCK_MS || snags - begun.snags >= STUCK_SNAGS);
  const allMarks = useMemo<Record<number, Mark>>(() => ({
    ...Object.fromEntries(hidden.map((i) => [i, 'done' as Mark])), ...Object.fromEntries(knots.map((i) => [i, 'knot' as Mark])), ...marks,
  }), [hidden, knots, marks]);

  // Space around the board: red's edge below, blue's edge on the right.
  const arrows = round.kind === 'thread' ? 26 : 0;
  const grid: Grid = useMemo(() => {
    const h = area.h - arrows * 2;
    const g = round.kind === 'thread' ? { cols: round.cols, rows: round.rows } : gridFor(round.tiles.length, area.w, h);
    return { ...g, w: area.w, h, gap: 6 };
  }, [round, area.w, area.h, arrows]);
  const kind = round.kind;
  const weave = useMemo(() => ({ stretch: STRETCH[save.settings.lean], cover: COVER[run.tight], oneYarn: ONE_YARN[run.tight] }), [save.settings.lean, run.tight]);

  const setup = phase === 'ready' || phase === 'beats';
  const extra = [tilts && s.holdEdge, ONE_YARN[run.tight] && s.oneYarn, lookFor > 0 && s.looks(lookFor / 1000)].filter(Boolean).join(' ');
  const leaves = paused || (setup && at === 0);
  useBack(() => { if (leaves) onLeave(); else setPaused(true); });
  useEffect(() => { if (paused && kind === 'match') { setMarks({}); setNote(''); } }, [paused, kind]);
  const edgeAt = (f: Finger): 'red' | 'blue' | null =>
    f.y > top + area.h && f.x < left + area.w ? 'red' : f.x > left + area.w && f.y > top && f.y < top + area.h ? 'blue' : null;
  // On phones every touch is read here, because a view that goes away takes its finger with it.
  const touches = useScreenTouches((now, kind, mouse, changed) => {
    if (kind === 'down' && !setup && !paused && now.length > 1 && changed.some((f) => f.x < left + 48 && f.y < top)) { setPaused(true); return; }
    if (tilts && !setup) {
      const holder = kind === 'down' && !paused && !shut ? changed.find(edgeAt) : undefined;
      if (holder && game.holder === null) { game.holder = holder.id; look(edgeAt(holder)); return; }
      if (game.holder !== null && !now.some((f) => f.id === game.holder)) { game.holder = null; look(null); }
    }
    if (phase === 'ready' && !paused && kind === 'down') {
      // Both players may tap their edges at the same moment.
      for (const f of changed) {
        const side = edgeAt(f);
        if (side) sit(side);
      }
      return;
    }
    if (shut && phase === 'play' && !paused) {
      if (kind === 'down' && changed.some((f) => f.y > top)) reopen();
      return;
    }
    const onBoard = (f: Finger) => ({ ...f, x: f.x - left, y: f.y - top - arrows });
    onFingers(now.map(onBoard), kind, mouse, changed.map(onBoard));
  });
  const other = round.kind === 'trail' && round.teller === 'red' ? 'blue' : 'red';
  const rule = round.kind === 'trail' ? s.trailRule(s[round.teller], s[other]) : kind === 'match' && !together ? s.modes.match.ruleOne! : s.modes[kind].rule;

  const strip = (side: 'red' | 'blue') => {
    const colour = side === 'red' ? BOARD.red : BOARD.blue;
    const w = side === 'red' ? area.w : edge;
    const h = side === 'red' ? edge : area.h;
    const place = side === 'red'
      ? { left, top: top + area.h, width: w, height: edge + inset.bottom }
      : { left: left + area.w, top, width: edge + inset.right, height: h };
    const on = seats[side];
    if (setup) {
      return (
        <Pressable key={side} testID={`seat-${side}`} accessibilityRole="button" accessibilityLabel={on ? `${s[side]}: ${s.ready}` : s.sit(s[side])} onPress={() => sit(side)} pointerEvents={onlyWeb}
          style={[st.abs, place, { padding: 6 }]}>
          <View style={{ flex: 1, borderRadius: 4, backgroundColor: on ? colour : 'transparent', borderWidth: 2.5, borderColor: colour, overflow: 'hidden' }}>
            <Facing side={side} width={w - 17} height={h - 17}>
              <Txt kind="label" color={on ? BOARD.bg : BOARD.text} numberOfLines={1} adjustsFontSizeToFit>{on ? s.ready : s.sit(s[side])}</Txt>
            </Facing>
          </View>
        </Pressable>
      );
    }
    if (round.kind === 'race') {
      const target = side === 'red' ? round.redTarget : round.blueTarget;
      const pts = score[side === 'red' ? 0 : 1];
      const tw = side === 'red' ? 62 : edge - 18;
      const th = side === 'red' ? edge - 18 : 62;
      const pips = (
        <Facing side={side} width={side === 'red' ? 116 : edge - 18} height={side === 'red' ? edge - 18 : 116}>
          <View style={{ gap: 9 }}>
            <Txt kind="label" color={BOARD.text} numberOfLines={1}>{s.findThis}</Txt>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {Array.from({ length: RACE_TO }, (_, i) => <View key={i} style={{ width: 14, height: 14, borderWidth: 2, borderColor: colour, backgroundColor: i < pts ? colour : 'transparent' }} />)}
            </View>
          </View>
        </Facing>
      );
      return (
        <Edge key={side} on={tilts} label={`${s[side]}. ${s.hold}`} onLook={(v) => look(v ? side : null)} style={[st.abs, st.centre, place, side === 'red' ? { paddingBottom: inset.bottom, flexDirection: 'row' } : { paddingRight: inset.right, flexDirection: 'column-reverse' }, { gap: 14 }]}>
          <View key={at} style={{ borderWidth: 2, borderColor: colour, borderRadius: 3 }}><TileArtView tile={side === 'red' ? { red: target, blue: null } : { red: null, blue: target }} w={tw} h={th} stretch={weave.stretch} oneYarn={weave.oneYarn} cover={0.1} pad={2} /></View>
          {pips}
        </Edge>
      );
    }
    // On a trail each edge says what that player does this round.
    const job = round.kind === 'trail' ? (side === round.teller ? s.tell : s.find) : '';
    return (
      <Edge key={side} on={tilts} label={[s[side], job, tilts && s.hold].filter(Boolean).join('. ')} onLook={(v) => look(v ? side : null)} style={[st.abs, place]}>
        <Facing side={side} width={w} height={h}>
          {!!note && <View style={[StyleSheet.absoluteFill, { margin: 6, borderRadius: 4, backgroundColor: colour }]} />}
          {!note && <View style={{ width: 11, height: 11, backgroundColor: colour, marginRight: 9 }} />}
          <Txt kind={note ? 'label' : 'small'} accessibilityLiveRegion="polite" color={note ? BOARD.bg : job ? BOARD.text : BOARD.soft} numberOfLines={1} adjustsFontSizeToFit>{note || job || (tilts ? s.hold : s[side])}</Txt>
        </Facing>
      </Edge>
    );
  };

  return (
    <View key={scale} style={{ flex: 1, backgroundColor: BOARD.bg }} {...touches}>
      <View style={[st.abs, st.top, { top: inset.top, left: Math.max(4, inset.left), right: Math.max(12, inset.right) }]}>
        <IconButton name={setup ? 'close' : 'pause'} label={setup ? s.close : s.paused} color={BOARD.text} onPress={() => (setup && at === 0 ? onLeave() : setPaused(true))} />
        <View style={{ flex: 1, flexDirection: 'row', gap: 5, alignItems: 'center' }} accessible accessibilityRole="progressbar" accessibilityLabel={s.round(at + 1, run.rounds.length)}>
          {run.mode !== 'race' && run.rounds.map((_, i) => <View key={i} style={{ flex: 1, maxWidth: 34, height: 6, backgroundColor: i < at ? BOARD.gold : i === at ? BOARD.both : BOARD.line }} />)}
        </View>
        {stuck && (
          <Pressable testID="stuck" accessibilityRole="button" onPress={() => { feel('tap'); setPaused(true); }} style={[st.centre, { minHeight: 48, paddingHorizontal: 12 }]}>
            <Txt kind="label" color={BOARD.gold} style={{ textDecorationLine: 'underline' }}>{s.stuck}</Txt>
          </Pressable>
        )}
        {run.mode !== 'race' && (
          <Txt kind="label" color={snags ? BOARD.gold : BOARD.text} style={{ marginLeft: 12, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' }}>{clock(shown + snags * PENALTY)}</Txt>
        )}
      </View>

      {setup ? (
        <View key={`rule-${at}`} pointerEvents="none" style={[st.abs, st.centre, { left, top, width: area.w, height: area.h, flexDirection: area.h >= area.w ? 'column' : 'row-reverse' }]}>
          {phase === 'ready' ? (
            // The rule faces each player, so nobody has to read it sideways.
            (['blue', 'red'] as const).map((side) => {
              const across = area.h >= area.w;
              const bw = across ? area.w : area.w / 2;
              const bh = across ? area.h / 2 : area.h;
              const small = Math.min(bw, bh) < 270 || Math.max(bw, bh) < 300;
              return (
                <Facing key={side} side={side} width={bw} height={bh}>
                  <Rise style={{ alignItems: 'center', gap: small ? 4 : 10, width: Math.min(400, (side === 'red' ? bw : bh) - 16) }}>
                    <Txt maxFontSizeMultiplier={small ? 1 : 1.2} kind={small ? 'head' : 'title'} color={BOARD.text} accessibilityRole="header" style={{ textAlign: 'center' }}>{s.modes[kind].name}</Txt>
                    <Txt maxFontSizeMultiplier={small ? 1 : 1.2} kind={small ? 'small' : 'body'} color={BOARD.text} style={{ textAlign: 'center' }}>{rule}</Txt>
                    {!!extra && <Txt maxFontSizeMultiplier={small ? 1 : 1.2} kind={small ? 'small' : 'body'} color={BOARD.gold} style={{ textAlign: 'center' }}>{extra}</Txt>}
                  </Rise>
                </Facing>
              );
            })
          ) : (
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {[1, 2, 3].map((i) => <Motif key={i} id="goz" size={44} color={beat >= i ? BOARD.gold : BOARD.line} />)}
            </View>
          )}
        </View>
      ) : (
        <Animated.View pointerEvents={onlyWeb} style={[st.abs, { left, top: top + arrows }, looking && { transform: [
          { perspective: 2200 },
          { scale: lean.interpolate({ inputRange: [0, 1], outputRange: [1, looking === 'blue' ? Math.min(1.5, (width * 0.76) / grid.h) : 0.88] }) },
          { rotateX: lean.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(Math.acos(1 / weave.stretch) * 180) / Math.PI}deg`] }) },
          ...(looking === 'blue' ? [{ rotateZ: '90deg' }] : []),
        ] }]}>
          {!paused && !shut && <Board key={at} label={s.modes[kind].name} tiles={round.tiles} grid={grid} weave={weave} marks={allMarks} trail={trail} reduced={reduced} onFingers={onFingers} />}
          {!paused && round.kind === 'thread' && [round.path[0], round.cols - 1].map((i, k) => (
            <View key={i} pointerEvents="none" style={[st.abs, { left: tileCentre(grid, i).x - 12, top: k ? -arrows : grid.h + 4 }]}>
              <Svg width={24} height={22} viewBox="0 0 24 22"><Path d={k ? 'M5 0h3v2h11v3h-3v3h3v3H8v11H5z' : 'M8 3h8v3h3v8h-3v3H8v-3H5V6h3z'} fill={BOARD.gold} /></Svg>
            </View>
          ))}
        </Animated.View>
      )}

      {strip('red')}
      {strip('blue')}

      {lookFor > 0 && phase === 'play' && !paused && !shut && (
        <Animated.View pointerEvents="none" style={[st.abs, { left, top: top - 7, width: area.w, height: 4, backgroundColor: BOARD.gold, transformOrigin: 'left', transform: [{ scaleX: fuse }] }]} />
      )}
      {shut && !paused && (
        <Pressable testID="reopen" accessibilityRole="button" accessibilityLabel={s.lookAgain} onPress={reopen} pointerEvents={onlyWeb}
          style={[st.abs, { left, top, right: 0, bottom: 0, backgroundColor: BOARD.bg }]}>
          <View style={[st.centre, { width: area.w, height: area.h, flexDirection: 'column', gap: 26 }]}>
            <Facing side="blue" width={44} height={Math.min(320, area.h * 0.42)}><Txt kind="label" color={BOARD.text}>{s.lookAgain}</Txt></Facing>
            <Motif id="goz" size={72} color={BOARD.gold} />
            <Txt kind="label" color={BOARD.text}>{s.lookAgain}</Txt>
          </View>
        </Pressable>
      )}

      {reveal && <RevealCard key={at} reveal={reveal} box={{ left, top, width: area.w, height: area.h }} />}

      {paused && (
        <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: BOARD.bg }]}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingTop: inset.top + 20, paddingBottom: inset.bottom + 20 }}>
          <Rise style={{ width: '100%', maxWidth: 340, gap: 12 }}>
            <Txt kind="title" color={BOARD.text} style={{ textAlign: 'center', marginBottom: 8 }}>{s.paused}</Txt>
            <Button label={s.resume} icon="go" onPress={() => setPaused(false)} />
            {phase === 'play' && canHelp && (
              <Pressable testID="help" accessibilityRole="button" onPress={help} style={({ pressed }) => [st.centre, st.help, { borderColor: BOARD.soft, opacity: pressed ? 0.7 : 1 }]}>
                <Txt kind="label" color={BOARD.text} style={{ textAlign: 'center' }}>{round.kind === 'thread' ? s.drawHalf : s.hideSome}</Txt>
                {run.mode !== 'race' && <Txt kind="small" color={BOARD.soft}>{s.cost}</Txt>}
              </Pressable>
            )}
            <View style={{ gap: 8, marginTop: 14 }}>
              <Txt kind="label" color={BOARD.text}>{s.hardToRead}</Txt>
              <Txt kind="small" color={BOARD.soft}>{s.lightTip}</Txt>
              <Segments label={s.set.board} value={BOARD === LIGHT_BOARD ? 'light' : 'dark'} onChange={(board) => set({ board })} options={(['light', 'dark'] as const).map((x) => ({ value: x, label: s.boardIs[x] }))} />
              <Txt kind="small" color={BOARD.soft} style={{ marginTop: 4 }}>{s.set.lean}</Txt>
              <Segments label={s.set.lean} value={save.settings.lean} onChange={(v) => set({ lean: v as 0 | 1 | 2 })} options={s.lean.map((label, i) => ({ value: i, label }))} />
            </View>
            <Pressable accessibilityRole="button" onPress={onLeave} style={[st.centre, { minHeight: 52 }]}><Txt kind="label" color={BOARD.text}>{s.leave}</Txt></Pressable>
          </Rise>
          </ScrollView>
        </View>
      )}
    </View>
  );
}

/** One player's edge. When tilting is on, holding it tips the board towards them. */
function Edge({ on, label, onLook, style, children }: { on: boolean; label: string; onLook: (v: boolean) => void; style: StyleProp<ViewStyle>; children: React.ReactNode }) {
  if (!on) return <View pointerEvents="none" style={style}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={() => onLook(true)} onPressOut={() => onLook(false)} pointerEvents={onlyWeb} style={style}>{children}</Pressable>;
}

function RevealCard({ reveal, box }: { reveal: Reveal; box: { left: number; top: number; width: number; height: number } }) {
  const BOARD = useBoard();
  const { s, save, reduced } = useStore();
  const a = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => { if (!reduced) Animated.timing(a, { toValue: 1, duration: SPEED, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [a, reduced]);
  const size = Math.min(170, box.width * 0.42, box.height * 0.3);
  const name = (id: string) => nameOf(id, save.words, s);
  return (
    <Animated.View pointerEvents="none" style={[st.abs, st.centre, box, { opacity: a, flexDirection: 'column', transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
      <View style={[st.card, { backgroundColor: BOARD.bg, borderColor: BOARD.gold }]}>
        {reveal.kind === 'wrong' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 22 }}>
              {(['red', 'blue'] as const).map((side) => (
                <View key={side} style={{ alignItems: 'center', gap: 10 }}>
                  <Motif id={reveal[side]} size={size * 0.62} color={BOARD[side]} />
                  <Txt kind="small" color={BOARD.text}>{side === 'red' ? s.redSaw : s.blueSaw}</Txt>
                </View>
              ))}
            </View>
            <Txt kind="label" color={BOARD.gold}>{s.notSame}</Txt>
          </>
        ) : (
          <>
            <Motif id={reveal.motif} size={size} color={reveal.kind === 'both' ? BOARD.both : BOARD[reveal.side]} />
            <Txt kind="head" color={BOARD.text} style={{ textAlign: 'center' }}>
              {reveal.kind === 'both' ? name(reveal.motif) ?? s.bothSaw : reveal.side === 'red' ? s.redPoint : s.bluePoint}
            </Txt>
          </>
        )}
      </View>
    </Animated.View>
  );
}



const st = StyleSheet.create({
  abs: { position: 'absolute' },
  centre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  help: { minHeight: 54, borderRadius: 4, borderWidth: 1.5, columnGap: 10, paddingHorizontal: 14, paddingVertical: 8, flexWrap: 'wrap', alignContent: 'center' },
  top: { height: 54, flexDirection: 'row', alignItems: 'center' },
  card: { borderWidth: 2, borderRadius: 4, padding: 22, gap: 16, alignItems: 'center' },
});
