import { Checklist, Concept, Concept as C, PRIORITY_RANK, Priority } from './model';
import { Estimate, fit, stepEstimate } from './estimate';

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

// ---------- Heute ----------

export interface TodayEntry {
  kind: 'step' | 'item'; concept: C; id: string; title: string; context: string;
  foundation: boolean; priority: Priority; est: Estimate | null;
}
const SIZE_RANK = { S: 0, M: 1, L: 2, XL: 3 };

/** Alle offenen Etappen und Checklistenpunkte: Grundlage zuerst, dann Priorität, dann kleinere Größe */
export function todayEntries(concepts: C[], factor?: number): TodayEntry[] {
  const out: TodayEntry[] = [];
  for (const c of concepts) {
    c.steps.forEach((s, i) => {
      if (s.status !== 'umgesetzt') out.push({
        kind: 'step', concept: c, id: s.id, title: s.title || `Etappe ${i + 1}`, context: `Etappe ${i + 1}`,
        foundation: s.foundation, priority: s.priority, est: stepEstimate(s, c.type, factor),
      });
    });
    for (const l of c.checklists) for (const it of l.items) if (!it.done) out.push({
      kind: 'item', concept: c, id: it.id, title: it.text || 'Ohne Text', context: l.name,
      foundation: it.foundation, priority: it.priority, est: null,
    });
  }
  const size = (e: TodayEntry) => (e.est ? SIZE_RANK[e.est.size] * 1000 + e.est.mid : 0);
  return out.sort((a, b) =>
    Number(b.foundation) - Number(a.foundation) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || size(a) - size(b));
}

/** Erster Eintrag, der in die freie Kapazität passt */
export function nextSuggestion(entries: TodayEntry[], usedPct: number): TodayEntry | undefined {
  return entries.find((e) => !e.est || fit(e.est, usedPct) === 'jetzt');
}

export function move<T>(arr: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}
