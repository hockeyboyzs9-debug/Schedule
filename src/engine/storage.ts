// localStorage that never throws. Some places (private browsing, sandboxed preview
// frames) block storage; then data is kept in memory for this visit only.
const mem = new Map<string, string>();

export function getItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return mem.get(key) ?? null;
  }
}

export function setItem(key: string, value: string): void {
  mem.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // keep the in-memory copy
  }
}

export function getJson<T>(key: string, fallback: T): T {
  try {
    const raw = getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
