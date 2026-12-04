// localStorage that never throws. Some places (private browsing, sandboxed preview
// frames) block storage; then data is kept in memory for this visit only.
// In the Claude artifact build, everything is also mirrored to the signed-in user's
// private cloud storage, so a reloaded phone picks up where it was.
import { ARTIFACT } from './mode';
import { cap, userId } from './claude';

const mem = new Map<string, string>();

export function getItem(key: string): string | null {
  if (mem.has(key)) return mem.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setItem(key: string, value: string): void {
  if (mem.get(key) === value) return;
  mem.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // keep the in-memory copy
  }
  if (ARTIFACT) queueCloud(key);
}

export function getJson<T>(key: string, fallback: T): T {
  try {
    const raw = getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// ---------- cloud mirror (artifact build) ----------
/* eslint-disable @typescript-eslint/no-explicit-any */
let coll: any = null;
const dirty = new Set<string>();
let flushing = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Only these keys are worth keeping in the cloud. */
const CLOUD_KEYS = /^gs:(room:[A-Z]{4}|lastRoom|crowd-says:played)$/;

function queueCloud(key: string) {
  if (!coll || !CLOUD_KEYS.test(key)) return;
  dirty.add(key);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), 800);
}

async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    while (dirty.size) {
      const key = dirty.values().next().value as string;
      dirty.delete(key);
      const value = mem.get(key);
      if (value == null) continue;
      try {
        // Undo history stays on the device; the cloud copy is the current game.
        const body = key.startsWith('gs:room:') ? stripHistory(value) : value;
        await coll.doc(key).set({ v: body, at: Date.now() });
      } catch (e) {
        console.warn('Cloud save failed', key, e);
      }
    }
  } finally {
    flushing = false;
  }
}

function stripHistory(value: string): string {
  try {
    return JSON.stringify({ ...JSON.parse(value), history: [] });
  } catch {
    return value;
  }
}

/** Load the user's saved games from the cloud before the app starts (artifact build). */
export async function initCloudStorage(): Promise<void> {
  if (!ARTIFACT) return;
  const [db, id] = await Promise.all([cap('db'), userId()]);
  if (!db || !id) return;
  coll = db.collection(`data/users/${id}`);
  try {
    const snap = await Promise.race([coll.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]);
    const docs = (snap as any).docs as Array<{ id: string; data(): { v?: string; at?: number } }>;
    // Keep only the newest few games so storage doesn't grow forever.
    const rooms = docs.filter((d) => d.id.startsWith('gs:room:')).sort((a, b) => (b.data().at ?? 0) - (a.data().at ?? 0));
    rooms.slice(12).forEach((d) => void coll.doc(d.id).delete().catch(() => {}));
    const keep = new Set(rooms.slice(0, 12).map((d) => d.id));
    for (const d of docs) {
      const v = d.data().v;
      if (typeof v !== 'string') continue;
      if (d.id.startsWith('gs:room:') && !keep.has(d.id)) continue;
      // A newer copy on this device wins over the cloud copy.
      let local: string | null = null;
      try {
        local = localStorage.getItem(d.id);
      } catch {
        /* blocked */
      }
      if (local && d.id.startsWith('gs:room:') && newerLocal(local, v)) mem.set(d.id, local);
      else mem.set(d.id, v);
    }
  } catch (e) {
    console.warn('Could not load saved games', e);
  }
}

function newerLocal(local: string, cloud: string): boolean {
  try {
    return (JSON.parse(local).version ?? 0) > (JSON.parse(cloud).version ?? 0);
  } catch {
    return false;
  }
}
