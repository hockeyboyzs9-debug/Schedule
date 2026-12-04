import { useState } from 'react';
import type { DisplayView, DisplayFinale, TeamId, SlotView } from './rules';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { Confetti } from '../../ui/Confetti';
import { TimerBar } from '../../ui/Timer';
import { useEventEffect } from '../../ui/useEventEffect';
import { play } from '../../engine/sound';

const T = ({ id, view }: { id: TeamId; view: DisplayView }) => <span className={id === 'A' ? 'a' : 'b'}>{view.teams[id]}</span>;

type Overlay = { kind: 'x'; count: number } | { kind: 'callout'; text: string; sub?: string } | null;

export function CrowdDisplay({ view, room, offset }: { view: DisplayView; room: string; offset: number }) {
  const [overlay, setOverlay] = useState<Overlay>(null);
  const flash = (o: Overlay, ms = 1400) => {
    setOverlay(o);
    window.setTimeout(() => setOverlay((cur) => (cur === o ? null : cur)), ms);
  };

  useEventEffect(view.event, (e) => {
    switch (e.kind) {
      case 'roundStart': play('whoosh'); break;
      case 'buzz': play('buzz'); break;
      case 'reveal': play(e.slot === 0 ? 'top' : 'ding'); if (e.slot === 0) flash({ kind: 'callout', text: 'TOP ANSWER!' }, 1600); break;
      case 'faceoffWin': play(e.slot === 0 ? 'top' : 'ding'); break;
      case 'strike': play('strike'); flash({ kind: 'x', count: Number(e.text ?? 1) }); break;
      case 'faceoffAgain': play('strike'); flash({ kind: 'callout', text: 'NOT ON THE BOARD', sub: 'Next pair, step up!' }, 1800); break;
      case 'stealWin': play('fanfare'); flash({ kind: 'callout', text: 'STOLEN!' }, 2200); break;
      case 'stealFail': play('strike'); flash({ kind: 'x', count: 1 }); break;
      case 'roundWin': play('fanfare'); break;
      case 'disputeOk': play('top'); flash({ kind: 'callout', text: 'THE CROWD AGREES!', sub: 'Dispute accepted' }, 2000); break;
      case 'disputeFail': play('fail'); flash({ kind: 'callout', text: 'NO CLOSE ANSWER', sub: 'The X stands' }, 2000); break;
      case 'duplicate': play('buzz'); flash({ kind: 'callout', text: 'ALREADY SAID!', sub: 'Try again' }, 1400); break;
      case 'finalePoints': play('ding'); break;
      case 'finaleZero': play('strike'); break;
      case 'finaleTimeUp': play('buzz'); break;
      case 'champion': play('fanfare'); break;
      case 'finaleFail': play('fail'); break;
      case 'gameOver': play('fanfare'); break;
      case 'flip': play('flip'); break;
    }
  });

  const p = view.phase;
  let body: JSX.Element;
  if (p.kind === 'lobby') body = <Lobby view={view} />;
  else if (p.kind === 'finale') body = <Finale view={view} f={p} offset={offset} />;
  else if (p.kind === 'gameOver') body = <GameOver view={view} />;
  else body = <BoardScreen view={view} offset={offset} />;

  return (
    <>
      {body}
      <div className="tv-room" style={{ position: 'absolute', right: 96, top: 20, fontSize: 24 }}>
        Room <b>{room}</b>
      </div>
      {overlay?.kind === 'x' && (
        <div className="overlay">
          {Array.from({ length: Math.min(3, overlay.count) }, (_, i) => (
            <div key={i} className="big-x">✗</div>
          ))}
        </div>
      )}
      {overlay?.kind === 'callout' && (
        <div className="overlay">
          <div className="callout">
            {overlay.text}
            {overlay.sub && <small>{overlay.sub}</small>}
          </div>
        </div>
      )}
      {(p.kind === 'gameOver' || (p.kind === 'roundResult' && p.stolen) || (p.kind === 'finale' && p.step === 'done' && p.total >= p.target)) && <Confetti />}
    </>
  );
}

function Lobby({ view }: { view: DisplayView }) {
  return (
    <div className="tv-center fade-in">
      <div className="tv-logo">CROWD SAYS</div>
      <div className="tv-sub">
        <T id="A" view={view} /> <span className="tv-muted">vs</span> <T id="B" view={view} />
      </div>
      <div className="tv-muted">
        {view.settings.end.kind === 'target' ? `First to ${view.settings.end.target} points` : `${view.settings.end.rounds} rounds`} · {view.settings.mode === 'hosted' ? 'Hosted game' : 'No-host game'}
      </div>
      <div className="tv-muted">We asked the crowd… can you guess what they said?</div>
    </div>
  );
}

function Tile({ slot }: { slot: SlotView }) {
  const shown = !!slot.text;
  return (
    <div className={`tile ${shown ? 'flipped' : ''} ${slot.missed ? 'missed' : ''}`}>
      <div className="tile-inner">
        <div className="tile-face tile-front">
          <div className="num">{slot.rank}</div>
        </div>
        <div className="tile-face tile-back">
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{slot.text ?? ''}</span>
          <span className="pts">{slot.points ?? ''}</span>
        </div>
      </div>
    </div>
  );
}

function BoardScreen({ view, offset }: { view: DisplayView; offset: number }) {
  const r = view.round!;
  const p = view.phase;
  const slots: SlotView[] = [...r.slots];
  while (slots.length < 8) slots.push({ rank: 0, revealed: false });
  const strikes = p.kind === 'play' ? p.strikes : p.kind === 'steal' ? 3 : 0;
  const active: TeamId | null =
    p.kind === 'faceoff' ? (p.step === 'answer' ? p.order[p.turn] : null) : p.kind === 'play' || p.kind === 'steal' ? p.team : p.kind === 'playOrPass' ? p.winner : p.kind === 'roundResult' ? p.winner : null;

  let banner: JSX.Element | null = null;
  if (p.kind === 'faceoff') {
    banner =
      p.step === 'buzz' ? (
        <>FACE-OFF! First to buzz answers first</>
      ) : (
        <>
          FACE-OFF · <T id={p.order[p.turn]} view={view} /> answer{p.turn === 1 ? ' — beat it!' : '!'}
        </>
      );
  } else if (p.kind === 'playOrPass') {
    banner = (
      <>
        <T id={p.winner} view={view} /> won the face-off! Play or pass?
      </>
    );
  } else if (p.kind === 'play') {
    banner = (
      <>
        <T id={p.team} view={view} /> are playing
      </>
    );
  } else if (p.kind === 'steal') {
    banner = (
      <>
        <T id={p.team} view={view} />: one guess to STEAL {r.bank}!
      </>
    );
  } else if (p.kind === 'roundResult') {
    banner = (
      <>
        <T id={p.winner} view={view} /> {p.stolen ? 'stole' : 'win'} {p.points} points!
      </>
    );
  }

  return (
    <>
      <div className="tv-header">
        <div className="brand">CROWD SAYS</div>
        <div className="tv-pill">Round {r.number}</div>
        {r.multiplier > 1 && <div className="tv-pill gold">{r.multiplier === 2 ? 'DOUBLE' : r.multiplier === 3 ? 'TRIPLE' : `×${r.multiplier}`} POINTS</div>}
      </div>
      <div className="tv-prompt">{r.prompt}</div>
      <div className="board">
        {slots.map((s, i) => (s.rank === 0 ? <div key={i} className="tile empty"><div className="tile-inner"><div className="tile-face tile-front" /></div></div> : <Tile key={i} slot={s} />))}
      </div>
      <div className="board-timer">
        {view.endsAt && <TimerBar endsAt={view.endsAt} total={view.settings.guessSeconds ?? 20} offset={offset} ticks />}
      </div>
      <div className="tv-foot">
        <TeamCard id="A" view={view} on={active === 'A'} />
        <div className="mid">
          <div className="banner">{banner}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
            <div className="bank"><AnimatedNumber value={r.bank} /></div>
            {(p.kind === 'play' || p.kind === 'steal') && (
              <div className="tv-strikes">
                {[1, 2, 3].map((n) => (
                  <span key={n} className={n <= strikes ? 'on' : ''}>✗</span>
                ))}
              </div>
            )}
          </div>
        </div>
        <TeamCard id="B" view={view} on={active === 'B'} />
      </div>
    </>
  );
}

function TeamCard({ id, view, on }: { id: TeamId; view: DisplayView; on: boolean }) {
  return (
    <div className={`team-card ${id === 'A' ? 'a' : 'b'} ${on ? 'on' : ''}`}>
      <div className="name">{view.teams[id]}</div>
      <div className="score"><AnimatedNumber value={view.scores[id]} /></div>
    </div>
  );
}

function Finale({ view, f, offset }: { view: DisplayView; f: DisplayFinale; offset: number }) {
  if (f.step === 'intro') {
    return (
      <div className="tv-center fade-in">
        <div className="tv-logo" style={{ fontSize: 150 }}>LIGHTNING ROUND</div>
        <div className="tv-sub">
          <T id={f.team} view={view} /> · Player {f.player}, you're up!
        </div>
        <div className="tv-muted">
          {f.player === 1 ? 'Player 2: leave the room or put on headphones — no peeking or listening!' : `Player 1 scored ${f.total}. Don't repeat their answers!`}
        </div>
        <div className="tv-muted">
          5 questions · {view.settings.finaleSeconds[f.player - 1]} seconds · reach <b style={{ color: 'var(--gold)' }}>{f.target}</b> points together to win
        </div>
      </div>
    );
  }
  const won = f.total >= f.target;
  return (
    <>
      <div className="tv-header">
        <div className="brand">LIGHTNING ROUND</div>
        <div className="tv-pill">{view.teams[f.team]}</div>
        <div className="tv-pill gold">Player {f.player}</div>
      </div>
      {f.step === 'answering' && f.prompts && (
        <div className="tv-prompt" style={{ minHeight: 120 }}>
          {f.q + 1}. {f.prompts[f.q]}
        </div>
      )}
      {f.step !== 'answering' && <div style={{ height: 40 }} />}
      <div className="finale">
        {([0, 1] as const).map((col) => (
          <div className="finale-col" key={col}>
            <h3>Player {col + 1}</h3>
            {f.rows[col].map((row, i) => (
              <div key={i} className={`finale-row ${row ? 'shown' : ''} ${row && row.points === 0 ? 'zero' : ''}`}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row ? row.text : ''}</span>
                <span className="pts">{row ? row.points : ''}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="finale-total">
        {f.step === 'answering' && view.endsAt ? <div style={{ width: 700 }}><TimerBar endsAt={view.endsAt} total={view.settings.finaleSeconds[f.player - 1]} offset={offset} ticks /></div> : null}
        <span>TOTAL</span>
        <span className="bank"><AnimatedNumber value={f.total} /></span>
        <span className="tv-muted">/ {f.target}</span>
      </div>
      {f.step === 'done' && (
        <div className="overlay">
          <div className="callout">{won ? 'CROWD CHAMPIONS!' : 'SO CLOSE!'}<small>{view.teams[f.team]} · {f.total} points</small></div>
        </div>
      )}
    </>
  );
}

function GameOver({ view }: { view: DisplayView }) {
  const p = view.phase.kind === 'gameOver' ? view.phase : null;
  const w = p?.winner;
  return (
    <div className="tv-center fade-in">
      <div className="tv-logo" style={{ fontSize: 140 }}>{w ? `${view.teams[w]} WIN!` : "IT'S A TIE!"}</div>
      {p?.finaleWon === true && <div className="tv-sub" style={{ color: 'var(--gold)' }}>…and they conquered the Lightning Round!</div>}
      <div className="tv-sub">
        <T id="A" view={view} /> {view.scores.A} · <T id="B" view={view} /> {view.scores.B}
      </div>
      <div className="tv-muted">Thanks for playing Crowd Says!</div>
    </div>
  );
}
