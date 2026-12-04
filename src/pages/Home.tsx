import { Link, useNavigate } from 'react-router-dom';
import { createRoom, lastRoom } from '../engine/hostStore';
import { createScoreboard } from '../games/scoreboard/rules';
import { ARTIFACT, DEMO } from '../engine/mode';

export function Home() {
  const nav = useNavigate();
  const resume = lastRoom();
  return (
    <div className="phone">
      <div className="topbar">
        <h1>GAME STUDIO</h1>
      </div>
      {resume && (
        <Link to={`/host/${resume.room}`} className="btn ghost" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>
          ↩ Resume game {resume.room}
        </Link>
      )}
      <Link to="/crowd-says/new" className="btn home-tile" style={{ textDecoration: 'none' }}>
        <span className="t">CROWD SAYS</span>
        <span className="d">Guess the most popular answers. Hosted or no-host, 2 teams.</span>
      </Link>
      <button className="btn home-tile" onClick={() => nav(`/host/${createRoom('scoreboard', createScoreboard())}`)}>
        <span className="t">SCOREBOARD ONLY</span>
        <span className="d">A TV scoreboard you control from your phone — for any game.</span>
      </button>
      <Link to="/boards" className="btn home-tile" style={{ textDecoration: 'none' }}>
        <span className="t">ADD BOARDS</span>
        <span className="d">Get new Crowd Says questions from Claude and paste them in.</span>
      </Link>
      <div className="spacer" />
      {!DEMO && <Link to="/display" className="btn ghost" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>
        📺 This is the TV — open the display
      </Link>}
      {ARTIFACT && <div className="muted small" style={{ textAlign: 'center' }}>Tip: bookmark this page's link with <b>#tv</b> on the end on your TV to open straight to the TV screen.</div>}
    </div>
  );
}
