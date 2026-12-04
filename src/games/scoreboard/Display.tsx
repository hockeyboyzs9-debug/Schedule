import type { SbState } from './rules';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { useEventEffect } from '../../ui/useEventEffect';
import { play } from '../../engine/sound';

export function ScoreboardDisplay({ view, room }: { view: SbState; room: string }) {
  useEventEffect(view.event, (e) => play(e.kind === 'up' ? 'ding' : e.kind === 'down' ? 'flip' : 'whoosh'));
  const ranked = [...view.teams].sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score;
  const rowH = view.teams.length > 5 ? 96 : 120;
  return (
    <>
      <div className="tv-header">
        <div className="brand">{view.title.toUpperCase()}</div>
        <div className="tv-room">Room <b>{room}</b></div>
      </div>
      <div className="score-list" style={{ position: 'relative' }}>
        {view.teams.map((t) => {
          const pos = ranked.findIndex((r) => r.id === t.id);
          const index = view.teams.findIndex((r) => r.id === t.id);
          return (
            <div
              key={t.id}
              className={`score-row ${t.score === top && top !== 0 ? 'lead' : ''}`}
              style={{ height: rowH, transform: `translateY(${(pos - index) * (rowH + 22)}px)` }}
            >
              <div className="pos">{t.score === top && top !== 0 ? '👑' : pos + 1}</div>
              <div className="name">{t.name}</div>
              <div className="score"><AnimatedNumber value={t.score} /></div>
            </div>
          );
        })}
      </div>
    </>
  );
}
