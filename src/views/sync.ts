import starter from '../../konzepte.json';
import { previousSync } from '../db';
import { applySync, state } from '../store';
import { parseCatalog, preview } from '../sync';
import { confirmDialog, h, toast } from '../ui';

const source = 'https://raw.githubusercontent.com/storiovoice-art/Schmiede/HEAD/konzepte.json';
const autoKey = 'sync-auto';
const timeKey = 'sync-checked';
let busy = false;

function lastCheck() {
  const date = localStorage.getItem(timeKey);
  return date ? 'Letzter Abruf · ' + new Date(date).toLocaleString('de-DE') : 'Noch kein Abruf';
}

async function commit(next: typeof state.data) {
  const cover = h('div', { class: 'modal-back' }, h('div', { class: 'modal' }, 'Wird gespeichert …'));
  document.body.append(cover);
  try { await applySync(next); }
  finally { cover.remove(); }
}

function review(result: ReturnType<typeof preview>) {
  return new Promise<boolean>(resolve => {
    function close(answer: boolean) {
      dialog.remove();
      resolve(answer);
    }
    const dialog = h('div', { class: 'modal-back' },
      h('div', { class: 'modal stack', role: 'dialog', 'aria-label': 'Vorschau' },
        h('h3', null, 'Vorschau'),
        h('div', { class: 'stack', style: 'max-height:45vh;overflow:auto;overflow-wrap:anywhere' },
          result.changes.map(line => h('div', null, line)),
          result.conflicts.map(name => h('div', { class: 'muted' }, 'Lokale Änderungen bleiben · ' + name))),
        h('button', { class: 'btn primary', onclick: () => close(true) }, 'Übernehmen'),
        h('button', { class: 'btn', onclick: () => close(false) }, 'Abbrechen')));
    document.body.append(dialog);
  });
}

async function sync(automatic = false) {
  if (busy) return;
  busy = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const page = document.querySelector('.page');
  try {
    let catalog: ReturnType<typeof parseCatalog>;
    try {
      const response = await fetch(source + '?t=' + Date.now(), {
        cache: 'no-store', credentials: 'omit', signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      catalog = parseCatalog(await response.json());
      localStorage.setItem(timeKey, new Date().toISOString());
    } catch {
      if (automatic) return;
      if (state.data.syncBase || !page?.isConnected) {
        toast('Abruf fehlgeschlagen. Bitte später erneut versuchen.');
        return;
      }
      if (!await confirmDialog('GitHub nicht erreichbar',
        'Möchtest du die mitgelieferten Startkonzepte offline ansehen?', 'Vorschau')) return;
      catalog = parseCatalog(starter);
    }
    const stamp = document.getElementById('sync-time');
    if (stamp) stamp.textContent = lastCheck();
    if (!page?.isConnected || document.querySelector('.modal-back')) return;
    const result = preview(state.data, catalog);
    if (!result.changes.length) {
      if (result.conflicts.length) toast('Lokale Änderungen bleiben erhalten.');
      else if (!automatic) toast('Keine neuen Inhalte.');
      return;
    }
    if (!automatic || result.conflicts.length) {
      const snapshot = JSON.stringify(state.data);
      if (!await review(result)) return;
      if (!page.isConnected || snapshot !== JSON.stringify(state.data)) {
        toast('Daten geändert. Bitte erneut synchronisieren.');
        return;
      }
    }
    await commit(result.next);
    toast('Konzepte aktualisiert');
  } catch (error) {
    toast(error instanceof Error ? error.message : 'Speichern fehlgeschlagen.');
  } finally {
    clearTimeout(timer);
    busy = false;
  }
}

export function syncOnLaunch() {
  if (localStorage.getItem(autoKey) === '1') void sync(true);
}

export function syncButton() {
  const button = h('button', { class: 'btn', style: 'width:100%;margin-bottom:12px' }, 'Synchronisieren');
  button.onclick = async () => {
    button.disabled = true;
    button.textContent = 'Prüfe GitHub …';
    try { await sync(); }
    finally {
      button.disabled = false;
      button.textContent = 'Synchronisieren';
    }
  };
  return button;
}

async function restore() {
  if (busy) return;
  busy = true;
  try {
    const backup = await previousSync();
    if (!backup) return toast('Noch keine Sicherung vorhanden.');
    if (await confirmDialog('Konzepte wiederherstellen?',
      'Alle Konzepte werden auf den Stand vor dem letzten Abgleich zurückgesetzt. Spätere Änderungen werden ersetzt. Der automatische Abruf wird ausgeschaltet.', 'Wiederherstellen')) {
      localStorage.removeItem(autoKey);
      await commit({ ...backup, settings: state.data.settings });
      toast('Konzepte wiederhergestellt');
    }
  } catch { toast('Wiederherstellung fehlgeschlagen.'); }
  finally { busy = false; }
}

export function syncCard() {
  const toggle = h('input', { type: 'checkbox', style: 'width:22px;min-height:22px;flex-shrink:0', checked: localStorage.getItem(autoKey) === '1' });
  toggle.onchange = () => localStorage.setItem(autoKey, toggle.checked ? '1' : '0');
  return h('div', { class: 'card stack' },
    h('h3', null, 'Konzepte von GitHub'),
    h('div', { class: 'muted' }, 'Öffentliche Konzepte und Etappen abrufen. Deine eigenen Inhalte bleiben auf dem Gerät.'),
    h('div', { id: 'sync-time', class: 'muted' }, lastCheck()),
    syncButton(),
    h('label', { class: 'row' }, toggle, h('span', { class: 'grow' }, 'Beim Start automatisch übernehmen')),
    h('div', { class: 'muted' }, 'Vor jeder Übernahme wird der letzte Stand lokal gesichert. Bei Konflikten bleibt deine Fassung erhalten.'),
    h('button', { class: 'btn', onclick: restore }, 'Stand vor dem Abgleich wiederherstellen'));
}
