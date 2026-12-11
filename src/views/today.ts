import { h, icon } from '../ui';
import { save, state } from '../store';
import { PRIORITY_LABEL } from '../model';
import { nextSuggestion, todayEntries, TodayEntry } from '../logic';
import { FIT_CLASS, FIT_LABEL, fit, rangeText } from '../estimate';
import { go, refresh } from '../main';

export function capacityCard(): HTMLElement {
  const st = state.data.settings;
  const num = (value: number | null, ph: string, set: (v: number | null) => void, max?: number) =>
    h('input', {
      type: 'number', inputmode: 'numeric', min: '0', max: max ?? '', value: value ?? '', placeholder: ph,
      onchange: (e: Event) => {
        const v = parseFloat((e.target as HTMLInputElement).value);
        set(isFinite(v) ? Math.max(0, max ? Math.min(max, v) : v) : null); save(); refresh();
      },
    });
  return h('div', { class: 'card' },
    h('div', { class: 'row between' }, h('h3', null, 'Kapazität'),
      h('strong', { style: 'color:var(--ok)' }, `${100 - st.usedPct} % frei`)),
    h('div', { class: 'bar', style: 'margin:8px 0 12px' }, h('div', { style: `width:${st.usedPct}%;background:var(--warn)` })),
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('label', { class: 'field grow' }, 'Aktueller Verbrauch (%)', num(st.usedPct, 'z. B. 69', (v) => (st.usedPct = v ?? 0), 100)),
      h('label', { class: 'field grow' }, 'Reset in … Stunden', num(st.resetHours, 'z. B. 3', (v) => (st.resetHours = v)))));
}

function entryCard(e: TodayEntry, highlight = false) {
  const used = state.data.settings.usedPct;
  const f = e.est ? fit(e.est, used) : null;
  const tab = e.kind === 'step' ? 'ablauf' : 'checklisten';
  return h('div', {
    class: 'card click', style: highlight ? 'border-color:var(--accent)' : '',
    onclick: () => go(`#/c/${e.concept.id}/${tab}?el=${e.id}`),
  },
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('div', { class: 'concept-icon', style: `background:${e.concept.color};width:32px;height:32px` }, icon(e.concept.icon, 16)),
      h('div', { class: 'grow' },
        h('div', { class: 'muted' }, `${e.concept.name} · ${e.kind === 'step' ? e.context : 'Checkliste ' + e.context}`),
        h('div', { style: 'font-weight:600' }, e.title))),
    h('div', { class: 'row', style: 'gap:6px;margin-top:8px' },
      e.foundation && h('span', { class: 'badge found' }, 'Grundlage'),
      h('span', { class: 'badge ' + e.priority }, PRIORITY_LABEL[e.priority]),
      e.est && h('span', { class: 'badge' }, `${e.est.size} · ${rangeText(e.est)}`),
      f && h('span', { class: 'badge ' + FIT_CLASS[f] }, FIT_LABEL[f])));
}

export function todayView(): HTMLElement {
  const entries = todayEntries(state.data.concepts);
  const next = nextSuggestion(entries, state.data.settings.usedPct);
  return h('section', { class: 'page' },
    h('h1', null, 'Heute'),
    capacityCard(),
    entries.length ? [
      h('h2', null, 'Als Nächstes'),
      next ? entryCard(next, true) : h('div', { class: 'card muted' }, 'Nichts passt in die freie Kapazität – warte auf den Reset oder teile eine Etappe auf.'),
      h('h2', null, `Offen (${entries.length})`),
      h('div', { class: 'muted', style: 'margin-bottom:8px' }, 'Sortiert: Grundlage zuerst, dann Priorität, dann kleinere Größe.'),
      entries.map((e) => entryCard(e)),
    ] : h('div', { class: 'empty' }, icon('sonne', 56), h('div', null, 'Nichts offen. Lege Etappen oder Checklisten in deinen Konzepten an.')));
}
