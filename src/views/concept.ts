import { h } from '../ui';

export function conceptView(_id: string, _tab: string, _p: URLSearchParams): HTMLElement {
  return h('section', { class: 'page' }, h('div', { class: 'empty' }, 'Kommt bald'));
}
