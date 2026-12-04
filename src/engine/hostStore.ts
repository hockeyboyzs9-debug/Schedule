import { newRoomCode, newSessionId } from './room';
import { getItem, getJson, setItem } from './storage';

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
  return getJson<SavedRoom<S> | null>(key(room), null);
}

export function saveRoom<S>(room: string, saved: SavedRoom<S>): void {
  setItem(key(room), JSON.stringify(saved));
  setItem('gs:lastRoom', room);
}

export function createRoom<S>(gameId: string, state: S): string {
  let room = newRoomCode();
  while (loadRoom(room)) room = newRoomCode();
  saveRoom(room, { gameId, session: newSessionId(), version: 1, state, history: [] });
  return room;
}

export function lastRoom(): { room: string; gameId: string } | null {
  const room = getItem('gs:lastRoom');
  const saved = room ? loadRoom(room) : null;
  return room && saved ? { room, gameId: saved.gameId } : null;
}
