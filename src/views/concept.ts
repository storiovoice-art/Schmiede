import { h, icon, toast, confirmDialog, copyText } from '../ui';
import { findConcept, save, state } from '../store';
import {
  cloneConcept, COLORS, Concept, ConceptStatus, ICONS, LEVEL_LABEL, Platform, PLATFORM_LABEL, Priority,
  PRIORITY_LABEL, STATUS_LABEL, STEP_STATUS_LABEL,
} from '../model';
import { conceptProgress, listProgress, pct } from '../logic';
import { conceptEstimate, rangeText } from '../estimate';
import { htmlToText } from '../sanitize';
import { go, refresh } from '../main';
import { descriptionTab } from './description';
import { cleanVarName } from '../library';
import { checklistsTab } from './checklists';
import { ideasTab } from './ideas';
import { stepsTab } from './steps';

const TABS: [string, string][] = [
  ['uebersicht', 'Übersicht'], ['beschreibung', 'Beschreibung'], ['checklisten', 'Checklisten'],
  ['ideen', 'Prompt-Ideen'], ['ablauf', 'Ablauf'],
];

export function conceptView(id: string, tab: string, params: URLSearchParams): HTMLElement {
  const c = findConcept(id);
  if (!c) return h('section', { class: 'page' }, h('div', { class: 'empty' }, 'Konzept nicht gefunden.'),
    h('button', { class: 'btn big', onclick: () => go('#/') }, 'Zur Übersicht'));
  const body =
    tab === 'beschreibung' ? descriptionTab(c)
    : tab === 'checklisten' ? checklistsTab(c)
    : tab === 'ideen' ? ideasTab(c)
    : tab === 'ablauf' ? stepsTab(c)
    : overview(c, params.get('neu') === '1');
  const focusId = params.get('el');
  if (focusId) setTimeout(() => {
    const el = document.getElementById('el-' + focusId);
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); }
  }, 60);
  return h('section', { class: 'page' },
    h('div', { class: 'row', style: 'flex-wrap:nowrap;margin-bottom:10px' },
      h('button', { class: 'icon-btn', 'aria-label': 'Zurück', onclick: () => go('#/') }, icon('zurueck')),
      h('div', { class: 'concept-icon', style: 'background:' + c.color + ';width:34px;height:34px' }, icon(c.icon, 18)),
      h('h2', { id: 'concept-title', style: 'margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', class: 'grow' }, c.name || 'Ohne Namen')),
    h('div', { class: 'tabs' }, TABS.map(([k, l]) =>
      h('a', { class: 'tab' + (k === tab ? ' active' : ''), href: `#/c/${c.id}/${k}` }, l))),
    body);
}

function pickRow<T extends string>(cur: T, opts: Record<T, string>, set: (v: T) => void) {
  return h('div', { class: 'chips' }, Object.entries(opts).map(([k, l]) =>
    h('button', { class: 'chip' + (k === cur ? ' on' : ''), onclick: () => { set(k as T); refresh(); } }, l as string)));
}

function overview(c: Concept, isNew: boolean): HTMLElement {
  const est = conceptEstimate(c);
  const p = conceptProgress(c);
  const items = c.checklists.flatMap((l) => l.items);
  const upd = (fn: () => void) => () => { fn(); save(c); };
  const name = h('input', {
    value: c.name, placeholder: 'Name des Konzepts',
    oninput: (e: Event) => {
      c.name = (e.target as HTMLInputElement).value; save(c);
      const t = document.getElementById('concept-title'); if (t) t.textContent = c.name || 'Ohne Namen';
    },
  });
  if (isNew) setTimeout(() => { name.focus(); name.select(); }, 80);
  return h('div', { class: 'stack' },
    h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('h3', null, 'Fortschritt'), h('strong', null, pct(p))),
      h('div', { class: 'bar', style: 'margin:8px 0 10px' }, h('div', { style: `width:${p * 100}%` })),
      h('div', { class: 'muted' },
        `${items.filter((i) => i.done).length}/${items.length} Checklistenpunkte · `,
        `${c.steps.filter((s) => s.status === 'umgesetzt').length}/${c.steps.length} Etappen umgesetzt`),
      h('div', { class: 'row', style: 'margin-top:10px' },
        h('span', { class: 'badge accent' }, 'Größe ' + est.size),
        h('span', { class: 'muted' }, rangeText(est) + ' einer Session (Orientierung)'))),
    h('div', { class: 'card stack' },
      h('label', { class: 'field' }, 'Name', name),
      h('div', { class: 'muted' }, 'Typ'),
      pickRow<Platform>(c.type, PLATFORM_LABEL, (v) => upd(() => (c.type = v))()),
      h('div', { class: 'muted' }, 'Status'),
      pickRow<ConceptStatus>(c.status, STATUS_LABEL, (v) => upd(() => (c.status = v))()),
      h('div', { class: 'muted' }, 'Priorität'),
      pickRow<Priority>(c.priority, PRIORITY_LABEL, (v) => upd(() => (c.priority = v))()),
      h('div', { class: 'muted' }, 'Farbe'),
      h('div', { class: 'row' }, COLORS.map((col) =>
        h('button', { class: 'swatch' + (col === c.color ? ' on' : ''), style: 'background:' + col, 'aria-label': 'Farbe',
          onclick: () => { c.color = col; save(c); refresh(); } }))),
      h('div', { class: 'muted' }, 'Symbol'),
      h('div', { class: 'row' }, ICONS.map((ic) =>
        h('button', { class: 'iconpick' + (ic === c.icon ? ' on' : ''), 'aria-label': ic,
          onclick: () => { c.icon = ic; save(c); refresh(); } }, icon(ic))))),
    varsCard(c),
    h('div', { class: 'row' },
      h('button', { class: 'btn grow', onclick: () => copyText(conceptText(c)) }, icon('kopie', 18), 'Als Text kopieren'),
      h('button', {
        class: 'btn grow', onclick: () => {
          const copy = cloneConcept(c);
          state.data.concepts.push(copy);
          if (state.lib.vars[c.id]) state.lib.vars[copy.id] = state.lib.vars[c.id].map((v) => ({ ...v }));
          save();
          toast('Konzept dupliziert'); go('#/c/' + copy.id);
        },
      }, 'Duplizieren'),
      h('button', {
        class: 'btn danger grow', onclick: async () => {
          if (!(await confirmDialog('Konzept löschen?', `„${c.name}“ wird mit allen Inhalten gelöscht.`))) return;
          state.data.concepts = state.data.concepts.filter((x) => x !== c);
          delete state.lib.vars[c.id];
          c.steps.forEach((st) => { delete state.lib.assemblies[st.id]; delete state.lib.history[st.id]; });
          save();
          go('#/'); toast('Konzept gelöscht');
        },
      }, icon('muell', 18), 'Löschen')));
}

/** Eigene Variablen des Konzepts für Bausteine, z. B. {{paket_id}} */
function varsCard(c: Concept) {
  const vars = state.lib.vars[c.id] ?? [];
  const s = () => save();
  return h('div', { class: 'card stack' },
    h('h3', null, 'Variablen für Bausteine'),
    h('div', { class: 'muted' }, 'Automatisch: {{spielname}}, {{plattform}}, {{etappe}}. Eigene Variablen hier festlegen:'),
    vars.map((v, i) => h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('input', { value: v.name, placeholder: 'name', style: 'flex:2', onchange: (e: Event) => { v.name = cleanVarName((e.target as HTMLInputElement).value); s(); refresh(); } }),
      h('input', { value: v.value, placeholder: 'Wert', style: 'flex:3', oninput: (e: Event) => { v.value = (e.target as HTMLInputElement).value; s(); } }),
      h('button', { class: 'icon-btn', 'aria-label': 'Variable löschen', onclick: () => { vars.splice(i, 1); s(); refresh(); } }, icon('muell')))),
    h('button', { class: 'btn small', onclick: () => { (state.lib.vars[c.id] ??= []).push({ name: '', value: '' }); s(); refresh(); } }, icon('plus', 16), 'Variable hinzufügen'));
}

/** Beschreibung, Checklisten und Prompts als Klartext */
export function conceptText(c: Concept): string {
  const out: string[] = [`# ${c.name}`, `${PLATFORM_LABEL[c.type]} · ${STATUS_LABEL[c.status]} · Priorität ${PRIORITY_LABEL[c.priority]}`, ''];
  const desc = htmlToText(c.description);
  if (desc) out.push('## Beschreibung', desc, '');
  for (const l of c.checklists) {
    const lp = listProgress(l);
    out.push(`## Checkliste: ${l.name}${lp == null ? '' : ` (${pct(lp)})`}`);
    l.items.forEach((i) => out.push(`- [${i.done ? 'x' : ' '}] ${i.text}${i.foundation ? ' (Grundlage)' : ''}${i.note ? ` – ${i.note}` : ''}`));
    out.push('');
  }
  if (c.ideas.length) {
    out.push('## Prompt-Ideen');
    c.ideas.forEach((i) => out.push(`### ${i.title || 'Idee'}${i.tag ? ` [${i.tag}]` : ''}`, i.text, ''));
  }
  if (c.steps.length) {
    out.push('## Ablauf');
    c.steps.forEach((s, n) => out.push(
      `### Etappe ${n + 1}: ${s.title}`,
      `Status: ${STEP_STATUS_LABEL[s.status]} · Stufe: ${LEVEL_LABEL[s.level]} · Priorität: ${PRIORITY_LABEL[s.priority]}${s.foundation ? ' · Grundlage' : ''}`,
      s.goal ? `Ziel: ${s.goal}` : '', s.prompt, s.note ? `Notiz: ${s.note}` : '', ''));
  }
  return out.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n').trim();
}
