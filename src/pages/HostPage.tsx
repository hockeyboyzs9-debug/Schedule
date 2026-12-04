import { useParams, Link } from 'react-router-dom';
import { loadRoom } from '../engine/hostStore';
import { CrowdHost } from '../games/crowd-says/Host';
import { ScoreboardHost } from '../games/scoreboard/Host';

export function HostPage() {
  const { room = '' } = useParams();
  const saved = loadRoom(room);
  if (saved?.gameId === 'crowd-says') return <CrowdHost room={room} />;
  if (saved?.gameId === 'scoreboard') return <ScoreboardHost room={room} />;
  return (
    <div className="phone">
      <div className="card stack">
        <b>Game {room} isn't on this phone.</b>
        <Link to="/" className="btn primary" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>Home</Link>
      </div>
    </div>
  );
}
