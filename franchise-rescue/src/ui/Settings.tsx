import { useState } from 'react';
import { setDifficulty } from '../domain/career';
import { deleteSave } from '../store/save';
import { command, setCareer, useStore } from '../store/store';
import { Switch, TopBar } from './common';
import { DifficultyPicker } from './Launch';
import { useNav } from './nav';

const RULES: Array<[string, string, boolean?]> = [
  ['84-game season', 'Confirmed in the 2025 CBA memorandum (item 39). Division rivals 4×, same-conference teams 3×, other conference 2× (unconfirmed split); calendar dates are generated.', true],
  ['Minimum salary', '$850K in 2026-27, $900K, $950K, then $1.0M in 2029-30 (2025 CBA memorandum item 26).', true],
  ['Contract length', 'Up to 7 years re-signing your own player, 6 years otherwise (2025 CBA memorandum item 38). Entry-level max $1.0M.', true],
  ['Salary cap', 'Cap $104.0M (2026-27), $113.5M (2027-28); floor $30M below the cap; later years projected. Max salary 20% of the cap; 50 contracts.'],
  ['Trades & retention', 'Up to 3 retained contracts per team, 50% max. No-move clauses block trades; no-trade clauses block ~10 teams. Deadline Mar 5; frozen in playoffs.'],
  ['Waivers', 'Non-entry-level players 23+ with 3+ pro seasons must clear waivers to go down (simplified).'],
  ['Free agency', 'UFA at 27 or after 7 pro seasons, otherwise RFA (no offer sheets or arbitration). Buyouts: 2/3 of what is left over twice the years (1/3 under 26).'],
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
  const set = (k: 'stopOnInjury' | 'autoFixLineup', v: boolean) => command((x) => (x.settings[k] = v));
  const del = c.settings.delegate ?? { lines: false, resign: false, fa: false, draft: false };
  const setDel = (k: keyof typeof del, v: boolean) => command((x) => (x.settings.delegate = { ...del, [k]: v }));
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
          <h2>Assistant GM</h2>
          <div className="small muted" style={{ marginBottom: 6 }}>Hand jobs to your assistant. They use the same rules and information you have.</div>
          <Switch on={del.lines} onChange={(v) => setDel("lines", v)} label="Set my lines every game" />
          <Switch on={del.resign} onChange={(v) => setDel("resign", v)} label="Handle re-signings" hint="Keeps useful players at fair prices in the offseason." />
          <Switch on={del.fa} onChange={(v) => setDel("fa", v)} label="Handle free agency" hint="Makes offers to fill needs within your cap space." />
          <Switch on={del.draft} onChange={(v) => setDel("draft", v)} label="Make my draft picks" hint="Picks the best player on your scouts’ board." />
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
          {RULES.map(([t, d, ok]) => (
            <div key={t} style={{ padding: '6px 0', borderBottom: '1px solid rgba(36,48,73,.5)' }}>
              <div className="row between"><b>{t}</b>{ok ? <span className="pill green">Verified</span> : <span className="pill gold">Unverified</span>}</div>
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
