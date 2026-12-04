import { useEffect, useRef } from 'react';
import { useNow } from './useNow';
import { play } from '../engine/sound';

/** Countdown from a deadline. `offset` = host clock − local clock. */
export function useCountdown(endsAt: number | null, offset = 0) {
  const now = useNow(endsAt !== null) + offset;
  if (endsAt === null) return null;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

export function TimerBar({ endsAt, total, offset = 0, ticks = false }: { endsAt: number | null; total: number; offset?: number; ticks?: boolean }) {
  const left = useCountdown(endsAt, offset);
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (!ticks || left === null) return;
    if (left <= 5 && left > 0 && lastTick.current !== left) play('tick');
    lastTick.current = left;
  }, [left, ticks]);
  if (left === null) return null;
  const pct = Math.min(100, (left / total) * 100);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, width: '100%' }}>
      <div className={`timerbar ${left <= 5 ? 'low' : ''}`}>
        <div style={{ width: `${pct}%` }} />
      </div>
      <div className={`timer-num ${left <= 5 ? 'low' : ''}`}>{left}</div>
    </div>
  );
}
