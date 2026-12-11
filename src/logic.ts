import { Checklist, Concept } from './model';

/** Anteil erledigter Einträge (0..1) oder null bei leerer Liste */
export function listProgress(l: Checklist): number | null {
  if (!l.items.length) return null;
  return l.items.filter((i) => i.done).length / l.items.length;
}

/** Fortschritt eines Konzepts: Mittel aus Checklisten-Anteil und umgesetzten Etappen */
export function conceptProgress(c: Concept): number {
  const items = c.checklists.flatMap((l) => l.items);
  const parts: number[] = [];
  if (items.length) parts.push(items.filter((i) => i.done).length / items.length);
  if (c.steps.length) parts.push(c.steps.filter((s) => s.status === 'umgesetzt').length / c.steps.length);
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
}

export const pct = (x: number) => Math.round(x * 100) + ' %';
