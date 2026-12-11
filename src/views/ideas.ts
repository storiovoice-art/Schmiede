import { h, icon, toast, copyText, swipeable } from '../ui';
import { save } from '../store';
import { Concept, newIdea, newStep } from '../model';
import { refresh } from '../main';
import { removeWithUndo, textArea, textInput } from './parts';

export function ideasTab(c: Concept): HTMLElement {
  const s = () => save(c);
  return h('div', null,
    h('button', {
      class: 'btn primary big', onclick: () => {
        const i = newIdea(); c.ideas.unshift(i); s(); refresh();
        setTimeout(() => (document.querySelector(`#el-${i.id} input`) as HTMLInputElement | null)?.focus(), 30);
      },
    }, icon('plus'), 'Neue Prompt-Idee'),
    c.ideas.length ? c.ideas.map((idea) => {
      const card = h('div', { class: 'card stack', id: 'el-' + idea.id },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' },
          textInput(idea.title, 'Titel', (v) => { idea.title = v; s(); }, 'bare grow'),
          h('button', { class: 'icon-btn', 'aria-label': 'Löschen', onclick: () => removeWithUndo(c.ideas, idea, 'Idee gelöscht', s, toast) }, icon('muell'))),
        textArea(idea.text, 'Prompt-Text …', (v) => { idea.text = v; s(); }),
        h('div', { class: 'row', style: 'flex-wrap:nowrap' },
          textInput(idea.tag, 'Tag', (v) => { idea.tag = v; s(); }, 'grow'),
          h('button', { class: 'btn small', onclick: () => copyText(idea.text) }, icon('kopie', 16), 'Kopieren'),
          h('button', {
            class: 'btn small primary', onclick: () => {
              c.steps.push(newStep({ title: idea.title, prompt: idea.text, status: idea.text.trim() ? 'prompt' : 'geplant' }));
              s(); toast(`Als Etappe ${c.steps.length} übernommen`);
            },
          }, '→ Ablauf')));
      swipeable(card, undefined, () => removeWithUndo(c.ideas, idea, 'Idee gelöscht', s, toast));
      return card;
    }) : h('div', { class: 'empty' }, icon('blitz', 56), h('div', null, 'Sammle hier lose Prompt-Ideen.')));
}
