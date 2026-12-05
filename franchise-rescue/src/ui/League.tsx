import { useMemo, useState } from 'react';
import { dateOf } from '../domain/career';
import { prettyDate } from '../domain/schedule';
import { computeStandings, divisionTable, leagueTable, playoffPicture, type Row } from '../domain/standings';
import { fmtSv, gaa, seasonTotals, svPct } from '../domain/stats';
import { DIVISIONS, TEAM_BY_ID } from '../domain/teams';
import type { Career, Game, GameKind } from '../domain/types';
import { useStore } from '../store/store';
import { Badge, recStr, Seg, TopBar } from './common';
import { useNav } from './nav';
import { HistoryView, MovesView } from './Offseason';
import { NewsList } from './Staff';

type LTab = 'standings' | 'scores' | 'leaders' | 'playoffs' | 'history' | 'moves' | 'news';

export function League() {
  const c = useStore((s) => s.career)!;
  const [tab, setTab] = useState<LTab>(c.phase === 'playoffs' || c.phase === 'complete' ? 'playoffs' : 'standings');
  return (
    <>
      <TopBar title="League" sub={`${c.season}-${String(c.season + 1).slice(2)} · ${prettyDate(dateOf(c))}`} />
      <div className="screen">
        <Seg value={tab} onChange={setTab} options={[['standings', 'Table'], ['scores', 'Scores'], ['leaders', 'Leaders'], ['playoffs', 'Playoffs'], ['news', 'News'], ['history', 'History'], ['moves', 'Moves']]} />
        {tab === 'standings' && <Standings c={c} />}
        {tab === 'scores' && <Scores c={c} />}
        {tab === 'leaders' && <Leaders c={c} />}
        {tab === 'playoffs' && <Playoffs c={c} />}
        {tab === 'history' && <HistoryView c={c} />}
        {tab === 'moves' && <MovesView c={c} />}
        {tab === 'news' && <div className="card flush"><NewsList c={c} /></div>}
      </div>
    </>
  );
}

// ---------------- standings ----------------
function Standings({ c }: { c: Career }) {
  const [view, setView] = useState<'wild' | 'div' | 'league'>('wild');
  const rows = useMemo(() => computeStandings(c.games), [c.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Seg value={view} onChange={setView} options={[['wild', 'Wild card'], ['div', 'Division'], ['league', 'League']]} />
      {view === 'div' && DIVISIONS.map((d) => <Table key={d} c={c} title={d} rows={divisionTable(rows, c.games, d)} cut={[3]} />)}
      {view === 'league' && <Table c={c} title="League" rows={leagueTable(rows, c.games)} cut={[]} />}
      {view === 'wild' &&
        (['East', 'West'] as const).map((conf) => {
          const pic = playoffPicture(rows, c.games, conf);
          return (
            <div key={conf}>
              {pic.top.map((t, i) => <Table key={i} c={c} title={pic.divs[i]} rows={t} cut={[]} />)}
              <Table c={c} title={`${conf} wild card`} rows={[...pic.wild, ...pic.out]} cut={[2]} />
            </div>
          );
        })}
      <p className="small dim">2 points for a win, 1 for an overtime or shootout loss. Ties broken by points %, regulation wins, ROW, wins, head-to-head, goal differential.</p>
    </>
  );
}

function Table({ c, title, rows, cut }: { c: Career; title: string; rows: Row[]; cut: number[] }) {
  const nav = useNav();
  return (
    <div className="card flush scroll-x">
      <div style={{ padding: '12px 14px 0' }}><h2>{title}</h2></div>
      <table className="t">
        <thead><tr><th>Team</th><th>GP</th><th>W</th><th>L</th><th>OTL</th><th>PTS</th><th>P%</th><th>RW</th><th>GF</th><th>GA</th><th>DIFF</th><th>L10</th><th>STRK</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.teamId} className={`tap ${r.teamId === c.userTeamId ? 'me' : ''} ${cut.includes(i + 1) ? 'cut' : ''}`} onClick={() => nav.push({ kind: 'team', id: r.teamId })}>
              <td><span className="row" style={{ gap: 7 }}><span className="dim" style={{ width: 16 }}>{i + 1}</span><Badge teamId={r.teamId} size="sm" />{TEAM_BY_ID[r.teamId].abbr}</span></td>
              <td>{r.gp}</td><td>{r.w}</td><td>{r.l}</td><td>{r.otl}</td><td className="b">{r.pts}</td>
              <td>{r.gp ? (r.pts / (2 * r.gp)).toFixed(3).replace(/^0/, '') : '—'}</td><td>{r.rw}</td><td>{r.gf}</td><td>{r.ga}</td>
              <td className={r.gf - r.ga > 0 ? 'good' : r.gf - r.ga < 0 ? 'bad' : ''}>{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td>
              <td className="muted">{recStr({ w: r.l10[0], l: r.l10[1], otl: r.l10[2] })}</td><td className="muted">{r.streak}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- scores / schedule ----------------
function Scores({ c }: { c: Career }) {
  const [mode, setMode] = useState<'day' | 'mine'>('day');
  const days = useMemo(() => [...new Set(c.games.map((g) => g.day))].sort((a, b) => a - b), [c.games.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastPlayed = [...c.games].reverse().find((g) => g.result)?.day;
  const [day, setDay] = useState(() => lastPlayed ?? days.find((d) => d >= c.day) ?? days[0]);
  const idx = days.indexOf(day);
  const list = mode === 'day' ? c.games.filter((g) => g.day === day) : c.games.filter((g) => g.home === c.userTeamId || g.away === c.userTeamId);
  return (
    <>
      <Seg value={mode} onChange={setMode} options={[['day', 'By day'], ['mine', 'My schedule']]} />
      {mode === 'day' && (
        <div className="row" style={{ marginBottom: 12 }}>
          <button className="btn sm" disabled={idx <= 0} onClick={() => setDay(days[idx - 1])}>‹</button>
          <div className="grow cond" style={{ textAlign: 'center', fontSize: 19, fontWeight: 700, textTransform: 'uppercase' }}>{prettyDate(dateOf(c, day))}</div>
          <button className="btn sm" disabled={idx >= days.length - 1} onClick={() => setDay(days[idx + 1])}>›</button>
        </div>
      )}
      <div className="card flush">
        <div className="list">
          {list.map((g) => <GameRow key={g.id} c={c} g={g} showDate={mode === 'mine'} />)}
          {!list.length && <div className="item muted">No games.</div>}
        </div>
      </div>
    </>
  );
}

function GameRow({ c, g, showDate }: { c: Career; g: Game; showDate: boolean }) {
  const nav = useNav();
  const r = g.result;
  const mine = g.home === c.userTeamId || g.away === c.userTeamId;
  const won = r && (g.home === c.userTeamId ? r.home > r.away : r.away > r.home);
  return (
    <button className="item" disabled={!r} onClick={() => r && nav.push({ kind: 'game', id: g.id })} style={{ background: mine && !showDate ? 'rgba(61,139,255,.07)' : undefined }}>
      {showDate && <span className="small dim" style={{ width: 74 }}>{prettyDate(dateOf(c, g.day)).replace(/^\w+, /, '')}</span>}
      <div className="grow">
        <div className="row" style={{ gap: 8 }}>
          <Badge teamId={g.away} size="sm" />
          <span className="grow" style={{ fontWeight: r && r.away > r.home ? 700 : 400 }}>{TEAM_BY_ID[g.away].name}</span>
          <b className="num">{r ? r.away : ''}</b>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 5 }}>
          <Badge teamId={g.home} size="sm" />
          <span className="grow" style={{ fontWeight: r && r.home > r.away ? 700 : 400 }}>{TEAM_BY_ID[g.home].name}</span>
          <b className="num">{r ? r.home : ''}</b>
        </div>
      </div>
      <span className="small" style={{ width: 52, textAlign: 'right' }}>
        {r ? <span className={showDate ? (won ? 'good' : 'bad') : 'muted'}>{showDate ? (won ? 'W' : 'L') + ' ' : ''}{r.decided === 'REG' ? 'Final' : r.decided}</span> : <span className="dim">{g.kind === 'PO' ? 'PO' : ''}</span>}
      </span>
    </button>
  );
}

// ---------------- leaders ----------------
function Leaders({ c }: { c: Career }) {
  const nav = useNav();
  const [kind, setKind] = useState<GameKind>(c.phase === 'playoffs' || c.phase === 'complete' ? 'PO' : 'RS');
  const tot = useMemo(() => seasonTotals(c, 'NHL', kind), [c.revision, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const sk = [...tot.sk.entries()];
  const gk = [...tot.gk.entries()];
  const teamGames = Math.max(1, ...[...computeStandings(c.games).values()].map((r) => r.gp));
  const minGP = kind === 'RS' ? Math.max(1, Math.floor(teamGames * 0.3)) : 1;
  const boards: Array<{ title: string; rows: Array<[string, string | number]> }> = [
    { title: 'Points', rows: sk.sort((a, b) => b[1].g + b[1].a - (a[1].g + a[1].a) || b[1].g - a[1].g).slice(0, 10).map(([id, s]) => [id, s.g + s.a]) },
    { title: 'Goals', rows: sk.sort((a, b) => b[1].g - a[1].g).slice(0, 10).map(([id, s]) => [id, s.g]) },
    { title: 'Assists', rows: sk.sort((a, b) => b[1].a - a[1].a).slice(0, 10).map(([id, s]) => [id, s.a]) },
    { title: 'Plus/minus', rows: sk.sort((a, b) => b[1].pm - a[1].pm).slice(0, 5).map(([id, s]) => [id, (s.pm > 0 ? '+' : '') + s.pm]) },
    { title: 'Defence points', rows: sk.filter(([id]) => c.players[id].pos === 'D').sort((a, b) => b[1].g + b[1].a - (a[1].g + a[1].a)).slice(0, 5).map(([id, s]) => [id, s.g + s.a]) },
    { title: 'Save %', rows: gk.filter(([, g]) => g.gp >= minGP).sort((a, b) => svPct(b[1]) - svPct(a[1])).slice(0, 5).map(([id, g]) => [id, fmtSv(svPct(g))]) },
    { title: 'Goals against avg', rows: gk.filter(([, g]) => g.gp >= minGP).sort((a, b) => gaa(a[1]) - gaa(b[1])).slice(0, 5).map(([id, g]) => [id, gaa(g).toFixed(2)]) },
    { title: 'Wins', rows: gk.sort((a, b) => b[1].w - a[1].w).slice(0, 5).map(([id, g]) => [id, g.w]) },
  ];
  return (
    <>
      <Seg value={kind} onChange={setKind} options={[['RS', 'Regular season'], ['PO', 'Playoffs']]} />
      {!sk.length && <div className="card muted">No games played yet.</div>}
      {sk.length > 0 && boards.map((b) => (
        <div key={b.title} className="card flush">
          <div style={{ padding: '12px 14px 0' }}><h2>{b.title}</h2></div>
          <div className="list">
            {b.rows.map(([id, v], i) => {
              const p = c.players[id];
              return (
                <button key={id} className="item" onClick={() => nav.push({ kind: 'player', id })}>
                  <span className="dim" style={{ width: 18 }}>{i + 1}</span>
                  <Badge teamId={p.orgId} size="sm" />
                  <span className="grow" style={{ fontWeight: p.orgId === c.userTeamId ? 700 : 400 }}>{p.first} {p.last} <span className="dim small">{p.pos}</span></span>
                  <b className="cond" style={{ fontSize: 20 }}>{v}</b>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

// ---------------- playoffs ----------------
function Playoffs({ c }: { c: Career }) {
  const nav = useNav();
  if (!c.series.length) {
    const rows = computeStandings(c.games);
    return (
      <>
        <div className="banner info">Playoffs start after the regular season. If the season ended today:</div>
        {(['East', 'West'] as const).map((conf) => {
          const pic = playoffPicture(rows, c.games, conf);
          return (
            <div className="card" key={conf}>
              <h2>{conf}</h2>
              {pic.top.map((t, i) => (
                <div key={i} className="row small" style={{ marginBottom: 6, flexWrap: 'wrap' }}>
                  <span className="dim" style={{ width: 90 }}>{pic.divs[i]}</span>
                  {t.map((r) => <Badge key={r.teamId} teamId={r.teamId} size="sm" />)}
                </div>
              ))}
              <div className="row small"><span className="dim" style={{ width: 90 }}>Wild cards</span>{pic.wild.map((r) => <Badge key={r.teamId} teamId={r.teamId} size="sm" />)}</div>
            </div>
          );
        })}
      </>
    );
  }
  const rounds = [1, 2, 3, 4];
  const names = ['First round', 'Second round', 'Conference finals', 'Cup Final'];
  return (
    <>
      {c.champion && (
        <div className="card row"><span style={{ fontSize: 30 }}>🏆</span><div className="grow"><b>{TEAM_BY_ID[c.champion].city} {TEAM_BY_ID[c.champion].name}</b><div className="small muted">{c.season + 1} champions</div></div><Badge teamId={c.champion} /></div>
      )}
      {rounds.filter((r) => c.series.some((s) => s.round === r)).reverse().map((r) => (
        <div className="card" key={r}>
          <h2>{names[r - 1]}</h2>
          <div className="stack">
            {c.series.filter((s) => s.round === r).map((s) => {
              const games = c.games.filter((g) => g.seriesId === s.id && g.result);
              const last = games[games.length - 1];
              return (
                <button key={s.id} className="row" style={{ width: '100%', padding: '6px 0', opacity: 1 }} onClick={() => last && nav.push({ kind: 'game', id: last.id })}>
                  <SeriesSide c={c} team={s.high} seed={s.highSeed} wins={s.wins[0]} won={s.winner === s.high} lost={!!s.winner && s.winner !== s.high} />
                  <span className="cond dim" style={{ fontSize: 18, fontWeight: 700 }}>{s.wins[0]}–{s.wins[1]}</span>
                  <SeriesSide c={c} team={s.low} seed={s.lowSeed} wins={s.wins[1]} won={s.winner === s.low} lost={!!s.winner && s.winner !== s.low} right />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

function SeriesSide({ c, team, seed, won, lost, right }: { c: Career; team: string; seed: string; wins: number; won: boolean; lost: boolean; right?: boolean }) {
  return (
    <span className="row grow" style={{ gap: 8, flexDirection: right ? 'row-reverse' : 'row', opacity: lost ? 0.45 : 1, textAlign: right ? 'right' : 'left' }}>
      <Badge teamId={team} size="sm" />
      <span className="grow">
        <span style={{ fontWeight: won || team === c.userTeamId ? 700 : 400 }}>{TEAM_BY_ID[team].abbr}</span> <span className="dim small">{seed}</span>
      </span>
    </span>
  );
}
