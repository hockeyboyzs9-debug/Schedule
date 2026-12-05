import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createRoom } from '../../engine/hostStore';
import { BackButton } from '../../ui/BackButton';
import { dealBoards, usePacks } from './packs';
import { createGame, DEFAULT_SETTINGS, type Settings } from './rules';

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function CrowdSetup() {
  const nav = useNavigate();
  const packs = usePacks();
  const [mode, setMode] = useState<Settings['mode']>('nohost');
  const [faceoff, setFaceoff] = useState<Settings['faceoff']>('tap');
  const [endKind, setEndKind] = useState<'target' | 'rounds'>('target');
  const [target, setTarget] = useState(300);
  const [rounds, setRounds] = useState(5);
  const [finale, setFinale] = useState(true);
  const [timer, setTimer] = useState<number>(20);
  const [teamA, setTeamA] = useState('');
  const [teamB, setTeamB] = useState('');
  const [chosen, setChosen] = useState<string[]>(() => (packs[0] ? [packs[0].id] : []));

  const boardCount = packs.filter((p) => chosen.includes(p.id)).reduce((t, p) => t + p.boards.length, 0);
  const needed = (endKind === 'rounds' ? rounds + 1 : 8) + (finale ? 5 : 0);
  const audience = packs.some((p) => chosen.includes(p.id) && p.audience === 'bar') ? 'bar' : 'family';

  const start = () => {
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      mode,
      faceoff,
      end: endKind === 'target' ? { kind: 'target', target } : { kind: 'rounds', rounds },
      finale,
      guessSeconds: mode === 'nohost' && timer > 0 ? timer : null,
      audience,
    };
    const state = createGame({
      settings,
      teams: { A: teamA.trim() || 'Team Blue', B: teamB.trim() || 'Team Pink' },
      boards: dealBoards(chosen),
    });
    const room = createRoom('crowd-says', state);
    nav(`/host/${room}`);
  };

  return (
    <div className="phone">
      <div className="topbar">
        <div className="title-group"><BackButton /><h1>CROWD SAYS</h1></div>
      </div>

      <div className="card stack">
        <h2>Who's running it?</h2>
        <Seg value={mode} onChange={setMode} options={[['hosted', '🎤 A host'], ['nohost', '📱 No host']]} />
        <div className="muted small">
          {mode === 'hosted'
            ? 'You host: you see every answer on this phone and tap them as teams say them. The TV only shows what you reveal.'
            : 'No host: the phone gets passed around. It never shows the answers — teams type or dictate their guesses and the game checks them. Both teams can agree to dispute a miss.'}
        </div>
      </div>

      <div className="card stack">
        <h2>Teams</h2>
        <div className="row">
          <input className="input" value={teamA} onChange={(e) => setTeamA(e.target.value)} placeholder="Team Blue" maxLength={24} aria-label="Team 1 name" />
          <input className="input" value={teamB} onChange={(e) => setTeamB(e.target.value)} placeholder="Team Pink" maxLength={24} aria-label="Team 2 name" />
        </div>
      </div>

      <div className="card stack">
        <h2>Face-off</h2>
        <Seg value={faceoff} onChange={setFaceoff} options={[['tap', '⚡ Tap race'], ['both', '🤝 Both answer']]} />
        <div className="muted small">
          {faceoff === 'tap'
            ? 'One player per team at the phone — first to tap answers first. A #1 answer wins it outright.'
            : 'One player from each team answers (teams take turns going first). Higher answer on the board wins and picks play or pass.'}
        </div>
      </div>

      <div className="card stack">
        <h2>Game length</h2>
        <Seg value={endKind} onChange={setEndKind} options={[['target', 'First to a score'], ['rounds', 'Set rounds']]} />
        {endKind === 'target' ? (
          <Seg value={target} onChange={setTarget} options={[[200, '200'], [300, '300'], [500, '500']]} />
        ) : (
          <Seg value={rounds} onChange={setRounds} options={[[3, '3'], [4, '4'], [5, '5'], [6, '6']]} />
        )}
        <div className="muted small">Points grow each round: ×1, ×1, ×2, ×2, then ×3.</div>
        <label className="row" style={{ alignItems: 'center' }}>
          <span style={{ fontWeight: 700 }}>⚡ Lightning finale for the winner</span>
          <input type="checkbox" checked={finale} onChange={(e) => setFinale(e.target.checked)} style={{ flex: 0, width: 28, height: 28 }} />
        </label>
        {mode === 'nohost' && (
          <>
            <div style={{ fontWeight: 700 }}>Time per guess</div>
            <Seg value={timer} onChange={setTimer} options={[[0, 'Off'], [15, '15s'], [20, '20s'], [30, '30s']]} />
          </>
        )}
      </div>

      <div className="card stack">
        <h2>Question packs</h2>
        {packs.map((p) => (
          <label key={p.id} className="row" style={{ alignItems: 'center' }}>
            <span>
              <b>{p.title}</b> <span className="muted small">· {p.boards.length} boards · {p.audience === 'bar' ? '🍺 bar' : '👨‍👩‍👧 family'}</span>
            </span>
            <input
              type="checkbox"
              style={{ flex: 0, width: 28, height: 28 }}
              checked={chosen.includes(p.id)}
              onChange={(e) => setChosen((c) => (e.target.checked ? [...c, p.id] : c.filter((x) => x !== p.id)))}
            />
          </label>
        ))}
        <Link to="/boards" className="muted small">+ Make new boards with Claude</Link>
        {boardCount < needed && <div className="small" style={{ color: 'var(--gold)' }}>Heads up: about {needed} boards are needed and you've picked {boardCount}. The game ends early if it runs out.</div>}
      </div>

      <button className="btn primary huge" disabled={boardCount < 1} onClick={start}>
        Create game
      </button>
    </div>
  );
}
