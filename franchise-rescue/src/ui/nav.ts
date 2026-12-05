import { createContext, useContext } from 'react';

export type Tab = 'home' | 'team' | 'league';
export type Overlay = { kind: 'game'; id: string } | { kind: 'player'; id: string } | { kind: 'settings' } | { kind: 'inbox' } | { kind: 'team'; id: string } | { kind: 'trade'; partner?: string; want?: string; give?: string } | { kind: 'shop'; pid: string } | { kind: 'fa' } | { kind: 'draft' };
export type Nav = { tab: Tab; setTab: (t: Tab) => void; push: (o: Overlay) => void; pop: () => void };
export const NavCtx = createContext<Nav>({ tab: 'home', setTab: () => {}, push: () => {}, pop: () => {} });
export const useNav = () => useContext(NavCtx);
