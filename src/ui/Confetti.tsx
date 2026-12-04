import { useMemo } from 'react';

const COLORS = ['#ffc83d', '#38bdf8', '#f472b6', '#22c55e', '#ffffff', '#a78bfa'];

export function Confetti({ pieces = 120 }: { pieces?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.5,
        dur: 2.5 + Math.random() * 2.5,
        color: COLORS[i % COLORS.length],
        rot: Math.random() * 360,
      })),
    [pieces],
  );
  return (
    <div className="confetti">
      {bits.map((b, i) => (
        <i
          key={i}
          style={{ left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, transform: `rotate(${b.rot}deg)` }}
        />
      ))}
    </div>
  );
}
