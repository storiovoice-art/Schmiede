import { syncButton } from './sync';
import { h, icon, fmtDate, select } from '../ui';
import { save, state } from '../store';
import { Concept, ConceptStatus, newConcept, Platform, PLATFORM_LABEL, PRIORITY_LABEL, PRIORITY_RANK, STATUS_LABEL } from '../model';
import { conceptProgress, pct } from '../logic';
import { conceptEstimate } from '../estimate';
import { go } from '../main';

type SortKey = 'prio' | 'progress' | 'updated';
const ui = { q: '', type: 'alle' as Platform | 'alle', status: 'alle' as ConceptStatus | 'alle', sort: 'updated' as SortKey };

export function conceptCard(c: Concept) {
  const p = conceptProgress(c);
  const est = conceptEstimate(c);
  return h('div', { class: 'card click', onclick: () => go('#/c/' + c.id) },
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('div', { class: 'concept-icon', style: 'background:' + c.color }, icon(c.icon)),
      h('div', { class: 'grow' },
        h('h3', { style: 'margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, c.name || 'Ohne Namen'),
        h('div', { class: 'muted' }, 'Zuletzt bearbeitet ' + fmtDate(c.updatedAt)))),
    h('div', { class: 'row', style: 'margin:10px 0' },
      h('span', { class: 'badge accent' }, PLATFORM_LABEL[c.type]),
      h('span', { class: 'badge' }, STATUS_LABEL[c.status]),
      h('span', { class: 'badge ' + c.priority }, 'Priorität ' + PRIORITY_LABEL[c.priority]),
      h('span', { class: 'badge', title: 'Geschätzte Größe (Orientierung)' }, 'Größe ' + est.size)),
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('div', { class: 'bar grow' }, h('div', { style: `width:${p * 100}%` })),
      h('span', { class: 'muted', style: 'min-width:44px;text-align:right' }, pct(p))));
}

export function conceptsView(): HTMLElement {
  const list = h('div');
  const renderList = () => {
    const q = ui.q.trim().toLowerCase();
    const items = state.data.concepts
      .filter((c) => (ui.type === 'alle' || c.type === ui.type) && (ui.status === 'alle' || c.status === ui.status))
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .sort((a, b) =>
        ui.sort === 'prio' ? PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.updatedAt - a.updatedAt
        : ui.sort === 'progress' ? conceptProgress(b) - conceptProgress(a)
        : b.updatedAt - a.updatedAt);
    list.replaceChildren(...(items.length ? items.map(conceptCard) : [
      h('div', { class: 'empty' }, icon('kristall', 56),
        h('div', null, state.data.concepts.length ? 'Keine Konzepte passen zur Suche.' : 'Noch keine Konzepte. Lege dein erstes Spielkonzept an!')),
    ]));
  };
  const chips = <T extends string>(cur: T, opts: Record<T, string>, set: (v: T) => void) => {
    const box = h('div', { class: 'chips' });
    const draw = () => box.replaceChildren(...Object.entries(opts).map(([k, l]) =>
      h('button', { class: 'chip' + (k === cur ? ' on' : ''), onclick: () => { cur = k as T; set(cur); draw(); renderList(); } }, l as string)));
    draw();
    return box;
  };
  renderList();
  return h('section', { class: 'page' },
    h('h1', null, 'Konzepte'),
    h('button', {
      class: 'btn primary big', onclick: () => {
        const c = newConcept();
        state.data.concepts.push(c); save();
        go('#/c/' + c.id + '/uebersicht?neu=1');
      },
    }, icon('plus'), 'Neues Konzept'),
    syncButton(),
    h('div', { class: 'stack', style: 'margin-bottom:14px' },
      h('input', { type: 'search', placeholder: 'Suchen …', value: ui.q, oninput: (e: Event) => { ui.q = (e.target as HTMLInputElement).value; renderList(); } }),
      chips(ui.type, { alle: 'Alle Typen', ...PLATFORM_LABEL } as Record<string, string>, (v) => (ui.type = v as any)),
      chips(ui.status, { alle: 'Alle Status', ...STATUS_LABEL } as Record<string, string>, (v) => (ui.status = v as any)),
      h('div', { class: 'row' }, h('span', { class: 'muted' }, 'Sortieren:'),
        select(ui.sort, { updated: 'Zuletzt bearbeitet', prio: 'Priorität', progress: 'Fortschritt' }, (v) => { ui.sort = v; renderList(); }))),
    list);
}
