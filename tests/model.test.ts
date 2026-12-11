import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { loadData, saveData, exportJson, importJson } from '../src/db';
import { emptyData, migrate, newConcept, newChecklist, newItem, DATA_VERSION } from '../src/model';

describe('Speicher', () => {
  it('speichert und lädt', async () => {
    const d = emptyData();
    const c = newConcept({ name: 'Testspiel' });
    const l = newChecklist('Basis'); l.items.push(newItem('Punkt'));
    c.checklists.push(l); d.concepts.push(c);
    await saveData(d);
    const back = await loadData();
    expect(back.concepts[0].name).toBe('Testspiel');
    expect(back.concepts[0].checklists[0].items[0].text).toBe('Punkt');
  });
  it('Export und Import ergeben dieselben Daten', () => {
    const d = emptyData(); d.concepts.push(newConcept({ name: 'X', type: 'mobile' }));
    d.settings.usedPct = 42;
    const back = importJson(exportJson(d));
    expect(back.concepts[0]).toEqual(d.concepts[0]);
    expect(back.settings.usedPct).toBe(42);
  });
  it('migriert alte Daten und lehnt Unsinn ab', () => {
    const m = migrate({ concepts: [{ name: 'Alt', status: 'quatsch' }] });
    expect(m.version).toBe(DATA_VERSION);
    expect(m.concepts[0].status).toBe('idee');
    expect(m.concepts[0].steps).toEqual([]);
    expect(() => importJson('kein json')).toThrow();
    expect(() => migrate({ version: 99, concepts: [] })).toThrow();
  });
});
