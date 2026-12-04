import type { SyncMessage } from '../types';

/** How host and display talk. Local (same browser) today; Supabase Realtime later. */
export interface Transport {
  send(msg: SyncMessage): void;
  onMessage(cb: (msg: SyncMessage) => void): () => void;
  close(): void;
}

export type TransportFactory = (room: string) => Transport;
