import { useEffect, useRef } from 'react';
import type { GameEvent } from '../engine/types';

/**
 * Runs `fn` once per NEW game event (sounds, overlays). The first event seen after
 * joining/reconnecting is skipped, so a TV that reloads doesn't replay old sounds.
 */
export function useEventEffect(event: GameEvent | null | undefined, fn: (e: GameEvent) => void) {
  const seen = useRef<number | null>(null);
  const initialized = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      seen.current = event?.id ?? null;
      return;
    }
    if (!event || event.id === seen.current) return;
    seen.current = event.id;
    fnRef.current(event);
  }, [event]);
}
