import { useSyncExternalStore } from 'react';
import type { Board } from './rules';
import { getJson, setItem } from '../../engine/storage';
import { ARTIFACT } from '../../engine/mode';
import { cap } from '../../engine/claude';
import family1 from './content/family-1.json';
import bar1 from './content/bar-1.json';

export type Pack = { id: string; title: string; audience: 'bar' | 'family'; boards: Board[]; builtIn: boolean };

type ContentPack = {
  id: string;
  title: string;
  audience: 'bar' | 'family';
  items: Array<{ id: string; type: string; prompt?: string; answers?: Array<{ text: string; points: number; accept?: string[] }> }>;
};

function fromContentPack(p: ContentPack): Pack {
  return {
    id: p.id,
    title: p.title,
    audience: p.audience,
    builtIn: true,
    boards: p.items
      .filter((i) => i.type === 'revealBoard' && i.prompt && i.answers)
      .map((i) => ({ id: `${p.id}:${i.id}`, prompt: i.prompt!, answers: i.answers! })),
  };
}

export const BUILT_IN: Pack[] = [fromContentPack(family1 as ContentPack), fromContentPack(bar1 as ContentPack)];

const KEY = 'gs:crowd-says:packs';
const PLAYED = 'gs:crowd-says:played';

// ---------- where packs live ----------
// Normal build: built-in packs + packs saved on this phone.
// Artifact build: packs live in the artifact's shared database ("packs" collection),
// so both devices see them and Claude can edit them from chat. A database pack with
// the same id as a built-in one replaces it. If the database can't be reached, the
// built-in packs are used.

/* eslint-disable @typescript-eslint/no-explicit-any */
let cloudPacks: Pack[] | null = null;
let version = 0;
const subs = new Set<() => void>();
const changed = () => {
  version++;
  subs.forEach((f) => f());
};

function cleanPack(id: string, d: any): Pack | null {
  if (!d || typeof d.title !== 'string' || !Array.isArray(d.boards)) return null;
  const boards: Board[] = d.boards
    .filter((b: any) => b && typeof b.prompt === 'string' && Array.isArray(b.answers))
    .map((b: any, i: number) => ({
      id: `${id}:${typeof b.id === 'string' && b.id ? b.id : i + 1}`,
      prompt: b.prompt,
      answers: b.answers
        .filter((a: any) => a && typeof a.text === 'string' && typeof a.points === 'number')
        .map((a: any) => ({ text: a.text, points: a.points, ...(Array.isArray(a.accept) ? { accept: a.accept.filter((x: any) => typeof x === 'string') } : {}) })),
    }))
    .filter((b: Board) => b.answers.length >= 3);
  return { id, title: d.title, audience: d.audience === 'bar' ? 'bar' : 'family', builtIn: d.builtIn === true, boards };
}

let started = false;
function startCloud() {
  if (started || !ARTIFACT) return;
  started = true;
  void cap('db').then((db: any) => {
    if (!db) return;
    db.collection('packs').onSnapshot(
      (snap: any) => {
        cloudPacks = snap.docs.map((d: any) => cleanPack(d.id, d.data())).filter(Boolean);
        changed();
      },
      (e: unknown) => console.warn('Packs could not be loaded', e),
    );
  });
}

export function userPacks(): Pack[] {
  if (ARTIFACT) return (cloudPacks ?? []).filter((p) => !p.builtIn && !BUILT_IN.some((b) => b.id === p.id));
  return getJson<Pack[]>(KEY, []).map((p) => ({ ...p, builtIn: false }));
}

export function allPacks(): Pack[] {
  if (ARTIFACT && cloudPacks) {
    const byId = new Map(cloudPacks.map((p) => [p.id, p]));
    const builtIns = BUILT_IN.map((b) => (byId.has(b.id) ? { ...byId.get(b.id)!, builtIn: true } : b));
    const extras = cloudPacks.filter((p) => !BUILT_IN.some((b) => b.id === p.id));
    return [...builtIns, ...extras];
  }
  return [...BUILT_IN, ...userPacks()];
}

/** Packs, re-rendering when they change (e.g. Claude edits them from chat). */
export function usePacks(): Pack[] {
  startCloud();
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => version,
  );
  return allPacks();
}

export function saveUserPack(title: string, audience: 'bar' | 'family', boards: Board[]): Pack {
  const id = `my-${Date.now().toString(36)}`;
  const pack: Pack = { id, title, audience, builtIn: false, boards: boards.map((b, i) => ({ ...b, id: `${id}:${i + 1}` })) };
  if (ARTIFACT) {
    cloudPacks = [...(cloudPacks ?? []), pack];
    changed();
    void cap('db').then((db: any) =>
      db?.doc(`packs/${id}`).set({
        title,
        audience,
        builtIn: false,
        boards: pack.boards.map((b, i) => ({ id: String(i + 1), prompt: b.prompt, answers: b.answers })),
      }),
    );
  } else {
    setItem(KEY, JSON.stringify([...userPacks(), pack]));
  }
  return pack;
}

export function deleteUserPack(id: string): void {
  if (ARTIFACT) {
    cloudPacks = (cloudPacks ?? []).filter((p) => p.id !== id);
    changed();
    void cap('db').then((db: any) => db?.doc(`packs/${id}`).delete());
    return;
  }
  setItem(KEY, JSON.stringify(userPacks().filter((p) => p.id !== id)));
}

/** Download a pack as a content-pack JSON file (backup, or to move to another phone). */
export function exportPack(p: Pack): void {
  const data = {
    id: p.id,
    title: p.title,
    game: 'crowd-says',
    audience: p.audience,
    items: p.boards.map((b, i) => ({ id: `b${i + 1}`, type: 'revealBoard', prompt: b.prompt, basis: 'writer-estimate', answers: b.answers })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${p.title.replace(/[^\w-]+/g, '-').toLowerCase() || 'boards'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Boards from the chosen packs, shuffled, with boards this phone hasn't played yet first. */
export function dealBoards(packIds: string[], rand: () => number = Math.random): Board[] {
  const played = new Set<string>(getJson<string[]>(PLAYED, []));
  const boards = allPacks()
    .filter((p) => packIds.includes(p.id))
    .flatMap((p) => p.boards);
  const shuffle = (xs: Board[]) => {
    const a = xs.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return [...shuffle(boards.filter((b) => !played.has(b.id))), ...shuffle(boards.filter((b) => played.has(b.id)))];
}

export function markPlayed(ids: string[]): void {
  const played = new Set<string>(getJson<string[]>(PLAYED, []));
  ids.forEach((id) => played.add(id));
  setItem(PLAYED, JSON.stringify([...played].slice(-2000)));
}
