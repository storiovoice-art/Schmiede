import { AppData, Concept, newConcept, newStep, Step } from './model';

type Entry = Pick<Step, 'id' | 'title' | 'goal' | 'prompt'>;
type Project = Pick<Concept, 'id' | 'name' | 'description' | 'type'> & { steps: Entry[] };
export type Catalog = { version: 1; concepts: Project[] };

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Das Format der Online-Konzepte ist ungültig.');
}

function validateIds(entries: { id: string }[]) {
  check(Array.isArray(entries));
  const seen = new Set<string>();
  for (const entry of entries) {
    check(typeof entry?.id === 'string' && /^[a-z0-9_-]+$/i.test(entry.id) && !seen.has(entry.id));
    seen.add(entry.id);
  }
}

export function parseCatalog(raw: any): Catalog {
  check(raw?.version === 1);
  validateIds(raw.concepts);
  const projects: Project[] = [];
  for (const p of raw.concepts) {
    check(typeof p.name === 'string' && p.name.trim() && typeof p.description === 'string');
    check(p.type === 'pc' || p.type === 'mobile');
    validateIds(p.steps);
    const steps: Entry[] = [];
    for (const s of p.steps) {
      check(typeof s.title === 'string' && s.title.trim() && typeof s.goal === 'string');
      check(s.prompt === undefined || typeof s.prompt === 'string');
      steps.push({ id: s.id, title: s.title, goal: s.goal, prompt: s.prompt ?? '' });
    }
    projects.push({ id: p.id, name: p.name, type: p.type, description: p.description, steps });
  }
  return { version: 1, concepts: projects };
}

// Only fields that still match the last accepted edition may change.
export function preview(data: AppData, catalog: Catalog) {
  const next: AppData = JSON.parse(JSON.stringify(data));
  const previous = data.syncBase?.concepts ?? [];
  const changes: string[] = [];
  const conflicts: string[] = [];
  function update<T>(local: T, base: T, incoming: T, fields: (keyof T)[], label: string) {
    let changed = false;
    for (const field of fields) {
      if (base[field] === incoming[field] || local[field] === incoming[field]) continue;
      if (local[field] !== base[field]) {
        conflicts.push(label);
        continue;
      }
      local[field] = incoming[field];
      changed = true;
    }
    if (changed) changes.push('Aktualisiert · ' + label);
  }
  for (const project of catalog.concepts) {
    const before = changes.length;
    const base = previous.find(c => c.id === project.id);
    let local = next.concepts.find(c => c.id === project.id);
    if (!local) {
      if (base) continue; // Respect local deletions.
      local = newConcept({ ...project, steps: [], status: 'planung' });
      next.concepts.push(local);
      changes.push('Neues Konzept · ' + project.name);
    } else if (base) {
      update<Project>(local, base, project, ['name','description','type'], project.name);
    } else {
      conflicts.push(project.name);
      continue;
    }
    for (const step of project.steps) {
      const current = local.steps.find(s => s.id === step.id);
      const old = base?.steps.find(s => s.id === step.id);
      if (current && old) {
        update<Entry>(current, old, step, ['title','goal','prompt'], step.title);
      } else if (!current && !old) {
        local.steps.push(newStep(step));
        changes.push('Neue Etappe · ' + step.title);
      } else if (current) conflicts.push(step.title);
    }
    if (changes.length > before) local.updatedAt = Date.now();
  }
  next.syncBase = catalog;
  return { next, changes, conflicts: [...new Set(conflicts)] };
}
