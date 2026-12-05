import { useState } from 'react';
import { setDifficulty } from '../domain/career';
import { deleteSave } from '../store/save';
import { command, setCareer, useStore } from '../store/store';
import { Switch, TopBar } from './common';
import { DifficultyPicker } from './Launch';
import { useNav } from './nav';

const RULES: Array<[string, string]> = [
  ['84-game schedule', 'Division rivals 4×, same-conference teams 3×, other conference 2×. From the 2025 CBA extension as reported; calendar dates are generated.'],
  ['Standings & tiebreakers', '2 points per win, 1 per OT/SO loss; points %, regulation wins, ROW, wins, head-to-head, goal diff.'],
  ['Overtime', 'Regular season: 5-minute 3-on-3, then a 3-round shootout. Playoffs: 20-minute 5-on-5 periods until a goal.'],
  ['Playoff format', 'Top 3 in each division + 2 wild cards per conference; best-of-7, 2-2-1-1-1 home ice.'],
  ['Active roster', 'Up to 23 healthy players on the NHL roster; injured players do not count (treated as injured reserve).'],
];

export function Settings() {
  const c = useStore((s) => s.career)!;
  const cloud = useStore((s) => s.cloud);
  const localOk = useStore((s) => s.localOk);
  const nav = useNav();
  const [confirm, setConfirm] = useState(false);
  const set = (k: keyof typeof c.settings, v: boolean) => command((x) => (x.settings[k] = v));
  return (
    <>
      <TopBar title="Settings" onBack={nav.pop} />
      <div className="screen">
        <div className="card">
          <h2>Trade difficulty</h2>
          <DifficultyPicker value={c.difficulty} onChange={(d) => command((x) => setDifficulty(x, d))} />
        </div>
        <div className="card">
          <h2>Simulation</h2>
          <Switch on={c.settings.autoFixLineup} onChange={(v) => set('autoFixLineup', v)} label="Fix my lines automatically" hint="If a player is injured or missing, dress the best available lineup instead of stopping." />
          <Switch on={c.settings.stopOnInjury} onChange={(v) => set('stopOnInjury', v)} label="Stop simming when my player is hurt" />
        </div>
        <div className="card">
          <h2>Saving</h2>
          <div className="row between" style={{ padding: '4px 0' }}><span>On this device</span><span className={localOk ? 'good' : 'bad'}>{localOk ? 'Saved' : 'Unavailable'}</span></div>
          <div className="row between" style={{ padding: '4px 0' }}>
            <span>Claude backup</span>
            <span className={cloud === 'saved' ? 'good' : cloud === 'error' ? 'bad' : 'muted'}>{{ saved: 'Backed up', saving: 'Backing up…', error: 'Backup failed (will retry)', off: 'Not available here' }[cloud]}</span>
          </div>
          <div className="small dim">Saves after every action. If this device loses its copy, the backup is restored automatically.</div>
        </div>
        <div className="card">
          <h2>Rules in use</h2>
          {RULES.map(([t, d]) => (
            <div key={t} style={{ padding: '6px 0', borderBottom: '1px solid rgba(36,48,73,.5)' }}>
              <div className="row between"><b>{t}</b><span className="pill gold">Unverified</span></div>
              <div className="small muted">{d}</div>
            </div>
          ))}
          <div className="small dim" style={{ marginTop: 6 }}>Rules marked unverified use the best-known version until confirmed from official documents.</div>
        </div>
        <div className="card">
          <h2>Career</h2>
          <div className="small muted" style={{ marginBottom: 10 }}>GM {c.gmName} · seed {c.seed}</div>
          {!confirm ? (
            <button className="btn block danger" onClick={() => setConfirm(true)}>Delete career…</button>
          ) : (
            <div className="row">
              <button className="btn grow" onClick={() => setConfirm(false)}>Keep it</button>
              <button className="btn grow danger" onClick={() => void deleteSave().then(() => setCareer(null, false))}>Delete for good</button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
