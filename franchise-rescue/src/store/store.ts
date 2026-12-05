// App state: the current career plus a runner that simulates in small chunks so the screen stays responsive.
import { useSyncExternalStore } from 'react';
import { preflight, reached, simDay, currentRound, userPlayedCount, type AdvanceTarget } from '../domain/career';
import type { Career } from '../domain/types';
import { cloudStatus, saveCareer, watchCloud, type CloudState } from './save';

export type Busy = { label: string; startDay: number; day: number; stop: boolean };
type State = {
  career: Career | null;
  busy: Busy | null;
  version: number;
  cloud: CloudState;
  localOk: boolean;
  stopReason: string | null;
  lastUserGame: string | null;
};

let state: State = { career: null, busy: null, version: 0, cloud: cloudStatus(), localOk: true, stopReason: null, lastUserGame: null };
const subs = new Set<() => void>();
const emit = () => {
  state = { ...state, version: state.version + 1 };
  subs.forEach((f) => f());
};
watchCloud((s) => {
  state.cloud = s;
  emit();
});

export const getState = () => state;
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => sel(state),
  );
}
export const useCareer = () => useStore((s) => s.career);
/** Re-render on every change (career objects mutate in place). */
export const useVersion = () => useStore((s) => s.version);

export function setCareer(c: Career | null, persist = true) {
  state.career = c;
  state.lastUserGame = c ? lastUserGameId(c) : null;
  emit();
  if (c && persist) void persist_(c);
}

function lastUserGameId(c: Career) {
  const played = c.games.filter((g) => g.result && (g.home === c.userTeamId || g.away === c.userTeamId));
  return played.length ? played[played.length - 1].id : null;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
async function persist_(c: Career) {
  const r = await saveCareer(c);
  state.localOk = r.local;
  emit();
}
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => state.career && void persist_(state.career), 600);
}

/** Run a command against the career, then refresh and save. */
export function command<T>(fn: (c: Career) => T): T | undefined {
  const c = state.career;
  if (!c || state.busy) return undefined;
  const out = fn(c);
  c.revision++;
  emit();
  scheduleSave();
  return out;
}

const LABEL: Record<AdvanceTarget, string> = {
  day: 'Simming one day', nextGame: 'Playing next game', week: 'Simming a week', month: 'Simming a month',
  regular: 'Simming to end of regular season', round: 'Simming playoff round', season: 'Simming to the end of the season',
};

export async function advance(target: AdvanceTarget) {
  const c = state.career;
  if (!c || state.busy) return;
  const start = { day: c.day, phase: c.phase, round: currentRound(c), userPlayed: userPlayedCount(c) };
  state.busy = { label: LABEL[target], startDay: c.day, day: c.day, stop: false };
  state.stopReason = null;
  emit();
  const inboxBefore = c.inbox.length;
  const injuredBefore = c.inbox.filter((m) => m.kind === 'injury').length;
  try {
    while (!reached(c, target, start)) {
      const pf = preflight(c);
      if (pf) {
        state.stopReason = pf.text;
        break;
      }
      const t0 = performance.now();
      // simulate a few days per frame, keep frames short
      while (performance.now() - t0 < 40 && !reached(c, target, start)) {
        if (preflight(c)) break;
        simDay(c);
        if (target !== 'day' && target !== 'nextGame' && c.settings.stopOnInjury && c.inbox.filter((m) => m.kind === 'injury').length > injuredBefore) {
          state.stopReason = 'Stopped: one of your players was injured.';
          break;
        }
      }
      state.busy!.day = c.day;
      emit();
      if (state.stopReason || state.busy!.stop) break;
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    state.busy = null;
    state.lastUserGame = lastUserGameId(c);
    if (c.inbox.length < inboxBefore) state.stopReason = null;
    emit();
    void persist_(c);
  }
}

export function stopAdvance() {
  if (state.busy) state.busy.stop = true;
}
export const clearStop = () => {
  state.stopReason = null;
  emit();
};
