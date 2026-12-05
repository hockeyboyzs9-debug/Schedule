import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Stage } from '../ui/Stage';
import { useDisplay } from '../engine/useDisplay';
import { cleanRoomCode, isRoomCode } from '../engine/room';
import { unlockAudio } from '../engine/sound';
import { ARTIFACT, DEMO } from '../engine/mode';
import { useCurrentRoom } from '../engine/liveRoom';
import { BackButton } from '../ui/BackButton';
import { Modal } from '../ui/Modal';
import { CrowdDisplay } from '../games/crowd-says/Display';
import { ScoreboardDisplay } from '../games/scoreboard/Display';
import type { DisplayView } from '../games/crowd-says/rules';
import type { SbState } from '../games/scoreboard/rules';

/** /display — type the 4-letter code with the TV remote or a keyboard. */
export function CodeEntry() {
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const current = useCurrentRoom();
  const joinBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (current) joinBtn.current?.focus();
  }, [current]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!DEMO) input.current?.focus();
  }, []);
  useEffect(() => {
    if (isRoomCode(code)) nav(`/display/${code}`);
  }, [code, nav]);
  return (
    <Stage>
      {!DEMO && <BackButton tv to="/" label="Home" />}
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
        {current ? (
          <button ref={joinBtn} className="tv-btn" data-testid="join-current" onClick={(e) => { e.stopPropagation(); nav(`/display/${current}`); }}>
            Join game {current}
          </button>
        ) : (
          <div className="tv-muted">Fire TV: press OK to open the keyboard</div>
        )}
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
        {!DEMO && <BackButton tv to="/display" />}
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
  const nav = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const showBack = useAutoShow();
  useEffect(() => {
    // Keep the TV awake where supported (Fire TV: also set screensaver to Never).
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    if (!DEMO && !ARTIFACT) nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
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
      {!DEMO && (showBack || !snap) && !leaving && <BackButton tv className={snap ? "in-game" : ""} label="Exit" onBack={() => setLeaving(true)} />}
      {leaving && (
        <Modal
          tv
          title="Leave the TV screen?"
          onClose={() => setLeaving(false)}
          actions={[
            { label: 'Stay on the game', kind: 'primary', onClick: () => setLeaving(false), testId: 'tv-stay' },
            { label: 'Leave', kind: 'ghost', testId: 'tv-leave', onClick: () => nav('/display') },
          ]}
        >
          The game keeps going on the host's phone. You can rejoin any time.
        </Modal>
      )}
    </Stage>
  );
}

/**
 * The TV's Exit button stays hidden during play so it doesn't cover the game.
 * Any remote button, key or mouse move shows it for a few seconds.
 */
function useAutoShow(ms = 4000): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const poke = () => {
      setShow(true);
      if (t) clearTimeout(t);
      t = setTimeout(() => setShow(false), ms);
    };
    window.addEventListener('keydown', poke);
    window.addEventListener('mousemove', poke);
    window.addEventListener('pointerdown', poke);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener('keydown', poke);
      window.removeEventListener('mousemove', poke);
      window.removeEventListener('pointerdown', poke);
    };
  }, [ms]);
  return show;
}
