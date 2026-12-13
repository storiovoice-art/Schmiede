import { h, icon, toast, confirmDialog, copyText } from '../ui';
import { findConcept, save, state } from '../store';
import { newStep } from '../model';
import { defaultAssembly, DescMode, findVars, ItemMode, pushHistory } from '../library';
import { assemble, assemblyStats } from '../assemble';
import { FIT_CLASS, FIT_LABEL, fit, rangeText } from '../estimate';
import { go, refresh } from '../main';
import { chipRow, upDown } from './parts';
import { historyBox } from './steps';

/** Bearbeitete Vorschau (gilt nur für diesen Zusammenbau) */
let draft: { stepId: string; text: string } | null = null;

export function assemblyView(cid: string, sid: string): HTMLElement {
  const c = findConcept(cid);
  const step = c?.steps.find((s) => s.id === sid);
  if (!c || !step) return h('section', { class: 'page' }, h('div', { class: 'empty' }, 'Etappe nicht gefunden.'));
  const lib = state.lib;
  const a = (lib.assemblies[sid] ??= defaultAssembly());
  a.blocks = a.blocks.filter((id) => lib.blocks.some((b) => b.id === id));
  const n = c.steps.indexOf(step) + 1;
  const change = () => { draft = null; save(); };
  const built = assemble(c, step, a, lib);
  const text = draft?.stepId === sid ? draft.text : built.text;

  // ---------- Vorschau + Kennzahlen ----------
  const stats = h('div');
  const drawStats = (t: string) => {
    const { words, est } = assemblyStats(t, c.type);
    const f = fit(est, state.data.settings.usedPct);
    const missing = findVars(t);
    stats.replaceChildren(h('div', { class: 'stack' },
      h('div', { class: 'row' },
        h('span', { class: 'badge' }, `${words} Wörter`),
        h('span', { class: 'badge accent' }, `Größe ${est.size}`),
        h('span', { class: 'badge' }, rangeText(est)),
        h('span', { class: 'badge ' + FIT_CLASS[f] }, FIT_LABEL[f])),
      h('div', { class: 'muted' }, 'Die Schätzung ist eine Orientierung.'),
      (est.size === 'XL' || f !== 'jetzt') && h('div', { class: 'warn-box' },
        est.size === 'XL' ? 'Dieser Prompt ist sehr groß (XL). ' : `Der Prompt braucht voraussichtlich mehr als die freien ${100 - state.data.settings.usedPct} %. `,
        'Vorschlag: Teile die Etappe in kleinere Etappen auf.'),
      missing.length > 0 && h('div', { class: 'warn-box' }, 'Fehlende Werte für: ' + missing.map((m) => `{{${m}}}`).join(', ') +
        '. Lege sie im Konzept unter „Übersicht“ → „Variablen“ an.'),
));
  };
  const preview = h('textarea', {
    class: 'prompt-box', value: text, style: 'min-height:45vh',
    oninput: (e: Event) => { const t = (e.target as HTMLTextAreaElement).value; draft = { stepId: sid, text: t }; drawStats(t); },
  });
  drawStats(text);
  const current = () => preview.value;

  // ---------- Bausteine-Auswahl ----------
  const free = lib.blocks.filter((b) => !a.blocks.includes(b.id));
  const addSel = h('select', {
    class: 'sel', style: 'width:100%',
    onchange: (e: Event) => { const id = (e.target as HTMLSelectElement).value; if (id) { a.blocks.push(id); change(); refresh(); } },
  }, h('option', { value: '' }, free.length ? '+ Baustein hinzufügen …' : 'Alle Bausteine sind ausgewählt'),
    free.map((b) => h('option', { value: b.id }, `${b.category}: ${b.name}`)));
  const toggle = (on: boolean, label: string, set: (v: boolean) => void) =>
    h('button', { class: 'chip' + (on ? ' on' : ''), onclick: () => { set(!on); change(); refresh(); } }, (on ? '✓ ' : '') + label);

  return h('section', { class: 'page' },
    h('div', { class: 'row', style: 'flex-wrap:nowrap;margin-bottom:10px' },
      h('button', { class: 'icon-btn', 'aria-label': 'Zurück', onclick: () => { draft = null; go(`#/c/${c.id}/ablauf?el=${sid}`); } }, icon('zurueck')),
      h('div', { class: 'grow' }, h('div', { class: 'muted' }, c.name), h('h2', { style: 'margin:0' }, `Zusammenbauen · Etappe ${n}`))),
    h('div', { class: 'card stack' },
      h('h3', null, 'Bestandteile'),
      toggle(a.intro, 'Einleitung (Name, Plattform, Etappe, Ziel)', (v) => (a.intro = v)),
      h('div', { class: 'muted' }, 'Beschreibung des Konzepts'),
      chipRow<DescMode>(a.desc, { keine: 'Keine', auszug: 'Auszug', ganz: 'Ganz' }, (v) => { a.desc = v; change(); }),
      h('div', { class: 'muted' }, 'Checklistenpunkte'),
      chipRow<ItemMode>(a.items, { offen: 'Alle offenen', grundlage: 'Nur Grundlage', keine: 'Keine' }, (v) => { a.items = v; change(); }),
      h('div', { class: 'muted' }, 'Bausteine (in dieser Reihenfolge)'),
      a.blocks.map((id, i) => {
        const b = lib.blocks.find((x) => x.id === id)!;
        return h('div', { class: 'row', style: 'flex-wrap:nowrap;border-top:1px solid var(--line);padding-top:4px' },
          h('div', { class: 'grow' }, h('div', { style: 'font-weight:600' }, b.name), h('div', { class: 'muted' }, b.category)),
          ...upDown(a.blocks, i, change),
          h('button', { class: 'icon-btn', 'aria-label': 'Entfernen', onclick: () => { a.blocks.splice(i, 1); change(); refresh(); } }, icon('muell')));
      }),
      addSel,
      toggle(a.own, 'Eigener Text der Etappe', (v) => (a.own = v))),
    h('div', { class: 'card stack' },
      h('div', { class: 'row between' }, h('h3', null, 'Vorschau'),
        draft?.stepId === sid && h('button', { class: 'btn small', onclick: () => { draft = null; refresh(); } }, 'Neu zusammenbauen')),
      h('div', { class: 'muted' }, 'Änderungen hier gelten nur für diesen Zusammenbau. Ändern der Bestandteile baut die Vorschau neu.'),
      preview, stats),
    h('div', { class: 'stack' },
      h('button', { class: 'btn primary', style: 'width:100%', onclick: () => copyText(current()) }, icon('kopie', 18), 'Kopieren'),
      h('button', {
        class: 'btn', style: 'width:100%', onclick: async () => {
          if (!(await confirmDialog('Als Etappen-Prompt speichern?', 'Der Prompt-Text der Etappe wird ersetzt. Die bisherige Fassung bleibt im Verlauf (höchstens 5).', 'Ersetzen'))) return;
          pushHistory(lib, sid, step.prompt);
          step.prompt = current(); a.own = false; draft = null;
          save(c); toast('Als Etappen-Prompt gespeichert'); refresh();
        },
      }, 'Als Etappen-Prompt speichern'),
      h('button', {
        class: 'btn', style: 'width:100%', onclick: () => {
          const s = newStep({ title: (step.title || `Etappe ${n}`) + ' (zusammengebaut)', goal: step.goal, prompt: current(),
            status: 'prompt', level: step.level, priority: step.priority, foundation: step.foundation });
          c.steps.splice(n, 0, s);
          lib.assemblies[s.id] = { ...a, blocks: [...a.blocks], own: false };
          draft = null; save(c); toast(`Als Etappe ${n + 1} gespeichert`);
          go(`#/c/${c.id}/ablauf?el=${s.id}`);
        },
      }, 'Als neue Etappe speichern'),
      historyBox(c, step)));
}
