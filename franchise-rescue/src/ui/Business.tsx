import { useState } from 'react';
import { money } from '../domain/cba';
import { demand, expenses, FAC, MARKET_LABEL, revenue, setPrice, signSponsor, upgradeCost, upgradeFacility, type FacKey } from '../domain/business';
import type { Career } from '../domain/types';
import { command } from '../store/store';
import { yrs } from './Cap';

export function BusinessView({ c }: { c: Career }) {
  const b = c.biz?.[c.userTeamId];
  const [price, setP] = useState(b?.price ?? 90);
  const [msg, setMsg] = useState<string | null>(null);
  if (!b) return null;
  const l = b.ledger;
  const rev = revenue(l), exp = expenses(l);
  const preview = Math.min(b.capacity, demand(c, c.userTeamId, price));
  const att = b.games ? Math.round(b.fans / b.games) : null;
  const hypeCol = b.hype >= 65 ? 'var(--good)' : b.hype >= 40 ? 'var(--accent2)' : 'var(--bad)';
  const canBuild = c.phase === 'offseason' || c.phase === 'preseason' || c.phase === 'complete';
  const rows: Array<[string, number]> = [
    ['Tickets', l.gate], ['Concessions & parking', l.concessions], ['Merchandise', l.merch], ['League media share', l.media], ['Sponsors', l.sponsors], ['Playoff games', l.playoffs],
  ];
  const costs: Array<[string, number]> = [['Player payroll', l.payroll], ['Hockey staff', l.staff], ['Operations & travel', l.ops], ['Facility projects', l.facilities]];
  return (
    <>
      <div className="card">
        <div className="row between">
          <h2 style={{ margin: 0 }}>Business {yrs(c.season)}</h2>
          <span className="small muted">{MARKET_LABEL[b.market]}</span>
        </div>
        <div className="row between" style={{ marginTop: 10 }}>
          <div><div className="small muted">Cash</div><div className="big-score" style={{ fontSize: 26 }}>{money(b.cash)}</div></div>
          <div style={{ textAlign: 'right' }}><div className="small muted">Season so far</div><div className="big-score" style={{ fontSize: 26, color: rev - exp >= 0 ? 'var(--good)' : 'var(--bad)' }}>{rev - exp >= 0 ? '+' : ''}{money(rev - exp)}</div></div>
        </div>
        <div className="row between small" style={{ marginTop: 10 }}><span>Fan interest</span><b style={{ color: hypeCol }}>{Math.round(b.hype)}/100</b></div>
        <div className="capbar"><i style={{ width: `${b.hype}%`, background: hypeCol }} /></div>
        <div className="small muted">Average crowd {att ? `${att.toLocaleString()} of ${b.capacity.toLocaleString()}` : `— (capacity ${b.capacity.toLocaleString()})`}. Winning, playoff runs and fair prices raise interest.</div>
      </div>

      <div className="card">
        <h2>Ticket price</h2>
        <div className="row between">
          <button className="btn sm" onClick={() => setP((v) => Math.max(35, v - 5))}>−$5</button>
          <div style={{ textAlign: 'center' }}><div className="big-score" style={{ fontSize: 28 }}>${price}</div><div className="small muted">average seat</div></div>
          <button className="btn sm" onClick={() => setP((v) => Math.min(300, v + 5))}>+$5</button>
        </div>
        <input type="range" min={35} max={300} step={1} value={price} onChange={(e) => setP(+e.target.value)} style={{ width: '100%', marginTop: 8 }} aria-label="Ticket price" />
        <div className="small" style={{ margin: '6px 0' }}>Expected crowd: <b>{preview.toLocaleString()}</b> ({Math.round((preview / b.capacity) * 100)}% full) · gate about <b>{money(preview * price)}</b> a game</div>
        <button className="btn primary block" disabled={price === b.price} onClick={() => command((x) => setPrice(x, price))}>{price === b.price ? 'Current price' : 'Set price'}</button>
      </div>

      <div className="card">
        <h2>This season's books</h2>
        {rows.map(([k, v]) => <div key={k} className="row between small" style={{ padding: '2px 0' }}><span>{k}</span><span className="num">{money(v)}</span></div>)}
        <div className="row between" style={{ padding: '4px 0', borderTop: '1px solid var(--line)', marginTop: 4 }}><b>Revenue</b><b className="num">{money(rev)}</b></div>
        {costs.map(([k, v]) => <div key={k} className="row between small" style={{ padding: '2px 0' }}><span>{k}</span><span className="num">{v ? "−" + money(v) : "$0"}</span></div>)}
        <div className="row between" style={{ padding: '4px 0', borderTop: '1px solid var(--line)', marginTop: 4 }}><b>Costs</b><b className="num">{exp ? "−" + money(exp) : "$0"}</b></div>
        <div className="small dim">Media share and sponsor money arrive game by game; costs are paid when the season's books close. Figures are game values, not real club finances.</div>
      </div>

      <div className="card">
        <h2>Sponsors</h2>
        {b.sponsors.map((s) => <div key={s.id} className="row between small" style={{ padding: '3px 0' }}><span>{s.name}</span><span>{money(s.perYear)}/yr · to {yrs(s.end)}{s.bonus ? ` · +${money(s.bonus)} playoffs` : ''}</span></div>)}
        {!b.sponsors.length && <div className="small muted">No sponsors signed.</div>}
        {b.offers.length > 0 && <div className="small muted" style={{ margin: '10px 0 4px' }}>Offers ({b.sponsors.length}/3 slots used)</div>}
        {b.offers.map((o) => (
          <div key={o.id} className="row between small" style={{ padding: '4px 0' }}>
            <span className="grow">{o.name}<div className="dim">{money(o.perYear)}/yr × {o.years}{o.bonus ? ` · +${money(o.bonus)} if playoffs` : ''}</div></span>
            <button className="btn sm" disabled={b.sponsors.length >= 3} onClick={() => setMsg(command((x) => signSponsor(x, o.id)) ?? null)}>Sign</button>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>Facilities</h2>
        {(Object.keys(FAC) as FacKey[]).map((k) => (
          <div key={k} className="row between" style={{ padding: '6px 0' }}>
            <div className="grow">
              <div>{FAC[k].label} <span className="pill">Level {b.fac[k]}</span></div>
              <div className="small muted">{FAC[k].effect}</div>
            </div>
            <button className="btn sm" disabled={!canBuild || b.fac[k] >= 5} onClick={() => setMsg(command((x) => upgradeFacility(x, k)) ?? null)}>{b.fac[k] >= 5 ? 'Max' : money(upgradeCost(b.fac[k]))}</button>
          </div>
        ))}
        <div className="small dim">Upgrades happen in the offseason or preseason and add upkeep of $1M per level each season.</div>
        {msg && <div className="banner info small" style={{ marginTop: 8 }}>{msg}</div>}
      </div>

      {b.history.length > 0 && (
        <div className="card flush scroll-x">
          <div style={{ padding: '12px 14px 0' }}><h2>Past seasons</h2></div>
          <table className="t">
            <thead><tr><th>Season</th><th>Revenue</th><th>Profit</th><th>Crowd</th><th>Fans</th></tr></thead>
            <tbody>
              {[...b.history].reverse().map((h) => (
                <tr key={h.season}><td>{yrs(h.season)}</td><td>{money(h.revenue)}</td><td style={{ color: h.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{money(h.profit)}</td><td>{h.attendance.toLocaleString()}</td><td>{h.hype}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
