import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Brightness from 'expo-brightness';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { clock, nameOf } from '../core/i18n';
import type { Band } from '../core/kilim';
import { coverFor, ONE_YARN, RACE_TO, Round, Run, dayKey, motifsIn, neighbours, turnThread } from '../core/levels';
import { STRETCH } from '../core/save';
import { gridFor } from '../core/weave';
import { Board, Finger, Grid, Mark, TileArtView, tileAt, tileCentre } from '../ui/Board';
import { feel } from '../ui/feel';
import { Button, IconButton, Motif, Rise, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { BOARD, SPEED } from '../ui/theme';

type Phase = 'ready' | 'beats' | 'play' | 'reveal';
type Reveal = { kind: 'both'; motif: string } | { kind: 'wrong'; red: string; blue: string } | { kind: 'point'; side: 'red' | 'blue'; motif: string };
const PENALTY = 5000;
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
  const { s, save, reduced } = useStore();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const edge = run.rounds[at].kind === 'race' ? 108 : 60;
  const left = Math.max(12, inset.left);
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
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [trail, setTrail] = useState<number[]>([]);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [note, setNote] = useState('');
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [snags, setSnags] = useState(0);
  const [shown, setShown] = useState(0);
  const together = save.settings.together;
  // A computer cannot be leaned over, so there the edges tilt the board.
  const tilts = save.settings.tilt || noTouch;
  const lean = useRef(new Animated.Value(0)).current;
  const [looking, setLooking] = useState<'red' | 'blue' | null>(null);
  const look = (side: 'red' | 'blue' | null) => {
    if (side) setLooking(side);
    Animated.timing(lean, { toValue: side ? 1 : 0, duration: reduced ? 0 : SPEED, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => { if (!side) setLooking(null); });
  };

  const game = useRef({ spent: 0, since: 0, count: 0, locked: false, trail: [] as number[], dragging: false, snags: 0, score: [0, 0] as [number, number] }).current;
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
    Brightness.getBrightnessAsync().then((b) => { was = b; return Brightness.setBrightnessAsync(1); }).catch(() => {});
    return () => {
      if (Platform.OS === 'android') Brightness.restoreSystemBrightnessAsync().catch(() => {});
      else if (was !== null) Brightness.setBrightnessAsync(was).catch(() => {});
    };
  }, []);

  const sit = (side: 'red' | 'blue') => {
    if (phase !== 'ready' || seats[side]) return;
    feel('tap');
    const next = { ...seats, [side]: true };
    setSeats(next);
    if (!next.red || !next.blue) return;
    setPhase('beats');
    [0, 1, 2].forEach((i) => later(350 + i * 550, () => { feel('beat'); setBeat(i + 1); }));
    later(350 + 3 * 550, () => setPhase('play'));
  };

  const open = useCallback((i: number) => {
    game.count = 0;
    game.trail = [];
    game.dragging = false;
    game.locked = false;
    setMarks({}); setTrail([]); setReveal(null); setNote('');
    setAt(i);
    if (run.mode === 'daily') { setSeats({ red: false, blue: false }); setBeat(0); setPhase('ready'); }
    else setPhase('play');
  }, [game, run.mode]);

  const finishRound = (wait: number) => {
    game.locked = true;
    setPhase('reveal');
    const raceOver = run.mode === 'race' && Math.max(...game.score) >= RACE_TO;
    later(wait, () => {
      if (at + 1 < run.rounds.length && !raceOver) { open(at + 1); return; }
      feel('finish');
      onDone({
        id: `${Date.now()}-${run.seed}`, mode: run.mode, tight: run.tight, day: dayKey(new Date()),
        ms: Math.round(game.spent + game.snags * PENALTY), snags: game.snags, seed: run.seed,
        motifs: motifsIn({ ...run, rounds: run.rounds.slice(0, at + 1) }),
        ...(run.mode === 'race' ? { score: game.score } : {}),
      });
    });
  };

  const snag = () => { feel('snag'); game.snags += 1; setSnags(game.snags); };

  const choose = (i: number) => {
    if (round.kind !== 'match') return;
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
      setReveal({ kind: 'wrong', red: t.red, blue: t.blue });
      setPhase('reveal');
      later(1900, () => { setReveal(null); setMarks({}); game.locked = false; setPhase('play'); });
    }
  };

  const onFingers = (now: Finger[], kind: 'down' | 'move' | 'up', mouse: boolean, changed?: Finger) => {
    if (phase !== 'play' || paused || game.locked || looking) return;
    const tile = changed ? tileAt(grid, changed.x, changed.y) : -1;

    if (round.kind === 'match') {
      if (!together || mouse) { if (kind === 'down' && tile >= 0) choose(tile); return; }
      const on = now.map((f) => tileAt(grid, f.x, f.y)).filter((i) => i >= 0);
      const both = on.find((i, k) => on.indexOf(i) !== k);
      if (both !== undefined) { setNote(''); choose(both); return; }
      setMarks(Object.fromEntries(on.map((i) => [i, 'touch' as Mark])));
      setNote(on.length === 1 ? s.waitOther : '');
      return;
    }

    if (round.kind === 'count') {
      if (kind !== 'down' || tile < 0 || round.order.slice(0, game.count).includes(tile)) return;
      if (round.order[game.count] === tile) {
        game.count += 1;
        feel(game.count === round.order.length ? 'good' : 'step');
        setMarks((m) => ({ ...m, [tile]: 'done' }));
        if (game.count === round.order.length) finishRound(650);
      } else {
        snag();
        setMarks((m) => ({ ...m, [tile]: 'bad' }));
        game.locked = true;
        later(450, () => { game.locked = false; setMarks((m) => { const n = { ...m }; delete n[tile]; return n; }); });
      }
      return;
    }

    if (round.kind === 'race') {
      if (kind !== 'down' || tile < 0) return;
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
      return;
    }

    // Thread: drag, or tap one tile at a time.
    if (kind === 'up') { game.dragging = now.length > 0; return; }
    if (tile < 0) return;
    const path = game.trail;
    const start = round.path[0];
    const goal = round.cols - 1;
    if (!path.length) {
      if (tile !== start) return;
      game.trail = [start];
    } else if (tile === path[path.length - 1]) return;
    else if (tile === path[path.length - 2]) game.trail = path.slice(0, -1);
    else if (path.includes(tile) || !neighbours(path[path.length - 1], round.cols, round.rows).includes(tile)) return;
    else {
      const t = round.tiles[tile];
      if (t.red === 'knot' || t.blue === 'knot') {
        snag();
        game.locked = true;
        setTrail([...path, tile]);
        setMarks({ [tile]: 'bad' });
        setNote(s.startAgain);
        later(900, () => { game.trail = []; game.locked = false; setTrail([]); setMarks({}); setNote(''); });
        return;
      }
      game.trail = [...path, tile];
    }
    feel('step');
    setTrail(game.trail);
    if (tile === goal) { feel('good'); finishRound(900); }
  };

  // Space around the board: red's edge below, blue's edge on the right.
  const arrows = round.kind === 'thread' ? 26 : 0;
  const grid: Grid = useMemo(() => {
    const h = area.h - arrows * 2;
    const g = round.kind === 'thread' ? { cols: round.cols, rows: round.rows } : gridFor(round.tiles.length, area.w, h);
    return { ...g, w: area.w, h, gap: 6 };
  }, [round, area.w, area.h, arrows]);
  const kind = round.kind;
  const weave = useMemo(() => ({ stretch: STRETCH[save.settings.lean], cover: coverFor(kind, run.tight), oneYarn: ONE_YARN[run.tight] }), [save.settings.lean, run.tight, kind]);

  const setup = phase === 'ready' || phase === 'beats';
  const rule = kind === 'match' && !together ? s.modes.match.ruleOne! : s.modes[kind].rule;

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
        <Pressable key={side} testID={`seat-${side}`} accessibilityRole="button" accessibilityLabel={`${s[side]}. ${on ? s.ready : s.sit}`} onPress={() => sit(side)}
          style={[st.abs, place, { padding: 6 }]}>
          <View style={{ flex: 1, borderRadius: 4, backgroundColor: on ? colour : 'transparent', borderWidth: 2.5, borderColor: colour, overflow: 'hidden' }}>
            <Facing side={side} width={w - 17} height={h - 17}>
              <Txt kind="label" color={BOARD.text} numberOfLines={1} adjustsFontSizeToFit>{on ? s.ready : s.sit}</Txt>
            </Facing>
          </View>
        </Pressable>
      );
    }
    if (round.kind === 'race') {
      const target = side === 'red' ? round.redTarget : round.blueTarget;
      const pts = score[side === 'red' ? 0 : 1];
      const tw = side === 'red' ? 62 : edge - 14;
      const th = side === 'red' ? edge - 14 : 62;
      const pips = (
        <View style={{ flexDirection: side === 'red' ? 'row' : 'column-reverse', gap: 5 }}>
          {Array.from({ length: RACE_TO }, (_, i) => <View key={i} style={{ width: 11, height: 11, backgroundColor: i < pts ? colour : BOARD.line }} />)}
        </View>
      );
      return (
        <Edge key={side} on={tilts} label={`${s[side]}. ${s.hold}`} onLook={(v) => look(v ? side : null)} style={[st.abs, st.centre, place, side === 'red' ? { paddingBottom: inset.bottom, flexDirection: 'row' } : { paddingRight: inset.right, flexDirection: 'column-reverse' }, { gap: 14 }]}>
          <View key={at}><TileArtView tile={side === 'red' ? { red: target, blue: null } : { red: null, blue: target }} w={tw} h={th} stretch={weave.stretch} oneYarn={weave.oneYarn} cover={0.1} pad={2} /></View>
          {pips}
        </Edge>
      );
    }
    return (
      <Edge key={side} on={tilts} label={`${s[side]}. ${s.hold}`} onLook={(v) => look(v ? side : null)} style={[st.abs, place]}>
        <Facing side={side} width={w} height={h}>
          <View style={{ width: 11, height: 11, backgroundColor: colour, marginRight: 9 }} />
          <Txt kind="small" color={BOARD.soft} numberOfLines={1}>{note || (tilts ? s.hold : s[side])}</Txt>
        </Facing>
      </Edge>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: BOARD.bg }}>
      <View style={[st.abs, st.top, { top: inset.top, left: Math.max(4, inset.left), right: Math.max(12, inset.right) }]}>
        <IconButton name={setup ? 'close' : 'pause'} label={setup ? s.close : s.paused} color={BOARD.text} onPress={() => (setup && at === 0 ? onLeave() : setPaused(true))} />
        <View style={{ flex: 1, flexDirection: 'row', gap: 5, alignItems: 'center' }} accessibilityLabel={s.round(at + 1, run.rounds.length)}>
          {run.mode !== 'race' && run.rounds.map((_, i) => <View key={i} style={{ flex: 1, maxWidth: 34, height: 6, backgroundColor: i < at ? BOARD.gold : i === at ? BOARD.both : BOARD.line }} />)}
        </View>
        {run.mode !== 'race' && (
          <Txt kind="label" color={snags ? BOARD.gold : BOARD.text} style={{ marginLeft: 12, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' }}>{clock(shown + snags * PENALTY)}</Txt>
        )}
      </View>

      {setup ? (
        <View key={`rule-${at}`} style={[st.abs, st.centre, { left, top, width: area.w, height: area.h, padding: 18, flexDirection: 'column' }]}>
          {phase === 'ready' ? (
            <Rise style={{ alignItems: 'center', gap: 12, maxWidth: 420 }}>
              <Txt kind="title" color={BOARD.text} accessibilityRole="header" style={{ textAlign: 'center' }}>{s.modes[kind].name}</Txt>
              <Txt color={BOARD.text} style={{ textAlign: 'center' }}>{rule}</Txt>
              {ONE_YARN[run.tight] && <Txt color={BOARD.gold} style={{ textAlign: 'center' }}>{s.oneYarn}</Txt>}
              <Txt kind="small" color={BOARD.soft} style={{ textAlign: 'center', marginTop: 8 }}>{s.ruleReady}</Txt>
            </Rise>
          ) : (
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {[1, 2, 3].map((i) => <Motif key={i} id="goz" size={44} color={beat >= i ? BOARD.gold : BOARD.line} />)}
            </View>
          )}
        </View>
      ) : (
        <Animated.View style={[st.abs, { left, top: top + arrows }, looking && { transform: [
          { perspective: 2200 },
          { scale: lean.interpolate({ inputRange: [0, 1], outputRange: [1, looking === 'blue' ? Math.min(1.5, (width * 0.82) / grid.h) : 0.88] }) },
          { rotateX: lean.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(Math.acos(1 / weave.stretch) * 180) / Math.PI}deg`] }) },
          ...(looking === 'blue' ? [{ rotateZ: '90deg' }] : []),
        ] }]}>
          {!paused && <Board key={at} tiles={round.tiles} grid={grid} weave={weave} marks={marks} trail={trail} reduced={reduced} onFingers={onFingers} />}
          {!paused && round.kind === 'thread' && [round.path[0], round.cols - 1].map((i, k) => (
            <View key={i} pointerEvents="none" style={[st.abs, { left: tileCentre(grid, i).x - 12, top: k ? -arrows : grid.h + 4 }]}>
              <Svg width={24} height={22} viewBox="0 0 24 22"><Path d="M10 0h4v4h4v4h4v4h-7v10H9V12H2V8h4V4h4z" fill={BOARD.gold} /></Svg>
            </View>
          ))}
        </Animated.View>
      )}

      {strip('red')}
      {strip('blue')}

      {reveal && <RevealCard key={at} reveal={reveal} box={{ left, top, width: area.w, height: area.h }} />}

      {paused && (
        <View style={[StyleSheet.absoluteFill, st.centre, { backgroundColor: BOARD.bg, flexDirection: 'column', padding: 28 }]}>
          <Rise style={{ width: '100%', maxWidth: 340, gap: 12 }}>
            <Txt kind="title" color={BOARD.text} style={{ textAlign: 'center', marginBottom: 8 }}>{s.paused}</Txt>
            <Button label={s.resume} icon="go" onPress={() => setPaused(false)} />
            <Pressable accessibilityRole="button" onPress={onLeave} style={[st.centre, { minHeight: 52 }]}><Txt kind="label" color={BOARD.text}>{s.leave}</Txt></Pressable>
          </Rise>
        </View>
      )}
    </View>
  );
}

/** One player's edge. When tilting is on, holding it tips the board towards them. */
function Edge({ on, label, onLook, style, children }: { on: boolean; label: string; onLook: (v: boolean) => void; style: StyleProp<ViewStyle>; children: React.ReactNode }) {
  if (!on) return <View pointerEvents="none" style={style}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={() => onLook(true)} onPressOut={() => onLook(false)} style={style}>{children}</Pressable>;
}

function RevealCard({ reveal, box }: { reveal: Reveal; box: { left: number; top: number; width: number; height: number } }) {
  const { s, save, reduced } = useStore();
  const a = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => { if (!reduced) Animated.timing(a, { toValue: 1, duration: SPEED, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [a, reduced]);
  const size = Math.min(170, box.width * 0.42, box.height * 0.3);
  const name = (id: string) => nameOf(id, save.words, s);
  return (
    <Animated.View pointerEvents="none" style={[st.abs, st.centre, box, { opacity: a, flexDirection: 'column', transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
      <View style={st.card}>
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
            <Txt kind="label" color={BOARD.gold}>{s.snag} {s.plus5}</Txt>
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
  top: { height: 54, flexDirection: 'row', alignItems: 'center' },
  card: { backgroundColor: BOARD.bg, borderWidth: 2, borderColor: BOARD.gold, borderRadius: 4, padding: 22, gap: 16, alignItems: 'center' },
});
