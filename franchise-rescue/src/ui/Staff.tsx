import { useState } from 'react';
import { money } from '../domain/cba';
import { fireStaff, goalProgress, hireStaff, ROLES, roleName, stayAnyway, takeJob, teamStaff } from '../domain/staff';
import { TEAM_BY_ID } from '../domain/teams';
import type { Career, StaffRole } from '../domain/types';
import { command, setCareer } from '../store/store';
import { deleteSave } from '../store/save';
import { Badge, Sheet } from './common';
import { useNav } from './nav';

const skillPill = (s: number) => (s >= 75 ? 'green' : s >= 58 ? 'blue' : s >= 45 ? '' : 'red');

export function StaffView({ c }: { c: Career }) {
  const [hire, setHire] = useState<StaffRole | null>(null);
  const [fire, setFire] = useState<string | null>(null);
  const mine = teamStaff(c, c.userTeamId);
  return (
    <>
      <OwnerCard c={c} />
      <div className="card flush">
        <div style={{ padding: '12px 14px 0' }}><h2>Hockey staff</h2></div>
        <div className="list">
          {ROLES.map(([role, label]) => {
            const s = mine.find((x) => x.role === role);
            return (
              <div key={role} className="item">
                <span className={`pill ${s ? skillPill(s.skill) : 'red'}`} style={{ minWidth: 34, textAlign: 'center' }}>{s ? s.skill : '—'}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="small muted">{label}</div>
                  {s ? <div className="ellipsis">{s.first} {s.last} <span className="dim">· {s.style} · {s.age}</span></div> : <div style={{ color: 'var(--bad)' }}>Vacant</div>}
                  {s && <div className="small dim">{money(s.salary)}/yr through {s.end}-{String(s.end + 1).slice(2)}</div>}
                </div>
                {s ? <button className="btn sm ghost" onClick={() => setFire(s.id)}>Let go</button> : <button className="btn sm primary" onClick={() => setHire(role)}>Hire</button>}
              </div>
            );
          })}
        </div>
        <div className="small dim" style={{ padding: '0 14px 12px' }}>Head coach: small boost every game. Development and AHL coaches: how fast young players grow. Goalie coach: goalie growth. Scouting: how accurate potential estimates are. Ratings are 1–99 (50 average).</div>
      </div>
      {fire && (
        <Sheet onClose={() => setFire(null)}>
          <div className="h2">Let {c.staff![fire].first} {c.staff![fire].last} go?</div>
          <p className="small muted">The club still pays the rest of the contract ({money(Math.max(0, c.staff![fire].end - c.season + 1) * c.staff![fire].salary)}).</p>
          <div className="row">
            <button className="btn grow" onClick={() => setFire(null)}>Cancel</button>
            <button className="btn primary grow" onClick={() => { command((x) => fireStaff(x, fire)); setFire(null); }}>Let go</button>
          </div>
        </Sheet>
      )}
      {hire && (
        <Sheet onClose={() => setHire(null)}>
          <div className="h2">Hire a {roleName(hire).toLowerCase()}</div>
          <div className="list" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
            {Object.values(c.staff ?? {}).filter((s) => s.teamId === 'FA' && s.role === hire).sort((a, b) => b.skill - a.skill).map((s) => (
              <div key={s.id} className="item">
                <span className={`pill ${skillPill(s.skill)}`} style={{ minWidth: 34, textAlign: 'center' }}>{s.skill}</span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="ellipsis">{s.first} {s.last}</div>
                  <div className="small muted">{s.style} · age {s.age} · asks {money(s.salary)}/yr</div>
                </div>
                <button className="btn sm primary" onClick={() => { command((x) => hireStaff(x, s.id)); setHire(null); }}>Hire</button>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

export function OwnerCard({ c, compact }: { c: Career; compact?: boolean }) {
  const o = c.owner;
  if (!o) return null;
  const sec = Math.round(o.security);
  const col = sec >= 60 ? 'var(--good)' : sec >= 35 ? 'var(--accent2)' : 'var(--bad)';
  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Owner · {o.first} {o.last}</h2>
        <span className="small muted">{o.focus === 'win' ? 'Wants to win' : o.focus === 'youth' ? 'Builds through youth' : 'Watches the money'}</span>
      </div>
      <div className="row between small" style={{ marginTop: 8 }}><span>Job security</span><b style={{ color: col }}>{sec}/100</b></div>
      <div className="capbar"><i style={{ width: `${sec}%`, background: col }} /><b style={{ left: '20%' }} /></div>
      {o.goals.map((g) => {
        const pr = goalProgress(c, g);
        return (
          <div key={g.id} className="row between small" style={{ padding: '3px 0' }}>
            <span>{pr.met === true ? '✅' : pr.met === false ? '❌' : '🎯'} {g.text}</span>
            {!compact && <span className="muted" style={{ whiteSpace: 'nowrap' }}>{pr.now}</span>}
          </div>
        );
      })}
      {!compact && <div className="small dim" style={{ marginTop: 6 }}>Below 20 at season's end and you're out. Patience: {o.patience >= 0.7 ? 'high' : o.patience >= 0.5 ? 'medium' : 'low'}.</div>}
    </div>
  );
}

export function FiredCard({ c }: { c: Career }) {
  const nav = useNav();
  const o = c.owner!;
  return (
    <div className="hero" style={{ ['--tc' as string]: '#ff5468' }}>
      <div className="cond" style={{ fontSize: 26, fontWeight: 700, textTransform: 'uppercase' }}>You've been fired</div>
      <p className="small" style={{ marginTop: 4 }}>{o.first} {o.last} wants a new direction. These teams want to talk to you:</p>
      <div className="stack">
        {o.offers.map((t) => (
          <button key={t} className="btn block" onClick={() => { command((x) => takeJob(x, t)); nav.setTab('home'); }}>
            <Badge teamId={t} size="sm" /> Take the {TEAM_BY_ID[t].name} job
          </button>
        ))}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn sm grow" onClick={() => { void deleteSave().then(() => setCareer(null, false)); }}>New career</button>
        <button className="btn sm ghost grow" onClick={() => command(stayAnyway)}>Stay anyway (sandbox)</button>
      </div>
    </div>
  );
}

export function NewsList({ c, limit, mine }: { c: Career; limit?: number; mine?: boolean }) {
  const items = (c.news ?? []).filter((n) => !mine || n.teamId === c.userTeamId).slice(0, limit ?? 80);
  if (!items.length) return <div className="muted" style={{ padding: 14 }}>No news yet. Headlines arrive as the season goes.</div>;
  const icon = { league: '🏒', team: '📣', trade: '🔁', job: '💼' } as const;
  return (
    <div className="list">
      {items.map((n) => (
        <div key={n.id} className="item">
          <span>{icon[n.tag]}</span>
          <div className="grow" style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>{n.headline}</div>
            {n.body && <div className="small muted">{n.body}</div>}
            <div className="small dim">{n.season}-{String(n.season + 1).slice(2)} · day {n.day + 1}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
