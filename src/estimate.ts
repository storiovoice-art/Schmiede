import cfg from './estimate-config.json';
import { Concept, Platform, Step } from './model';

export type Size = 'S' | 'M' | 'L' | 'XL';
export interface Estimate { raw: number; mid: number; low: number; high: number; size: Size }
export type Fit = 'jetzt' | 'reset' | 'zuGross';

export const countWords = (t: string) => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? []).length;
const stripHtml = (s: string) => s.replace(/<(h2|h3|li|p|div|br)\b/gi, ' $&').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');

/** Summe der Gewichte aller vorkommenden aufwendigen Funktionen (jede einmal) */
export function keywordWeight(text: string): number {
  const t = text.toLowerCase();
  return cfg.schluesselwoerter.reduce((sum, k) =>
    sum + (k.stems.some((s) => new RegExp('(^|[^\\p{L}])' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u').test(t)) ? k.gewicht : 0), 0);
}

/** Abschnitte = durch Leerzeilen getrennte Blöcke plus Aufzählungszeilen */
export function countSections(text: string): number {
  const blocks = text.split(/\n\s*\n/).filter((b) => b.trim()).length;
  const bullets = (text.match(/^\s*([-*•]|\d+[.)])\s+/gm) ?? []).length;
  return Math.max(blocks, bullets);
}

function raw(words: number, sections: number, items: number, kw: number, p: Platform) {
  return (cfg.basis + words * cfg.proWort + sections * cfg.proAbschnitt + items * cfg.proChecklistenpunkt + kw) * cfg.plattform[p];
}

export function makeEstimate(r: number, factor = currentFactor): Estimate {
  const mid = r * factor;
  const low = Math.max(1, Math.floor((mid * (1 - cfg.spanne)) / 5) * 5);
  const high = Math.max(low + 5, Math.ceil((mid * (1 + cfg.spanne)) / 5) * 5);
  const g = cfg.groessen;
  const size: Size = mid < g.S ? 'S' : mid < g.M ? 'M' : mid < g.L ? 'L' : 'XL';
  return { raw: r, mid, low, high, size };
}

export function rawStep(s: Step, p: Platform): number {
  const text = [s.title, s.goal, s.prompt].join('\n');
  return raw(countWords(text), countSections(s.prompt), 0, keywordWeight(text), p);
}
export const stepEstimate = (s: Step, p: Platform, factor = currentFactor) => makeEstimate(rawStep(s, p), factor);

export function conceptEstimate(c: Concept, factor = currentFactor): Estimate {
  const desc = stripHtml(c.description);
  const prompts = c.steps.map((s) => [s.title, s.goal, s.prompt].join('\n')).join('\n');
  const items = c.checklists.reduce((n, l) => n + l.items.length, 0);
  const headings = (c.description.match(/<h[23]\b/gi) ?? []).length;
  const r = raw(countWords(desc + ' ' + prompts), c.steps.length + headings, items, keywordWeight(desc + '\n' + prompts), c.type);
  return makeEstimate(r, factor);
}

/** Persönlicher Korrekturfaktor: gleitender (exponentieller) Durchschnitt aus tatsächlich / geschätzt */
export function calibrationFactor(concepts: Concept[]): { factor: number; n: number } {
  const k = cfg.kalibrierung;
  const samples = concepts.flatMap((c) => c.steps)
    .filter((s) => s.actualPct != null && s.rawMid != null && s.rawMid > 0)
    .sort((a, b) => (a.actualAt ?? 0) - (b.actualAt ?? 0));
  let f = 1;
  samples.forEach((s, i) => {
    const ratio = Math.min(k.maxFaktor, Math.max(k.minFaktor, s.actualPct! / s.rawMid!));
    f = i === 0 ? ratio : f + k.alpha * (ratio - f);
  });
  return { factor: f, n: samples.length };
}

let currentFactor = 1;
export const setFactor = (f: number) => (currentFactor = f);

/** Passt die Etappe in die freie Kapazität? */
export function fit(e: Estimate, usedPct: number): Fit {
  const free = 100 - usedPct;
  return e.high <= free ? 'jetzt' : e.high <= 100 ? 'reset' : 'zuGross';
}
export const FIT_LABEL: Record<Fit, string> = { jetzt: 'Passt jetzt', reset: 'Passt nach dem Reset', zuGross: 'Größer als eine Session' };
export const FIT_CLASS: Record<Fit, string> = { jetzt: 'fits', reset: 'later', zuGross: 'toolarge' };
export const rangeText = (e: Estimate) => `ca. ${e.low} bis ${e.high} %`;
