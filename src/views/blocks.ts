import { h, icon, toast, confirmDialog, copyText } from '../ui';
import { save, state } from '../store';
import { Block, DEFAULT_CATEGORIES, findVars, newBlock, splitVars } from '../library';
import { refresh } from '../main';
import { expanded, textArea, textInput } from './parts';

const ui = { q: '', cat: 'Alle' };

export const allCategories = () =>
  [...new Set([...DEFAULT_CATEGORIES, ...state.lib.blocks.map((b) => b.category).filter(Boolean)])];

/** Text mit farbig hervorgehobenen Variablen */
export const highlighted = (text: string, cls = 'prompt-box') =>
  h('div', { class: cls }, splitVars(text).map((p) => (p.isVar ? h('span', { class: 'var' }, p.text) : p.text)));

export function blocksView(): HTMLElement {
  const list = h('div');
  const renderList = () => {
    const q = ui.q.trim().toLowerCase();
    const items = state.lib.blocks
      .filter((b) => ui.cat === 'Alle' || b.category === ui.cat)
      .filter((b) => !q || (b.name + '\n' + b.text).toLowerCase().includes(q));
    list.replaceChildren(...(items.length ? items.map(blockCard) : [h('div', { class: 'empty' }, icon('kopie', 56),
      h('div', null, state.lib.blocks.length ? 'Keine Bausteine passen zur Suche.' : 'Noch keine Bausteine. Lege wiederverwendbare Textstücke an.'))]));
  };
  const cats = h('div', { class: 'chips' });
  const drawCats = () => cats.replaceChildren(...['Alle', ...allCategories()].map((c) =>
    h('button', { class: 'chip' + (c === ui.cat ? ' on' : ''), onclick: () => { ui.cat = c; drawCats(); renderList(); } }, c)));
  drawCats(); renderList();
  return h('section', { class: 'page' },
    h('h1', null, 'Bausteine'),
    h('button', {
      class: 'btn primary big', onclick: () => {
        const b = newBlock({ category: ui.cat === 'Alle' ? 'Sonstiges' : ui.cat });
        state.lib.blocks.unshift(b); expanded.add(b.id); save(); refresh();
      },
    }, icon('plus'), 'Neuer Baustein'),
    h('div', { class: 'stack', style: 'margin-bottom:14px' },
      h('input', { type: 'search', placeholder: 'Bausteine durchsuchen …', value: ui.q, oninput: (e: Event) => { ui.q = (e.target as HTMLInputElement).value; renderList(); } }),
      cats,
      h('div', { class: 'muted' }, 'Variablen schreibst du als {{name}}, z. B. {{spielname}}, {{plattform}}, {{etappe}} oder eigene wie {{paket_id}}.')),
    list);
}

function blockCard(b: Block) {
  const s = () => { b.updatedAt = Date.now(); save(); };
  const open = expanded.has(b.id);
  const vars = findVars(b.text);
  const preview = highlighted(b.text || 'Kein Text', 'prompt-box');
  return h('div', { class: 'card stack', id: 'el-' + b.id },
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('div', { class: 'grow', style: 'cursor:pointer', onclick: () => { open ? expanded.delete(b.id) : expanded.add(b.id); refresh(); } },
        h('h3', { style: 'margin:0' }, b.name || 'Ohne Namen'),
        h('div', { class: 'row', style: 'gap:4px;margin-top:4px' }, h('span', { class: 'badge accent' }, b.category),
          vars.length > 0 && h('span', { class: 'muted' }, `${vars.length} Variable${vars.length > 1 ? 'n' : ''}`))),
      h('button', { class: 'icon-btn', 'aria-label': 'Kopieren', onclick: () => copyText(b.text) }, icon('kopie'))),
    open ? [
      h('label', { class: 'field' }, 'Name', textInput(b.name, 'Name', (v) => { b.name = v; s(); })),
      h('label', { class: 'field' }, 'Kategorie (wählen oder eigene eintippen)',
        h('input', { value: b.category, list: 'kategorien', oninput: (e: Event) => { b.category = (e.target as HTMLInputElement).value.trim() || 'Sonstiges'; s(); } })),
      h('datalist', { id: 'kategorien' }, allCategories().map((c) => h('option', { value: c }))),
      h('label', { class: 'field' }, 'Text', (() => {
        const ta = textArea(b.text, 'Text des Bausteins …', (v) => {
          b.text = v; s(); live.replaceWith((live = highlighted(v || ' ', 'prompt-box muted-box')));
        }, 'prompt-box');
        ta.style.minHeight = '150px';
        return ta;
      })()),
      (live = highlighted(b.text || ' ', 'prompt-box muted-box')),
      h('div', { class: 'row end' },
        h('button', { class: 'btn small', onclick: () => { expanded.delete(b.id); refresh(); } }, 'Fertig'),
        h('button', {
          class: 'btn small', onclick: () => {
            const copy = newBlock({ name: b.name + ' (Kopie)', category: b.category, text: b.text });
            state.lib.blocks.splice(state.lib.blocks.indexOf(b) + 1, 0, copy); save(); toast('Baustein dupliziert'); refresh();
          },
        }, 'Duplizieren'),
        h('button', {
          class: 'btn small danger', onclick: async () => {
            if (!(await confirmDialog('Baustein löschen?', `„${b.name}“ wird gelöscht.`))) return;
            state.lib.blocks = state.lib.blocks.filter((x) => x !== b); save(); refresh();
          },
        }, 'Löschen')),
    ] : preview);
}
let live: HTMLElement;
