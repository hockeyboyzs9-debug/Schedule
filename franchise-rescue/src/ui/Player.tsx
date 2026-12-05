import { useMemo, useState } from 'react';
import { activeCount, callUp, needsWaivers, sendDown } from '../domain/career';
import { money } from '../domain/cba';
import { buyoutCost, capSeason, isUfaAtExpiry, marketValue } from '../domain/contracts';
import { buyout } from '../domain/offseason';
import { tradeOpen } from '../domain/trade';
import { potEstimate, potLabel } from '../domain/develop';
import { signElc } from '../domain/draft';
import { contractLine, teamName, yrs } from './Cap';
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
  const rows = useMemo(() => Object.values(c.stats).filter((e) => e.pid === id).sort((a, b) => b.season - a.season || (a.kind < b.kind ? -1 : 1)), [c.revision, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmBuyout, setConfirmBuyout] = useState(false);
  if (!p) return null;
  const mine = p.orgId === c.userTeamId;
  const t = TEAM_BY_ID[p.orgId] ?? { city: '', name: teamName(p.orgId), colors: ['#334', '#223'] };
  const ct = p.contract;
  const bo = mine && ct ? buyoutCost(p, capSeason(c)) : null;
  const act = (r: string | null | undefined) => setMsg(r ?? null);
  const pe = potEstimate(c, p);
  const shown = p.orgId === 'DRAFT' || (p.level === 'JR' && !mine) ? pe.ovr : null;
  const rating = p.pos === 'G' ? Math.round(goalieOf(p)) : ovr(p);
  const attrs = (p.pos === 'G' ? GOALIE_ATTRS : SKATER_ATTRS) as readonly string[];
  return (
    <>
      <TopBar title={`${p.first} ${p.last}`} sub={`#${p.number} · ${POS[p.pos]} · ${t.city} ${t.name}${p.level === 'AHL' ? ' (AHL)' : ''}`} onBack={nav.pop} right={TEAM_BY_ID[p.orgId] ? <Badge teamId={p.orgId} /> : undefined} />
      <div className="screen">
        <div className="hero" style={{ ['--tc' as string]: t.colors[0] }}>
          <div className="row">
            <div style={{ textAlign: 'center' }}>
              <div className="big-score" style={{ fontSize: 54 }}>{shown ?? rating}</div>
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
                <button className="btn sm grow" onClick={() => act(command((x) => callUp(x, id)))}>Call up to NHL{activeCount(c, c.userTeamId) >= NHL_ROSTER_MAX ? ' (roster full)' : ''}</button>
              ) : (
                <button className="btn sm grow" onClick={() => act(command((x) => sendDown(x, id)))}>Send down to AHL{needsWaivers(c, p) ? ' (waivers)' : ''}</button>
              )}
            </div>
          )}
          {msg && <div className="banner info small" style={{ marginTop: 8 }}>{msg}</div>}
        </div>
        <div className="card">
          <h2>Contract</h2>
          <div>{contractLine(p)}</div>
          {ct && <div className="small muted" style={{ marginTop: 4 }}>{ct.est ? 'Estimated contract · ' : ''}Becomes {isUfaAtExpiry(p, ct) ? 'an unrestricted' : 'a restricted'} free agent after {yrs(ct.end)} · market value about {money(marketValue(p, capSeason(c)))}</div>}
          {p.level !== 'JR' && ct && <div className="small muted">{needsWaivers(c, p) ? 'Must clear waivers to go to the AHL.' : 'Waiver-exempt.'}</div>}
          <div className="row wrap" style={{ marginTop: 10, gap: 8 }}>
            {!mine && TEAM_BY_ID[p.orgId] && <button className="btn sm grow" disabled={!!tradeOpen(c)} onClick={() => nav.push({ kind: 'trade', partner: p.orgId, want: id })}>Trade for him</button>}
            {p.orgId === 'FA' && <button className="btn sm grow" onClick={() => nav.push({ kind: 'fa' })}>Free-agent list</button>}
            {mine && <button className="btn sm grow" disabled={!!tradeOpen(c)} onClick={() => nav.push({ kind: 'shop', pid: id })}>Shop him (Trade Finder)</button>}
            {mine && bo && <button className="btn sm grow" onClick={() => setConfirmBuyout(true)}>Buy out</button>}
            {mine && p.level === 'JR' && !ct && <button className="btn sm primary grow" onClick={() => act(command((x) => signElc(x, id)) ?? `${p.last} signed an entry-level contract.`)}>Sign entry-level contract</button>}
            {mine && p.level === 'JR' && ct && <button className="btn sm grow" onClick={() => act(command((x) => callUp(x, id)) ?? `${p.last} joins the NHL roster.`)}>Call up to NHL</button>}
          </div>
          {confirmBuyout && bo && (
            <div className="banner err small" style={{ marginTop: 8, display: 'block' }}>
              Buying out {p.last} frees his roster spot but leaves {money(bo.perYear)} of dead cap for {bo.years} seasons.
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn sm grow" onClick={() => setConfirmBuyout(false)}>Cancel</button>
                <button className="btn sm primary grow" onClick={() => { const r = command((x) => buyout(x, id)); setConfirmBuyout(false); act(r?.text); }}>Buy out</button>
              </div>
            </div>
          )}
        </div>
        <div className="card">
          <h2>Ratings</h2>
          {p.orgId !== 'DRAFT' && attrs.map((k) => <Attr key={k} label={LABEL[k]} v={p.attrs[k as keyof Player['attrs']] ?? 50} />)}
          <div className="row between" style={{ marginTop: 10 }}>
            <span className="muted">Potential (your scouts)</span>
            <b>{potLabel(pe)}</b>
          </div>
          {p.hist && p.hist.length > 0 && <div className="small muted" style={{ marginTop: 4 }}>Overall by season: {p.hist.map(([s, o]) => `${yrs(s)} ${o}`).join(' · ')} · now {rating}</div>}
          {p.draft && <div className="small muted" style={{ marginTop: 4 }}>Drafted {p.draft.year}, round {p.draft.round}, #{p.draft.overall} by {TEAM_BY_ID[p.draft.teamId]?.name}</div>}
          {p.orgId === 'DRAFT' && <div className="small dim" style={{ marginTop: 4 }}>Draft prospect: ratings are your scouts' estimate. Scout him from the Scouting screen to narrow it.</div>}
        </div>
        <div className="card flush scroll-x">
          <div style={{ padding: '12px 14px 0' }}><h2>Stats</h2></div>
          {!rows.length && <div className="muted" style={{ padding: '0 14px 14px' }}>No games yet.</div>}
          {rows.length > 0 && p.pos !== 'G' && (
            <table className="t">
              <thead><tr><th>Split</th><th>GP</th><th>G</th><th>A</th><th>P</th><th>+/-</th><th>PIM</th><th>SOG</th><th>S%</th><th>PPP</th><th>TOI</th></tr></thead>
              <tbody>
                {rows.filter((e) => e.sk).map((e) => {
                  const s = e.sk!;
                  return (
                    <tr key={e.season + e.teamId + e.level + e.kind}>
                      <td>{yrs(e.season)} {e.level}{e.kind === 'PO' ? ' PO' : ''} <span className="dim">{TEAM_BY_ID[e.teamId]?.abbr}</span></td>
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
                    <tr key={e.season + e.teamId + e.level + e.kind}>
                      <td>{yrs(e.season)} {e.level}{e.kind === 'PO' ? ' PO' : ''} <span className="dim">{TEAM_BY_ID[e.teamId]?.abbr}</span></td><td>{g.gp}</td><td>{g.w}</td><td>{g.l}</td><td>{g.otl}</td><td className="b">{fmtSv(svPct(g))}</td><td>{gaa(g).toFixed(2)}</td><td>{g.so}</td>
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
