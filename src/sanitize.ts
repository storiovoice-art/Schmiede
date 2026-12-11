const KEEP = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'H2', 'H3', 'P', 'DIV', 'BR', 'UL', 'OL', 'LI', 'FONT', 'SPAN']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'IMG', 'VIDEO', 'AUDIO', 'TABLE', 'SVG', 'CANVAS', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'FORM', 'LINK', 'META']);
const COLOR = /^(rgba?\([\d\s.,]+\)|#[0-9a-f]{3,8})$/i;

function clean(parent: Node) {
  for (const n of Array.from(parent.childNodes)) {
    if (n.nodeType === 3) continue;
    if (n.nodeType !== 1) { n.remove(); continue; }
    const el = n as HTMLElement;
    if (DROP.has(el.tagName)) { el.remove(); continue; }
    clean(el);
    if (!KEEP.has(el.tagName)) { el.replaceWith(...Array.from(el.childNodes)); continue; }
    const size = el.getAttribute('size');
    const bg = el.style?.backgroundColor?.trim() ?? '';
    for (const a of Array.from(el.attributes)) el.removeAttribute(a.name);
    if (el.tagName === 'FONT') {
      if (size && ['2', '3', '5'].includes(size)) el.setAttribute('size', size);
      else { el.replaceWith(...Array.from(el.childNodes)); continue; }
    }
    if (el.tagName === 'SPAN') {
      if (COLOR.test(bg) && !/,\s*0\)$/.test(bg)) el.setAttribute('style', 'background-color:' + bg);
      else el.replaceWith(...Array.from(el.childNodes));
    }
  }
}

/** Bereinigt das HTML der Beschreibung auf die erlaubten Formatierungen */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
  clean(doc.body);
  return doc.body.innerHTML;
}

export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
  doc.querySelectorAll('li').forEach((li) => li.prepend(li.parentElement?.tagName === 'OL' ? '• ' : '- '));
  doc.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
  doc.querySelectorAll('p,div,h2,h3,li').forEach((b) => b.append('\n'));
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}
