import { useMemo, useState } from 'react';
import { newCareer } from '../domain/career';
import { buildRealLeague } from '../domain/league';
import { autoLineup } from '../domain/lineup';
import { ovr } from '../domain/ratings';
import { DIVISIONS, TEAM_BY_ID, TEAMS } from '../domain/teams';
import type { Difficulty } from '../domain/types';
import { setCareer } from '../store/store';
import { Badge } from './common';

export const DIFFS: Array<[Difficulty, string, string]> = [
  ['forgiving', 'Forgiving', 'AI teams accept fair-ish deals and value your players generously. Best for building your team your way.'],
  ['realistic', 'Realistic', 'AI GMs want fair value back and protect their core players.'],
  ['hard', 'Hard', 'AI GMs drive hard bargains and rarely help a rival. Same rules and cap, just tougher deals.'],
];

export function DifficultyPicker({ value, onChange }: { value: Difficulty; onChange: (d: Difficulty) => void }) {
  return (
    <div className="diff">
      {DIFFS.map(([d, label, hint]) => (
        <button key={d} className={value === d ? 'on' : ''} onClick={() => onChange(d)}>
          <b>{label}</b>
          {d === 'forgiving' && <span className="pill blue" style={{ marginLeft: 8 }}>Recommended</span>}
          <div className="small muted" style={{ marginTop: 2 }}>{hint}</div>
        </button>
      ))}
      <div className="small dim">Trades arrive in the next build step; your choice is saved now and can be changed every preseason or in Settings.</div>
    </div>
  );
}

export function Launch({ onStarted }: { onStarted: () => void }) {
  const [step, setStep] = useState<'intro' | 'setup'>('intro');
  if (step === 'intro')
    return (
      <div className="app">
        <div className="screen" style={{ paddingTop: 'calc(70px + env(safe-area-inset-top))' }}>
          <div className="logo">Franchise<span>Rescue</span></div>
          <p className="muted" style={{ fontSize: 16, maxWidth: 340 }}>Take over an NHL club in the 2026-27 preseason. Set your lines, sim the season, chase the Cup.</p>
          <div style={{ height: 40 }} />
          <button className="btn primary block" onClick={() => setStep('setup')}>New career</button>
          <p className="small dim" style={{ marginTop: 18 }}>
            Your career saves on this device and backs up automatically to your private Claude storage.
            Real NHL rosters (as of December 2026) with ratings computed from recent stats; AHL depth is partly fictional.
          </p>
        </div>
      </div>
    );
  return <Setup onStarted={onStarted} onBack={() => setStep('intro')} />;
}

function Setup({ onStarted, onBack }: { onStarted: () => void; onBack: () => void }) {
  const [seed] = useState(() => Math.random().toString(36).slice(2, 10));
  const [teamId, setTeamId] = useState<string | null>(null);
  const [gm, setGm] = useState('');
  const [diff, setDiff] = useState<Difficulty>('forgiving');
  // preview team strength for this seed (same generator the career uses)
  const ratings = useMemo(() => {
    const players = buildRealLeague(seed, 2026);
    const out: Record<string, number> = {};
    for (const t of TEAMS) {
      const pool = Object.values(players).filter((p) => p.orgId === t.id && p.level === 'NHL');
      const l = autoLineup(pool);
      const ids = [...l.fwd.flat(), ...l.def.flat(), l.goalies[0]];
      out[t.id] = ids.reduce((s, id) => s + ovr(players[id]), 0) / ids.length;
    }
    return out;
  }, [seed]);
  const rank = (id: string) => Object.values(ratings).filter((v) => v > ratings[id]).length + 1;
  const start = () => {
    if (!teamId) return;
    setCareer(newCareer({ seed, teamId, gmName: gm || 'GM', difficulty: diff }));
    onStarted();
  };
  return (
    <div className="app">
      <div className="topbar">
        <button className="back" onClick={onBack} aria-label="Back">‹</button>
        <div className="grow"><h1>New career</h1><div className="sub">2026-27 preseason</div></div>
      </div>
      <div className="screen">
        <div className="card">
          <h2>1 · Pick your team</h2>
          {DIVISIONS.map((div) => (
            <div key={div} style={{ marginBottom: 12 }}>
              <div className="small dim cond" style={{ letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: 6 }}>{div}</div>
              <div className="teamgrid">
                {TEAMS.filter((t) => t.div === div).map((t) => (
                  <button key={t.id} className={teamId === t.id ? 'on' : ''} onClick={() => setTeamId(t.id)}>
                    <Badge teamId={t.id} />
                    <span>#{rank(t.id)}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {teamId && (
            <div className="banner info" style={{ margin: 0 }}>
              <div>
                <b>{TEAM_BY_ID[teamId].city} {TEAM_BY_ID[teamId].name}</b> · team rating {Math.round(ratings[teamId])} (#{rank(teamId)} of 32).{' '}
                {rank(teamId) > 22 ? 'A real rescue job.' : rank(teamId) > 10 ? 'A bubble team.' : 'A contender.'}
              </div>
            </div>
          )}
        </div>
        <div className="card">
          <h2>2 · Your name</h2>
          <input className="input" placeholder="GM name" value={gm} maxLength={30} onChange={(e) => setGm(e.target.value)} />
        </div>
        <div className="card">
          <h2>3 · Trade difficulty</h2>
          <DifficultyPicker value={diff} onChange={setDiff} />
        </div>
        <button className="btn primary block" disabled={!teamId} onClick={start}>
          {teamId ? `Take over ${TEAM_BY_ID[teamId].name}` : 'Pick a team'}
        </button>
      </div>
    </div>
  );
}
