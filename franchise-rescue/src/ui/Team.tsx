import { useMemo, useState } from 'react';
import { activeCount, autoLines, setLineup } from '../domain/career';
import { dressedIds, NHL_ROSTER_MAX, orgPlayers, validateLineup } from '../domain/lineup';
import { ageOn, goalieOf, ovr } from '../domain/ratings';
import { fmtSv, fmtToi, gaa, svPct } from '../domain/stats';
import { TEAM_BY_ID } from '../domain/teams';
import type { Career, GameKind, Level, Lineup, Player } from '../domain/types';
import { command, useStore } from '../store/store';
import { Ovr, Seg, Sheet, Switch, TopBar } from './common';
import { useNav } from './nav';
import { CapView } from './Cap';
import { StaffView } from './Staff';
import { BusinessView } from './Business';

export function TeamScreen() {
  const c = useStore((s) => s.career)!;
  const [tab, setTab] = useState<'lines' | 'roster' | 'stats' | 'cap' | 'staff' | 'biz'>('lines');
  const t = TEAM_BY_ID[c.userTeamId];
  return (
    <>
      <TopBar title={t.name} sub={`Active roster ${activeCount(c, c.userTeamId)}/${NHL_ROSTER_MAX}`} />
      <div className="screen">
        <Seg value={tab} onChange={setTab} options={[['lines', 'Lines'], ['roster', 'Roster'], ['stats', 'Stats'], ['cap', 'Cap'], ['staff', 'Staff'], ['biz', 'Business']]} />
        {tab === 'lines' && <LinesEditor c={c} />}
        {tab === 'roster' && <RosterList c={c} teamId={c.userTeamId} />}
        {tab === 'stats' && <TeamStats c={c} teamId={c.userTeamId} />}
        {tab === 'cap' && <CapView c={c} teamId={c.userTeamId} />}
        {tab === 'staff' && <StaffView c={c} />}
        {tab === 'biz' && <BusinessView c={c} />}
      </div>
    </>
  );
}

// ---------------- lines ----------------
type SlotKey = string; // e.g. "fwd.0.1", "def.2.0", "goalies.0.0", "pp.1.3", "pk.0.2"
const getSlot = (l: Lineup, k: SlotKey) => {
  const [g, i, j] = k.split('.');
  return g === 'goalies' ? l.goalies[+i] : (l[g as 'fwd'][+i]?.[+j] ?? '');
};
const setSlot = (l: Lineup, k: SlotKey, id: string): Lineup => {
  const [g, i, j] = k.split('.');
  const n: Lineup = JSON.parse(JSON.stringify(l));
  if (g === 'goalies') n.goalies[+i] = id;
  else (n[g as 'fwd'][+i] ??= [])[+j] = id;
  return n;
};
const FPOS = ['LW', 'C', 'RW'];

function LinesEditor({ c }: { c: Career }) {
  const nav = useNav();
  const [sel, setSel] = useState<SlotKey | null>(null);
  const [pick, setPick] = useState<SlotKey | null>(null);
  const l = c.lineups[c.userTeamId];
  const issues = validateLineup(c, c.userTeamId, l);
  const dressed = new Set(dressedIds(l));
  const nhl = orgPlayers(c, c.userTeamId, 'NHL');
  const extras = nhl.filter((p) => !dressed.has(p.id)).sort((a, b) => ovr(b) - ovr(a));
  const save = (n: Lineup) => command((x) => setLineup(x, x.userTeamId, n));

  const tapSlot = (k: SlotKey) => {
    if (k.startsWith('pp') || k.startsWith('pk')) return setPick(k);
    if (!sel) return setSel(k);
    if (sel === k) return setSel(null);
    const a = getSlot(l, sel), b = getSlot(l, k);
    save(setSlot(setSlot(l, sel, b), k, a));
    setSel(null);
  };
  const tapExtra = (id: string) => {
    if (!sel) return nav.push({ kind: 'player', id });
    const out = getSlot(l, sel);
    let n = setSlot(l, sel, id);
    // the player taken out also leaves special teams units
    if (out) n = { ...n, pp: n.pp.map((u) => u.map((x) => (x === out ? '' : x))), pk: n.pk.map((u) => u.map((x) => (x === out ? '' : x))) };
    save(n);
    setSel(null);
  };

  const Slot = ({ k, pos }: { k: SlotKey; pos: string }) => {
    const id = getSlot(l, k);
    const p = id ? c.players[id] : undefined;
    const wrongPos = p && (k.startsWith('fwd') ? p.pos !== pos && p.pos !== 'D' : false);
    return (
      <button className={`slot ${sel === k ? 'sel' : ''} ${!p ? 'empty' : ''} ${p?.injury ? 'inj' : ''}`} onClick={() => tapSlot(k)}>
        <span className="pos">{pos}{p ? ` · ${p.pos === 'G' ? Math.round(goalieOf(p)) : ovr(p)}` : ''}{wrongPos ? ` · plays ${p!.pos}` : ''}</span>
        <span className="nm">{p ? p.last : 'Empty'}</span>
      </button>
    );
  };

  return (
    <>
      {issues.length > 0 && (
        <div className={`banner ${issues.some((i) => i.level === 'error') ? 'err' : 'info'}`}>
          <span>⚠️</span>
          <div>{issues.slice(0, 3).map((i, n) => <div key={n}>{i.text}</div>)}</div>
        </div>
      )}
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="small muted grow">{sel ? 'Now tap another spot to swap, or a scratch to put them in.' : 'Tap a spot, then another to swap.'}</div>
        <button className="btn sm" onClick={() => { setSel(null); command((x) => autoLines(x, x.userTeamId)); }}>Auto lines</button>
      </div>
      <div className="card">
        <h2>Forwards</h2>
        <div className="stack">
          {l.fwd.map((_, i) => (
            <div key={i} className="row" style={{ gap: 6 }}>
              <span className="line-label">L{i + 1}</span>
              {FPOS.map((pos, j) => <Slot key={j} k={`fwd.${i}.${j}`} pos={pos} />)}
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <h2>Defence</h2>
        <div className="stack">
          {l.def.map((_, i) => (
            <div key={i} className="row" style={{ gap: 6 }}>
              <span className="line-label">D{i + 1}</span>
              <Slot k={`def.${i}.0`} pos="LD" />
              <Slot k={`def.${i}.1`} pos="RD" />
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <h2>Goalies</h2>
        <div className="row" style={{ gap: 6 }}>
          <span className="line-label">G</span>
          <Slot k="goalies.0.0" pos="Starter" />
          <Slot k="goalies.1.0" pos="Backup" />
        </div>
        <Switch on={l.restStarterB2B} onChange={(v) => save({ ...l, restStarterB2B: v })} label="Rest starter on back-to-backs" hint="The backup starts the second game of back-to-back days." />
      </div>
      <div className="card">
        <h2>Scratches</h2>
        {extras.length === 0 && <div className="small muted">Everyone on the NHL roster is dressed. Call up players from the Roster tab.</div>}
        <div className="stack">
          {extras.map((p) => (
            <button key={p.id} className="row" style={{ width: '100%', textAlign: 'left' }} onClick={() => tapExtra(p.id)}>
              <Ovr v={p.pos === 'G' ? Math.round(goalieOf(p)) : ovr(p)} />
              <span className="grow">{p.first} {p.last} <span className="dim">· {p.pos}</span></span>
              {p.injury && <span className="pill red">{p.injury.desc} · {p.injury.gamesLeft}g</span>}
              {sel && !p.injury && <span className="pill blue">Put in</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="card">
        <h2>Special teams</h2>
        {(['pp', 'pk'] as const).map((g) =>
          l[g].map((unit, i) => (
            <div key={g + i} style={{ marginBottom: 10 }}>
              <div className="small dim cond" style={{ letterSpacing: '.1em', marginBottom: 4 }}>{g === 'pp' ? 'POWER PLAY' : 'PENALTY KILL'} {i + 1}</div>
              <div className="row" style={{ gap: 5 }}>
                {unit.map((_, j) => <Slot key={j} k={`${g}.${i}.${j}`} pos={g === 'pp' ? (j >= (i === 0 ? 4 : 3) ? 'D' : 'F') : j < 2 ? 'F' : 'D'} />)}
              </div>
            </div>
          )),
        )}
        <div className="small dim">Tap a spot to choose from your dressed players.</div>
      </div>
      {pick && (
        <Sheet onClose={() => setPick(null)}>
          <div className="h2">Choose player</div>
          <div className="stack">
            {[...dressed].map((id) => c.players[id]).filter((p) => p.pos !== 'G').sort((a, b) => ovr(b) - ovr(a)).map((p) => {
              const [g, i] = pick.split('.');
              const inUnit = l[g as 'pp'][+i].includes(p.id);
              return (
                <button key={p.id} className="row" style={{ width: '100%', opacity: inUnit ? 0.45 : 1 }} disabled={inUnit} onClick={() => { save(setSlot(l, pick, p.id)); setPick(null); }}>
                  <Ovr v={ovr(p)} /><span className="grow" style={{ textAlign: 'left' }}>{p.first} {p.last} <span className="dim">· {p.pos}</span></span>
                </button>
              );
            })}
          </div>
        </Sheet>
      )}
    </>
  );
}

// ---------------- roster ----------------
export function RosterList({ c, teamId }: { c: Career; teamId: string }) {
  const nav = useNav();
  const groups: Array<[Level, Player[]]> = (['NHL', 'AHL', 'JR'] as Level[]).map((lv) => [lv, orgPlayers(c, teamId, lv)]).filter(([lv, ps]) => lv !== 'JR' || ps.length > 0) as Array<[Level, Player[]]>;
  const order = { C: 0, LW: 1, RW: 2, D: 3, G: 4 };
  return (
    <>
      {groups.map(([lv, ps]) => (
        <div className="card flush" key={lv}>
          <div className="row between" style={{ padding: '12px 14px 0' }}>
            <h2>{lv === 'NHL' ? 'NHL roster' : lv === 'AHL' ? 'AHL affiliate' : 'Prospects (rights held)'}</h2>
            <span className="small muted" style={{ marginBottom: 10 }}>{lv === 'NHL' ? `${activeCount(c, teamId)}/${NHL_ROSTER_MAX} active` : `${ps.length} players`}</span>
          </div>
          <table className="t">
            <thead><tr><th>Player</th><th>Pos</th><th>Age</th><th>OVR</th></tr></thead>
            <tbody>
              {ps.sort((a, b) => order[a.pos] - order[b.pos] || ovr(b) - ovr(a)).map((p) => (
                <tr key={p.id} className="tap" onClick={() => nav.push({ kind: 'player', id: p.id })}>
                  <td>
                    <span className="dim" style={{ display: 'inline-block', width: 26 }}>{p.number}</span>{p.first[0]}. {p.last}
                    {p.injury && <span className="pill red" style={{ marginLeft: 6 }}>Inj {p.injury.gamesLeft}g</span>}
                    {p.real === false && <span className="dim small" title="Fictional depth player"> ·f</span>}
                  </td>
                  <td className="muted">{p.pos}</td>
                  <td className="muted">{ageOn(p, c.startDate)}</td>
                  <td><Ovr v={p.pos === 'G' ? Math.round(goalieOf(p)) : ovr(p)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}

// ---------------- stats ----------------
export function TeamStats({ c, teamId }: { c: Career; teamId: string }) {
  const nav = useNav();
  const [kind, setKind] = useState<GameKind>(c.phase === 'playoffs' || c.phase === 'complete' ? 'PO' : 'RS');
  const [level, setLevel] = useState<Level>('NHL');
  const data = useMemo(() => {
    const rows = Object.values(c.stats).filter((e) => e.teamId === teamId && e.kind === kind && e.level === level);
    return {
      sk: rows.filter((e) => e.sk).sort((a, b) => b.sk!.g + b.sk!.a - a.sk!.g - a.sk!.a || b.sk!.g - a.sk!.g),
      gk: rows.filter((e) => e.gk).sort((a, b) => b.gk!.gp - a.gk!.gp),
    };
  }, [c.revision, kind, level, teamId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <div className="grow"><Seg value={level} onChange={setLevel} options={[['NHL', 'NHL'], ['AHL', 'AHL']]} /></div>
        <div className="grow"><Seg value={kind} onChange={setKind} options={[['RS', 'Season'], ['PO', 'Playoffs']]} /></div>
      </div>
      {data.sk.length === 0 && <div className="card muted">No games played yet.</div>}
      {data.sk.length > 0 && (
        <div className="card flush scroll-x">
          <table className="t">
            <thead><tr><th>Skater</th><th>GP</th><th>G</th><th>A</th><th>P</th><th>+/-</th><th>PIM</th><th>SOG</th><th>PPG</th>{level === 'NHL' && <><th>HIT</th><th>BLK</th><th>TOI</th></>}</tr></thead>
            <tbody>
              {data.sk.map((e) => {
                const s = e.sk!, p = c.players[e.pid];
                return (
                  <tr key={e.pid} className="tap" onClick={() => nav.push({ kind: 'player', id: e.pid })}>
                    <td>{p.first[0]}. {p.last} <span className="dim">{p.pos}</span></td>
                    <td>{s.gp}</td><td>{s.g}</td><td>{s.a}</td><td className="b">{s.g + s.a}</td><td>{s.pm > 0 ? '+' + s.pm : s.pm}</td><td>{s.pim}</td><td>{s.sog}</td><td>{s.ppg}</td>
                    {level === 'NHL' && <><td>{s.hits}</td><td>{s.blk}</td><td>{fmtToi(s.toi / Math.max(1, s.gp))}</td></>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data.gk.length > 0 && (
        <div className="card flush scroll-x">
          <table className="t">
            <thead><tr><th>Goalie</th><th>GP</th><th>W</th><th>L</th><th>OTL</th><th>SV%</th><th>GAA</th><th>SO</th></tr></thead>
            <tbody>
              {data.gk.map((e) => {
                const g = e.gk!, p = c.players[e.pid];
                return (
                  <tr key={e.pid} className="tap" onClick={() => nav.push({ kind: 'player', id: e.pid })}>
                    <td>{p.first[0]}. {p.last}</td><td>{g.gp}</td><td>{g.w}</td><td>{g.l}</td><td>{g.otl}</td><td className="b">{fmtSv(svPct(g))}</td><td>{gaa(g).toFixed(2)}</td><td>{g.so}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
