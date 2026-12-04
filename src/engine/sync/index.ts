import { broadcastChannelTransport } from './broadcastChannel';
import { memoryTransport } from './memory';
import type { TransportFactory } from './transport';

/** True in the side-by-side test build (`npm run build:demo`). */
export const DEMO = import.meta.env.MODE === 'demo';

export const createTransport: TransportFactory = DEMO ? memoryTransport : broadcastChannelTransport;
export type { Transport } from './transport';
