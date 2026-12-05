import { useMemo, useState } from 'react';
import { potLabel } from '../domain/develop';
import { draftPlayer, myBoard, onClock, scoutProspect, simDraft } from '../domain/draft';
import { fullName } from '../domain/lineup';
import { TEAM_BY_ID } from '../domain/teams';
import type { Career } from '../domain/types';
import { command, useStore } from '../store/store';
import { Badge, Ovr, Seg, TopBar } from './common';
import { useNav } from './nav';

export function DraftScreen() {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  const [pos, setPos] = useState<'all' | 'F' | 'D' | 'G'>('all');
  const [msg, setMsg] = useState<string | null>(null);
  const board = useMemo(() => myBoard(c), [c, c.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = c.draft;
  if (!d) return null;
  const live = c.phase === 'offseason' && c.offseason?.stage === 'draft' && d.order.length > 0 && !d.done;
  const pk = live ? onClock(c) : null;
  const myTurn = pk?.owner === c.userTeamId;
  const list = board.filter(({ p }) => pos === 'all' || (pos === 'G' ? p.pos === 'G' : pos === 'D' ? p.pos === 'D' : p.pos !== 'G' && p.pos !== 'D')).slice(0, 120);
  const myPicks = c.picks.filter((p) => p.year === d.year && p.owner === c.userTeamId).sort((a, b) => a.round - b.round);
  return (
    <>
      <TopBar title={`${d.year} draft`} sub={live ? (pk ? `Pick #${d.at + 1} · ${TEAM_BY_ID[pk.owner].name} on the clock` : 'Draft complete') : d.done ? 'Draft complete' : `Scouting · ${c.scouting?.points ?? 0} assignments left`} onBack={nav.pop} />
      <div className="screen">
        {live && (
          <div className="card">
            {d.lottery.length > 0 && <div className="small muted" style={{ marginBottom: 8 }}>Lottery: {d.lottery.map((l) => `${TEAM_BY_ID[l.teamId].abbr} ${l.from}→${l.to}`).join(' · ')}</div>}
            {pk && (
              <div className="row">
                <Badge teamId={pk.owner} />
                <div className="grow"><b>{myTurn ? "You're on the clock!" : `${TEAM_BY_ID[pk.owner].city} ${TEAM_BY_ID[pk.owner].name}`}</b><div className="small muted">Round {pk.round} · pick {d.at + 1}</div></div>
              </div>
            )}
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn grow" disabled={myTurn} onClick={() => command((x) => simDraft(x))}>Sim to my pick</button>
              <button className="btn grow" onClick={() => command((x) => simDraft(x, true))}>Auto-draft rest</button>
            </div>
            <Recent c={c} />
          </div>
        )}
        {!live && !d.done && (
          <div className="card small">
            Your scouts rank this class by what they can see. Each <b>Scout</b> assignment sharpens one prospect's estimate (twice max). You have <b>{c.scouting?.points ?? 0}</b> left this season.
            {myPicks.length > 0 && <div className="muted" style={{ marginTop: 6 }}>Your picks: {myPicks.map((p) => `R${p.round}${p.orig !== p.owner ? ` (${TEAM_BY_ID[p.orig].abbr})` : ''}`).join(', ')}</div>}
          </div>
        )}
        {msg && <div className="banner info">{msg}</div>}
        <Seg value={pos} onChange={setPos} options={[['all', 'All'], ['F', 'Forwards'], ['D', 'Defence'], ['G', 'Goalies']]} />
        <div className="card flush">
          <div className="list">
            {list.map(({ p, e }, i) => {
              const focus = c.scouting?.focus[p.id] ?? 0;
              return (
                <div key={p.id} className="item">
                  <span className="dim num" style={{ width: 22 }}>{i + 1}</span>
                  <Ovr v={e.ovr} />
                  <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => nav.push({ kind: 'player', id: p.id })}>
                    <div className="ellipsis">{fullName(p)} <span className="dim">{p.pos} · {p.nat} · {d.year - +p.birth.slice(0, 4)}</span></div>
                    <div className="small muted">Potential <b style={{ color: 'var(--text)' }}>{potLabel(e)}</b>{focus ? ` · scouted${focus > 1 ? ' ×2' : ''}` : ''}</div>
                  </button>
                  {live ? (
                    <button className="btn sm primary" disabled={!myTurn} onClick={() => setMsg(command((x) => draftPlayer(x, p.id)) ?? null)}>Draft</button>
                  ) : !d.done ? (
                    <button className="btn sm" disabled={focus >= 2 || !c.scouting?.points} onClick={() => setMsg(command((x) => scoutProspect(x, p.id)) ?? null)}>Scout</button>
                  ) : null}
                </div>
              );
            })}
            {!list.length && <div className="muted" style={{ padding: 14 }}>No prospects left.</div>}
          </div>
        </div>
      </div>
    </>
  );
}

function Recent({ c }: { c: Career }) {
  const recent = c.txns.filter((t) => t.kind === 'draft' && t.season === c.season).slice(0, 5);
  if (!recent.length) return null;
  return (
    <div style={{ marginTop: 10 }}>
      {recent.map((t, i) => <div key={i} className="small muted ellipsis">{t.text}</div>)}
    </div>
  );
}

