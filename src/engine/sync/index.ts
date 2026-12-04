import { broadcastChannelTransport } from './broadcastChannel';
import { memoryTransport } from './memory';
import { roomTransport } from './room';
import type { TransportFactory } from './transport';
import { ARTIFACT, DEMO } from '../mode';

export { ARTIFACT, DEMO };

export const createTransport: TransportFactory = DEMO ? memoryTransport : ARTIFACT ? roomTransport : broadcastChannelTransport;
export type { Transport } from './transport';
