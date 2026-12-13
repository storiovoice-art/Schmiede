import { Concept, newStep, PLATFORM_LABEL, Platform, Step } from './model';
import { Assembly, fillVars, Library } from './library';
import { countWords, Estimate, makeEstimate, rawStep } from './estimate';

export const EXCERPT_CHARS = 600;

/** Beschreibung (HTML) als Klartext, ohne DOM */
export function htmlToPlain(html: string): string {
  return html
    .replace(/<li[^>]*>/gi, '- ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h2|h3|li|ul|ol)>/gi, '\n')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function excerpt(text: string, max = EXCERPT_CHARS): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).trimEnd() + ' …';
}

/** Werte für Variablen: eigene des Konzepts, automatische haben Vorrang */
export function conceptValues(c: Concept, step: Step | null, lib: Library): Record<string, string> {
  const values: Record<string, string> = {};
  for (const v of lib.vars[c.id] ?? []) if (v.name) values[v.name] = v.value;
  values.spielname = c.name;
  values.plattform = PLATFORM_LABEL[c.type];
  if (step) {
    const n = c.steps.indexOf(step) + 1;
    values.etappe = `Etappe ${n}` + (step.title ? `: ${step.title}` : '');
  }
  return values;
}

export interface Part { label: string; text: string }

/** Bestandteile in fester Reihenfolge (Variablen noch nicht ersetzt) */
export function assembleParts(c: Concept, step: Step, a: Assembly, lib: Library): Part[] {
  const parts: Part[] = [];
  if (a.intro) {
    parts.push({ label: 'Einleitung', text: [
      `Projekt: {{spielname}} ({{plattform}})`, `Aufgabe: {{etappe}}`, step.goal ? `Ziel: ${step.goal}` : '',
    ].filter(Boolean).join('\n') });
  }
  const desc = htmlToPlain(c.description);
  if (a.desc !== 'keine' && desc) parts.push({ label: 'Beschreibung', text: 'Beschreibung des Spiels:\n' + (a.desc === 'ganz' ? desc : excerpt(desc)) });
  if (a.items !== 'keine') {
    const lines = c.checklists.flatMap((l) => l.items)
      .filter((i) => !i.done && (a.items === 'offen' || i.foundation))
      .map((i) => `- ${i.text}${i.foundation ? ' (Grundlage)' : ''}`);
    if (lines.length) parts.push({ label: 'Checklistenpunkte', text: (a.items === 'grundlage' ? 'Grundlagen, die zuerst stehen müssen:\n' : 'Offene Punkte:\n') + lines.join('\n') });
  }
  for (const id of a.blocks) {
    const b = lib.blocks.find((x) => x.id === id);
    if (b && b.text.trim()) parts.push({ label: b.name, text: b.text.trim() });
  }
  if (a.own && step.prompt.trim()) parts.push({ label: 'Eigener Text', text: step.prompt.trim() });
  return parts;
}

export function assemble(c: Concept, step: Step, a: Assembly, lib: Library) {
  const raw = assembleParts(c, step, a, lib).map((p) => p.text).join('\n\n');
  return fillVars(raw, conceptValues(c, step, lib));
}

/** Wortzahl und Schätzung nach der bestehenden Formel (Text als Prompt einer Etappe) */
export function assemblyStats(text: string, platform: Platform): { words: number; est: Estimate } {
  return { words: countWords(text), est: makeEstimate(rawStep(newStep({ prompt: text }), platform)) };
}
