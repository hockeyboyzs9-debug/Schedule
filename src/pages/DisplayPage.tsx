import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Stage } from '../ui/Stage';
import { useDisplay } from '../engine/useDisplay';
import { cleanRoomCode, isRoomCode } from '../engine/room';
import { unlockAudio } from '../engine/sound';
import { DEMO } from '../engine/sync';
import { CrowdDisplay } from '../games/crowd-says/Display';
import { ScoreboardDisplay } from '../games/scoreboard/Display';
import type { DisplayView } from '../games/crowd-says/rules';
import type { SbState } from '../games/scoreboard/rules';

/** /display — type the 4-letter code with the TV remote or a keyboard. */
export function CodeEntry() {
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!DEMO) input.current?.focus();
  }, []);
  useEffect(() => {
    if (isRoomCode(code)) nav(`/display/${code}`);
  }, [code, nav]);
  return (
    <Stage>
      <div className="tv-center" onClick={() => input.current?.focus()}>
        <div className="tv-logo" style={{ fontSize: 130 }}>GAME STUDIO</div>
        <div className="tv-sub">Enter the code shown on the host's phone</div>
        <div className="code-boxes">
          {[0, 1, 2, 3].map((i) => <div key={i}>{code[i] ?? ''}</div>)}
        </div>
        <input
          ref={input}
          className="code-input"
          value={code}
          onChange={(e) => setCode(cleanRoomCode(e.target.value))}
          autoCapitalize="characters"
          autoComplete="off"
          aria-label="Room code"
        />
        <div className="tv-muted">Fire TV: press OK to open the keyboard</div>
      </div>
    </Stage>
  );
}

/** /display/:room — press OK once (lets the TV play sound), then show the game. */
export function DisplayPage() {
  const { room = '' } = useParams();
  const [started, setStarted] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!DEMO) btn.current?.focus();
  }, []);

  if (!started) {
    return (
      <Stage>
        <div className="tv-center">
          <div className="tv-logo" style={{ fontSize: 130 }}>GAME STUDIO</div>
          <div className="tv-sub">Room <span className="code" style={{ fontSize: 64 }}>{room}</span></div>
          <button
            ref={btn}
            className="tv-btn"
            data-testid="start-display"
            onClick={() => {
              unlockAudio();
              if (!DEMO) document.documentElement.requestFullscreen?.().catch(() => {});
              setStarted(true);
            }}
          >
            Press OK to start
          </button>
          <div className="tv-muted">This turns on the sound</div>
        </div>
      </Stage>
    );
  }
  return <LiveDisplay room={room} />;
}

function LiveDisplay({ room }: { room: string }) {
  const { snap, status, clockOffset } = useDisplay(room);
  useEffect(() => {
    // Keep the TV awake where supported (Fire TV: also set screensaver to Never).
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    if (!DEMO) nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release();
  }, []);

  return (
    <Stage>
      {!snap && (
        <div className="tv-center">
          <div className="tv-logo" style={{ fontSize: 130 }}>GAME STUDIO</div>
          <div className="tv-sub">Room <span className="code" style={{ fontSize: 64 }}>{room}</span></div>
          <div className="tv-muted">Waiting for the host's phone…</div>
        </div>
      )}
      {snap?.gameId === 'crowd-says' && <CrowdDisplay view={snap.display as DisplayView} room={room} offset={clockOffset} />}
      {snap?.gameId === 'scoreboard' && <ScoreboardDisplay view={snap.display as SbState} room={room} />}
      {status === 'reconnecting' && <div className="status-dot bad">Reconnecting…</div>}
    </Stage>
  );
}
