import { useMemo, useState } from 'react';
import { CBA, money } from '../domain/cba';
import { capSheet, isUfaAtExpiry, offerScore, quality, signContract, validOffer } from '../domain/contracts';
import { fullName } from '../domain/lineup';
import { advanceOffseason, freeAgents, makeOffer, offerResign, releaseExpiring, withdrawOffer } from '../domain/offseason';
import { TEAM_BY_ID } from '../domain/teams';
import type { Career, Player } from '../domain/types';
import { command, useStore } from '../store/store';
import { CapBar, OfferSheet, teamName } from './Cap';
import { Badge, Ovr, Seg, TopBar } from './common';
import { useNav } from './nav';

const STAGES = [['awards', 'Awards'], ['draft', 'Draft'], ['resign', 'Re-sign'], ['fa', 'Free agency'], ['ready', 'New season']] as const;

export function OffseasonCard({ c }: { c: Career }) {
  const nav = useNav();
  const stage = c.offseason?.stage;
  if (c.phase === 'complete') {
    return (
      <div className="card">
        <h2>Season complete</h2>
        <p style={{ marginTop: 0 }}>Hand out the awards and open the offseason: re-sign your players, chase free agents and make trades, then start {c.season + 1}-{String(c.season + 2).slice(2)}.</p>
        <button className="btn primary block" onClick={() => command(advanceOffseason)}>Start the offseason</button>
      </div>
    );
  }
  if (c.phase !== 'offseason' || !stage) return null;
  const idx = STAGES.findIndex(([k]) => k === stage);
  const last = c.history[c.history.length - 1];
  return (
    <>
      <div className="card">
        <h2>Offseason {c.season + 1}</h2>
        <div className="steps">
          {STAGES.map(([k, label], i) => <span key={k} className={i < idx ? 'done' : i === idx ? 'on' : ''}>{label}</span>)}
        </div>
        {stage === 'awards' && last && (
          <>
            <div className="small muted" style={{ marginBottom: 6 }}>Your season: {last.userFinish}</div>
            <div className="list">
              {last.awards.map((a) => (
                <button key={a.award} className="item" onClick={() => a.pid && nav.push({ kind: 'player', id: a.pid })}>
                  <span>🏆</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="small muted">{a.award}</div>
                    <div className="ellipsis"><b>{a.pid ? fullName(c.players[a.pid]) : TEAM_BY_ID[a.teamId].name}</b> <span className="dim">{TEAM_BY_ID[a.teamId]?.abbr} · {a.note}</span></div>
                  </div>
                </button>
              ))}
            </div>
            <button className="btn primary block" style={{ marginTop: 10 }} onClick={() => command(advanceOffseason)}>Draft lottery</button>
          </>
        )}
        {stage === 'draft' && c.draft && (
          <>
            <p style={{ marginTop: 0 }}>
              Lottery: {c.draft.lottery.map((l) => `${TEAM_BY_ID[l.teamId].name} ${l.from}→${l.to}`).join(', ')}.{' '}
              {c.draft.done ? 'The draft is complete.' : `Your first pick: ${(() => { const i = c.draft!.order.findIndex((id) => c.picks.find((k) => k.id === id)?.owner === c.userTeamId); return i >= 0 ? '#' + (i + 1) : 'none'; })()}.`}
            </p>
            <div className="row">
              <button className="btn grow" onClick={() => nav.push({ kind: 'draft' })}>{c.draft.done ? 'Draft results' : 'Go to the draft'}</button>
              <button className="btn primary grow" onClick={() => command(advanceOffseason)}>{c.draft.done ? 'Re-signing' : 'Auto-draft & continue'}</button>
            </div>
          </>
        )}
        {stage === 'resign' && <Resign c={c} />}
        {stage === 'fa' && (
          <>
            <p style={{ marginTop: 0 }}>Free agency day {c.offseason!.faDay + 1} of {CBA.faDays}. Players decide each time you sim a day; their price drops as the market dries up.</p>
            <div className="small muted" style={{ marginBottom: 8 }}>Your open offers: {c.faOffers.filter((o) => o.teamId === c.userTeamId).length}</div>
            <div className="row">
              <button className="btn grow" onClick={() => nav.push({ kind: 'fa' })}>Free agents</button>
              <button className="btn primary grow" onClick={() => command(advanceOffseason)}>Sim FA day</button>
            </div>
          </>
        )}
        {stage === 'ready' && (
          <>
            <p style={{ marginTop: 0 }}>Free agency is over. Unsigned players are still on the free-agent list, and you can keep trading. When you're ready, start the new season.</p>
            <div className="row">
              <button className="btn grow" onClick={() => nav.push({ kind: 'fa' })}>Free agents</button>
              <button className="btn primary grow" onClick={() => command(advanceOffseason)}>Start {c.season + 1}-{String(c.season + 2).slice(2)}</button>
            </div>
          </>
        )}
      </div>
      <CapBar c={c} teamId={c.userTeamId} />
      <div className="row">
        <button className="btn grow" onClick={() => nav.push({ kind: 'trade' })}>Trade</button>
        <button className="btn grow" onClick={() => nav.setTab('team')}>Roster & cap</button>
      </div>
    </>
  );
}

function Resign({ c }: { c: Career }) {
  const nav = useNav();
  const [offer, setOffer] = useState<Player | null>(null);
  const list = c.expiring.map((id) => c.players[id]).filter(Boolean).sort((a, b) => quality(b) - quality(a));
  return (
    <>
      <p style={{ marginTop: 0 }}>{list.length ? 'These contracts are expiring. Re-sign the ones you want; anyone left goes to free agency.' : 'No expiring contracts left to handle.'}</p>
      <div className="list">
        {list.map((p) => (
          <div key={p.id} className="item">
            <Ovr v={Math.round(quality(p))} />
            <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => nav.push({ kind: 'player', id: p.id })}>
              <div className="ellipsis">{fullName(p)} <span className="dim">{p.pos}</span></div>
              <div className="small muted">{isUfaAtExpiry(p, p.contract!) ? 'UFA' : 'RFA'} · was {money(p.contract!.aav)}</div>
            </button>
            <button className="btn sm" onClick={() => setOffer(p)}>Offer</button>
            <button className="btn sm ghost" onClick={() => command((x) => releaseExpiring(x, p.id))} aria-label="Let go">✕</button>
          </div>
        ))}
      </div>
      <button className="btn primary block" style={{ marginTop: 10 }} onClick={() => command(advanceOffseason)}>Open free agency</button>
      {offer && (
        <OfferSheet c={c} p={offer} teamId={c.userTeamId} kind="resign" onClose={() => setOffer(null)} onSubmit={(aav, y) => {
          const r = command((x) => offerResign(x, offer.id, aav, y));
          if (r?.ok) setTimeout(() => setOffer(null), 900);
          return r?.text ?? '';
        }} />
      )}
    </>
  );
}

export function FreeAgents() {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  const [pos, setPos] = useState<'F' | 'D' | 'G'>('F');
  const [offer, setOffer] = useState<Player | null>(null);
  const all = useMemo(() => freeAgents(c), [c, c.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = all.filter((p) => (pos === 'G' ? p.pos === 'G' : pos === 'D' ? p.pos === 'D' : p.pos !== 'G' && p.pos !== 'D')).sort((a, b) => quality(b) - quality(a)).slice(0, 80);
  const mine = c.faOffers.filter((o) => o.teamId === c.userTeamId);
  const open = c.offseason?.stage === 'fa' || c.offseason?.stage === 'ready' || c.phase === 'regular' || c.phase === 'preseason';
  const space = capSheet(c, c.userTeamId, c.phase === 'offseason' ? c.season + 1 : c.season).space;
  return (
    <>
      <TopBar title="Free agents" sub={`${all.length} available · your space ${money(space)}`} onBack={nav.pop} />
      <div className="screen">
        {mine.length > 0 && (
          <div className="card">
            <h2>Your offers</h2>
            {mine.map((o) => (
              <div key={o.pid} className="row between small" style={{ padding: '4px 0' }}>
                <span>{fullName(c.players[o.pid])} · {money(o.aav)} × {o.years}</span>
                <button className="btn sm ghost" onClick={() => command((x) => withdrawOffer(x, o.pid))}>Withdraw</button>
              </div>
            ))}
          </div>
        )}
        <Seg value={pos} onChange={setPos} options={[['F', 'Forwards'], ['D', 'Defence'], ['G', 'Goalies']]} />
        <div className="card flush">
          <div className="list">
            {list.map((p) => {
              const o = mine.find((x) => x.pid === p.id);
              return (
                <div key={p.id} className="item">
                  <Ovr v={Math.round(quality(p))} />
                  <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => nav.push({ kind: 'player', id: p.id })}>
                    <div className="ellipsis">{fullName(p)} <span className="dim">{p.pos} · {Math.floor((Date.parse(`${c.season + 1}-09-15`) - Date.parse(p.birth)) / 3.156e10)}</span></div>
                    <div className="small muted">{o ? `Offered ${money(o.aav)} × ${o.years}` : 'Unrestricted free agent'}</div>
                  </button>
                  {open && <button className="btn sm" onClick={() => setOffer(p)}>{o ? 'Edit' : 'Offer'}</button>}
                </div>
              );
            })}
            {!list.length && <div className="muted" style={{ padding: 14 }}>Nobody available.</div>}
          </div>
        </div>
      </div>
      {offer && (
        <OfferSheet c={c} p={offer} teamId={c.userTeamId} kind="fa" onClose={() => setOffer(null)} onSubmit={(aav, y) => {
          const r = command((x) => (x.phase === 'offseason' && x.offseason?.stage === 'fa' ? makeOffer(x, offer.id, aav, y) : signNow(x, offer.id, aav, y)));
          if (r?.ok) setTimeout(() => setOffer(null), 900);
          return r?.text ?? '';
        }} />
      )}
    </>
  );
}

/** Outside the free-agency rounds, an unsigned player answers at once. */
function signNow(c: Career, pid: string, aav: number, years: number) {
  const p = c.players[pid];
  const season = c.phase === 'offseason' ? c.season + 1 : c.season;
  const err = validOffer(c, p, c.userTeamId, aav, years, season);
  if (err) return { ok: false, text: err };
  if (offerScore(c, p, c.userTeamId, aav, years, season, true) < 0.85) return { ok: false, text: `${p.last} wants more than that.` };
  signContract(p, c.userTeamId, aav, years, season);
  p.level = 'AHL';
  c.txns.unshift({ season: c.season, day: c.day, kind: 'sign', teams: [c.userTeamId], text: `${TEAM_BY_ID[c.userTeamId].abbr} sign ${fullName(p)}: ${years} yr × ${money(aav)}.` });
  return { ok: true, text: `${p.last} signed! He starts in the AHL; call him up from his player page.` };
}

export function HistoryView({ c }: { c: Career }) {
  const nav = useNav();
  if (!c.history.length) return <div className="card muted">History fills in when your first season ends.</div>;
  return (
    <>
      {[...c.history].reverse().map((h) => (
        <div key={h.season} className="card">
          <div className="row between">
            <h2 style={{ margin: 0 }}>{h.season}-{String(h.season + 1).slice(2)}</h2>
            {h.champion && <span className="row small"><span>🏆</span><Badge teamId={h.champion} size="sm" /> {TEAM_BY_ID[h.champion].name}</span>}
          </div>
          <div className="small muted" style={{ margin: '6px 0' }}>{TEAM_BY_ID[h.userTeam].name}: {h.userFinish}</div>
          {h.awards.map((a) => (
            <button key={a.award} className="row between small" style={{ width: '100%', padding: '3px 0' }} onClick={() => a.pid && nav.push({ kind: 'player', id: a.pid })}>
              <span className="muted">{a.award}</span>
              <span className="ellipsis" style={{ maxWidth: 200 }}>{a.pid ? fullName(c.players[a.pid]) : TEAM_BY_ID[a.teamId].name}</span>
            </button>
          ))}
        </div>
      ))}
    </>
  );
}

export function MovesView({ c }: { c: Career }) {
  const [mine, setMine] = useState(false);
  const list = c.txns.filter((t) => !mine || t.teams.includes(c.userTeamId)).slice(0, 150);
  return (
    <>
      <Seg value={mine ? 'me' : 'all'} onChange={(v) => setMine(v === 'me')} options={[['all', 'All teams'], ['me', 'My team']]} />
      <div className="card flush">
        <div className="list">
          {list.map((t, i) => (
            <div key={i} className="item small">
              <span className="pill">{t.kind}</span>
              <div className="grow">{t.text}<div className="dim">{t.season}-{String(t.season + 1).slice(2)}{t.teams.length ? ' · ' + t.teams.map(teamName).map((n) => n.split(' ').slice(-1)[0]).join(', ') : ''}</div></div>
            </div>
          ))}
          {!list.length && <div className="muted" style={{ padding: 14 }}>No transactions yet.</div>}
        </div>
      </div>
    </>
  );
}
