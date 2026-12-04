import { useCallback, useEffect, useRef, useState } from 'react';
import { createTransport, type Transport } from './sync';
import { loadRoom, saveRoom, type SavedRoom } from './hostStore';
import type { Snapshot } from './types';
import { publishCurrentRoom } from './liveRoom';

const MAX_UNDO = 20;

/**
 * Runs a game on the host phone: applies actions through the game's pure reducer,
 * keeps undo history, saves to the phone, and broadcasts the TV-safe projection.
 */
export function useHost<S, A>(
  room: string,
  reduce: (s: S, a: A) => S,
  toDisplay: (s: S) => unknown,
) {
  const [saved, setSaved] = useState<SavedRoom<S> | null>(() => loadRoom<S>(room));
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const transport = useRef<Transport | null>(null);

  const broadcast = useCallback(
    (s: SavedRoom<S>) => {
      const snap: Snapshot = {
        t: 'snap',
        room,
        session: s.session,
        version: s.version,
        gameId: s.gameId,
        display: toDisplay(s.state),
        sentAt: Date.now(),
      };
      transport.current?.send(snap);
    },
    [room, toDisplay],
  );

  useEffect(() => {
    void publishCurrentRoom(room);
  }, [room]);

  useEffect(() => {
    const t = createTransport(room);
    transport.current = t;
    const off = t.onMessage((m) => {
      if (m.t === 'hello' && savedRef.current) broadcast(savedRef.current);
    });
    if (savedRef.current) broadcast(savedRef.current);
    const beat = setInterval(() => savedRef.current && broadcast(savedRef.current), 5000);
    return () => {
      off();
      clearInterval(beat);
      t.close();
      transport.current = null;
    };
  }, [room, broadcast]);

  const commit = useCallback(
    (next: SavedRoom<S>) => {
      savedRef.current = next;
      setSaved(next);
      saveRoom(room, next);
      broadcast(next);
    },
    [room, broadcast],
  );

  const dispatch = useCallback(
    (action: A) => {
      const cur = savedRef.current;
      if (!cur) return;
      const nextState = reduce(cur.state, action);
      if (nextState === cur.state) return;
      commit({
        ...cur,
        version: cur.version + 1,
        state: nextState,
        history: [...cur.history, cur.state].slice(-MAX_UNDO),
      });
    },
    [reduce, commit],
  );

  const undo = useCallback(() => {
    const cur = savedRef.current;
    if (!cur || cur.history.length === 0) return;
    const prev = cur.history[cur.history.length - 1];
    commit({ ...cur, version: cur.version + 1, state: prev, history: cur.history.slice(0, -1) });
  }, [commit]);

  return {
    state: saved?.state ?? null,
    gameId: saved?.gameId ?? null,
    canUndo: (saved?.history.length ?? 0) > 0,
    dispatch,
    undo,
  };
}
