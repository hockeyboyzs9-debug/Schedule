import type { Transport } from './transport';
import type { SyncMessage } from '../types';
import { cap } from '../claude';

type Room = {
  emit: (topic: string, data: unknown) => Promise<void>;
  on: (topic: string, fn: (m: { sameTab: boolean; data?: unknown }) => void, onError?: (e: unknown) => void) => () => void;
};

/**
 * Cross-device transport for the Claude artifact build: the host phone and the TV
 * both have the artifact open and talk through the artifact's live room. Every
 * message carries its game code, and each side ignores other codes.
 * Messages can drop; the host's heartbeat and the TV's "hello" cover that.
 */
export function roomTransport(code: string): Transport {
  const listeners = new Set<(m: SyncMessage) => void>();
  let room: Room | null = null;
  let closed = false;
  let off: (() => void) | null = null;
  const pending: SyncMessage[] = [];

  const connect = async () => {
    room = (await cap<Room>('room')) ?? null;
    if (!room) return console.warn('Live sync is not available in this view.');
    if (closed) return;
    off = room.on(
      'sync',
      (m) => {
        const msg = m.data as SyncMessage | undefined;
        if (m.sameTab || !msg || typeof msg !== 'object' || msg.room !== code) return;
        listeners.forEach((l) => l(msg));
      },
      (e) => console.warn('Live sync stopped', e),
    );
    pending.splice(0).forEach(send);
  };

  function send(msg: SyncMessage) {
    if (!room) {
      if (pending.length < 5) pending.push(msg);
      return;
    }
    room.emit('sync', msg).catch((e) => console.warn('Live sync send failed', e));
  }

  void connect();
  return {
    send,
    onMessage(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    close() {
      closed = true;
      off?.();
    },
  };
}
