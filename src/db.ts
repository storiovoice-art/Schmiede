import { AppData, migrate } from './model';

const DB_NAME = 'konzeptschmiede';
const STORE = 'daten';
const KEY = 'haupt';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadData(): Promise<AppData> {
  const db = await openDb();
  const raw = await new Promise<any>((resolve, reject) => {
    const r = db.transaction(STORE).objectStore(STORE).get(KEY);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  db.close();
  return migrate(raw);
}

export async function saveData(data: AppData): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(JSON.parse(JSON.stringify(data)), KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function exportJson(data: AppData): string {
  return JSON.stringify({ app: 'Konzeptschmiede', exportedAt: new Date().toISOString(), ...data }, null, 2);
}

export function importJson(text: string): AppData {
  let raw: any;
  try { raw = JSON.parse(text); } catch { throw new Error('Die Datei ist kein gültiges Backup.'); }
  if (!raw || !Array.isArray(raw.concepts)) throw new Error('Die Datei enthält keine Konzepte.');
  return migrate(raw);
}
