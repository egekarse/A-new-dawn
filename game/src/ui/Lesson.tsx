/** A card that shows a new rule once, by playing it on a tiny board. */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { SCENES, sceneGame, type LessonId, type Scene } from '../data/lessons';
import { pieceCells, place, preview, snip, type Outcome, type Preview } from '../engine/game';
import { useStrings } from '../i18n';
import { MAX_LIVES } from '../shop/rules';
import { update } from '../store';
import { Blob, bounds, PAD } from './Blob';
import { Board, delaysOf, type Fx } from './Board';
import { Btn, Drawer } from './controls';
import { Icon } from './Icon';
import { useCalm } from './motion';
import { Txt } from './text';
import { paperFor, useTheme } from './theme';

const U = 44;
const REST = 0.8;
const GLIDE = 800;

function Play({ scene, label }: { scene: Scene; label: string }) {
  const t = useTheme();
  const calm = useCalm();
  const [g, setG] = useState(() => sceneGame(scene));
  const [hover, setHover] = useState<Preview | null>(null);
  const [cutting, setCutting] = useState(false);
  const [fx, setFx] = useState<Fx[]>([]);
  const [moving, setMoving] = useState(0);
  const W = g.w * U;
  const H = g.h * U;
  /** Pieces and scissors at once: the scissors have to be picked up first, so they lie beside the pieces. */
  const tool = !!scene.s && !!scene.p;
  const n = scene.p.length + (tool ? 1 : 0);
  const trayY = H + 14 + U * 0.75;
  const slotX = (i: number) => W / 2 + (i - (n - 1) / 2) * U * 1.9;
  /** The hand, and the piece it carries: how far from its place in the tray. */
  const hx = useSharedValue(W / 2);
  const hy = useSharedValue(H / 2);
  const hand = useSharedValue(0);
  const press = useSharedValue(1);
  const px = useSharedValue(0);
  const py = useSharedValue(0);
  const size = useSharedValue(REST);

  useEffect(() => {
    let on = true;
    let id: ReturnType<typeof setTimeout>;
    const wait = (ms: number) => new Promise<void>((r) => (id = setTimeout(() => on && r(), ms)));
    const glide = { duration: calm ? 1 : GLIDE, easing: Easing.inOut(Easing.cubic) };
    const tap = () => (press.value = withSequence(withTiming(0.7, { duration: 120 }), withTiming(1, { duration: 160 })));
    let key = 0;
    (async () => {
      for (;;) {
        let now = sceneGame(scene);
        setG(now);
        await wait(900);
        for (const m of scene.moves) {
          const slot = 'put' in m ? now.tray.findIndex((p) => p?.kind === m.put) : 0;
          const first = 'cut' in m ? { x: ((m.cut % now.w) + 0.5) * U, y: (Math.floor(m.cut / now.w) + 0.5) * U } : { x: slotX(slot), y: trayY };
          hx.value = first.x;
          hy.value = first.y;
          hand.value = withTiming(1, { duration: 200 });
          if ('cut' in m && tool) {
            hx.value = slotX(n - 1);
            hy.value = trayY;
            await wait(500);
            tap();
            await wait(200);
            setCutting(true);
            hx.value = withTiming(first.x, glide);
            hy.value = withTiming(first.y, glide);
          } else if ('cut' in m) setCutting(true);
          await wait('cut' in m ? 900 : 380);
          if ('turn' in m) {
            tap();
            await wait(120);
            now = { ...now, tray: now.tray.map((p, i) => (p && i === slot ? { ...p, rot: (p.rot + 1) % 4 } : p)) };
            setG(now);
            await wait(500);
            continue;
          }
          let o: Outcome;
          if ('cut' in m) {
            tap();
            await wait(120);
            o = snip(now, m.cut);
            setCutting(false);
          } else {
            const b = bounds(m.at.map((c) => [c % now.w, Math.floor(c / now.w)] as const));
            const to = { x: (b.x + b.w / 2) * U, y: (b.y + b.h / 2) * U };
            setMoving(slot);
            size.value = withTiming(1, glide);
            for (const [v, w] of [[hx, to.x], [hy, to.y], [px, to.x - first.x], [py, to.y - first.y]] as const) v.value = withTiming(w, glide);
            await wait(GLIDE - 100);
            setHover(preview(now, m.at));
            await wait(700);
            o = place(now, slot, m.at);
            setHover(null);
          }
          now = o.game;
          setG(now);
          hand.value = withTiming(0, { duration: 160 });
          const delays = delaysOf(o.pairs);
          const pairs: Fx[] = o.pairs.map((pair, i) => ({ id: ++key, kind: 'pair', pair, delay: delays[i]!, label: '' }));
          setFx(pairs);
          await wait(200);
          px.value = 0;
          py.value = 0;
          size.value = REST;
          await wait(pairs.length ? 1500 + delays.at(-1)! : 500);
          setFx([]);
        }
        await wait(700);
      }
    })();
    return () => {
      on = false;
      clearTimeout(id);
    };
    // The scene never changes while its card is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, calm]);

  const ring = useAnimatedStyle(() => ({ opacity: hand.value, transform: [{ translateX: hx.value - 17 }, { translateY: hy.value - 17 }, { scale: press.value }] }));
  const carry = useAnimatedStyle(() => ({ transform: [{ translateX: px.value }, { translateY: py.value }, { scale: size.value }] }));
  const rest = { transform: [{ scale: REST }] };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignSelf: 'center', width: W, height: H + (n ? 14 + U * 1.5 : 0), marginVertical: 6 }} pointerEvents="none">
      <Board g={g} u={U} hover={hover} hint={null} cutting={cutting} numbers={false} fx={fx} teach onCut={() => {}} />
      {g.tray.map((p, i) => {
        if (!p) return null;
        const cells = pieceCells(p);
        const b = bounds(cells);
        return (
          <Animated.View key={p.id} style={[{ position: 'absolute', zIndex: 8, left: slotX(i) - (b.w / 2 + PAD) * U, top: trayY - (b.h / 2 + PAD) * U }, i === moving ? carry : rest]}>
            <Blob cells={cells} u={U} color={paperFor(t, cells.length)} />
          </Animated.View>
        );
      })}
      {tool && (
        <View style={{ position: 'absolute', left: slotX(n - 1) - 22, top: trayY - 22, width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: cutting ? t.card[0] : t.surface }}>
          <Icon name="scissors" size={27} />
        </View>
      )}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, zIndex: 9, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: t.ink, backgroundColor: 'rgba(255,255,255,0.35)' }, ring]} />
    </View>
  );
}

/** Five hearts. The last one goes and comes back. */
function Hearts({ label }: { label: string }) {
  const t = useTheme();
  const calm = useCalm();
  const v = useSharedValue(calm ? 0 : 1);
  useEffect(() => {
    if (!calm) v.value = withDelay(800, withRepeat(withSequence(withTiming(1.25, { duration: 180 }), withTiming(0, { duration: 260 }), withDelay(1300, withTiming(1, { duration: 320, easing: Easing.out(Easing.back(2)) })), withDelay(1300, withTiming(1, { duration: 1 }))), -1));
  }, [calm, v]);
  const style = useAnimatedStyle(() => ({ position: 'absolute', opacity: Math.min(1, v.value), transform: [{ scale: v.value }] }));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 14 }}>
      {Array.from({ length: MAX_LIVES }, (_, i) =>
        i < MAX_LIVES - 1 ? (
          <Icon key={i} name="heart" size={36} />
        ) : (
          <View key={i}>
            <Icon name="heart" size={36} color={t.well} />
            <Animated.View style={style}>
              <Icon name="heart" size={36} />
            </Animated.View>
          </View>
        ),
      )}
    </View>
  );
}

export function LessonCard({ id, again, onClose }: { id: LessonId; /** Looked up by the player. */ again?: boolean; onClose: () => void }) {
  const s = useStrings();
  const t = useTheme();
  const [title, body] = s.lessons[id];
  const done = () => {
    if (!again) update((d) => ({ seen: [...d.seen, id] }));
    onClose();
  };
  return (
    <Drawer onClose={done}>
      <View>
        {!again && (
          <Txt kind="small" center>
            {s.newRule}
          </Txt>
        )}
        <Txt kind="title" center>
          {title}
        </Txt>
      </View>
      {id === 'lives' ? <Hearts label={body} /> : <Play scene={SCENES[id]} label={body} />}
      <Txt center>{body}</Txt>
      <Btn label={s.gotIt} color={t.card[4]} onPress={done} />
    </Drawer>
  );
}
