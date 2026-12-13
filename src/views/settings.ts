import { syncCard } from './sync';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { h, icon, toast, confirmDialog } from '../ui';
import { replaceData, save, state } from '../store';
import { exportJson, importJson, importLibrary } from '../db';
import { calibrationFactor } from '../estimate';
import { refresh } from '../main';
import { capacityCard } from './today';
import { chipRow } from './parts';

async function exportBackup() {
  const json = exportJson(state.data, state.lib);
  const name = `konzeptschmiede-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (!Capacitor.isNativePlatform()) {
    const a = h('a', { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: name });
    a.click();
    return;
  }
  let savedDocs = false;
  try {
    await Filesystem.writeFile({ path: 'Konzeptschmiede/' + name, data: json, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
    savedDocs = true;
  } catch { /* ältere Android-Versionen ohne Berechtigung */ }
  try {
    const r = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    if (savedDocs) toast('Gespeichert unter Dokumente/Konzeptschmiede');
    await Share.share({ title: 'Konzeptschmiede-Backup', files: [r.uri] });
  } catch (e) {
    if (!savedDocs) toast('Export fehlgeschlagen: ' + (e as Error).message);
  }
}

function importBackup() {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = importJson(text);
      const lib = importLibrary(text);
      const what = `${data.concepts.length} Konzepte` + (lib ? ` und ${lib.blocks.length} Bausteine` : '');
      if (!(await confirmDialog('Backup importieren?', `${what} laden. Die aktuellen Daten werden ersetzt.`, 'Ersetzen'))) return;
      replaceData(data, lib);
      toast('Backup importiert');
    } catch (e) { toast((e as Error).message); }
  });
  input.click();
}

export function settingsView(): HTMLElement {
  const st = state.data.settings;
  const cal = calibrationFactor(state.data.concepts);
  return h('section', { class: 'page' },
    h('h1', null, 'Einstellungen'),
    syncCard(),
    h('div', { class: 'card stack' },
      h('h3', null, 'Darstellung'),
      chipRow(st.theme, { dark: 'Dunkel', light: 'Hell' }, (v) => { st.theme = v; save(); })),
    capacityCard(),
    h('div', { class: 'card stack' },
      h('h3', null, 'Größenschätzung'),
      h('div', { class: 'muted' },
        'Die Schätzung ist nur eine Orientierung. Sie nutzt Länge und Abschnitte des Prompts, Checklistenpunkte, ',
        'aufwendige Funktionen (z. B. Mehrspieler, 3D, Editor) und die Plattform.'),
      h('div', null, `Persönlicher Korrekturfaktor: ${cal.factor.toFixed(2).replace('.', ',')}× `,
        h('span', { class: 'muted' }, cal.n ? `(aus ${cal.n} Rückmeldungen)` : '(noch keine Rückmeldungen)')),
      h('div', { class: 'muted' }, 'Trage bei umgesetzten Etappen „Tatsächlich verbraucht“ ein, um die Schätzung anzupassen.'),
      cal.n > 0 && h('button', {
        class: 'btn', onclick: async () => {
          if (!(await confirmDialog('Kalibrierung zurücksetzen?', 'Alle eingetragenen tatsächlichen Verbräuche werden entfernt.', 'Zurücksetzen'))) return;
          state.data.concepts.forEach((c) => c.steps.forEach((s) => (s.actualPct = s.rawMid = s.actualAt = null)));
          save(); refresh();
        },
      }, 'Kalibrierung zurücksetzen')),
    h('div', { class: 'card stack' },
      h('h3', null, 'Daten'),
      h('div', { class: 'muted' }, 'Alles bleibt lokal auf diesem Gerät. Sichere regelmäßig ein Backup.'),
      h('button', { class: 'btn primary', style: 'width:100%', onclick: exportBackup }, icon('kopie', 18), 'Backup exportieren'),
      h('button', { class: 'btn', style: 'width:100%', onclick: importBackup }, 'Backup importieren')),
    h('p', { class: 'muted', style: 'text-align:center' }, 'Konzeptschmiede · offline · ohne Konto'));
}
