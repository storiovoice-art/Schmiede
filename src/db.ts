import { AppData, migrate } from './model';
import { Library, migrateLibrary, seedLibrary } from './library';

const DB_NAME = 'konzeptschmiede';
const STORE = 'daten';
const KEY = 'haupt';
const LIB_STORE = 'bausteine';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(LIB_STORE)) db.createObjectStore(LIB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function read(store: string, key = KEY): Promise<any> {
  const db = await openDb();
  const raw = await new Promise<any>((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  db.close();
  return raw;
}

async function write(store: string, value: unknown): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(JSON.parse(JSON.stringify(value)), KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export const loadData = async (): Promise<AppData> => migrate(await read(STORE));
export const saveData = (data: AppData) => write(STORE, data);

/** Bausteine laden; beim ersten Start nach dem Update werden Beispielbausteine angelegt */
export async function loadLibrary(): Promise<Library> {
  const raw = await read(LIB_STORE);
  if (raw === undefined) { const lib = seedLibrary(); await saveLibrary(lib); return lib; }
  return migrateLibrary(raw);
}
export const saveLibrary = (lib: Library) => write(LIB_STORE, lib);

export function exportJson(data: AppData, lib?: Library): string {
  return JSON.stringify({ app: 'Konzeptschmiede', exportedAt: new Date().toISOString(), ...data, bausteine: lib }, null, 2);
}

/** Bausteine aus einem Backup; null bei älteren Backups ohne Bausteine */
export function importLibrary(text: string): Library | null {
  const raw = JSON.parse(text);
  return raw?.bausteine ? migrateLibrary(raw.bausteine) : null;
}

export function importJson(text: string): AppData {
  let raw: any;
  try { raw = JSON.parse(text); } catch { throw new Error('Die Datei ist kein gültiges Backup.'); }
  if (!raw || !Array.isArray(raw.concepts)) throw new Error('Die Datei enthält keine Konzepte.');
  return migrate(raw);
}


const PRE_SYNC = 'vor-sync';
export async function previousSync(): Promise<AppData | null> {
  const saved = await read(STORE, PRE_SYNC);
  return saved ? migrate(saved) : null;
}

// Persist both snapshots together, including changes still waiting for autosave.
export async function commitSync(before: AppData, after: AppData) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      const store = tx.objectStore(STORE);
      store.put(before, PRE_SYNC);
      store.put(after, KEY);
    });
  } finally { db.close(); }
}
