import { AppData, Concept, emptyData } from './model';
import { loadData, saveData } from './db';

export const state: { data: AppData } = { data: emptyData() };

let timer: ReturnType<typeof setTimeout> | undefined;
let listeners: (() => void)[] = [];

export async function initStore() {
  try { state.data = await loadData(); } catch (e) { console.error(e); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}

/** Änderung merken und automatisch speichern */
export function save(concept?: Concept) {
  if (concept) concept.updatedAt = Date.now();
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}

export function flush() {
  clearTimeout(timer);
  timer = undefined;
  return saveData(state.data).catch((e) => console.error(e));
}

export function replaceData(d: AppData) {
  state.data = d;
  flush();
  listeners.forEach((l) => l());
}
export function onReplace(l: () => void) { listeners.push(l); }

export const findConcept = (id: string) => state.data.concepts.find((c) => c.id === id);
