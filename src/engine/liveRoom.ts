import { useEffect, useState } from 'react';
import { ARTIFACT } from './mode';
import { cap } from './claude';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PATH = 'live/current';
const FRESH_MS = 12 * 60 * 60 * 1000;

/** Host: tell the TV which game code is in use (artifact build only). */
export async function publishCurrentRoom(room: string): Promise<void> {
  if (!ARTIFACT) return;
  const db: any = await cap('db');
  if (!db) return;
  try {
    const cur = await db.doc(PATH).get();
    if (cur.exists && cur.data()?.room === room && Date.now() - (cur.data()?.at ?? 0) < 60 * 60 * 1000) return;
    await db.doc(PATH).set({ room, at: Date.now() });
  } catch (e) {
    console.warn('Could not share the game code', e);
  }
}

/** TV: the game code the host most recently opened, if recent. */
export function useCurrentRoom(): string | null {
  const [room, setRoom] = useState<string | null>(null);
  useEffect(() => {
    if (!ARTIFACT) return;
    let off: (() => void) | null = null;
    let dead = false;
    void cap('db').then((db: any) => {
      if (!db || dead) return;
      off = db.doc(PATH).onSnapshot(
        (s: any) => {
          const d = s.exists ? s.data() : null;
          setRoom(d && typeof d.room === 'string' && /^[A-Z]{4}$/.test(d.room) && Date.now() - (d.at ?? 0) < FRESH_MS ? d.room : null);
        },
        () => {},
      );
    });
    return () => {
      dead = true;
      off?.();
    };
  }, []);
  return room;
}
