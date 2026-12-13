import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { parseCatalog, preview } from '../src/sync';
import { commitSync, loadData, previousSync } from '../src/db';
import { emptyData, newConcept } from '../src/model';
import file from '../konzepte.json';

function edition(goal: string) {
  return parseCatalog({version: 1, concepts: [{
    id: 'a', type: 'pc', name: 'Spiel', description: '',
    steps: [{id: 's', title: 'Start', goal}],
  }]});
}

it('validates the live catalog and rejects duplicate IDs', () => {
  expect(parseCatalog(file).version).toBe(1);
  const data = edition('A');
  data.concepts.push(data.concepts[0]);
  expect(() => parseCatalog(data)).toThrow();
});

it('backs up, updates individual fields, keeps progress and respects deletions', async () => {
  const local = emptyData();
  local.concepts.push(newConcept({ name: 'Privat' }));
  const first = preview(local, edition('A')).next;
  await commitSync(local, first);
  expect(await previousSync()).toEqual(local);
  const saved = await loadData();
  const step = saved.concepts[1].steps[0];
  step.note = 'Lokal';
  step.status = 'umgesetzt';
  const update = preview(saved, edition('B'));
  expect(update.next.concepts[1].steps[0]).toMatchObject({goal:'B', note:'Lokal', status:'umgesetzt'});
  expect(preview(update.next, edition('B')).changes).toHaveLength(0);
  step.goal = 'Eigene Idee';
  const conflict = preview(saved, edition('C'));
  expect(conflict.conflicts).toEqual(['Start']);
  expect(conflict.next.concepts[1].steps[0].goal).toBe('Eigene Idee');
  saved.concepts[1].steps = [];
  expect(preview(saved, edition('C')).next.concepts[1].steps).toHaveLength(0);
});
