import { useEffect, useMemo, useRef, useState } from 'react';
import { dateOf } from '../domain/career';
import { name } from '../domain/lineup';
import { prettyDate } from '../domain/schedule';
import { periodName } from '../domain/sim/engine';
import { fmtSv, fmtToi } from '../domain/stats';
import { TEAM_BY_ID } from '../domain/teams';
import type { BoxScore, Career, Game, PbpEvent } from '../domain/types';
import { useStore } from '../store/store';
import { Badge, Seg, teamColor, TopBar } from './common';
import { useNav } from './nav';

export function GameScreen({ id }: { id: string }) {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  const g = c.games.find((x) => x.id === id)!;
  const box = c.boxes[id];
  const pbp = c.pbp[id];
  const [tab, setTab] = useState<'live' | 'summary' | 'box'>('summary');
  if (!g?.result || !box) return null;
  const series = g.seriesId ? c.series.find((s) => s.id === g.seriesId) : undefined;
  return (
    <>
      <TopBar title={`${TEAM_BY_ID[g.away].abbr} @ ${TEAM_BY_ID[g.home].abbr}`} sub={`${prettyDate(dateOf(c, g.day))}${series ? ' · Playoffs ' + id.split('-G')[1].replace(/^/, 'Game ') : ''}`} onBack={nav.pop} />
      <div className="screen">
        {tab !== 'live' && <Scoreboard g={g} />}
        <Seg value={tab} onChange={setTab} options={[['summary', 'Summary'], ['box', 'Box score'], ...(pbp ? ([['live', '▶ Live feed']] as Array<['live', string]>) : [])]} />
        {tab === 'summary' && <Summary c={c} g={g} box={box} />}
        {tab === 'box' && <Box c={c} g={g} box={box} />}
        {tab === 'live' && pbp && <Live c={c} g={g} pbp={pbp} />}
        {!pbp && <p className="small dim">Play-by-play is kept for your team's games this season.</p>}
      </div>
    </>
  );
}

function Scoreboard({ g }: { g: Game }) {
  const r = g.result!;
  return (
    <div className="hero" style={{ ['--tc' as string]: teamColor(r.home > r.away ? g.home : g.away) }}>
      <div className="row">
        <div style={{ textAlign: 'center', width: 70 }}><Badge teamId={g.away} size="lg" /><div className="small muted" style={{ marginTop: 4 }}>{TEAM_BY_ID[g.away].name}</div></div>
        <div className="grow" style={{ textAlign: 'center' }}>
          <div className="big-score">{r.away} – {r.home}</div>
          <div className="small muted cond" style={{ letterSpacing: '.12em', textTransform: 'uppercase' }}>Final{r.decided !== 'REG' ? ` / ${r.decided}` : ''}{r.so ? ` (${r.so.away}-${r.so.home})` : ''}</div>
        </div>
        <div style={{ textAlign: 'center', width: 70 }}><Badge teamId={g.home} size="lg" /><div className="small muted" style={{ marginTop: 4 }}>{TEAM_BY_ID[g.home].name}</div></div>
      </div>
    </div>
  );
}

const clock = (sec: number, period: number) => {
  const start = period <= 3 ? (period - 1) * 1200 : 3600 + (period - 4) * 1200;
  const len = period <= 3 ? 1200 : 1200;
  const left = Math.max(0, start + len - sec);
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};
const elapsed = (inPeriod: number) => `${Math.floor(inPeriod / 60)}:${String(inPeriod % 60).padStart(2, '0')}`;

function Summary({ c, g, box }: { c: Career; g: Game; box: BoxScore }) {
  const nav = useNav();
  const r = g.result!;
  const teams = [g.home, g.away];
  const per = r.periods;
  const team = (s: 0 | 1) => TEAM_BY_ID[teams[s]].abbr;
  return (
    <>
      <div className="card flush scroll-x">
        <table className="t">
          <thead><tr><th>Scoring</th>{per.map((_, i) => <th key={i}>{i < 3 ? i + 1 : i === 3 ? 'OT' : `${i - 2}OT`}</th>)}{r.so && <th>SO</th>}<th>T</th><th>SOG</th></tr></thead>
          <tbody>
            {([1, 0] as const).map((s) => (
              <tr key={s}>
                <td><span className="row" style={{ gap: 6 }}><Badge teamId={teams[s]} size="sm" />{team(s)}</span></td>
                {per.map((p, i) => <td key={i}>{p[s]}</td>)}
                {r.so && <td>{s === 0 ? r.so.home : r.so.away}</td>}
                <td className="b">{s === 0 ? r.home : r.away}</td>
                <td>{r.shots[s]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>Three stars</h2>
        {r.stars.map((id, i) => {
          const p = c.players[id];
          const line = box.players.flat().find((x) => x.pid === id);
          const desc = line?.sk ? `${line.sk.g} G, ${line.sk.a} A, ${line.sk.sog} SOG` : line?.gk ? `${line.gk.sa - line.gk.ga} saves on ${line.gk.sa}` : '';
          return (
            <button key={id} className="row" style={{ width: '100%', padding: '5px 0' }} onClick={() => nav.push({ kind: 'player', id })}>
              <span style={{ width: 26 }}>{'⭐'.repeat(1)}</span><b className="cond" style={{ width: 18 }}>{i + 1}</b>
              <Badge teamId={p.orgId} size="sm" />
              <span className="grow" style={{ textAlign: 'left' }}>{p.first} {p.last}</span>
              <span className="small muted">{desc}</span>
            </button>
          );
        })}
      </div>
      <div className="card">
        <h2>Goals</h2>
        {box.goals.length === 0 && <div className="muted">No goals.</div>}
        {box.goals.map((x, i) => (
          <div key={i} className="row" style={{ padding: '6px 0', borderBottom: '1px solid rgba(36,48,73,.5)', alignItems: 'flex-start' }}>
            <span className="small dim" style={{ width: 62 }}>{x.period <= 3 ? `P${x.period}` : x.period === 4 ? 'OT' : `${x.period - 3}OT`} {elapsed(x.time)}</span>
            <Badge teamId={teams[x.team]} size="sm" />
            <div className="grow">
              <b>{name(c, x.scorer)}</b>{' '}
              {x.strength !== 'EV' && <span className="pill gold">{x.strength}</span>} {x.en && <span className="pill">EN</span>}
              <div className="small muted">{x.assists.length ? x.assists.map((a) => name(c, a)).join(', ') : 'Unassisted'}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Team stats</h2>
        {([
          ['Shots', 'sog'], ['Shot attempts', 'att'], ['Power play', 'pp'], ['PIM', 'pim'], ['Faceoffs won', 'fow'], ['Hits', 'hits'], ['Blocks', 'blk'],
        ] as const).map(([label, k]) => {
          const v = (s: 0 | 1) => (k === 'pp' ? `${box.teams[s].ppg}/${box.teams[s].ppOpp}` : String(box.teams[s][k]));
          return (
            <div key={k} className="row between" style={{ padding: '5px 0', borderBottom: '1px solid rgba(36,48,73,.4)' }}>
              <b className="num" style={{ width: 60 }}>{v(1)}</b><span className="small muted">{label}</span><b className="num" style={{ width: 60, textAlign: 'right' }}>{v(0)}</b>
            </div>
          );
        })}
      </div>
      {box.penalties.length > 0 && (
        <div className="card">
          <h2>Penalties</h2>
          {box.penalties.map((p, i) => (
            <div key={i} className="row small" style={{ padding: '4px 0' }}>
              <span className="dim" style={{ width: 62 }}>{p.period <= 3 ? `P${p.period}` : 'OT'} {elapsed(p.time)}</span>
              <Badge teamId={teams[p.team]} size="sm" />
              <span className="grow">{name(c, p.pid)} · {p.infraction}</span><span className="muted">{p.minutes} min</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Box({ c, g, box }: { c: Career; g: Game; box: BoxScore }) {
  const nav = useNav();
  const [side, setSide] = useState<'1' | '0'>(g.away === c.userTeamId ? '1' : '0');
  const s = +side as 0 | 1;
  const lines = box.players[s];
  const sk = lines.filter((l) => l.sk).sort((a, b) => (c.players[a.pid].pos === 'D' ? 1 : 0) - (c.players[b.pid].pos === 'D' ? 1 : 0) || b.sk!.toi - a.sk!.toi);
  const gk = lines.filter((l) => l.gk);
  return (
    <>
      <Seg value={side} onChange={setSide} options={[['1', TEAM_BY_ID[g.away].name], ['0', TEAM_BY_ID[g.home].name]]} />
      <div className="card flush scroll-x">
        <table className="t">
          <thead><tr><th>Skater</th><th>G</th><th>A</th><th>+/-</th><th>SOG</th><th>HIT</th><th>BLK</th><th>PIM</th><th>FO</th><th>TOI</th><th>PP</th></tr></thead>
          <tbody>
            {sk.map((l) => {
              const x = l.sk!, p = c.players[l.pid];
              return (
                <tr key={l.pid} className="tap" onClick={() => nav.push({ kind: 'player', id: l.pid })}>
                  <td>{p.first[0]}. {p.last} <span className="dim">{p.pos}</span></td>
                  <td className={x.g ? 'b' : ''}>{x.g}</td><td className={x.a ? 'b' : ''}>{x.a}</td><td>{x.pm > 0 ? '+' + x.pm : x.pm}</td><td>{x.sog}</td><td>{x.hits}</td><td>{x.blk}</td><td>{x.pim}</td>
                  <td>{x.fow + x.fol ? `${x.fow}-${x.fol}` : ''}</td><td>{fmtToi(x.toi)}</td><td className="muted">{fmtToi(x.toiPP)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="card flush scroll-x">
        <table className="t">
          <thead><tr><th>Goalie</th><th>Dec</th><th>SA</th><th>GA</th><th>SV</th><th>SV%</th><th>TOI</th></tr></thead>
          <tbody>
            {gk.map((l) => {
              const x = l.gk!, p = c.players[l.pid];
              return (
                <tr key={l.pid} className="tap" onClick={() => nav.push({ kind: 'player', id: l.pid })}>
                  <td>{p.first[0]}. {p.last}</td><td>{x.w ? 'W' : x.l ? 'L' : x.otl ? 'OTL' : '—'}</td><td>{x.sa}</td><td>{x.ga}</td><td>{x.sa - x.ga}</td><td className="b">{x.sa ? fmtSv((x.sa - x.ga) / x.sa) : '—'}</td><td>{fmtToi(x.toi)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ---------------- live feed ----------------
const KEY = new Set(['goal', 'penalty', 'period', 'end', 'shootout', 'pull', 'goalie']);
const SPEEDS: Array<[string, number]> = [['1×', 30], ['3×', 90], ['10×', 300]];

function Live({ c, g, pbp }: { c: Career; g: Game; pbp: PbpEvent[] }) {
  const [i, setI] = useState(0); // events shown
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [all, setAll] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!playing || i >= pbp.length) return;
    const cur = pbp[i - 1], next = pbp[i];
    const gap = cur ? Math.max(0, next.t - cur.t) : 0;
    const ms = Math.min(1500, (gap * 1000) / SPEEDS[speed][1]) + (next.k === 'goal' ? 900 : next.k === 'period' ? 500 : 0);
    timer.current = setTimeout(() => setI((x) => x + 1), ms);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [i, playing, speed, pbp]);
  const shown = pbp.slice(0, i);
  const last = shown[shown.length - 1];
  const score = last?.score ?? [0, 0];
  const period = last?.p ?? 1;
  const done = i >= pbp.length;
  const shots = useMemo(() => {
    const s = [0, 0];
    for (const e of shown) if ((e.k === 'save' || e.k === 'goal') && e.team !== undefined) s[e.team]++;
    return s;
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const feed = shown.filter((e) => all || KEY.has(e.k) || (e.k === 'save' && (e.x ?? 0) > 72)).reverse();
  return (
    <>
      <div className="hero" style={{ ['--tc' as string]: teamColor(score[0] >= score[1] ? g.home : g.away), padding: 12 }}>
        <div className="row">
          <Badge teamId={g.away} />
          <div className="grow" style={{ textAlign: 'center' }}>
            <div className="big-score" style={{ fontSize: 40 }}>{score[1]} – {score[0]}</div>
            <div className="small muted cond" style={{ letterSpacing: '.1em', textTransform: 'uppercase' }}>
              {done ? 'Final' : `${periodName(period, g.kind)} · ${last ? clock(last.t, period) : '20:00'}`} · SOG {shots[1]}-{shots[0]}
            </div>
          </div>
          <Badge teamId={g.home} />
        </div>
      </div>
      <ShotMap events={shown} g={g} />
      <div className="row" style={{ margin: '10px 0' }}>
        <button className="btn sm" onClick={() => (done ? (setI(0), setPlaying(true)) : setPlaying(!playing))}>{done ? '↺ Replay' : playing ? '❚❚ Pause' : '▶ Play'}</button>
        <div className="seg grow" style={{ margin: 0 }}>
          {SPEEDS.map(([l], n) => <button key={l} className={speed === n ? 'on' : ''} onClick={() => setSpeed(n)}>{l}</button>)}
        </div>
        <button className="btn sm" onClick={() => setI(pbp.length)}>Skip ⏭</button>
      </div>
      <div className="card" style={{ padding: '6px 12px' }}>
        <div className="row between" style={{ padding: '4px 0 6px' }}>
          <span className="small dim">{all ? 'Every event' : 'Highlights'}</span>
          <button className="small" style={{ color: 'var(--accent)' }} onClick={() => setAll(!all)}>{all ? 'Highlights only' : 'Show everything'}</button>
        </div>
        <div className="feed">
          {feed.map((e, n) => (
            <div key={pbp.length - n} className={`ev ${e.k === 'goal' ? 'goal' : e.k === 'penalty' ? 'pen' : e.k === 'period' || e.k === 'end' ? 'per' : ''}`}>
              <span className="clock">{e.k === 'period' || e.k === 'end' || e.k === 'shootout' ? '' : clock(e.t, e.p)}</span>
              <span>{e.team !== undefined && e.k !== 'period' ? <b className="dim">{TEAM_BY_ID[e.team === 0 ? g.home : g.away].abbr} </b> : null}{e.txt}</span>
            </div>
          ))}
          {!feed.length && <div className="muted small" style={{ padding: 8 }}>Puck drop…</div>}
        </div>
      </div>
      <p className="small dim">{c.players[g.result!.stars[0]] && done ? `First star: ${name(c, g.result!.stars[0])}` : ''}</p>
    </>
  );
}

function ShotMap({ events, g }: { events: PbpEvent[]; g: Game }) {
  const W = 200, H = 85;
  const pts = events.filter((e) => e.x !== undefined && e.team !== undefined && (e.k === 'save' || e.k === 'goal' || e.k === 'miss' || e.k === 'block'));
  return (
    <svg className="rink" viewBox={`-${W / 2 + 2} -${H / 2 + 2} ${W + 4} ${H + 4}`} role="img" aria-label="Shot map">
      <rect x={-W / 2} y={-H / 2} width={W} height={H} rx={28} fill="#0f1a28" stroke="#2b3b57" strokeWidth={1} />
      <line x1={0} y1={-H / 2} x2={0} y2={H / 2} stroke="#7a2531" strokeWidth={1.2} />
      <line x1={-25} y1={-H / 2} x2={-25} y2={H / 2} stroke="#24497a" strokeWidth={1.2} />
      <line x1={25} y1={-H / 2} x2={25} y2={H / 2} stroke="#24497a" strokeWidth={1.2} />
      <line x1={-89} y1={-38} x2={-89} y2={38} stroke="#7a2531" strokeWidth={0.6} />
      <line x1={89} y1={-38} x2={89} y2={38} stroke="#7a2531" strokeWidth={0.6} />
      <circle r={15} fill="none" stroke="#24497a" strokeWidth={0.6} />
      {[-69, 69].map((x) => [-22, 22].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={15} fill="none" stroke="#3a2530" strokeWidth={0.5} />))}
      <path d="M -89 -4 A 5 4 0 0 1 -89 4 Z" fill="#1d4f8a" opacity={0.6} transform="scale(-1,1)" />
      <path d="M 89 -4 A 5 4 0 0 0 89 4 Z" fill="#1d4f8a" opacity={0.6} transform="scale(-1,1)" />
      <rect x={-93} y={-3} width={4} height={6} fill="none" stroke="#c9d3e3" strokeWidth={0.5} />
      <rect x={89} y={-3} width={4} height={6} fill="none" stroke="#c9d3e3" strokeWidth={0.5} />
      <text x={-W / 2 + 6} y={H / 2 - 5} fontSize={7} fill="#5d6a82" fontFamily="Barlow Condensed">{TEAM_BY_ID[g.away].abbr} shoots ←</text>
      <text x={W / 2 - 6} y={H / 2 - 5} fontSize={7} fill="#5d6a82" textAnchor="end" fontFamily="Barlow Condensed">→ {TEAM_BY_ID[g.home].abbr} shoots</text>
      {pts.map((e, n) => {
        const sx = e.team === 0 ? e.x! : -e.x!;
        const sy = e.team === 0 ? e.y! : -e.y!;
        const col = teamColor(e.team === 0 ? g.home : g.away);
        if (e.k === 'goal') return <g key={n}><circle cx={sx} cy={sy} r={3.6} fill={col} stroke="#fff" strokeWidth={1} /></g>;
        if (e.k === 'save') return <circle key={n} cx={sx} cy={sy} r={1.9} fill="none" stroke={col} strokeWidth={0.9} opacity={0.85} />;
        return <path key={n} d={`M${sx - 1.4} ${sy - 1.4}L${sx + 1.4} ${sy + 1.4}M${sx + 1.4} ${sy - 1.4}L${sx - 1.4} ${sy + 1.4}`} stroke={col} strokeWidth={0.6} opacity={0.5} />;
      })}
    </svg>
  );
}
