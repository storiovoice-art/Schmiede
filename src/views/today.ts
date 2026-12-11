import { h } from '../ui';

export function todayView(): HTMLElement {
  return h('section', { class: 'page' }, h('div', { class: 'empty' }, 'Kommt bald'));
}
