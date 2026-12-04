// Access to the Claude artifact runtime (only present when the app runs as a Claude artifact).
/* eslint-disable @typescript-eslint/no-explicit-any */
type Use = (name: string) => Promise<any>;

const cache = new Map<string, Promise<any>>();

/** A Claude capability namespace ("db", "room", "user"), or null if unavailable here. */
export function cap<T = any>(name: string): Promise<T | null> {
  if (!cache.has(name)) {
    const use = (window as unknown as { claude?: { use?: Use } }).claude?.use;
    const p = use
      ? Promise.race([
          use(name).catch(() => null),
          new Promise((r) => setTimeout(() => r(null), 12000)),
        ])
      : Promise.resolve(null);
    cache.set(name, p);
  }
  return cache.get(name)!;
}

let uid: Promise<string | null> | null = null;
/** The signed-in viewer's id (for their private saved data), or null. */
export function userId(): Promise<string | null> {
  uid ??= cap('user').then((u) => (u ? u.id().catch(() => null) : null));
  return uid;
}
