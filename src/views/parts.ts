import { h, icon } from '../ui';
import { refresh } from '../main';
import { move } from '../logic';

export function chipRow<T extends string>(cur: T, opts: Record<T, string>, set: (v: T) => void) {
  return h('div', { class: 'chips' }, Object.entries(opts).map(([k, l]) =>
    h('button', { class: 'chip' + (k === cur ? ' on' : ''), onclick: () => { set(k as T); refresh(); } }, l as string)));
}

export function foundationToggle(on: boolean, set: (v: boolean) => void) {
  return h('button', { class: 'chip' + (on ? ' on' : ''), onclick: () => { set(!on); refresh(); } },
    (on ? '✓ ' : '') + 'Grundlage – muss zuerst erledigt sein');
}

export function upDown<T>(arr: T[], i: number, after: () => void) {
  return [
    h('button', { class: 'icon-btn', 'aria-label': 'Nach oben', disabled: i === 0, onclick: () => { move(arr, i, -1); after(); refresh(); } }, icon('hoch')),
    h('button', { class: 'icon-btn', 'aria-label': 'Nach unten', disabled: i === arr.length - 1, onclick: () => { move(arr, i, 1); after(); refresh(); } }, icon('runter')),
  ];
}

/** Aus Liste entfernen, mit "Rückgängig" */
export function removeWithUndo<T>(arr: T[], item: T, msg: string, after: () => void, toast: (m: string, u: () => void) => void) {
  const i = arr.indexOf(item);
  if (i < 0) return;
  arr.splice(i, 1); after(); refresh();
  toast(msg, () => { arr.splice(i, 0, item); after(); refresh(); });
}

export const textInput = (value: string, ph: string, set: (v: string) => void, cls = '') =>
  h('input', { value, placeholder: ph, class: cls, oninput: (e: Event) => set((e.target as HTMLInputElement).value) });
export const textArea = (value: string, ph: string, set: (v: string) => void, cls = '') =>
  h('textarea', { value, placeholder: ph, class: cls, oninput: (e: Event) => set((e.target as HTMLTextAreaElement).value) });

export const expanded = new Set<string>();
