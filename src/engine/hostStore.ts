import { newRoomCode, newSessionId } from './room';

/** The host's saved game, so a locked/reloaded phone resumes where it was. */
export type SavedRoom<S = unknown> = {
  gameId: string;
  session: string;
  version: number;
  state: S;
  history: S[];
};

const key = (room: string) => `gs:room:${room}`;

export function loadRoom<S>(room: string): SavedRoom<S> | null {
  try {
    const raw = localStorage.getItem(key(room));
    return raw ? (JSON.parse(raw) as SavedRoom<S>) : null;
  } catch {
    return null;
  }
}

export function saveRoom<S>(room: string, saved: SavedRoom<S>): void {
  try {
    localStorage.setItem(key(room), JSON.stringify(saved));
    localStorage.setItem('gs:lastRoom', room);
  } catch {
    // Storage full or blocked: the game still runs in memory.
  }
}

export function createRoom<S>(gameId: string, state: S): string {
  let room = newRoomCode();
  while (loadRoom(room)) room = newRoomCode();
  saveRoom(room, { gameId, session: newSessionId(), version: 1, state, history: [] });
  return room;
}

export function lastRoom(): { room: string; gameId: string } | null {
  const room = localStorage.getItem('gs:lastRoom');
  const saved = room ? loadRoom(room) : null;
  return room && saved ? { room, gameId: saved.gameId } : null;
}
