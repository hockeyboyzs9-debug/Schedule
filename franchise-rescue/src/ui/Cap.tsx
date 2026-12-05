import { useState } from 'react';
import { capYear, CBA, maxTerm, money } from '../domain/cba';
import { askingPrice, capSeason, capSheet, isUfaAtExpiry, marketValue, preferredYears, quality } from '../domain/contracts';
import { fullName } from '../domain/lineup';
import { pickLabel } from '../domain/trade';
import { TEAM_BY_ID } from '../domain/teams';
import type { Career, Player } from '../domain/types';
import { Sheet } from './common';
import { useNav } from './nav';

export const teamName = (id: string) => (id === 'FA' ? 'Free agent' : id === 'RET' ? 'Retired' : id === 'DRAFT' ? 'Draft prospect' : TEAM_BY_ID[id] ? `${TEAM_BY_ID[id].city} ${TEAM_BY_ID[id].name}` : id);
export const yrs = (s: number) => `${String(s).slice(2)}-${String(s + 1).slice(2)}`;

export function contractLine(p: Player) {
  const ct = p.contract;
  if (!ct) return p.level === 'JR' ? 'Unsigned prospect (rights held)' : 'No contract';
  return `${money(ct.aav)} × ${ct.end - ct.start + 1} yr · through ${yrs(ct.end)}${ct.kind === 'ELC' ? ' · ELC' : ''}${ct.clause ? ' · ' + ct.clause : ''}${ct.retainedPct ? ` · ${Math.round(ct.retainedPct * 100)}% retained elsewhere` : ''}`;
}

export function CapBar({ c, teamId }: { c: Career; teamId: string }) {
  const season = capSeason(c);
  const s = capSheet(c, teamId, season);
  const pct = Math.min(100, (s.payroll / s.cap) * 100);
  const floorPct = (s.floor / s.cap) * 100;
  const over = s.space < 0;
  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Salary cap {yrs(season)}</h2>
        <span className={`pill ${over ? 'red' : s.payroll < s.floor ? 'gold' : 'green'}`}>{over ? 'Over cap' : s.payroll < s.floor ? 'Below floor' : 'Compliant'}</span>
      </div>
      <div className="capbar"><i style={{ width: `${pct}%`, background: over ? 'var(--bad)' : 'var(--accent)' }} /><b style={{ left: `${floorPct}%` }} /></div>
      <div className="row between small">
        <span>Payroll <b>{money(s.payroll)}</b></span>
        <span>Space <b style={{ color: over ? 'var(--bad)' : 'var(--good)' }}>{money(s.space)}</b></span>
        <span className="muted">Cap {money(s.cap)}</span>
      </div>
      <div className="row between small muted" style={{ marginTop: 4 }}>
        <span>Floor {money(s.floor)}</span>
        <span>Contracts {s.contracts}/{CBA.maxContracts}</span>
        {s.dead > 0 && <span>Dead {money(s.dead)}</span>}
        {s.ltir > 0 && <span>LTIR relief {money(s.ltir)}</span>}
      </div>
      {capYear(season).status === 'unverified' && <div className="small dim" style={{ marginTop: 6 }}>Cap and floor are league-announced or projected figures (unverified). Contracts marked “est.” are estimates.</div>}
    </div>
  );
}

export function CapView({ c, teamId }: { c: Career; teamId: string }) {
  const nav = useNav();
  const season = capSeason(c);
  const players = Object.values(c.players).filter((p) => p.orgId === teamId && p.contract && p.contract.end >= season);
  const groups: Array<[string, Player[]]> = [
    ['NHL', players.filter((p) => p.level === 'NHL')],
    ['AHL', players.filter((p) => p.level === 'AHL')],
  ];
  const dead = c.deadCap.filter((d) => d.teamId === teamId && d.end >= season);
  const picks = c.picks.filter((p) => p.owner === teamId).sort((a, b) => a.year - b.year || a.round - b.round);
  const years = [season, season + 1, season + 2, season + 3];
  return (
    <>
      <CapBar c={c} teamId={teamId} />
      {groups.map(([g, list]) => (
        <div className="card flush scroll-x" key={g}>
          <div style={{ padding: '12px 14px 0' }}><h2>{g} contracts</h2></div>
          <table className="t">
            <thead><tr><th>Player</th>{years.map((y) => <th key={y}>{yrs(y)}</th>)}</tr></thead>
            <tbody>
              {list.sort((a, b) => b.contract!.aav - a.contract!.aav).map((p) => (
                <tr key={p.id} className="tap" onClick={() => nav.push({ kind: 'player', id: p.id })}>
                  <td><span className="ellipsis" style={{ maxWidth: 130, display: 'inline-block' }}>{p.last}</span> <span className="dim">{p.pos}{p.contract!.clause ? ' ' + p.contract!.clause : ''}</span></td>
                  {years.map((y) => {
                    const on = p.contract!.start <= y && p.contract!.end >= y;
                    const last = p.contract!.end + 1 === y;
                    return <td key={y} className={on ? 'num' : 'dim'}>{on ? money(p.contract!.aav).replace('$', '') : last ? (isUfaAtExpiry(p, p.contract!) ? 'UFA' : 'RFA') : ''}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {dead.length > 0 && (
        <div className="card">
          <h2>Dead cap</h2>
          {dead.map((d, i) => (
            <div key={i} className="row between small" style={{ padding: '4px 0' }}>
              <span>{fullName(c.players[d.pid])} <span className="dim">({d.reason})</span></span>
              <span>{money(d.amount)} through {yrs(d.end)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="card">
        <h2>Draft picks</h2>
        <div className="row wrap" style={{ gap: 6 }}>
          {picks.map((p) => <span key={p.id} className="pill">{pickLabel(p)}</span>)}
          {!picks.length && <span className="muted">None</span>}
        </div>
      </div>
    </>
  );
}

/** Offer form: cap hit and years, with the player's asking price as a guide. */
export function OfferSheet({ c, p, teamId, kind, onSubmit, onClose }: { c: Career; p: Player; teamId: string; kind: 'resign' | 'fa'; onSubmit: (aav: number, years: number) => string; onClose: () => void }) {
  const season = c.season + 1;
  const ufa = kind === 'fa' || (p.contract ? isUfaAtExpiry(p, p.contract) : true);
  const ask = askingPrice(c, p, teamId, season, ufa);
  const [aav, setAav] = useState(ask);
  const [years, setYears] = useState(Math.min(preferredYears(p, season), maxTerm(kind === 'resign')));
  const [msg, setMsg] = useState<string | null>(null);
  const min = capYear(season).minSalary;
  const max = Math.round(capYear(season).upper * CBA.maxSalaryPct);
  const step = (d: number) => setAav((v) => Math.max(min, Math.min(max, Math.round((v + d) / 50_000) * 50_000)));
  return (
    <Sheet onClose={onClose}>
      <div className="h2">{kind === 'resign' ? 'Re-sign' : 'Offer'} {fullName(p)}</div>
      <div className="small muted">{p.pos} · quality {Math.round(quality(p))} · {ufa ? 'UFA' : 'RFA'} · market value about {money(marketValue(p, season))}</div>
      <div className="small" style={{ margin: '8px 0' }}>Agent's ask: <b>{money(ask)}</b> for about <b>{preferredYears(p, season)}</b> years</div>
      <div className="row between" style={{ margin: '12px 0' }}>
        <button className="btn sm" onClick={() => step(-250_000)}>−250K</button>
        <div className="big-score" style={{ fontSize: 30 }}>{money(aav)}</div>
        <button className="btn sm" onClick={() => step(250_000)}>+250K</button>
      </div>
      <input type="range" min={min} max={Math.min(max, Math.max(ask * 2, min * 4))} step={50_000} value={aav} onChange={(e) => setAav(+e.target.value)} style={{ width: '100%' }} aria-label="Cap hit" />
      <div className="row between" style={{ margin: '10px 0' }}>
        <span>Years</span>
        <div className="seg" style={{ flex: 1, marginLeft: 12 }}>
          {Array.from({ length: maxTerm(kind === 'resign') }, (_, i) => i + 1).map((y) => (
            <button key={y} className={y === years ? 'on' : ''} onClick={() => setYears(y)}>{y}</button>
          ))}
        </div>
      </div>
      {msg && <div className="banner info small">{msg}</div>}
      <button className="btn primary block" onClick={() => setMsg(onSubmit(aav, years))}>{kind === 'resign' ? 'Offer contract' : 'Send offer'}</button>
      <p className="small dim">Max term: {maxTerm(true)} years re-signing your own player, {maxTerm(false)} otherwise (2025 CBA). Min salary {money(min)}.</p>
    </Sheet>
  );
}
