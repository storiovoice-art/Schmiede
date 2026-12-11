import { h, icon, toast, confirmDialog, swipeable } from '../ui';
import { save } from '../store';
import { Checklist, ChecklistItem, Concept, newChecklist, newItem, PRIORITY_LABEL, Priority } from '../model';
import { listProgress, pct } from '../logic';
import { refresh } from '../main';
import { chipRow, expanded, foundationToggle, removeWithUndo, textArea, textInput, upDown } from './parts';

export function checklistsTab(c: Concept): HTMLElement {
  const items = c.checklists.flatMap((l) => l.items);
  const done = items.filter((i) => i.done).length;
  const s = () => save(c);
  return h('div', null,
    h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('h3', null, 'Alle Checklisten'), h('strong', null, items.length ? pct(done / items.length) : '–')),
      h('div', { class: 'bar', style: 'margin-top:8px' }, h('div', { style: `width:${items.length ? (done / items.length) * 100 : 0}%` })),
      h('div', { class: 'muted', style: 'margin-top:6px' }, 'Tipp: Eintrag nach rechts wischen = abhaken, nach links = löschen.')),
    c.checklists.length ? c.checklists.map((l, i) => listCard(c, l, i)) :
      h('div', { class: 'empty' }, icon('haken', 56), h('div', null, 'Noch keine Checklisten.')),
    h('button', {
      class: 'btn primary big', onclick: () => { const l = newChecklist(); c.checklists.push(l); s(); refresh(); },
    }, icon('plus'), 'Neue Liste'));
}

function listCard(c: Concept, l: Checklist, li: number) {
  const s = () => save(c);
  const p = listProgress(l);
  const add = h('input', { placeholder: 'Neuer Eintrag …', enterkeyhint: 'done' });
  const doAdd = () => {
    const t = add.value.trim();
    if (!t) return;
    l.items.push(newItem(t)); s(); refresh();
    setTimeout(() => (document.getElementById('add-' + l.id) as HTMLInputElement | null)?.focus(), 30);
  };
  add.id = 'add-' + l.id;
  add.addEventListener('keydown', (e) => e.key === 'Enter' && doAdd());
  return h('div', { class: 'card' },
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      textInput(l.name, 'Name der Liste', (v) => { l.name = v; s(); }, 'bare grow'),
      h('strong', null, p == null ? '–' : pct(p)),
      ...upDown(c.checklists, li, s),
      h('button', {
        class: 'icon-btn', 'aria-label': 'Liste löschen', onclick: async () => {
          if (l.items.length && !(await confirmDialog('Liste löschen?', `„${l.name}“ mit ${l.items.length} Einträgen löschen?`))) return;
          removeWithUndo(c.checklists, l, 'Liste gelöscht', s, toast);
        },
      }, icon('muell'))),
    h('div', { class: 'bar', style: 'margin:6px 0 10px' }, h('div', { style: `width:${(p ?? 0) * 100}%` })),
    l.items.map((it, i) => itemRow(c, l, it, i)),
    h('div', { class: 'row', style: 'flex-wrap:nowrap;margin-top:8px' }, add,
      h('button', { class: 'btn primary', 'aria-label': 'Hinzufügen', onclick: doAdd }, icon('plus'))));
}

function itemRow(c: Concept, l: Checklist, it: ChecklistItem, i: number) {
  const s = () => save(c);
  const toggle = () => { it.done = !it.done; s(); refresh(); };
  const open = expanded.has(it.id);
  const row = h('div', { id: 'el-' + it.id, style: 'border-top:1px solid var(--line);padding:6px 0;background:var(--card)' },
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('button', { class: 'check' + (it.done ? ' on' : ''), 'aria-label': 'Abhaken', onclick: toggle }, it.done && icon('haken', 18)),
      h('div', { class: 'grow', style: 'cursor:pointer;padding:6px 0', onclick: () => { open ? expanded.delete(it.id) : expanded.add(it.id); refresh(); } },
        h('div', { class: it.done ? 'done-text' : '' }, it.text || 'Ohne Text'),
        h('div', { class: 'row', style: 'gap:4px;margin-top:2px' },
          it.foundation && h('span', { class: 'badge found' }, 'Grundlage'),
          h('span', { class: 'badge ' + it.priority }, PRIORITY_LABEL[it.priority]),
          it.note && h('span', { class: 'muted' }, '· Notiz'))),
      ...upDown(l.items, i, s)),
    open && h('div', { class: 'stack', style: 'padding:6px 0 8px' },
      textInput(it.text, 'Text', (v) => { it.text = v; s(); }),
      chipRow<Priority>(it.priority, PRIORITY_LABEL, (v) => { it.priority = v; s(); }),
      foundationToggle(it.foundation, (v) => { it.foundation = v; s(); }),
      textArea(it.note, 'Notiz (optional)', (v) => { it.note = v; s(); }),
      h('div', { class: 'row end' },
        h('button', { class: 'btn small', onclick: () => { expanded.delete(it.id); refresh(); } }, 'Fertig'),
        h('button', { class: 'btn small danger', onclick: () => removeWithUndo(l.items, it, 'Eintrag gelöscht', s, toast) }, 'Löschen'))));
  swipeable(row, toggle, () => removeWithUndo(l.items, it, 'Eintrag gelöscht', s, toast));
  return row;
}
