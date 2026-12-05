import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BackButton } from '../../ui/BackButton';
import { Modal } from '../../ui/Modal';
import { useHost } from '../../engine/useHost';
import { ConfirmButton } from '../../ui/ConfirmButton';
import { reduceScoreboard, scoreboardToDisplay, MAX_TEAMS, type SbAction, type SbState } from './rules';

export function ScoreboardHost({ room }: { room: string }) {
  const { state, dispatch, undo, canUndo } = useHost<SbState, SbAction>(room, reduceScoreboard, scoreboardToDisplay);
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const nav = useNavigate();
  if (!state) return <div className="phone"><div className="card">Scoreboard not found on this phone. <Link to="/">Home</Link></div></div>;

  return (
    <div className="phone">
      <div className="topbar">
        <div className="title-group">
          <BackButton onBack={() => (state.teams.some((t) => t.score !== 0) ? setAsking(true) : nav('/'))} />
          <h1>SCOREBOARD</h1>
        </div>
        <span className="chip">TV code <span className="code">{room}</span></span>
      </div>
      <input className="input" defaultValue={state.title} onBlur={(e) => dispatch({ type: 'title', title: e.target.value })} aria-label="Scoreboard title" />
      {state.teams.map((t) => (
        <div key={t.id} className="card stack">
          <div className="row" style={{ alignItems: 'center' }}>
            {editing === t.id ? (
              <input
                className="input"
                autoFocus
                defaultValue={t.name}
                onBlur={(e) => {
                  dispatch({ type: 'rename', id: t.id, name: e.target.value });
                  setEditing(null);
                }}
                aria-label="Team name"
              />
            ) : (
              <button className="btn ghost small" style={{ textAlign: 'left', flex: 3 }} onClick={() => setEditing(t.id)}>
                {t.name} ✎
              </button>
            )}
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 40, textAlign: 'right' }}>{t.score}</div>
          </div>
          <div className="row">
            <button className="btn small" onClick={() => dispatch({ type: 'add', id: t.id, delta: -1 })}>−1</button>
            <button className="btn small primary" onClick={() => dispatch({ type: 'add', id: t.id, delta: 1 })}>+1</button>
            <button className="btn small primary" onClick={() => dispatch({ type: 'add', id: t.id, delta: 5 })}>+5</button>
            <button className="btn small primary" onClick={() => dispatch({ type: 'add', id: t.id, delta: 10 })}>+10</button>
          </div>
          {state.teams.length > 1 && (
            <ConfirmButton onConfirm={() => dispatch({ type: 'removeTeam', id: t.id })} confirmLabel="Tap again to remove">Remove team</ConfirmButton>
          )}
        </div>
      ))}
      {state.teams.length < MAX_TEAMS && <button className="btn" onClick={() => dispatch({ type: 'addTeam', name: '' })}>+ Add team</button>}
      <div className="spacer" />
      <div className="row">
        <button className="btn ghost small" disabled={!canUndo} onClick={undo}>↶ Undo</button>
        <ConfirmButton onConfirm={() => dispatch({ type: 'reset' })} confirmLabel="Tap again: scores to 0">Reset scores</ConfirmButton>
        <Link to="/" className="btn ghost small" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>Home</Link>
      </div>
      {asking && (
        <Modal
          title="Leave the scoreboard?"
          onClose={() => setAsking(false)}
          actions={[
            { label: 'Stay here', kind: 'primary', onClick: () => setAsking(false), testId: 'keep-playing' },
            { label: 'Leave (scores are saved)', kind: 'ghost', testId: 'exit-resume', onClick: () => nav('/') },
          ]}
        >
          The scores are kept. Tap <b>Resume game</b> on the home screen to come back.
        </Modal>
      )}
    </div>
  );
}
