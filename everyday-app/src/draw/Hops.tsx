import { useId } from 'react';
import Svg, { Defs, G, Line, Path, Pattern, Rect } from 'react-native-svg';
import { useProgress } from '../ui/kit';
import { useEnv } from '../ui/env';
import { useTheme } from '../ui/theme';

export type HopKind = 'span' | 'thumb' | 'pace' | 'paper' | 'card';

/** One unit, drawn as its own plain shape standing on the tape. */
export function hopPath(kind: HopKind, x: number, y: number, w: number, part = 1): string {
  const end = x + w * part;
  switch (kind) {
    case 'span': {
      // Half a disc: thumb down at one end, little finger at the other.
      const r = w / 2;
      if (part >= 1) return `M${x} ${y}A${r} ${r} 0 0 1 ${x + w} ${y}Z`;
      const a = Math.acos(1 - 2 * part);
      return `M${x} ${y}A${r} ${r} 0 0 1 ${end} ${y - Math.sin(a) * r}L${end} ${y}Z`;
    }
    case 'pace': {
      const h = w * 0.62;
      if (part >= 1) return `M${x} ${y}L${x + w / 2} ${y - h}L${x + w} ${y}Z`;
      const top = part <= 0.5 ? h * part * 2 : h * (1 - part) * 2;
      return part <= 0.5 ? `M${x} ${y}L${end} ${y - top}L${end} ${y}Z` : `M${x} ${y}L${x + w / 2} ${y - h}L${end} ${y - top}L${end} ${y}Z`;
    }
    case 'thumb': {
      const r = (w * part) / 2;
      const h = w * 1.5;
      return `M${x} ${y}V${y - h + r}A${r} ${r} 0 0 1 ${end} ${y - h + r}V${y}Z`;
    }
    case 'paper':
      return `M${x} ${y}V${y - w * 0.707}H${end}V${y}Z`;
    case 'card':
      return `M${x} ${y}V${y - w * 0.63 + 4}q0 -4 4 -4H${Math.max(x + 4, end - 4)}q4 0 4 4V${y}Z`;
  }
}

const TALL: Record<HopKind, number> = { span: 0.5, pace: 0.62, thumb: 1.5, paper: 0.707, card: 0.63 };

/**
 * The measurement as marks walking along a strip of tape. The end of the tape is hatched
 * for as far as the answer is unsure.
 */
export function Hops({ kind, count, err, width, height }: { kind: HopKind; count: number; err: number; width: number; height: number }) {
  const c = useTheme();
  const { calm } = useEnv();
  // Two of these can be on the page at once, and a pattern is found by its name.
  const hatch = `unsure${useId().replace(/\W/g, '')}`;
  const [p] = useProgress(200, `${kind}${count}`, calm);
  const shown = Math.max(count + err, kind === 'thumb' ? 8 : 4.5);
  const bar = 22;
  const room = height - bar - 10;
  const w = Math.min((width - 2) / shown, room / TALL[kind]);
  const y = height - bar - 6;
  const whole = Math.floor(count + 1e-6);
  const part = count - whole;
  const end = count * w;
  const from = Math.max(0, (count - err) * w);
  const to = (count + err) * w;
  const gap = Math.min(2, w * 0.04);
  return (
    <Svg width={width} height={height} aria-hidden>
      <Defs>
        <Pattern id={hatch} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Rect width={4} height={8} fill={c.onTape} opacity={0.75} />
        </Pattern>
      </Defs>
      <Line x1={0} y1={y + 6 + bar / 2} x2={width} y2={y + 6 + bar / 2} stroke={c.onTape} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" />
      {count === 0 && Array.from({ length: Math.min(8, Math.floor((width - 2) / w)) }, (_, i) => (
        <Path key={`g${i}`} d={hopPath(kind, i * w + gap, y, w - gap * 2)} fill={c.onTape} opacity={0.22 - Math.min(0.16, i * 0.045)} />
      ))}
      {count > 0 && (
        <G>
          <Rect x={0} y={y + 6} width={from} height={bar} rx={3} fill={c.onTape} />
          <Rect x={from} y={y + 6} width={Math.max(0, to - from)} height={bar} rx={3} fill={`url(#${hatch})`} />
          <Line x1={end} x2={end} y1={y + 2} y2={y + bar + 10} stroke={c.onTape} strokeWidth={3} strokeLinecap="round" />
        </G>
      )}
      {Array.from({ length: Math.min(whole, 200) }, (_, i) => {
        const last = i === whole - 1 && part === 0;
        const grow = last ? p : 1;
        return <Path key={i} d={hopPath(kind, i * w + gap, y, (w - gap * 2) * (0.6 + 0.4 * grow))} fill={i % 2 ? c.tapeLight : c.onTape} opacity={last ? 0.4 + 0.6 * p : 1} />;
      })}
      {part > 0 && <Path d={hopPath(kind, whole * w + gap, y, w - gap * 2, part)} fill={whole % 2 ? c.tapeLight : c.onTape} />}
    </Svg>
  );
}

/** A single unit shape, for buttons and lists. */
export function UnitMark({ kind, size = 22, color }: { kind: HopKind; size?: number; color: string }) {
  const w = kind === 'thumb' ? size * 0.55 : size * 0.94;
  return (
    <Svg width={size} height={size} aria-hidden>
      <Path d={hopPath(kind, (size - w) / 2, size / 2 + (w * TALL[kind]) / 2, w)} fill={color} />
    </Svg>
  );
}
