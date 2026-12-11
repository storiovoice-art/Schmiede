import { h } from '../ui';
import { save } from '../store';
import { Concept } from '../model';
import { sanitizeHtml } from '../sanitize';

const HL = ['rgba(255, 214, 0, 0.4)', 'rgba(63, 182, 168, 0.4)', 'rgba(229, 87, 122, 0.4)'];

export function descriptionTab(c: Concept): HTMLElement {
  const ed = h('div', {
    class: 'editor', contenteditable: 'true', spellcheck: 'true',
    'data-ph': 'Beschreibe dein Spielkonzept: Idee, Spielablauf, Stil, Zielgruppe …',
    html: sanitizeHtml(c.description),
  });
  let last: Range | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const store = () => {
    clearTimeout(timer);
    const html = ed.textContent?.trim() || ed.querySelector('li') ? sanitizeHtml(ed.innerHTML) : '';
    if (html !== c.description) { c.description = html; save(c); }
  };
  ed.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(store, 500); });
  ed.addEventListener('blur', store);
  const onSel = () => {
    const s = document.getSelection();
    if (s && s.rangeCount && ed.contains(s.anchorNode)) last = s.getRangeAt(0).cloneRange();
  };
  document.addEventListener('selectionchange', onSel);
  // Aufräumen, sobald der Editor aus dem DOM verschwindet
  const mo = new MutationObserver(() => { if (!ed.isConnected) { store(); document.removeEventListener('selectionchange', onSel); mo.disconnect(); } });
  setTimeout(() => mo.observe(document.body, { childList: true, subtree: true }));

  // Eingefügter Text wird zu Klartext; Ziehen/Ablegen gesperrt
  ed.addEventListener('paste', (e) => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? '');
  });
  ed.addEventListener('drop', (e) => e.preventDefault());

  const exec = (cmd: string, val?: string) => {
    ed.focus();
    if (last) { const s = document.getSelection()!; s.removeAllRanges(); s.addRange(last); }
    document.execCommand('styleWithCSS', false, 'false');
    if (cmd === 'hiliteColor') document.execCommand('styleWithCSS', false, 'true');
    if (cmd === 'formatBlock') {
      const cur = document.queryCommandValue('formatBlock').toLowerCase();
      document.execCommand('formatBlock', false, cur === val ? 'p' : val);
    } else document.execCommand(cmd, false, val);
    document.execCommand('styleWithCSS', false, 'false');
    onSel(); store();
  };
  const tb = (label: string | Node, title: string, cmd: string, val?: string, style = '') =>
    h('button', {
      class: 'tb', title, 'aria-label': title, style,
      onpointerdown: (e: Event) => e.preventDefault(), onmousedown: (e: Event) => e.preventDefault(),
      onclick: () => exec(cmd, val),
    }, label);
  const sep = () => h('span', { class: 'tb-sep' });

  return h('div', null,
    h('div', { class: 'toolbar' },
      tb('F', 'Fett', 'bold'), tb('K', 'Kursiv', 'italic', undefined, 'font-style:italic'),
      sep(),
      tb('Ü1', 'Überschrift groß', 'formatBlock', 'h2'), tb('Ü2', 'Überschrift mittel', 'formatBlock', 'h3'),
      sep(),
      tb('A', 'Text klein', 'fontSize', '2', 'font-size:12px'), tb('A', 'Text normal', 'fontSize', '3'),
      tb('A', 'Text groß', 'fontSize', '5', 'font-size:20px'),
      sep(),
      ...HL.map((col, i) => tb(h('span', { style: `display:inline-block;width:18px;height:18px;border-radius:5px;background:${col}` }),
        'Markieren ' + (i + 1), 'hiliteColor', col)),
      tb('⌀', 'Markierung entfernen', 'hiliteColor', 'transparent'),
      sep(),
      tb('•', 'Aufzählung', 'insertUnorderedList'), tb('1.', 'Nummerierung', 'insertOrderedList'),
      sep(),
      tb('↶', 'Rückgängig', 'undo'), tb('↷', 'Wiederholen', 'redo')),
    ed,
    h('p', { class: 'muted' }, 'Wird automatisch gespeichert.'));
}
