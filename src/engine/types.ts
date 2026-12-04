/** A one-off thing that just happened (drives sounds/animations on the TV). */
export type GameEvent = { id: number; kind: string; team?: string; slot?: number; text?: string };

export type Team = { id: string; name: string };

/** One item from a content pack (see the content-pack schema). */
export type ContentItem = { id: string; type: string; [k: string]: unknown };

export type GameManifest = {
  id: string;
  name: string;
  blurb: string;
  audience: Array<'bar' | 'family'>;
  minutes: number;
};

/** What the host sends to the TV. `display` is already stripped of hidden info. */
export type Snapshot = {
  t: 'snap';
  room: string;
  session: string;
  version: number;
  gameId: string;
  display: unknown;
  /** Host clock when sent, so the TV can correct for clock differences. */
  sentAt: number;
};
export type Hello = { t: 'hello'; room: string };
export type SyncMessage = Snapshot | Hello;
