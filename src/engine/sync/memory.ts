import type { Transport } from './transport';
import type { SyncMessage } from '../types';

// Same-page transport: phone and TV run in ONE page (the test/demo build).
const rooms = new Map<string, Set<(m: SyncMessage) => void>>();

export function memoryTransport(room: string): Transport {
  const mine = new Set<(m: SyncMessage) => void>();
  if (!rooms.has(room)) rooms.set(room, new Set());
  const all = rooms.get(room)!;
  const deliver = (m: SyncMessage) => mine.forEach((l) => l(m));
  all.add(deliver);
  return {
    send(msg) {
      const copy = JSON.parse(JSON.stringify(msg)) as SyncMessage;
      queueMicrotask(() => all.forEach((d) => d !== deliver && d(copy)));
    },
    onMessage(cb) {
      mine.add(cb);
      return () => mine.delete(cb);
    },
    close() {
      all.delete(deliver);
    },
  };
}
