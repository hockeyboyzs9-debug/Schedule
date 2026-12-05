import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHost } from '../../engine/useHost';
import { useCountdown } from '../../ui/Timer';
import { useToast } from '../../ui/Toast';
import { ConfirmButton } from '../../ui/ConfirmButton';
import { BackButton } from '../../ui/BackButton';
import { Modal } from '../../ui/Modal';
import { useEventEffect } from '../../ui/useEventEffect';
import { reduce, toDisplay, finaleTotal, type Action, type State, type TeamId, type DisplayView } from './rules';
import { markPlayed } from './packs';
import { hostLine } from './hostLines';

/**
 * The phone. In HOSTED mode it shows the host everything (answers are private to them).
 * In NO-HOST mode everything on screen comes from toDisplay() — the same view the TV
 * gets — so the person holding the phone can never see an unrevealed answer.
 */
export function CrowdHost({ room }: { room: string }) {
  const { state, dispatch, undo, canUndo } = useHost<State, Action>(room, reduce, toDisplay);
  const nav = useNavigate();
  const [ask, setAsk] = useState<null | 'back' | 'end'>(null);
  const toast = useToast();

  // Remember which boards were used so the next game deals fresh ones first.
  const boardId = state?.round?.board.id;
  useEffect(() => {
    if (boardId) markPlayed([boardId]);
  }, [boardId]);

  // Guess timer ran out → counts as a miss (no-host only; hosted has no guess timer).
  const left = useCountdown(state?.endsAt ?? null);
  const fired = useRef<number | null>(null);
  useEffect(() => {
    if (!state || state.endsAt === null || left !== 0 || fired.current === state.endsAt) return;
    fired.current = state.endsAt;
    if (state.phase.kind === 'finale') dispatch({ type: 'finaleTimeUp' });
    else if (state.settings.mode === 'nohost') dispatch({ type: 'miss', now: Date.now() });
  }, [left, state, dispatch]);

  useEventEffect(state?.event, (e) => {
    const msg: Record<string, string> = {
      strike: '✗ Not on the board',
      disputeOk: '✓ Dispute accepted!',
      disputeFail: 'No close answer — the X stands',
      duplicate: 'Already said by player 1 — try again',
      faceoffAgain: 'Nobody hit the board — next pair!',
      stealFail: 'Steal missed!',
    };
    if (msg[e.kind]) toast.show(msg[e.kind]);
  });

  if (!state) {
    return (
      <div className="phone">
        <div className="card">This game isn't on this phone. <button className="btn primary" onClick={() => nav('/')}>Home</button></div>
      </div>
    );
  }

  const view = toDisplay(state);
  const hosted = state.settings.mode === 'hosted';
  const now = () => Date.now();
  const inProgress = state.phase.kind !== 'lobby' && state.phase.kind !== 'gameOver';
  const scoreLine = `${state.teams.A} ${state.scores.A} – ${state.teams.B} ${state.scores.B}`;

  return (
    <div className="phone">
      <div className="topbar">
        <div className="title-group">
          <BackButton onBack={() => (inProgress ? setAsk('back') : nav('/'))} />
          <h1>CROWD SAYS</h1>
        </div>
        <span className="chip">TV code <span className="code">{room}</span></span>
      </div>
      <div className="scores">
        {(['A', 'B'] as TeamId[]).map((t) => (
          <div key={t} className={`${t === 'A' ? 'a' : 'b'} ${activeTeam(view) === t ? 'on' : ''}`}>
            <span>{state.teams[t]}</span>
            <span>{state.scores[t]}</span>
          </div>
        ))}
      </div>

      <Phase state={state} view={view} hosted={hosted} dispatch={dispatch} now={now} left={left} room={room} />

      <div className="spacer" />
      <div className="row">
        <button className="btn ghost small" disabled={!canUndo} onClick={undo}>↶ Undo</button>
        {state.phase.kind !== 'gameOver' ? (
          <button className="btn ghost small" onClick={() => setAsk('end')}>End game</button>
        ) : (
          <button className="btn ghost small" onClick={() => nav('/')}>Home</button>
        )}
      </div>
      {ask === 'back' && (
        <Modal
          title="End this game?"
          onClose={() => setAsk(null)}
          actions={[
            { label: 'Keep playing', kind: 'primary', onClick: () => setAsk(null), testId: 'keep-playing' },
            { label: 'End game & exit', kind: 'danger', testId: 'end-exit', onClick: () => { dispatch({ type: 'finish' }); nav('/'); } },
            { label: 'Exit for now (resume later)', kind: 'ghost', testId: 'exit-resume', onClick: () => nav('/') },
          ]}
        >
          A game is in progress: <b>{scoreLine}</b>.<br />
          Ending it shows the final scores on the TV. Or exit for now and tap <b>Resume game</b> on the home screen later.
        </Modal>
      )}
      {ask === 'end' && (
        <Modal
          title="End this game?"
          onClose={() => setAsk(null)}
          actions={[
            { label: 'Keep playing', kind: 'primary', onClick: () => setAsk(null), testId: 'keep-playing' },
            { label: 'End game now', kind: 'danger', testId: 'end-now', onClick: () => { dispatch({ type: 'finish' }); setAsk(null); } },
          ]}
        >
          <b>{scoreLine}</b>.<br />The TV will show the final scores and the winner.
        </Modal>
      )}
      {toast.node}
    </div>
  );
}

function activeTeam(v: DisplayView): TeamId | null {
  const p = v.phase;
  if (p.kind === 'faceoff') return p.step === 'answer' ? p.order[p.turn] : null;
  if (p.kind === 'play' || p.kind === 'steal') return p.team;
  if (p.kind === 'playOrPass') return p.winner;
  return null;
}

type PhaseProps = {
  state: State;
  view: DisplayView;
  hosted: boolean;
  dispatch: (a: Action) => void;
  now: () => number;
  left: number | null;
  room: string;
};

function Phase(props: PhaseProps) {
  const { state, view, hosted, dispatch, now, room } = props;
  const p = state.phase;
  const team = (t: TeamId) => state.teams[t];
  const fam = state.settings.audience !== 'bar';

  switch (p.kind) {
    case 'lobby':
      return (
        <div className="stack">
          <div className="card stack">
            <h2>Connect the TV</h2>
            <div className="muted">On the TV (Fire TV Silk or a laptop), open this site, choose <b>TV display</b>, and enter:</div>
            <div className="code" style={{ fontSize: 44, textAlign: 'center' }}>{room}</div>
          </div>
          {hosted && <div className="card small muted">🎤 Host tip: {hostLine('intro', fam)}</div>}
          <button className="btn primary huge" onClick={() => dispatch({ type: 'start', now: now() })}>Start game</button>
        </div>
      );

    case 'faceoff': {
      if (p.step === 'buzz') {
        return (
          <div className="stack">
            <Prompt view={view} hosted={hosted} />
            <div className="card">
              <b>Face-off!</b>{' '}
              <span className="muted">
                {hosted ? 'Read the question, then tap the team that buzzed in first.' : 'One player from each team, hands ready. First tap answers first!'}
              </span>
            </div>
            <BuzzButtons state={state} onBuzz={(t) => dispatch({ type: 'buzz', team: t, now: now() })} />
          </div>
        );
      }
      const answering = p.order[p.turn];
      return (
        <div className="stack">
          <Prompt view={view} hosted={hosted} />
          <div className="card">
            <b>{team(answering)}</b> <span className="muted">{p.turn === 0 ? 'answer first.' : 'try to beat that answer!'}</span>
          </div>
          <AnswerInput {...props} />
        </div>
      );
    }

    case 'playOrPass':
      return (
        <div className="stack">
          <Prompt view={view} hosted={hosted} />
          <div className="card"><b>{team(p.winner)}</b> won the face-off. Play this board or pass it?</div>
          <div className="row">
            <button className="btn primary huge" onClick={() => dispatch({ type: 'choose', play: true, now: now() })}>Play</button>
            <button className="btn huge" onClick={() => dispatch({ type: 'choose', play: false, now: now() })}>Pass</button>
          </div>
        </div>
      );

    case 'play':
    case 'steal':
      return (
        <div className="stack">
          <Prompt view={view} hosted={hosted} />
          <div className="card row" style={{ alignItems: 'center' }}>
            <div>
              {p.kind === 'play' ? (
                <><b>{team(p.team)}</b> <span className="muted">playing · bank {view.round!.bank}</span></>
              ) : (
                <><b>{team(p.team)}</b> <span className="muted">— one guess to steal {view.round!.bank}!</span></>
              )}
            </div>
            <div className="strikes" style={{ flex: 0 }}>
              {[1, 2, 3].map((n) => <span key={n} className={n <= (p.kind === 'play' ? p.strikes : 3) ? 'on' : ''}>✗</span>)}
            </div>
          </div>
          <AnswerInput {...props} />
          {!hosted && view.canDispute && <Dispute state={state} onAgree={() => dispatch({ type: 'dispute', now: now() })} />}
        </div>
      );

    case 'roundResult':
      return (
        <div className="stack">
          <div className="card">
            <h2>{team(p.winner)} {p.stolen ? 'stole' : 'won'} {p.points} points!</h2>
            <div className="muted small">The TV now shows every answer on the board.</div>
          </div>
          {!hosted && view.canDispute && <Dispute state={state} onAgree={() => dispatch({ type: 'dispute', now: now() })} />}
          {hosted && <div className="card small muted">🎤 {hostLine('roundEnd', fam)}</div>}
          <button className="btn primary huge" onClick={() => dispatch({ type: 'nextRound', now: now() })}>Next</button>
        </div>
      );

    case 'finale':
      return <FinaleHost {...props} />;

    case 'gameOver':
      return (
        <div className="card stack">
          <h2>{p.winner ? `${team(p.winner)} win!` : "It's a tie!"}</h2>
          {p.finaleWon !== null && <div className="muted">Lightning Round: {p.finaleWon ? 'WON 🎉' : 'not this time'}</div>}
          <div className="muted">Final score: {team('A')} {state.scores.A} · {team('B')} {state.scores.B}</div>
        </div>
      );
  }
}

function Prompt({ view, hosted }: { view: DisplayView; hosted: boolean }) {
  const r = view.round!;
  return (
    <div className="card stack">
      <div className="muted small">
        Round {r.number}{r.multiplier > 1 ? ` · ×${r.multiplier} points` : ''} {hosted ? '· read this aloud' : ''}
      </div>
      <div className="prompt-host">{r.prompt}</div>
      {!hosted && <HiddenTiles view={view} />}
    </div>
  );
}

/** No-host: the phone shows the same tiles as the TV — numbers only until revealed. */
function HiddenTiles({ view }: { view: DisplayView }) {
  return (
    <div className="hidden-tiles" aria-label="Board">
      {view.round!.slots.map((s) => (
        <div key={s.rank} className={s.text ? 'on' : ''}>
          {s.text ? <>{s.text} · {s.points}</> : <>#{s.rank}</>}
        </div>
      ))}
    </div>
  );
}


function BuzzButtons({ state, onBuzz }: { state: State; onBuzz: (t: TeamId) => void }) {
  const done = useRef(false);
  useEffect(() => {
    done.current = false;
  }, [state.event?.id]);
  const hit = (t: TeamId) => (e: React.PointerEvent) => {
    e.preventDefault();
    if (done.current) return;
    done.current = true;
    navigator.vibrate?.(60);
    onBuzz(t);
  };
  return (
    <div className="stack">
      {(['A', 'B'] as TeamId[]).map((t) => (
        <button key={t} className={`btn huge ${t === 'A' ? 'team-a' : 'team-b'}`} style={{ minHeight: 170 }} onPointerDown={hit(t)}>
          {state.teams[t]}
        </button>
      ))}
    </div>
  );
}

function AnswerInput({ state, hosted, dispatch, now, left }: PhaseProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const submit = () => {
    if (!text.trim()) return;
    dispatch({ type: 'guess', text, now: now() });
    setText('');
    inputRef.current?.focus();
  };
  const r = state.round!;
  return (
    <div className="stack">
      {hosted && (
        <div className="answers">
          <div className="small muted">🔒 Only you can see these. Tap an answer when they say it — it flips on the TV.</div>
          {r.board.answers.map((a, i) => (
            <button key={i} className={`answer ${r.revealed[i] ? 'done' : ''}`} disabled={r.revealed[i]} onClick={() => dispatch({ type: 'reveal', slot: i, now: now() })}>
              <span className="rank">{i + 1}</span>
              <span>{a.text}</span>
              <span className="pts">{a.points}</span>
            </button>
          ))}
          <button className="btn x" onClick={() => dispatch({ type: 'miss', now: now() })}>✗ Not on the board</button>
        </div>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          ref={inputRef}
          className="input"
          style={{ flex: 3 }}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={hosted ? 'Or type what they said…' : 'Their answer…'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
          aria-label="Answer"
        />
        <button className="btn primary" type="submit" disabled={!text.trim()}>Go</button>
      </form>
      {!hosted && (
        <div className="row" style={{ alignItems: 'center' }}>
          <span className="muted small">{left !== null ? `⏱ ${left}s left` : ''}</span>
          <ConfirmButton onConfirm={() => dispatch({ type: 'miss', now: now() })} confirmLabel="Tap again: count as ✗">Give up (✗)</ConfirmButton>
        </div>
      )}
      {!hosted && <div className="muted small">Tip: tap the 🎤 on the iPhone keyboard to dictate.</div>}
    </div>
  );
}

/** Both teams must agree before a missed guess gets another look. */
function Dispute({ state, onAgree }: { state: State; onAgree: () => void }) {
  const [agreed, setAgreed] = useState<Record<TeamId, boolean>>({ A: false, B: false });
  const key = state.event?.id;
  useEffect(() => setAgreed({ A: false, B: false }), [key]);
  useEffect(() => {
    if (agreed.A && agreed.B) onAgree();
  }, [agreed, onAgree]);
  return (
    <div className="card stack" style={{ borderColor: 'var(--gold)' }}>
      <div>
        <b>Think "{state.lastMiss?.guess}" should count?</b>{' '}
        <span className="muted small">If BOTH teams agree, the game checks for a close answer (one dispute per team per round).</span>
      </div>
      <div className="row">
        {(['A', 'B'] as TeamId[]).map((t) => (
          <button key={t} className={`btn small ${t === 'A' ? 'team-a' : 'team-b'}`} disabled={agreed[t]} onClick={() => setAgreed((a) => ({ ...a, [t]: true }))}>
            {agreed[t] ? `${state.teams[t]} ✓` : `${state.teams[t]} agree`}
          </button>
        ))}
      </div>
    </div>
  );
}

function FinaleHost({ state, view, hosted, dispatch, now, left }: PhaseProps) {
  const [text, setText] = useState('');
  const p = state.phase;
  if (p.kind !== 'finale') return null;
  const team = state.teams[p.team];
  const v = view.phase.kind === 'finale' ? view.phase : null;

  if (p.step === 'intro') {
    return (
      <div className="stack">
        <div className="card stack">
          <h2>Lightning Round · {team} · Player {p.player}</h2>
          <div className="muted">
            {p.player === 1
              ? 'Pick two players. Player 2 leaves the room (or wears headphones). Player 1 has 20 seconds for 5 questions.'
              : 'Bring player 2 back. Their answers can’t repeat player 1’s. 25 seconds.'}
          </div>
          <div className="muted small">{hosted ? 'You read each question aloud and type what they say.' : 'Someone else holds the phone and types what the player says.'} Goal: {state.settings.finaleTarget} points together.</div>
        </div>
        <button className="btn primary huge" onClick={() => dispatch({ type: 'finaleStart', now: now() })}>Start the clock</button>
      </div>
    );
  }

  if (p.step === 'answering') {
    const submit = (pass: boolean) => {
      if (pass) dispatch({ type: 'finalePass', now: now() });
      else if (text.trim()) dispatch({ type: 'finaleAnswer', text, now: now() });
      setText('');
    };
    return (
      <div className="stack">
        <div className="card stack">
          <div className="muted small">Question {p.q + 1} of 5 · ⏱ {left ?? '–'}s</div>
          <div className="prompt-host">{p.boards[p.q]?.prompt}</div>
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
        >
          <input className="input" style={{ flex: 3 }} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Their answer" autoComplete="off" autoCorrect="off" autoCapitalize="off" enterKeyHint="next" aria-label="Answer" />
          <button className="btn primary" type="submit">Go</button>
        </form>
        <button className="btn" onClick={() => submit(true)}>Pass</button>
      </div>
    );
  }

  const list = p.answers[p.player - 1];
  const total = v?.total ?? finaleTotal(p);
  return (
    <div className="stack">
      <div className="card stack">
        <h2>{p.step === 'done' ? (total >= state.settings.finaleTarget ? 'Crowd Champions! 🎉' : 'So close!') : `Reveal player ${p.player}'s answers`}</h2>
        <div className="muted">Total: {total} / {state.settings.finaleTarget}</div>
        {(hosted || p.step === 'done') &&
          list.map((a, i) => (
            <div key={i} className="row" style={{ alignItems: 'center' }}>
              <span>{i + 1}. {a.text}</span>
              {hosted && p.step === 'reveal' ? (
                <select
                  className="input"
                  style={{ minHeight: 40, fontSize: 14 }}
                  value={a.slot ?? -1}
                  onChange={(e) => dispatch({ type: 'finaleOverride', player: p.player, q: i, slot: Number(e.target.value) < 0 ? null : Number(e.target.value) })}
                >
                  <option value={-1}>✗ No match (0)</option>
                  {p.boards[i].answers.map((ans, j) => (
                    <option key={j} value={j}>{ans.text} ({ans.points})</option>
                  ))}
                </select>
              ) : (
                <span className="muted">{a.points}</span>
              )}
            </div>
          ))}
      </div>
      {p.step === 'reveal' && (
        <button className="btn primary huge" onClick={() => dispatch({ type: 'finaleReveal' })}>
          {p.revealCount < list.length ? `Reveal answer ${p.revealCount + 1}` : p.player === 1 && total < state.settings.finaleTarget ? 'On to player 2' : 'Final result'}
        </button>
      )}
      {p.step === 'done' && <button className="btn primary huge" onClick={() => dispatch({ type: 'finish' })}>Finish</button>}
    </div>
  );
}
