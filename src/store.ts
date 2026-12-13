import { AppData, Concept, emptyData } from './model';
import { commitSync, loadData, loadLibrary, saveData, saveLibrary } from './db';
import { emptyLibrary, Library } from './library';

export const state: { data: AppData; lib: Library } = { data: emptyData(), lib: emptyLibrary() };

let timer: ReturnType<typeof setTimeout> | undefined;
let listeners: (() => void)[] = [];

export async function initStore() {
  try { state.data = await loadData(); } catch (e) { console.error(e); }
  try { state.lib = await loadLibrary(); } catch (e) { console.error(e); }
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
  return Promise.all([saveData(state.data), saveLibrary(state.lib)]).catch((e) => console.error(e));
}

export function replaceData(d: AppData, lib?: Library | null) {
  state.data = d;
  if (lib) state.lib = lib;
  flush();
  listeners.forEach((l) => l());
}
export function onReplace(l: () => void) { listeners.push(l); }

export const findConcept = (id: string) => state.data.concepts.find((c) => c.id === id);


export async function applySync(next: AppData) {
  clearTimeout(timer);
  try {
    await commitSync(state.data, next);
  } catch (error) {
    save();
    throw error;
  }
  state.data = next;
  listeners.forEach(l => l());
}
