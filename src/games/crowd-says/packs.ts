import type { Board } from './rules';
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

export function userPacks(): Pack[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Pack[]).map((p) => ({ ...p, builtIn: false }));
  } catch {
    return [];
  }
}

export function allPacks(): Pack[] {
  return [...BUILT_IN, ...userPacks()];
}

export function saveUserPack(title: string, audience: 'bar' | 'family', boards: Board[]): Pack {
  const id = `my-${Date.now().toString(36)}`;
  const pack: Pack = { id, title, audience, builtIn: false, boards: boards.map((b, i) => ({ ...b, id: `${id}:${i + 1}` })) };
  localStorage.setItem(KEY, JSON.stringify([...userPacks(), pack]));
  return pack;
}

export function deleteUserPack(id: string): void {
  localStorage.setItem(KEY, JSON.stringify(userPacks().filter((p) => p.id !== id)));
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
  const played = new Set<string>(JSON.parse(localStorage.getItem(PLAYED) ?? '[]') as string[]);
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
  const played = new Set<string>(JSON.parse(localStorage.getItem(PLAYED) ?? '[]') as string[]);
  ids.forEach((id) => played.add(id));
  localStorage.setItem(PLAYED, JSON.stringify([...played].slice(-2000)));
}
