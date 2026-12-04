import { useEffect, useRef, useState } from 'react';
import { createTransport } from './sync';
import type { Snapshot } from './types';

export type DisplayStatus = 'waiting' | 'live' | 'reconnecting';

/** The TV side: asks for the current snapshot, then renders whatever the host sends. */
export function useDisplay(room: string) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [status, setStatus] = useState<DisplayStatus>('waiting');
  const last = useRef<{ session: string; version: number } | null>(null);
  const lastSeen = useRef(0);
  // host clock minus our clock (smoothed), used for countdown timers.
  const [clockOffset, setClockOffset] = useState(0);

  useEffect(() => {
    const t = createTransport(room);
    const hello = () => t.send({ t: 'hello', room });
    const off = t.onMessage((m) => {
      if (m.t !== 'snap' || m.room !== room) return;
      lastSeen.current = Date.now();
      setStatus('live');
      setClockOffset(m.sentAt - Date.now());
      const l = last.current;
      if (l && l.session === m.session && m.version <= l.version) return;
      last.current = { session: m.session, version: m.version };
      setSnap(m);
    });
    hello();
    const watchdog = setInterval(() => {
      if (Date.now() - lastSeen.current > 12000) {
        setStatus((s) => (s === 'waiting' ? s : 'reconnecting'));
        hello();
      }
    }, 3000);
    const onVis = () => document.visibilityState === 'visible' && hello();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      off();
      clearInterval(watchdog);
      document.removeEventListener('visibilitychange', onVis);
      t.close();
    };
  }, [room]);

  return { snap, status, clockOffset };
}
