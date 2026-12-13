import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { exportJson, importJson, importLibrary, loadData, loadLibrary, saveLibrary } from '../src/db';
import { defaultAssembly, emptyLibrary, fillVars, findVars, HISTORY_MAX, migrateLibrary, newBlock, pushHistory, restoreVersion, seedLibrary } from '../src/library';
import { emptyData, newChecklist, newConcept, newItem, newStep } from '../src/model';
import { assemble, assemblyStats } from '../src/assemble';
import { countWords, stepEstimate } from '../src/estimate';

describe('Variablen', () => {
  it('ersetzt mehrfach, nicht verschachtelt, fehlende bleiben mit Hinweis', () => {
    const r = fillVars('{{a}} und {{ a }} – {{b}} / {{fehlt}} {{fehlt}}', { a: 'X', b: '{{a}}' });
    expect(r.text).toBe('X und X – {{a}} / {{fehlt}} {{fehlt}}');
    expect(r.missing).toEqual(['fehlt']);
    expect(findVars('{{Spielname}} {{paket_id}} {{spielname}}')).toEqual(['spielname', 'paket_id']);
  });
});

describe('Zusammenbau', () => {
  const setup = () => {
    const c = newConcept({ name: 'Nebelwerk', type: 'mobile', description: '<p>Ein <b>Puzzle</b>spiel.</p>' });
    const l = newChecklist();
    l.items.push({ ...newItem('Basis'), foundation: true }, newItem('Menü'), { ...newItem('Erledigt'), done: true, foundation: true });
    c.checklists.push(l);
    const st = newStep({ title: 'Start', goal: 'Läuft', prompt: 'Eigener {{paket_id}}' });
    c.steps.push(st);
    const lib = emptyLibrary();
    const b1 = newBlock({ text: 'EINS {{spielname}}' }), b2 = newBlock({ text: 'ZWEI {{etappe}}' });
    lib.blocks.push(b1, b2);
    lib.vars[c.id] = [{ name: 'paket_id', value: 'de.nebel' }];
    return { c, st, lib, b1, b2 };
  };
  it('Reihenfolge, Checklistenauswahl, Variablen', () => {
    const { c, st, lib, b1, b2 } = setup();
    const a = { ...defaultAssembly(), blocks: [b2.id, b1.id], items: 'grundlage' as const };
    const t = assemble(c, st, a, lib).text;
    expect(t.indexOf('ZWEI Etappe 1: Start')).toBeLessThan(t.indexOf('EINS Nebelwerk'));
    expect(t).toContain('Projekt: Nebelwerk (Handy)');
    expect(t).toContain('Ein Puzzlespiel.');
    expect(t).toContain('- Basis (Grundlage)');
    expect(t).not.toContain('Menü');
    expect(t).not.toContain('Erledigt');
    expect(t.trim().endsWith('Eigener de.nebel')).toBe(true);
    expect(assemble(c, st, { ...a, items: 'offen' }, lib).text).toContain('- Menü');
    expect(assemble(c, st, { ...a, items: 'keine', desc: 'keine' }, lib).text).not.toMatch(/Basis|Puzzle/);
    lib.vars[c.id] = [];
    expect(assemble(c, st, a, lib).missing).toEqual(['paket_id']);
  });
  it('Wortzahl und Schätzung wie bestehende Formel', () => {
    const text = 'Baue ein Mehrspieler-Menü mit Online-Rangliste.\n\n- Punkt eins\n- Punkt zwei';
    const s = assemblyStats(text, 'pc');
    expect(s.words).toBe(countWords(text));
    expect(s.est).toEqual(stepEstimate(newStep({ prompt: text }), 'pc'));
  });
});

describe('Verlauf, Migration, Speicher', () => {
  it('Verlauf höchstens 5 Fassungen, Wiederherstellen', () => {
    const lib = emptyLibrary();
    const st = { id: 's1', prompt: 'aktuell' };
    for (let i = 1; i <= 7; i++) pushHistory(lib, 's1', 'v' + i);
    expect(lib.history.s1.length).toBe(HISTORY_MAX);
    expect(lib.history.s1[0].text).toBe('v7');
    restoreVersion(lib, st, 0);
    expect(st.prompt).toBe('v7');
    expect(lib.history.s1[0].text).toBe('aktuell');
  });
  it('Migration lässt alte Daten unverändert und legt Beispielbausteine an', async () => {
    // alte Datenbank (Version 1, nur Konzepte)
    const old = { ...emptyData(), concepts: [newConcept({ name: 'Alt' })] };
    await new Promise<void>((res) => {
      const r = indexedDB.open('konzeptschmiede', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('daten');
      r.onsuccess = () => { const tx = r.result.transaction('daten', 'readwrite'); tx.objectStore('daten').put(old, 'haupt'); tx.oncomplete = () => { r.result.close(); res(); }; };
    });
    expect((await loadData()).concepts[0]).toEqual(old.concepts[0]);
    const lib = await loadLibrary();
    expect(lib.blocks.length).toBe(6);
    lib.blocks.splice(0, 6); await saveLibrary(lib);
    expect((await loadLibrary()).blocks.length).toBe(0); // gelöschte kommen nicht wieder
    expect(migrateLibrary({ blocks: [{ name: 'X' }], assemblies: { s: { desc: 'quatsch' } } }).assemblies.s.desc).toBe('auszug');
    expect(() => migrateLibrary({ version: 99 })).toThrow();
  });
  it('Export und Import umfassen Bausteine; alte Backups ohne Bausteine gehen weiter', () => {
    const d = emptyData(); d.concepts.push(newConcept());
    const lib = seedLibrary(); lib.vars[d.concepts[0].id] = [{ name: 'paket_id', value: 'x' }];
    lib.assemblies.s = { ...defaultAssembly(), blocks: [lib.blocks[0].id] }; pushHistory(lib, 's', 'alt');
    const json = exportJson(d, lib);
    expect(importLibrary(json)).toEqual(lib);
    expect(importJson(json).concepts).toEqual(d.concepts);
    expect(importLibrary(exportJson(d))).toBeNull();
  });
});
