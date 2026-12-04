import type { Transport } from './transport';
import type { SyncMessage } from '../types';

/**
 * Same-browser transport (tabs/windows on ONE device). Used for local development
 * and tests. Cross-device play needs the Supabase transport (see supabase.ts).
 */
export function broadcastChannelTransport(room: string): Transport {
  const ch = new BroadcastChannel(`game-studio:${room}`);
  const listeners = new Set<(m: SyncMessage) => void>();
  ch.onmessage = (e: MessageEvent<SyncMessage>) => listeners.forEach((l) => l(e.data));
  return {
    send: (msg) => ch.postMessage(msg),
    onMessage(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    close: () => ch.close(),
  };
}
