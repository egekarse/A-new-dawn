// Temporary: finds out which kind of drag Android delivers.
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Gesture, GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const say = (id: string, what: string) => console.log(`LAB ${id} ${what}`);
const S = 46;

function usePan(id: string, js = false) {
  return usePanGesture({
    minDistance: 5,
    maxPointers: 1,
    ...(js
      ? { runOnJS: true, onBegin: () => say(id, 'begin'), onActivate: () => say(id, 'activate'), onUpdate: () => {}, onDeactivate: () => say(id, 'end') }
      : {
          onBegin: () => { 'worklet'; scheduleOnRN(say, id, 'begin'); },
          onActivate: () => { 'worklet'; scheduleOnRN(say, id, 'activate'); },
          onUpdate: () => { 'worklet'; },
          onDeactivate: () => { 'worklet'; scheduleOnRN(say, id, 'end'); },
        }),
  });
}
const at = (i: number, y: number) => ({ position: 'absolute' as const, left: 8 + i * (S + 4), top: y, width: S, height: S });

function A({ id, i, y }: { id: string; i: number; y: number }) {
  return <GestureDetector gesture={usePan(id)}><View collapsable={false} style={[at(i, y), { backgroundColor: '#393' }]} /></GestureDetector>;
}
function B({ id, i, y, bare }: { id: string; i: number; y: number; bare?: boolean }) {
  const tap = useTapGesture({ maxDistance: 6, maxDuration: 400, onDeactivate: () => { 'worklet'; scheduleOnRN(say, id, 'tap'); } });
  const g = useCompetingGestures(usePan(id), tap);
  return <GestureDetector gesture={g}><View collapsable={false} accessible={bare} style={[at(i, y), !bare && { backgroundColor: '#933' }]} /></GestureDetector>;
}
function C({ id, i, y }: { id: string; i: number; y: number }) {
  return <GestureDetector gesture={usePan(id, true)}><View collapsable={false} style={[at(i, y), { backgroundColor: '#339' }]} /></GestureDetector>;
}
function D({ id, i, y }: { id: string; i: number; y: number }) {
  const g = Gesture.Pan().minDistance(5).onBegin(() => { 'worklet'; scheduleOnRN(say, id, 'begin'); }).onStart(() => { 'worklet'; scheduleOnRN(say, id, 'activate'); }).onEnd(() => { 'worklet'; scheduleOnRN(say, id, 'end'); });
  return <GestureDetector gesture={g}><View collapsable={false} style={[at(i, y), { backgroundColor: '#939' }]} /></GestureDetector>;
}
/** Rendered twice in a row, like the pieces: does a second render break it? */
function E({ id, i, y }: { id: string; i: number; y: number }) {
  const [n, setN] = useState(0);
  const v = useSharedValue(0);
  const bump = () => setN((k) => k + 1);
  const g = usePanGesture({
    minDistance: 5,
    onBegin: (e) => { 'worklet'; v.value = e.absoluteX; scheduleOnRN(say, id, 'begin'); scheduleOnRN(bump); },
    onActivate: () => { 'worklet'; scheduleOnRN(say, id, 'activate'); },
    onUpdate: (e) => { 'worklet'; v.value = e.absoluteX; },
    onDeactivate: () => { 'worklet'; scheduleOnRN(say, id, 'end'); },
  });
  return <GestureDetector gesture={g}><View collapsable={false} style={[at(i, y), { backgroundColor: '#993' }]}><Text>{n}</Text></View></GestureDetector>;
}
function F({ id, i, y }: { id: string; i: number; y: number }) {
  return (
    <View
      style={[at(i, y), { backgroundColor: '#399' }]}
      onStartShouldSetResponder={() => true}
      onResponderGrant={() => say(id, 'begin')}
      onResponderMove={() => {}}
      onResponderRelease={() => say(id, 'end')}
      onResponderTerminate={() => say(id, 'terminated')}
    />
  );
}

export function Lab({ where, y }: { where: string; y: number }) {
  return (
    <>
      <A id={`${where}0-pan`} i={0} y={y} />
      <B id={`${where}1-pan+tap`} i={1} y={y} />
      <B id={`${where}2-pan+tap-bare`} i={2} y={y} bare />
      <C id={`${where}3-pan-js`} i={3} y={y} />
      <D id={`${where}4-old-api`} i={4} y={y} />
      <E id={`${where}5-rerender`} i={5} y={y} />
      <F id={`${where}6-responder`} i={6} y={y} />
    </>
  );
}
