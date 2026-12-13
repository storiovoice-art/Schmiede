type Child = Node | string | number | null | undefined | false | Child[];

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props?: Record<string, any> | null, ...kids: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.setAttribute('style', v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value' || k === 'checked') (el as any)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, kids);
  return el;
}
function append(el: Node, kids: Child[]) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
  }
}

// Eigene, einfache Symbole (24x24)
const PATHS: Record<string, string> = {
  stern: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  blitz: 'M13 2L4 14h7l-1 8 9-12h-7z',
  schild: 'M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z',
  kristall: 'M12 2l7 7-7 13-7-13zM5 9h14',
  ziel: 'M12 3a9 9 0 110 18 9 9 0 010-18zm0 4a5 5 0 110 10 5 5 0 010-10zm0 3.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3z',
  flagge: 'M5 21V3h11l-2 4 2 4H7v10z',
  krone: 'M3 18l2-11 4.5 5L12 5l2.5 7L19 7l2 11z',
  welle: 'M2 14c3-4 5-4 7 0s4 4 6 0 4-4 7 0v5H2z',
  liste: 'M4 6h16M4 12h16M4 18h10',
  sonne: 'M12 7a5 5 0 110 10 5 5 0 010-10zM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  zahnrad: 'M12 8.5a3.5 3.5 0 110 7 3.5 3.5 0 010-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  plus: 'M12 5v14M5 12h14',
  zurueck: 'M15 5l-7 7 7 7',
  hoch: 'M6 15l6-6 6 6',
  runter: 'M6 9l6 6 6-6',
  muell: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  kopie: 'M8 8h12v12H8zM4 16V4h12',
  mehr: 'M12 5v.01M12 12v.01M12 19v.01',
  baustein: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  haken: 'M5 12l5 5 9-10',
  suche: 'M10.5 4a6.5 6.5 0 110 13 6.5 6.5 0 010-13zM15.5 15.5L21 21',
};
const FILLED = new Set(['stern', 'blitz', 'schild', 'flagge', 'krone', 'welle', 'kristall', 'ziel']);

export function icon(name: string, size = 22): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('class', 'ico');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', PATHS[name] ?? PATHS.stern);
  if (FILLED.has(name)) { p.setAttribute('fill', 'currentColor'); p.setAttribute('fill-rule', 'evenodd'); }
  else {
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  }
  svg.appendChild(p);
  return svg;
}

// ---------- Hinweis mit "Rückgängig" ----------
let toastEl: HTMLElement | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string, undo?: () => void) {
  toastEl?.remove();
  clearTimeout(toastTimer);
  toastEl = h('div', { class: 'toast' }, h('span', null, msg),
    undo && h('button', { class: 'toast-btn', onclick: () => { undo(); toastEl?.remove(); } }, 'Rückgängig'));
  document.body.appendChild(toastEl);
  const el = toastEl;
  toastTimer = setTimeout(() => el.remove(), undo ? 5000 : 2200);
}

// ---------- Dialog ----------
export function confirmDialog(title: string, text: string, okLabel = 'Löschen'): Promise<boolean> {
  return new Promise((resolve) => {
    const close = (v: boolean) => { back.remove(); resolve(v); };
    const back = h('div', { class: 'modal-back', onclick: (e: Event) => e.target === back && close(false) },
      h('div', { class: 'modal' },
        h('h3', null, title), h('p', null, text),
        h('div', { class: 'row end' },
          h('button', { class: 'btn ghost', onclick: () => close(false) }, 'Abbrechen'),
          h('button', { class: 'btn danger', onclick: () => close(true) }, okLabel))));
    document.body.appendChild(back);
  });
}

// ---------- Kopieren ----------
export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' });
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  toast('Kopiert');
}

// ---------- Wischgesten ----------
/** Nach rechts wischen = onRight, nach links = onLeft */
export function swipeable(el: HTMLElement, onRight?: () => void, onLeft?: () => void) {
  let x0 = 0, y0 = 0, dx = 0, active = false, locked = false;
  el.classList.add('swipe');
  el.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('input,textarea,button,select,[contenteditable]')) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; active = true; locked = false;
  });
  el.addEventListener('pointermove', (e) => {
    if (!active) return;
    dx = e.clientX - x0;
    const dy = e.clientY - y0;
    if (!locked) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { active = false; return; }
      if (Math.abs(dx) > 12) { locked = true; el.setPointerCapture(e.pointerId); }
      else return;
    }
    if ((dx > 0 && !onRight) || (dx < 0 && !onLeft)) dx = 0;
    el.style.transform = `translateX(${dx}px)`;
    el.dataset.dir = dx > 0 ? 'r' : 'l';
  });
  const end = () => {
    if (!active) return;
    active = false;
    const w = el.offsetWidth * 0.33;
    el.style.transition = 'transform .2s ease';
    el.style.transform = '';
    setTimeout(() => (el.style.transition = ''), 220);
    if (locked && dx > w) onRight?.();
    else if (locked && dx < -w) onLeft?.();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

export function select<T extends string>(value: T, options: Record<T, string>, onChange: (v: T) => void, cls = '') {
  return h('select', { class: 'sel ' + cls, onchange: (e: Event) => onChange((e.target as HTMLSelectElement).value as T) },
    Object.entries(options).map(([k, l]) => h('option', { value: k, selected: k === value }, l as string)));
}

export function fmtDate(t: number) {
  return new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
}
