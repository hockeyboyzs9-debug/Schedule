import { useMemo } from 'react';
import { activeCount, callUp, sendDown } from '../domain/career';
import { NHL_ROSTER_MAX } from '../domain/lineup';
import { ageOn, goalieOf, ovr } from '../domain/ratings';
import { fmtSv, fmtToi, gaa, svPct } from '../domain/stats';
import { TEAM_BY_ID } from '../domain/teams';
import { GOALIE_ATTRS, SKATER_ATTRS, type Player } from '../domain/types';
import { command, useStore } from '../store/store';
import { Badge, TopBar } from './common';
import { useNav } from './nav';

const LABEL: Record<string, string> = {
  skating: 'Skating', shooting: 'Shooting', passing: 'Passing', handling: 'Puck handling', offIQ: 'Offensive IQ', defIQ: 'Defensive IQ',
  physical: 'Physical', blocking: 'Shot blocking', faceoffs: 'Faceoffs', discipline: 'Discipline', endurance: 'Endurance', durability: 'Durability',
  reflexes: 'Reflexes', positioning: 'Positioning', rebound: 'Rebound control', puckPlay: 'Puck playing', consistency: 'Consistency',
};
const POS: Record<string, string> = { C: 'Center', LW: 'Left wing', RW: 'Right wing', D: 'Defence', G: 'Goalie' };

export function PlayerScreen({ id }: { id: string }) {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  const p = c.players[id];
  const rows = useMemo(() => Object.values(c.stats).filter((e) => e.pid === id), [c.revision, id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null;
  const mine = p.orgId === c.userTeamId;
  const t = TEAM_BY_ID[p.orgId];
  const rating = p.pos === 'G' ? Math.round(goalieOf(p)) : ovr(p);
  const attrs = (p.pos === 'G' ? GOALIE_ATTRS : SKATER_ATTRS) as readonly string[];
  return (
    <>
      <TopBar title={`${p.first} ${p.last}`} sub={`#${p.number} · ${POS[p.pos]} · ${t.city} ${t.name}${p.level === 'AHL' ? ' (AHL)' : ''}`} onBack={nav.pop} right={<Badge teamId={p.orgId} />} />
      <div className="screen">
        <div className="hero" style={{ ['--tc' as string]: t.colors[0] }}>
          <div className="row">
            <div style={{ textAlign: 'center' }}>
              <div className="big-score" style={{ fontSize: 54 }}>{rating}</div>
              <div className="small muted cond" style={{ letterSpacing: '.12em' }}>OVERALL</div>
            </div>
            <div className="grow small" style={{ paddingLeft: 10 }}>
              <div>Age {ageOn(p, c.startDate)} · born {p.birth}</div>
              <div className="muted">{p.nat} · {p.pos === 'G' ? 'Catches' : 'Shoots'} {p.shoots}{p.height ? ` · ${Math.floor(p.height / 12)}'${p.height % 12}" ${p.weight} lb` : ''}</div>
              <div style={{ marginTop: 6 }}>
                <span className={`pill ${p.level === 'NHL' ? 'blue' : ''}`}>{p.level === 'JR' ? 'Prospect' : p.level}</span>{' '}
                {p.real === false && <span className="pill">Fictional</span>}{p.est && <span className="pill gold">Estimated</span>}{' '}
                {p.injury ? <span className="pill red">{p.injury.desc} · out ~{p.injury.gamesLeft} g</span> : <span className="pill green">Healthy</span>}
              </div>
            </div>
          </div>
          {mine && (
            <div className="row" style={{ marginTop: 12 }}>
              {p.level === 'AHL' ? (
                <button className="btn sm grow" onClick={() => command((x) => callUp(x, id))}>Call up to NHL{activeCount(c, c.userTeamId) >= NHL_ROSTER_MAX ? ' (roster full)' : ''}</button>
              ) : (
                <button className="btn sm grow" onClick={() => command((x) => sendDown(x, id))}>Send down to AHL</button>
              )}
            </div>
          )}
          {mine && <div className="small dim" style={{ marginTop: 6 }}>Waivers and contract rules for roster moves arrive with contracts (build step 2).</div>}
        </div>
        <div className="card">
          <h2>Ratings</h2>
          {attrs.map((k) => <Attr key={k} label={LABEL[k]} v={p.attrs[k as keyof Player['attrs']] ?? 50} />)}
          <div className="small dim" style={{ marginTop: 6 }}>Potential and scouting arrive in build step 3.</div>
        </div>
        <div className="card flush scroll-x">
          <div style={{ padding: '12px 14px 0' }}><h2>2026-27</h2></div>
          {!rows.length && <div className="muted" style={{ padding: '0 14px 14px' }}>No games yet.</div>}
          {rows.length > 0 && p.pos !== 'G' && (
            <table className="t">
              <thead><tr><th>Split</th><th>GP</th><th>G</th><th>A</th><th>P</th><th>+/-</th><th>PIM</th><th>SOG</th><th>S%</th><th>PPP</th><th>TOI</th></tr></thead>
              <tbody>
                {rows.filter((e) => e.sk).map((e) => {
                  const s = e.sk!;
                  return (
                    <tr key={e.teamId + e.level + e.kind}>
                      <td>{e.level} {e.kind === 'PO' ? 'playoffs' : ''} <span className="dim">{TEAM_BY_ID[e.teamId].abbr}</span></td>
                      <td>{s.gp}</td><td>{s.g}</td><td>{s.a}</td><td className="b">{s.g + s.a}</td><td>{s.pm > 0 ? '+' + s.pm : s.pm}</td><td>{s.pim}</td><td>{s.sog}</td>
                      <td>{s.sog ? ((s.g / s.sog) * 100).toFixed(1) : '—'}</td><td>{s.ppg + s.ppa}</td><td>{e.level === 'NHL' ? fmtToi(s.toi / Math.max(1, s.gp)) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {rows.length > 0 && p.pos === 'G' && (
            <table className="t">
              <thead><tr><th>Split</th><th>GP</th><th>W</th><th>L</th><th>OTL</th><th>SV%</th><th>GAA</th><th>SO</th></tr></thead>
              <tbody>
                {rows.filter((e) => e.gk).map((e) => {
                  const g = e.gk!;
                  return (
                    <tr key={e.teamId + e.level + e.kind}>
                      <td>{e.level} {e.kind === 'PO' ? 'playoffs' : ''}</td><td>{g.gp}</td><td>{g.w}</td><td>{g.l}</td><td>{g.otl}</td><td className="b">{fmtSv(svPct(g))}</td><td>{gaa(g).toFixed(2)}</td><td>{g.so}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

function Attr({ label, v }: { label: string; v: number }) {
  const r = Math.round(v);
  const col = r >= 82 ? '#2ecc71' : r >= 72 ? '#3d8bff' : r >= 62 ? '#8b98b0' : '#ff5468';
  return (
    <div className="attr">
      <span className="muted">{label}</span>
      <span className="bar"><i style={{ width: `${r}%`, background: col }} /></span>
      <b className="num" style={{ textAlign: 'right' }}>{r}</b>
    </div>
  );
}
