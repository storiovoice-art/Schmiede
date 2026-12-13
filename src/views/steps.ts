import { h, icon, toast, copyText, swipeable } from '../ui';
import { save, state } from '../store';
import { Concept, Level, LEVEL_LABEL, newStep, Priority, PRIORITY_LABEL, Step, StepStatus, STEP_STATUS_LABEL } from '../model';
import { FIT_CLASS, FIT_LABEL, fit, rangeText, rawStep, stepEstimate } from '../estimate';
import { go, refresh } from '../main';
import { restoreVersion } from '../library';
import { fmtDate } from '../ui';
import { chipRow, expanded, foundationToggle, removeWithUndo, textArea, textInput, upDown } from './parts';

export function stepsTab(c: Concept): HTMLElement {
  const s = () => save(c);
  const done = c.steps.filter((x) => x.status === 'umgesetzt').length;
  const free = 100 - state.data.settings.usedPct;
  return h('div', null,
    h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('h3', null, 'Ablauf'), h('strong', null, `${done}/${c.steps.length} umgesetzt`)),
      h('div', { class: 'muted' }, `Freie Kapazität: ${free} % · Größen sind eine Orientierung, keine genaue Vorhersage.`)),
    c.steps.length ? c.steps.map((st, i) => stepCard(c, st, i)) :
      h('div', { class: 'empty' }, icon('flagge', 56), h('div', null, 'Noch keine Etappen. Plane deinen Prompt-Ablauf Schritt für Schritt.')),
    h('button', {
      class: 'btn primary big', onclick: () => { const st = newStep(); c.steps.push(st); expanded.add(st.id); s(); refresh(); },
    }, icon('plus'), 'Neue Etappe'));
}

function stepCard(c: Concept, st: Step, i: number) {
  const s = () => save(c);
  const est = stepEstimate(st, c.type);
  const f = fit(est, state.data.settings.usedPct);
  const open = expanded.has(st.id);
  const isDone = st.status === 'umgesetzt';
  const toggleOpen = () => { open ? expanded.delete(st.id) : expanded.add(st.id); refresh(); };
  const card = h('div', { class: 'card', id: 'el-' + st.id },
    h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('div', { class: 'grow', style: 'cursor:pointer', onclick: toggleOpen },
        h('div', { class: 'muted' }, `Etappe ${i + 1}`),
        h('h3', { class: isDone ? 'done-text' : '', style: 'margin:0' }, st.title || 'Ohne Titel')),
      h('button', { class: 'icon-btn', 'aria-label': 'Zusammenbauen', title: 'Zusammenbauen', onclick: () => go(`#/zb/${c.id}/${st.id}`) }, icon('baustein')),
      ...upDown(c.steps, i, s)),
    h('div', { class: 'row', style: 'gap:6px;margin-top:8px', onclick: toggleOpen },
      st.foundation && h('span', { class: 'badge found' }, 'Grundlage'),
      h('span', { class: 'badge accent' }, STEP_STATUS_LABEL[st.status]),
      h('span', { class: 'badge ' + st.priority }, PRIORITY_LABEL[st.priority]),
      h('span', { class: 'badge' }, `${est.size} · ${rangeText(est)}`),
      !isDone && h('span', { class: 'badge ' + FIT_CLASS[f] }, FIT_LABEL[f]),
      isDone && st.actualPct != null && h('span', { class: 'badge' }, `Tatsächlich ${st.actualPct} %`)),
    open && h('div', { class: 'stack', style: 'margin-top:12px' },
      h('label', { class: 'field' }, 'Titel', textInput(st.title, 'Titel der Etappe', (v) => { st.title = v; s(); })),
      h('label', { class: 'field' }, 'Ziel', textInput(st.goal, 'Was soll danach funktionieren?', (v) => { st.goal = v; s(); })),
      h('label', { class: 'field' }, 'Prompt-Text', textArea(st.prompt, 'Der Prompt für diese Etappe …', (v) => { st.prompt = v; s(); }, 'prompt-box')),
      h('div', { class: 'row' },
        h('button', { class: 'btn small primary', onclick: () => go(`#/zb/${c.id}/${st.id}`) }, icon('baustein', 16), 'Zusammenbauen'),
        h('button', { class: 'btn small', onclick: () => copyText(st.prompt) }, icon('kopie', 16), 'Prompt kopieren'),
        h('button', { class: 'btn small', onclick: () => refresh() }, 'Schätzung aktualisieren')),
      historyBox(c, st),
      h('div', { class: 'muted' }, 'Status'),
      chipRow<StepStatus>(st.status, STEP_STATUS_LABEL, (v) => { st.status = v; s(); }),
      isDone && h('label', { class: 'field' }, 'Tatsächlich verbraucht (% einer Session) – verbessert künftige Schätzungen',
        h('input', {
          type: 'number', min: '0', max: '100', inputmode: 'numeric', value: st.actualPct ?? '', placeholder: 'z. B. 20',
          onchange: (e: Event) => {
            const v = parseFloat((e.target as HTMLInputElement).value);
            if (isFinite(v) && v >= 0) { st.actualPct = Math.min(100, v); st.rawMid = rawStep(st, c.type); st.actualAt = Date.now(); }
            else { st.actualPct = st.rawMid = st.actualAt = null; }
            s(); refresh();
          },
        })),
      h('div', { class: 'muted' }, 'Empfohlene Stufe'),
      chipRow<Level>(st.level, LEVEL_LABEL, (v) => { st.level = v; s(); }),
      h('div', { class: 'muted' }, 'Priorität'),
      chipRow<Priority>(st.priority, PRIORITY_LABEL, (v) => { st.priority = v; s(); }),
      foundationToggle(st.foundation, (v) => { st.foundation = v; s(); }),
      h('label', { class: 'field' }, 'Notiz', textArea(st.note, 'Notizen …', (v) => { st.note = v; s(); })),
      h('div', { class: 'row end' },
        h('button', { class: 'btn small', onclick: toggleOpen }, 'Zuklappen'),
        h('button', { class: 'btn small danger', onclick: () => removeWithUndo(c.steps, st, 'Etappe gelöscht', s, toast) }, 'Löschen'))));
  swipeable(card, () => { st.status = isDone ? 'gesendet' : 'umgesetzt'; s(); refresh(); },
    () => removeWithUndo(c.steps, st, 'Etappe gelöscht', s, toast));
  return card;
}

/** Frühere Prompt-Fassungen einer Etappe (höchstens 5) */
export function historyBox(c: Concept, st: Step) {
  const list = state.lib.history[st.id] ?? [];
  if (!list.length) return null;
  return h('details', null, h('summary', null, `Frühere Fassungen (${list.length})`),
    list.map((v, i) => h('div', { class: 'card', style: 'box-shadow:none' },
      h('div', { class: 'row between' }, h('span', { class: 'muted' }, fmtDate(v.at)),
        h('button', { class: 'btn small', onclick: () => { restoreVersion(state.lib, st, i); save(c); toast('Fassung wiederhergestellt'); refresh(); } }, 'Wiederherstellen')),
      h('div', { class: 'prompt-box muted-box', style: 'margin-top:6px;max-height:140px;overflow:auto' }, v.text))));
}
