import { useMemo, useState } from 'react';
import { money } from '../domain/cba';
import { capSeason, quality } from '../domain/contracts';
import { fullName } from '../domain/lineup';
import { TEAMS, TEAM_BY_ID } from '../domain/teams';
import { aiVerdict, checkTrade, executeTrade, pickLabel, shopAssets, tradeAssets, tradeOpen, whatWouldItTake, type Side, type TradeProposal } from '../domain/trade';
import type { Career, Player } from '../domain/types';
import { command, useStore } from '../store/store';
import { Badge, Ovr, TopBar } from './common';
import { useNav } from './nav';

const empty = (teamId: string): Side => ({ teamId, players: [], picks: [], retain: {} });
const rating = (p: Player) => Math.round(quality(p));

export function TradeScreen({ partner, want, give }: { partner?: string; want?: string; give?: string }) {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  const [them, setThem] = useState<string>(partner ?? TEAMS.find((t) => t.id !== c.userTeamId)!.id);
  const [a, setA] = useState<Side>(() => ({ ...empty(c.userTeamId), players: give ? [give] : [] }));
  const [b, setB] = useState<Side>(() => ({ ...empty(them), players: want ? [want] : [] }));
  const [msg, setMsg] = useState<string | null>(null);
  const t: TradeProposal = { a, b: { ...b, teamId: them } };
  const has = (s: Side) => s.players.length + s.picks.length > 0;
  const verdict = has(a) && has(b) ? aiVerdict(c, t) : null;
  const check = has(a) && has(b) ? checkTrade(c, t) : null;
  const closed = tradeOpen(c);

  const switchTeam = (id: string) => {
    setThem(id);
    setB(empty(id));
    setMsg(null);
  };
  const toggle = (side: 'a' | 'b', kind: 'players' | 'picks', id: string) => {
    const set = side === 'a' ? setA : setB;
    set((s) => ({ ...s, [kind]: s[kind].includes(id) ? s[kind].filter((x) => x !== id) : [...s[kind], id] }));
    setMsg(null);
  };
  const finder = () => {
    if (!has(b)) return setMsg('Pick what you want from them first.');
    const r = whatWouldItTake(c, { ...b, teamId: them });
    if (!r) return setMsg('Nothing on your roster gets this done. Try asking for less.');
    setA(r.a);
    setMsg('Here is a package they would take. Adjust it if you like.');
  };
  const propose = () => {
    const r = command((x) => executeTrade(x, t));
    if (r?.ok) {
      setMsg(null);
      nav.pop();
    } else if (r) setMsg(r.problems[0]);
  };

  return (
    <>
      <TopBar title="Trade" sub={closed ?? `Difficulty: ${c.difficulty} · cap for ${capSeason(c)}-${String(capSeason(c) + 1).slice(2)}`} onBack={nav.pop} />
      <div className="screen">
        <div className="card">
          <div className="small muted" style={{ marginBottom: 6 }}>Trade partner</div>
          <select className="select" value={them} onChange={(e) => switchTeam(e.target.value)} aria-label="Trade partner">
            {TEAMS.filter((x) => x.id !== c.userTeamId).map((x) => <option key={x.id} value={x.id}>{x.city} {x.name}</option>)}
          </select>
        </div>

        <div className="trade-sum card">
          <div className="row between">
            <span className="row"><Badge teamId={c.userTeamId} size="sm" /> <b>You give</b></span>
            <span className="row"><b>You get</b> <Badge teamId={them} size="sm" /></span>
          </div>
          <div className="row" style={{ alignItems: 'flex-start', gap: 10, marginTop: 8 }}>
            <Chosen c={c} s={a} onRemove={(k, id) => toggle('a', k, id)} onRetain={(id, v) => setA((s) => ({ ...s, retain: { ...s.retain, [id]: v } }))} />
            <Chosen c={c} s={{ ...b, teamId: them }} onRemove={(k, id) => toggle('b', k, id)} />
          </div>
          {verdict && (
            <div style={{ marginTop: 10 }}>
              <div className="meter"><i style={{ width: `${Math.min(100, verdict.ratio * 70)}%`, background: verdict.accept ? 'var(--good)' : verdict.ratio > 0.85 ? 'var(--accent2)' : 'var(--bad)' }} /><b style={{ left: '70%' }} /></div>
              <div className="small" style={{ marginTop: 4 }}><b>{TEAM_BY_ID[them].name}:</b> {verdict.text}</div>
            </div>
          )}
          {check && !check.ok && <div className="banner err small" style={{ marginTop: 8 }}>{check.problems[0]}</div>}
          {msg && <div className="banner info small" style={{ marginTop: 8 }}>{msg}</div>}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn grow" onClick={finder} disabled={!!closed}>What would it take?</button>
            <button className="btn primary grow" onClick={propose} disabled={!verdict?.accept || !check?.ok}>Propose</button>
          </div>
        </div>

        <AssetList c={c} teamId={them} title={`${TEAM_BY_ID[them].abbr} assets`} chosen={b} onToggle={(k, id) => toggle('b', k, id)} />
        <AssetList c={c} teamId={c.userTeamId} title="Your assets" chosen={a} onToggle={(k, id) => toggle('a', k, id)} />
      </div>
    </>
  );
}

function Chosen({ c, s, onRemove, onRetain }: { c: Career; s: Side; onRemove: (k: 'players' | 'picks', id: string) => void; onRetain?: (id: string, v: number) => void }) {
  return (
    <div className="grow stack" style={{ gap: 6, minWidth: 0 }}>
      {s.players.map((id) => {
        const p = c.players[id];
        return (
          <div key={id} className="chip">
            <button className="x" onClick={() => onRemove('players', id)} aria-label="Remove">×</button>
            <div className="ellipsis"><b>{p.last}</b> <span className="dim">{p.pos} {rating(p)}</span></div>
            <div className="small muted">{p.contract ? money(p.contract.aav) : 'unsigned'}</div>
            {onRetain && p.contract && (
              <select className="select sm" value={s.retain[id] ?? 0} onChange={(e) => onRetain(id, +e.target.value)} aria-label="Retain salary">
                {[0, 0.15, 0.25, 0.5].map((v) => <option key={v} value={v}>{v ? `Retain ${v * 100}%` : 'No retention'}</option>)}
              </select>
            )}
          </div>
        );
      })}
      {s.picks.map((id) => (
        <div key={id} className="chip">
          <button className="x" onClick={() => onRemove('picks', id)} aria-label="Remove">×</button>
          <b>{pickLabel(c.picks.find((p) => p.id === id)!)}</b>
        </div>
      ))}
      {!s.players.length && !s.picks.length && <div className="small dim">Nothing yet</div>}
    </div>
  );
}

function AssetList({ c, teamId, title, chosen, onToggle }: { c: Career; teamId: string; title: string; chosen: Side; onToggle: (k: 'players' | 'picks', id: string) => void }) {
  const [show, setShow] = useState<'NHL' | 'AHL' | 'picks'>('NHL');
  const { players, picks } = useMemo(() => tradeAssets(c, teamId), [c, teamId, c.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = players.filter((p) => (show === 'AHL' ? p.level !== 'NHL' : p.level === 'NHL')).sort((x, y) => quality(y) - quality(x));
  return (
    <div className="card flush">
      <div className="row between" style={{ padding: '12px 14px 6px' }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <div className="seg sm" style={{ width: 170 }}>
          {(['NHL', 'AHL', 'picks'] as const).map((k) => <button key={k} className={show === k ? 'on' : ''} onClick={() => setShow(k)}>{k === 'picks' ? 'Picks' : k}</button>)}
        </div>
      </div>
      <div className="list">
        {show !== 'picks' && list.map((p) => {
          const on = chosen.players.includes(p.id);
          return (
            <button key={p.id} className={`item ${on ? 'sel' : ''}`} onClick={() => onToggle('players', p.id)}>
              <Ovr v={rating(p)} />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="ellipsis">{fullName(p)} <span className="dim">{p.pos} · {Math.floor((Date.parse(c.startDate) - Date.parse(p.birth)) / 3.156e10)}</span></div>
                <div className="small muted ellipsis">{p.contract ? `${money(p.contract.aav)} through ${p.contract.end + 1}${p.contract.clause ? ' · ' + p.contract.clause : ''}` : 'Unsigned prospect'}</div>
              </div>
              <span className={`check ${on ? 'on' : ''}`}>{on ? '✓' : '+'}</span>
            </button>
          );
        })}
        {show === 'picks' && picks.sort((x, y) => x.year - y.year || x.round - y.round).map((k) => {
          const on = chosen.picks.includes(k.id);
          return (
            <button key={k.id} className={`item ${on ? 'sel' : ''}`} onClick={() => onToggle('picks', k.id)}>
              <span className="grow">{pickLabel(k)}</span>
              <span className={`check ${on ? 'on' : ''}`}>{on ? '✓' : '+'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Trade Finder: offers from around the league for one of your players. */
export function ShopScreen({ pid }: { pid: string }) {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  const p = c.players[pid];
  const [retain, setRetain] = useState(0);
  const offers = useMemo(() => shopAssets(c, { teamId: c.userTeamId, players: [pid], picks: [], retain: retain ? { [pid]: retain } : {} }), [c, pid, retain, c.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const [msg, setMsg] = useState<string | null>(null);
  const closed = tradeOpen(c);
  return (
    <>
      <TopBar title={`Shop ${p.last}`} sub="Trade Finder: best offers from around the league" onBack={nav.pop} />
      <div className="screen">
        {closed && <div className="banner err">{closed}</div>}
        <div className="card">
          <div className="row between">
            <span>{fullName(p)} · {p.contract ? money(p.contract.aav) : ''}</span>
            <select className="select sm" value={retain} onChange={(e) => setRetain(+e.target.value)} aria-label="Retain salary">
              {[0, 0.25, 0.5].map((v) => <option key={v} value={v}>{v ? `Retain ${v * 100}%` : 'No retention'}</option>)}
            </select>
          </div>
        </div>
        {msg && <div className="banner info">{msg}</div>}
        {!closed && !offers.length && <div className="card muted">No team makes an offer right now. Try retaining salary, or package him with a pick on the Trade screen.</div>}
        {!closed && offers.map((o) => (
          <div key={o.teamId} className="card">
            <div className="row between">
              <span className="row"><Badge teamId={o.teamId} size="sm" /> <b>{TEAM_BY_ID[o.teamId].city} {TEAM_BY_ID[o.teamId].name}</b></span>
            </div>
            <div className="small" style={{ margin: '8px 0' }}>
              They offer: {[...o.t.b.players.map((id) => `${fullName(c.players[id])} (${c.players[id].pos} ${rating(c.players[id])})`), ...o.t.b.picks.map((id) => pickLabel(c.picks.find((k) => k.id === id)!))].join(', ')}
            </div>
            <div className="row">
              <button className="btn sm grow" onClick={() => nav.push({ kind: 'trade', partner: o.teamId, give: pid })}>Edit</button>
              <button className="btn sm primary grow" onClick={() => { const r = command((x) => executeTrade(x, o.t)); if (r?.ok) nav.pop(); else if (r) setMsg(r.problems[0]); }}>Accept</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
