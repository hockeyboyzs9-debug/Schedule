// Saves (DECISIONS V01): gzip-compressed career in IndexedDB on the device, plus an automatic backup to the
// owner's private Claude storage (data/users/<id>/) in chunks well under the 256 KiB document limit.
// The newest copy (by savedAt) wins when loading, so a phone that lost its storage restores from the cloud.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { migrate } from '../domain/migrate';
import type { Career } from '../domain/types';
import { cap, userId } from './claude';

const DB = 'franchise-rescue';
const STORE = 'saves';
const KEY = 'career';
const CHUNK = 180_000; // base64 chars per cloud doc

export type SaveMeta = { savedAt: number; team: string; season: number; day: number; phase: string; gm: string };
type Packed = { meta: SaveMeta; gz: Uint8Array };

async function gzip(text: string): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') return new TextEncoder().encode(text);
  const s = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function gunzip(bytes: Uint8Array): Promise<string> {
  const isGz = bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGz) return new TextDecoder().decode(bytes);
  const s = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(s).text();
}

function idb(): Promise<IDBDatabase | null> {
  return new Promise((res) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
}
async function idbGet(): Promise<Packed | null> {
  const db = await idb();
  if (!db) return null;
  return new Promise((res) => {
    const r = db.transaction(STORE).objectStore(STORE).get(KEY);
    r.onsuccess = () => res((r.result as Packed) ?? null);
    r.onerror = () => res(null);
  });
}
async function idbPut(p: Packed | null): Promise<boolean> {
  const db = await idb();
  if (!db) return false;
  return new Promise((res) => {
    const tx = db.transaction(STORE, 'readwrite');
    if (p) tx.objectStore(STORE).put(p, KEY);
    else tx.objectStore(STORE).delete(KEY);
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

async function cloudColl(): Promise<any | null> {
  const [db, id] = await Promise.all([cap('db'), userId()]);
  return db && id ? db.collection(`data/users/${id}`) : null;
}

async function cloudGet(): Promise<Packed | null> {
  const coll = await cloudColl();
  if (!coll) return null;
  try {
    const metaDoc = await coll.doc('fr-meta').get();
    const m = metaDoc?.data?.() ?? metaDoc;
    if (!m?.saveId) return null;
    const parts: string[] = [];
    for (let i = 0; i < m.chunks; i++) {
      const d = await coll.doc(`fr-${m.saveId}-${i}`).get();
      const v = (d?.data?.() ?? d)?.b;
      if (typeof v !== 'string') return null;
      parts.push(v);
    }
    return { meta: m.meta, gz: fromB64(parts.join('')) };
  } catch (e) {
    console.warn('cloud load failed', e);
    return null;
  }
}

let cloudBusy: Promise<void> | null = null;
let cloudPending: Packed | null = null;
export type CloudState = 'off' | 'saving' | 'saved' | 'error';
let cloudState: CloudState = 'off';
let onCloud: (s: CloudState) => void = () => {};
export const cloudStatus = () => cloudState;
export function watchCloud(fn: (s: CloudState) => void) {
  onCloud = fn;
}
const setCloud = (s: CloudState) => {
  cloudState = s;
  onCloud(s);
};

async function cloudPut(p: Packed) {
  cloudPending = p;
  if (cloudBusy) return;
  cloudBusy = (async () => {
    while (cloudPending) {
      const cur = cloudPending;
      cloudPending = null;
      const coll = await cloudColl();
      if (!coll) {
        setCloud('off');
        break;
      }
      setCloud('saving');
      try {
        const old = await coll.doc('fr-meta').get().then((d: any) => d?.data?.() ?? d).catch(() => null);
        const saveId = cur.meta.savedAt.toString(36);
        const b64 = toB64(cur.gz);
        const n = Math.ceil(b64.length / CHUNK);
        for (let i = 0; i < n; i++) await coll.doc(`fr-${saveId}-${i}`).set({ b: b64.slice(i * CHUNK, (i + 1) * CHUNK) });
        await coll.doc('fr-meta').set({ saveId, chunks: n, meta: cur.meta });
        if (old?.saveId && old.saveId !== saveId)
          for (let i = 0; i < old.chunks; i++) await coll.doc(`fr-${old.saveId}-${i}`).delete().catch(() => {});
        setCloud('saved');
      } catch (e) {
        console.warn('cloud save failed', e);
        setCloud('error');
      }
    }
    cloudBusy = null;
  })();
}

export function metaOf(c: Career): SaveMeta {
  return { savedAt: Date.now(), team: c.userTeamId, season: c.season, day: c.day, phase: c.phase, gm: c.gmName };
}

export async function saveCareer(c: Career): Promise<{ local: boolean }> {
  const gz = await gzip(JSON.stringify(c));
  const p: Packed = { meta: metaOf(c), gz };
  const local = await idbPut(p);
  void cloudPut(p);
  return { local };
}

/** Newest of device and cloud copies. */
export async function loadCareer(): Promise<{ career: Career; source: 'device' | 'cloud' } | null> {
  const [local, cloud] = await Promise.all([idbGet(), Promise.race([cloudGet(), new Promise<null>((r) => setTimeout(() => r(null), 10000))])]);
  const best = local && cloud ? (cloud.meta.savedAt > local.meta.savedAt ? cloud : local) : local ?? cloud;
  if (!best) return null;
  try {
    const career = migrate(JSON.parse(await gunzip(best.gz)) as Career);
    if (best === cloud && best !== local) await idbPut(best);
    if (cloud) setCloud('saved');
    return { career, source: best === cloud ? 'cloud' : 'device' };
  } catch (e) {
    console.warn('load failed', e);
    return null;
  }
}

export async function deleteSave() {
  await idbPut(null);
  const coll = await cloudColl();
  if (!coll) return;
  try {
    const old = await coll.doc('fr-meta').get().then((d: any) => d?.data?.() ?? d);
    await coll.doc('fr-meta').delete();
    if (old?.saveId) for (let i = 0; i < old.chunks; i++) await coll.doc(`fr-${old.saveId}-${i}`).delete().catch(() => {});
  } catch {
    /* nothing saved */
  }
}
