/** Time that is left, as m:ss or h:mm:ss. */
export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const mm = `${Math.floor((s % 3600) / 60)}`.padStart(s >= 3600 ? 2 : 1, '0');
  return `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${mm}:${`${s % 60}`.padStart(2, '0')}`;
}
