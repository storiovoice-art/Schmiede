import { describe, it, expect } from 'vitest';
import { newChecklist, newConcept, newItem, newStep } from '../src/model';
import { conceptProgress, listProgress, nextSuggestion, todayEntries } from '../src/logic';
import { calibrationFactor, fit, keywordWeight, makeEstimate, rawStep, stepEstimate } from '../src/estimate';

describe('Fortschritt', () => {
  it('pro Liste und Konzept', () => {
    const c = newConcept();
    const l = newChecklist();
    l.items.push({ ...newItem('a'), done: true }, newItem('b'), newItem('c'), { ...newItem('d'), done: true });
    c.checklists.push(l);
    expect(listProgress(l)).toBe(0.5);
    expect(listProgress(newChecklist())).toBeNull();
    expect(conceptProgress(c)).toBe(0.5);
    c.steps.push(newStep({ status: 'umgesetzt' }), newStep());
    c.steps.push(newStep({ status: 'umgesetzt' }), newStep({ status: 'umgesetzt' }));
    expect(conceptProgress(c)).toBeCloseTo((0.5 + 0.75) / 2);
    expect(conceptProgress(newConcept())).toBe(0);
  });
});

describe('Heute', () => {
  it('sortiert Grundlage, dann Priorität, dann Größe', () => {
    const c = newConcept();
    const big = newStep({ title: 'groß', priority: 'hoch', prompt: 'Mehrspieler online 3D Editor ' + 'wort '.repeat(300) });
    const small = newStep({ title: 'klein', priority: 'hoch', prompt: 'kurz' });
    const low = newStep({ title: 'niedrig', priority: 'niedrig' });
    const done = newStep({ title: 'fertig', status: 'umgesetzt' });
    c.steps.push(big, low, small, done);
    const l = newChecklist();
    l.items.push({ ...newItem('basis'), foundation: true, priority: 'niedrig' }, { ...newItem('erledigt'), done: true });
    c.checklists.push(l);
    const e = todayEntries([c], 1);
    expect(e.map((x) => x.title)).toEqual(['basis', 'klein', 'groß', 'niedrig']);
    // Vorschlag: erster passender Eintrag
    const onlySteps = e.filter((x) => x.kind === 'step');
    expect(nextSuggestion(onlySteps, 85)?.title).toBe('klein');
    expect(nextSuggestion([onlySteps[1]], 85)).toBeUndefined();
  });
});

describe('Größenschätzung', () => {
  it('reagiert auf Länge, Schlüsselwörter und Plattform', () => {
    const s = newStep({ prompt: 'Ein kleines Menü.' });
    const s2 = newStep({ prompt: 'Mehrspieler mit Online-Turnieren und 3D-Karten.\n\n' + 'Text '.repeat(200) });
    expect(keywordWeight('Mehrspieler im Online-Modus')).toBeGreaterThan(keywordWeight('Menü'));
    expect(rawStep(s2, 'pc')).toBeGreaterThan(rawStep(s2, 'mobile'));
    const a = stepEstimate(s, 'mobile', 1), b = stepEstimate(s2, 'mobile', 1);
    expect(a.size).toBe('S');
    expect(['L', 'XL']).toContain(b.size);
    expect(a.low).toBeLessThan(a.high);
    expect(b.low % 5).toBe(0);
  });
  it('Kalibrierung als gleitender Durchschnitt', () => {
    expect(calibrationFactor([newConcept()]).factor).toBe(1);
    const c = newConcept();
    c.steps.push(newStep({ actualPct: 20, rawMid: 10, actualAt: 1 }), newStep({ actualPct: 20, rawMid: 10, actualAt: 2 }));
    const { factor, n } = calibrationFactor([c]);
    expect(n).toBe(2);
    expect(factor).toBeCloseTo(2);
    c.steps.push(newStep({ actualPct: 10, rawMid: 10, actualAt: 3 }));
    const f3 = calibrationFactor([c]).factor;
    expect(f3).toBeLessThan(2);
    expect(f3).toBeGreaterThan(1);
    expect(makeEstimate(10, 2).mid).toBe(20);
  });
  it('Kapazitäts-Markierung', () => {
    const e = makeEstimate(20, 1); // ca. 15 bis 25 %
    expect([e.low, e.high]).toEqual([15, 25]);
    expect(fit(e, 69)).toBe('jetzt');
    expect(fit(e, 80)).toBe('reset');
    expect(fit(makeEstimate(100, 1), 0)).toBe('zuGross');
  });
});
