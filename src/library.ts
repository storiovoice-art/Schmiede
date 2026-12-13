import { uid } from './model';

/** Eigener Speicherbereich: Bausteine, Konzept-Variablen, Zusammenstellungen, Prompt-Verlauf */
export const LIB_VERSION = 1;
export const DEFAULT_CATEGORIES = ['Regeln', 'Tests', 'Vorgehen', 'Design', 'Sonstiges'];
export const HISTORY_MAX = 5;

export interface Block { id: string; name: string; category: string; text: string; updatedAt: number }
export interface Variable { name: string; value: string }
export type DescMode = 'keine' | 'auszug' | 'ganz';
export type ItemMode = 'offen' | 'grundlage' | 'keine';
export interface Assembly { intro: boolean; desc: DescMode; items: ItemMode; blocks: string[]; own: boolean }
export interface PromptVersion { text: string; at: number }
export interface Library {
  version: number;
  blocks: Block[];
  /** Variablen je Konzept-ID */
  vars: Record<string, Variable[]>;
  /** Zusammenstellung je Etappen-ID */
  assemblies: Record<string, Assembly>;
  /** frühere Prompt-Fassungen je Etappen-ID (neueste zuerst) */
  history: Record<string, PromptVersion[]>;
}

export const newBlock = (p: Partial<Block> = {}): Block =>
  ({ id: uid(), name: 'Neuer Baustein', category: 'Sonstiges', text: '', updatedAt: Date.now(), ...p });
export const defaultAssembly = (): Assembly => ({ intro: true, desc: 'auszug', items: 'grundlage', blocks: [], own: true });
export const emptyLibrary = (): Library => ({ version: LIB_VERSION, blocks: [], vars: {}, assemblies: {}, history: {} });

// ---------- Variablen ----------
const VAR_RE = /\{\{\s*([\p{L}\p{N}_]+)\s*\}\}/gu;
export const cleanVarName = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, '_').replace(/^_+|_+$/g, '');

/** Namen aller Variablen im Text (ohne Doppelte) */
export function findVars(text: string): string[] {
  return [...new Set(Array.from(text.matchAll(VAR_RE), (m) => m[1].toLowerCase()))];
}

/** Ersetzt Variablen in einem Durchgang (eingesetzte Werte werden nicht erneut ersetzt). Fehlende bleiben stehen. */
export function fillVars(text: string, values: Record<string, string>): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const out = text.replace(VAR_RE, (all, name: string) => {
    const v = values[name.toLowerCase()];
    if (v === undefined || v === '') { missing.add(name.toLowerCase()); return all; }
    return v;
  });
  return { text: out, missing: [...missing] };
}

/** Text in Stücke zerlegen, damit die Oberfläche Variablen hervorheben kann */
export function splitVars(text: string): { text: string; isVar: boolean }[] {
  const parts: { text: string; isVar: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(VAR_RE)) {
    if (m.index! > last) parts.push({ text: text.slice(last, m.index), isVar: false });
    parts.push({ text: m[0], isVar: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), isVar: false });
  return parts;
}

// ---------- Verlauf ----------
export function pushHistory(lib: Library, stepId: string, text: string) {
  if (!text.trim()) return;
  const h = (lib.history[stepId] ??= []);
  h.unshift({ text, at: Date.now() });
  h.length = Math.min(h.length, HISTORY_MAX);
}

// ---------- Migration ----------
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const obj = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as any) : {});
const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T =>
  (allowed as readonly unknown[]).includes(v) ? (v as T) : d;

export function migrateLibrary(raw: any): Library {
  if (!raw || typeof raw !== 'object') return emptyLibrary();
  const v = typeof raw.version === 'number' ? raw.version : 0;
  if (v > LIB_VERSION) throw new Error('Die Bausteine stammen aus einer neueren App-Version.');
  const lib = emptyLibrary();
  lib.blocks = (Array.isArray(raw.blocks) ? raw.blocks : []).map((b: any) => newBlock({
    id: str(b?.id, uid()), name: str(b?.name, 'Baustein'), category: str(b?.category, 'Sonstiges') || 'Sonstiges',
    text: str(b?.text), updatedAt: typeof b?.updatedAt === 'number' ? b.updatedAt : Date.now(),
  }));
  for (const [cid, list] of Object.entries(obj(raw.vars))) {
    lib.vars[cid] = (Array.isArray(list) ? list : []).map((x: any) => ({ name: cleanVarName(str(x?.name)), value: str(x?.value) }));
  }
  for (const [sid, a] of Object.entries(obj(raw.assemblies))) {
    const d = defaultAssembly();
    lib.assemblies[sid] = {
      intro: typeof a?.intro === 'boolean' ? a.intro : d.intro,
      desc: pick(a?.desc, ['keine', 'auszug', 'ganz'] as const, d.desc),
      items: pick(a?.items, ['offen', 'grundlage', 'keine'] as const, d.items),
      blocks: (Array.isArray(a?.blocks) ? a.blocks : []).filter((x: unknown) => typeof x === 'string'),
      own: typeof a?.own === 'boolean' ? a.own : d.own,
    };
  }
  for (const [sid, list] of Object.entries(obj(raw.history))) {
    lib.history[sid] = (Array.isArray(list) ? list : [])
      .map((x: any) => ({ text: str(x?.text), at: typeof x?.at === 'number' ? x.at : 0 }))
      .filter((x) => x.text).slice(0, HISTORY_MAX);
  }
  return lib;
}

// ---------- Beispielbausteine (erster Start) ----------
export function seedLibrary(): Library {
  const lib = emptyLibrary();
  const b = (name: string, category: string, text: string) => lib.blocks.push(newBlock({ name, category, text }));
  b('Regeln für knappen Verbrauch', 'Regeln',
    'Das Nutzungskontingent ist knapp. Arbeite an {{spielname}} ({{plattform}}) mit der schlanksten stabilen Lösung.\n' +
    '- Keine langen Zwischenantworten, keine Rückfragen.\n- Nur der beschriebene Umfang.\n- Bestehenden Code lesen und dessen Aufbau beibehalten.');
  b('Tests kompakt', 'Tests',
    'Schreibe nur kompakte Tests für die Kernlogik von {{etappe}}. Keine UI-Tests. Alle Tests müssen grün sein, bevor du committest.');
  b('Vorgehen in Blöcken', 'Vorgehen',
    'Arbeite in Blöcken. Jeder Block endet mit einem lauffähigen, bauenden Stand und wird committet, damit nichts kaputt bleibt, falls der Auftrag vorzeitig endet.');
  b('Pipeline für die APK', 'Vorgehen',
    'Richte GitHub Actions ein, die bei jedem Push eine installierbare, mit dem Debug-Schlüssel signierte APK bauen und als Download bereitstellen. Paket-ID: {{paket_id}}.');
  b('Design-Grundsätze', 'Design',
    'Design für {{plattform}}: modern und dunkel, Karten mit abgerundeten Ecken, ein Akzentfarbton, große Touch-Flächen, klare Schriften, weiche Animationen, saubere leere Zustände.');
  b('Abschlussbericht', 'Sonstiges',
    'Schreibe mir am Ende in wenigen Sätzen: was an {{spielname}} in {{etappe}} fertig ist, wo ich das Ergebnis finde und was noch fehlt.');
  return lib;
}

/** Frühere Fassung wiederherstellen; die aktuelle wandert in den Verlauf */
export function restoreVersion(lib: Library, step: { id: string; prompt: string }, index: number) {
  const list = lib.history[step.id] ?? [];
  const v = list[index];
  if (!v) return;
  list.splice(index, 1);
  pushHistory(lib, step.id, step.prompt);
  step.prompt = v.text;
}
