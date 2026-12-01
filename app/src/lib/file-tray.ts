/**
 * File tray: tool results you chose to "continue with", so the next tool can pick them up
 * without a download/re-upload round trip.
 *
 * - Lives in this browser only. Nothing is uploaded.
 * - Kept in memory, and mirrored to IndexedDB so a page load (full navigation, refresh) keeps it.
 * - Scoped to this tab's session: items from a closed tab are deleted the next time the tray opens.
 * - Capped: the oldest items are dropped past MAX_ITEMS / MAX_BYTES.
 */

export interface TrayItem {
  id: string;
  name: string;
  type: string;
  size: number;
  /** Tool that produced it. */
  fromTool: string;
  createdAt: number;
  blob: Blob;
}

type StoredItem = TrayItem & { session: string };

const DB_NAME = "ineedthis-tray";
const STORE = "items";
const MAX_ITEMS = 8;
const MAX_BYTES = 600 * 1024 * 1024;
/** Bigger files stay in memory only, so a phone's storage quota isn't eaten by one video. */
const MAX_PERSIST_BYTES = 300 * 1024 * 1024;

const memory = new Map<string, TrayItem>();
const listeners = new Set<() => void>();
let hydrated: Promise<void> | null = null;

function sessionId(): string {
  try {
    let id = sessionStorage.getItem("ineedthis-tray-session");
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem("ineedthis-tray-session", id);
    }
    return id;
  } catch {
    return "no-session-storage";
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => {
        db.close();
        resolve(req ? (req.result as T) : undefined);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        resolve(undefined);
      };
    } catch {
      db.close();
      resolve(undefined);
    }
  });
}

/** Load this session's items from IndexedDB once, and delete other (closed) sessions' items. */
function hydrate(): Promise<void> {
  if (hydrated) return hydrated;
  hydrated = (async () => {
    const session = sessionId();
    const all = (await withStore<StoredItem[]>("readonly", (s) => s.getAll())) ?? [];
    const stale = all.filter((i) => i.session !== session).map((i) => i.id);
    for (const item of all) {
      if (item.session === session && !memory.has(item.id)) {
        const { session: _s, ...rest } = item;
        void _s;
        memory.set(item.id, rest);
      }
    }
    if (stale.length) await withStore("readwrite", (s) => void stale.forEach((id) => s.delete(id)));
  })();
  return hydrated;
}

function notify() {
  listeners.forEach((l) => l());
}

function evict() {
  const items = [...memory.values()].sort((a, b) => a.createdAt - b.createdAt);
  let total = items.reduce((n, i) => n + i.size, 0);
  const drop: string[] = [];
  while (items.length > MAX_ITEMS || (total > MAX_BYTES && items.length > 1)) {
    const old = items.shift()!;
    total -= old.size;
    drop.push(old.id);
    memory.delete(old.id);
  }
  if (drop.length) void withStore("readwrite", (s) => void drop.forEach((id) => s.delete(id)));
}

/** Put files in the tray. Returns their ids, in order. */
export async function addToTray(files: Array<{ blob: Blob; name: string }>, fromTool: string): Promise<string[]> {
  await hydrate();
  const session = sessionId();
  const ids: string[] = [];
  const now = Date.now();
  files.forEach(({ blob, name }, i) => {
    const item: TrayItem = {
      id: crypto.randomUUID(),
      name,
      type: blob.type,
      size: blob.size,
      fromTool,
      createdAt: now + i,
      blob,
    };
    memory.set(item.id, item);
    ids.push(item.id);
  });
  evict();
  const persist = ids.map((id) => memory.get(id)).filter((i): i is TrayItem => !!i && i.size <= MAX_PERSIST_BYTES);
  if (persist.length) await withStore("readwrite", (s) => void persist.forEach((i) => s.put({ ...i, session })));
  notify();
  return ids;
}

/** Tray items as Files, in the order asked. Missing ids (evicted, other session) are skipped. */
export async function takeFromTray(ids: string[]): Promise<File[]> {
  await hydrate();
  return ids
    .map((id) => memory.get(id))
    .filter((i): i is TrayItem => !!i)
    .map((i) => new File([i.blob], i.name, { type: i.type, lastModified: i.createdAt }));
}

export async function listTray(): Promise<TrayItem[]> {
  await hydrate();
  return [...memory.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export async function removeFromTray(id: string): Promise<void> {
  memory.delete(id);
  await withStore("readwrite", (s) => s.delete(id));
  notify();
}

export async function clearTray(): Promise<void> {
  memory.clear();
  await withStore("readwrite", (s) => s.clear());
  notify();
}

export function subscribeTray(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** "?tray=a,b" for a tool page URL. */
export const trayQuery = (ids: string[]) => `?tray=${ids.map(encodeURIComponent).join(",")}`;
