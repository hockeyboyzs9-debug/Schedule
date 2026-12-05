import { useMemo, useState } from 'react';
import { dateOf, nextUserGame, setDifficulty, startSeason } from '../domain/career';
import { prettyDate } from '../domain/schedule';
import { computeStandings, divisionTable } from '../domain/standings';
import { TEAM_BY_ID } from '../domain/teams';
import type { Career, Game } from '../domain/types';
import { validateLineup, name } from '../domain/lineup';
import { advance, clearStop, command, useStore } from '../store/store';
import { Badge, recStr, Sheet, teamColor, TopBar } from './common';
import { DifficultyPicker } from './Launch';
import { OffseasonCard } from './Offseason';
import { FiredCard, NewsList, OwnerCard } from './Staff';
import { useNav } from './nav';

export function Home() {
  const c = useStore((s) => s.career)!;
  const stop = useStore((s) => s.stopReason);
  const lastId = useStore((s) => s.lastUserGame);
  const nav = useNav();
  const [simOpen, setSimOpen] = useState(false);
  const rows = useMemo(() => computeStandings(c.games), [c.revision, c.games]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = TEAM_BY_ID[c.userTeamId];
  const me = rows.get(c.userTeamId)!;
  const next = nextUserGame(c);
  const last = lastId ? c.games.find((g) => g.id === lastId) : undefined;
  const lineupErrors = validateLineup(c, c.userTeamId, c.lineups[c.userTeamId]).filter((i) => i.level === 'error');
  const phaseLabel = c.phase === 'preseason' ? 'Preseason' : c.phase === 'regular' ? 'Regular season' : c.phase === 'playoffs' ? 'Playoffs' : c.phase === 'offseason' ? 'Offseason' : 'Season complete';

  return (
    <>
      <TopBar
        title={`${t.city} ${t.name}`}
        sub={`${prettyDate(dateOf(c))} · ${phaseLabel} · ${recStr(me)} · ${me.pts} pts`}
        right={<button className="iconbtn" onClick={() => nav.push({ kind: 'settings' })} aria-label="Settings">⚙︎</button>}
      />
      <div className="screen">
        {stop && (
          <div className="banner err" onClick={clearStop}>
            <span>⏸</span>
            <div className="grow">{stop}</div>
            <button className="btn sm" onClick={() => nav.setTab('team')}>Lines</button>
          </div>
        )}
        {lineupErrors.length > 0 && c.phase !== 'complete' && c.phase !== 'offseason' && !stop && (
          <div className="banner err">
            <span>⚠️</span>
            <div className="grow">{lineupErrors[0].text}{c.settings.autoFixLineup ? ' It will be fixed automatically before your next game.' : ''}</div>
            <button className="btn sm" onClick={() => nav.setTab('team')}>Fix</button>
          </div>
        )}

        {c.owner?.fired && <FiredCard c={c} />}
        {!c.owner?.fired && c.phase === 'preseason' && <Preseason c={c} />}

        {next && (
          <NextGame c={c} g={next} rows={rows} onPlay={() => void advance('nextGame')} onSim={() => setSimOpen(true)} />
        )}

        {c.phase === 'playoffs' && <SeriesCard c={c} />}
        {c.phase === 'playoffs' && !next && (
          <div className="card">
            <h2>Playoffs continue</h2>
            <p className="muted" style={{ marginTop: 0 }}>Your season is over. Keep simming to see who wins the Cup.</p>
            <div className="row">
              <button className="btn primary grow" onClick={() => void advance('round')}>Sim round</button>
              <button className="btn grow" onClick={() => void advance('season')}>Sim to Cup</button>
            </div>
          </div>
        )}
        {c.phase === 'complete' && <Champion c={c} />}
        {!c.owner?.fired && (c.phase === 'complete' || c.phase === 'offseason') && <OffseasonCard c={c} />}
        {(c.phase === 'regular' || c.phase === 'preseason') && (
          <div className="row">
            <button className="btn grow" onClick={() => nav.push({ kind: 'trade' })}>Trade</button>
            <button className="btn grow" onClick={() => nav.push({ kind: 'fa' })}>Free agents</button>
            <button className="btn grow" onClick={() => nav.push({ kind: 'draft' })}>Scouting</button>
          </div>
        )}

        {last && c.phase !== 'offseason' && <LastResult c={c} g={last} />}

        {c.owner && !c.owner.fired && (c.phase === 'preseason' || c.phase === 'regular' || c.phase === 'playoffs') && <OwnerCard c={c} compact />}
        <DivisionCard c={c} rows={rows} />
        {(c.news?.length ?? 0) > 0 && (
          <div className="card flush">
            <div className="row between" style={{ padding: '12px 14px 0' }}><h2>Around the league</h2><button className="small" style={{ color: 'var(--accent)', marginBottom: 10 }} onClick={() => nav.setTab('league')}>More ›</button></div>
            <NewsList c={c} limit={3} />
          </div>
        )}
        <InboxPreview c={c} />
      </div>
      {simOpen && (
        <Sheet onClose={() => setSimOpen(false)}>
          <div className="h2">Sim ahead</div>
          <div className="stack">
            {(c.phase === 'playoffs'
              ? ([['nextGame', 'Next game'], ['day', 'One day'], ['round', 'End of this round'], ['season', 'To the Cup final']] as const)
              : ([['day', 'One day'], ['week', 'One week'], ['month', 'One month'], ['regular', 'End of regular season'], ['season', 'Whole season (incl. playoffs)']] as const)
            ).map(([k, label]) => (
              <button key={k} className="btn block" onClick={() => { setSimOpen(false); void advance(k); }}>{label}</button>
            ))}
          </div>
          <p className="small dim">Stops early if one of your players is injured (change in Settings).</p>
        </Sheet>
      )}
    </>
  );
}

function Preseason({ c }: { c: Career }) {
  const nav = useNav();
  return (
    <div className="card">
      <h2>Preseason</h2>
      <p style={{ marginTop: 0 }}>Opening night is {prettyDate(c.startDate)}. Set your lines, confirm your trade difficulty, then start the season.</p>
      <DifficultyPicker value={c.difficulty} onChange={(d) => command((x) => setDifficulty(x, d))} />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn grow" onClick={() => nav.setTab('team')}>Lines</button>
        <button className="btn primary grow" onClick={() => command(startSeason)}>Start season</button>
      </div>
    </div>
  );
}

function NextGame({ c, g, rows, onPlay, onSim }: { c: Career; g: Game; rows: Map<string, { w: number; l: number; otl: number }>; onPlay: () => void; onSim: () => void }) {
  const home = g.home === c.userTeamId;
  const opp = home ? g.away : g.home;
  const ot = TEAM_BY_ID[opp];
  const series = g.seriesId ? c.series.find((s) => s.id === g.seriesId) : undefined;
  const gameNo = series ? series.wins[0] + series.wins[1] + 1 : 0;
  const isToday = g.day === c.day;
  return (
    <div className="hero" style={{ ['--tc' as string]: teamColor(opp) }}>
      <div className="row between small muted">
        <span className="cond" style={{ letterSpacing: '.12em', textTransform: 'uppercase', fontWeight: 700 }}>{series ? `Playoffs · Game ${gameNo}` : 'Next game'}</span>
        <span>{isToday ? 'Today' : prettyDate(dateOf(c, g.day))}</span>
      </div>
      <div className="row" style={{ margin: '14px 0' }}>
        <Badge teamId={c.userTeamId} size="lg" />
        <div className="grow" style={{ textAlign: 'center' }}>
          <div className="vs">{home ? 'VS' : '@'}</div>
          <div className="cond" style={{ fontSize: 22, fontWeight: 700, textTransform: 'uppercase' }}>{ot.city}</div>
          <div className="small muted">{ot.name} · {recStr(rows.get(opp)!)}</div>
        </div>
        <Badge teamId={opp} size="lg" />
      </div>
      <div className="row">
        <button className="btn primary grow" onClick={onPlay}>Play game</button>
        <button className="btn" onClick={onSim}>Sim ▾</button>
      </div>
    </div>
  );
}

function SeriesCard({ c }: { c: Career }) {
  const s = [...c.series].reverse().find((x) => x.high === c.userTeamId || x.low === c.userTeamId);
  if (!s) return null;
  const mine = s.high === c.userTeamId ? 0 : 1;
  const opp = mine === 0 ? s.low : s.high;
  const w = s.wins[mine], l = s.wins[1 - mine];
  const roundName = ['First round', 'Second round', 'Conference final', 'Cup Final'][s.round - 1];
  return (
    <div className="card">
      <h2>{roundName}</h2>
      <div className="row">
        <Badge teamId={c.userTeamId} />
        <div className="grow" style={{ textAlign: 'center' }}>
          <div className="big-score">{w}–{l}</div>
          <div className="small muted">{s.winner ? (s.winner === c.userTeamId ? 'Series won' : 'Series lost') : w > l ? 'You lead' : w < l ? 'You trail' : 'Series tied'}</div>
        </div>
        <Badge teamId={opp} />
      </div>
    </div>
  );
}

function Champion({ c }: { c: Career }) {
  const champ = c.champion!;
  const t = TEAM_BY_ID[champ];
  return (
    <div className="hero" style={{ ['--tc' as string]: teamColor(champ), textAlign: 'center' }}>
      <div style={{ fontSize: 46 }}>🏆</div>
      <div className="cond" style={{ fontSize: 28, fontWeight: 700, textTransform: 'uppercase' }}>{t.city} {t.name}</div>
      <div className="muted">{c.season + 1} champions{champ === c.userTeamId ? ' — that is YOUR team!' : ''}</div>
    </div>
  );
}

function LastResult({ c, g }: { c: Career; g: Game }) {
  const nav = useNav();
  const r = g.result!;
  const home = g.home === c.userTeamId;
  const us = home ? r.home : r.away, them = home ? r.away : r.home;
  const won = us > them;
  return (
    <button className="card" style={{ width: '100%', textAlign: 'left', display: 'block' }} onClick={() => nav.push({ kind: 'game', id: g.id })}>
      <div className="row between">
        <h2 style={{ margin: 0 }}>Last game</h2>
        <span className={`pill ${won ? 'green' : 'red'}`}>{won ? 'W' : r.decided === 'REG' || g.kind === 'PO' ? 'L' : 'OTL'}{r.decided !== 'REG' ? ` · ${r.decided}` : ''}</span>
      </div>
      <div className="row" style={{ margin: '10px 0 8px' }}>
        <Badge teamId={g.away} />
        <div className="big-score grow" style={{ textAlign: 'center' }}>{r.away} – {r.home}</div>
        <Badge teamId={g.home} />
      </div>
      <div className="small muted" style={{ textAlign: 'center' }}>
        ⭐ {r.stars.map((id) => name(c, id)).join(' · ')}
      </div>
      <div className="small" style={{ textAlign: 'center', marginTop: 8, color: 'var(--accent)' }}>Box score & live feed ›</div>
    </button>
  );
}

function DivisionCard({ c, rows }: { c: Career; rows: ReturnType<typeof computeStandings> }) {
  const nav = useNav();
  const div = TEAM_BY_ID[c.userTeamId].div;
  const table = divisionTable(rows, c.games, div);
  return (
    <div className="card flush">
      <div style={{ padding: '12px 14px 0' }}><h2>{div} division</h2></div>
      <table className="t">
        <thead><tr><th>Team</th><th>GP</th><th>Rec</th><th>PTS</th><th>Strk</th></tr></thead>
        <tbody>
          {table.map((r, i) => (
            <tr key={r.teamId} className={`${r.teamId === c.userTeamId ? 'me' : ''} ${i === 2 ? 'cut' : ''} tap`} onClick={() => r.teamId !== c.userTeamId && nav.push({ kind: 'team', id: r.teamId })}>
              <td><span className="row"><span className="dim" style={{ width: 14 }}>{i + 1}</span><Badge teamId={r.teamId} size="sm" />{TEAM_BY_ID[r.teamId].name}</span></td>
              <td>{r.gp}</td><td>{recStr(r)}</td><td className="b">{r.pts}</td><td className="muted">{r.streak}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InboxPreview({ c }: { c: Career }) {
  const nav = useNav();
  const items = c.inbox.slice(0, 3);
  if (!items.length) return null;
  const icon = { info: 'ℹ️', injury: '🩹', result: '🏒', action: '📋' } as const;
  return (
    <div className="card flush">
      <div className="row between" style={{ padding: '12px 14px 0' }}>
        <h2>Inbox</h2>
        <button className="small" style={{ color: 'var(--accent)', marginBottom: 10 }} onClick={() => nav.push({ kind: 'inbox' })}>All ›</button>
      </div>
      <div className="list">
        {items.map((m) => (
          <button key={m.id} className="item" onClick={() => nav.push({ kind: 'inbox' })}>
            <span>{icon[m.kind]}</span>
            <div className="grow">
              <div className="ellipsis" style={{ fontWeight: m.read ? 400 : 700 }}>{m.title}</div>
              <div className="small muted ellipsis">{m.body}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
