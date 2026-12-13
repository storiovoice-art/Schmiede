import { syncOnLaunch } from './views/sync';
import './style.css';
import { h, icon } from './ui';
import { initStore, onReplace, state } from './store';
import { calibrationFactor, setFactor } from './estimate';
import { conceptsView } from './views/concepts';
import { conceptView } from './views/concept';
import { todayView } from './views/today';
import { settingsView } from './views/settings';
import { blocksView } from './views/blocks';
import { assemblyView } from './views/assembly';

const app = document.getElementById('app')!;
const main = h('main', { class: 'main' });
const nav = h('nav', { class: 'bottom-nav' });
app.append(main, nav);

const TABS = [
  { hash: '#/', label: 'Konzepte', icon: 'liste' },
  { hash: '#/heute', label: 'Heute', icon: 'sonne' },
  { hash: '#/bausteine', label: 'Bausteine', icon: 'baustein' },
  { hash: '#/einstellungen', label: 'Einstellungen', icon: 'zahnrad' },
];

export function go(hash: string) { location.hash = hash; }

/** Aktuelle Ansicht neu aufbauen (Scrollposition bleibt) */
export function refresh() {
  const y = main.scrollTop;
  render(false);
  main.scrollTop = y;
}

function render(animate = true) {
  document.documentElement.dataset.theme = state.data.settings.theme;
  setFactor(calibrationFactor(state.data.concepts).factor);
  const [path, query] = (location.hash || '#/').split('?');
  const parts = path.replace(/^#\/?/, '').split('/').filter(Boolean);
  const params = new URLSearchParams(query ?? '');
  let view: HTMLElement;
  let active = '#/';
  if (parts[0] === 'c' && parts[1]) view = conceptView(parts[1], parts[2] ?? 'uebersicht', params);
  else if (parts[0] === 'heute') { view = todayView(); active = '#/heute'; }
  else if (parts[0] === 'bausteine') { view = blocksView(); active = '#/bausteine'; }
  else if (parts[0] === 'zb' && parts[1] && parts[2]) view = assemblyView(parts[1], parts[2]);
  else if (parts[0] === 'einstellungen') { view = settingsView(); active = '#/einstellungen'; }
  else view = conceptsView();
  if (animate) view.classList.add('fade-in');
  main.replaceChildren(view);
  nav.replaceChildren(...TABS.map((t) =>
    h('a', { href: t.hash, class: 'nav-item' + (t.hash === active ? ' active' : '') }, icon(t.icon), h('span', null, t.label))));
}

window.addEventListener('hashchange', () => { render(); main.scrollTop = 0; });
onReplace(() => render());

initStore().then(() => { render(); syncOnLaunch(); });
