import { broadcastChannelTransport } from './broadcastChannel';
import type { TransportFactory } from './transport';

export const createTransport: TransportFactory = broadcastChannelTransport;
export type { Transport } from './transport';
