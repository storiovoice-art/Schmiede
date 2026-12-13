export const DATA_VERSION = 1;

export type Platform = 'pc' | 'mobile';
export type ConceptStatus = 'idee' | 'planung' | 'bereit' | 'arbeit' | 'fertig';
export type Priority = 'hoch' | 'mittel' | 'niedrig';
export type StepStatus = 'geplant' | 'prompt' | 'gesendet' | 'umgesetzt';
export type Level = 'niedrig' | 'mittel' | 'hoch';

export const PLATFORM_LABEL: Record<Platform, string> = { pc: 'PC', mobile: 'Handy' };
export const STATUS_LABEL: Record<ConceptStatus, string> = {
  idee: 'Idee', planung: 'Planung', bereit: 'Bereit zum Prompten', arbeit: 'In Arbeit', fertig: 'Fertig',
};
export const PRIORITY_LABEL: Record<Priority, string> = { hoch: 'Hoch', mittel: 'Mittel', niedrig: 'Niedrig' };
export const PRIORITY_RANK: Record<Priority, number> = { hoch: 0, mittel: 1, niedrig: 2 };
export const STEP_STATUS_LABEL: Record<StepStatus, string> = {
  geplant: 'Geplant', prompt: 'Prompt fertig', gesendet: 'Abgeschickt', umgesetzt: 'Umgesetzt',
};
export const LEVEL_LABEL: Record<Level, string> = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch' };
export const COLORS = ['#7c6cff', '#3fb6a8', '#f0a33c', '#e5577a', '#4c9be8', '#8bc34a'];
export const ICONS = ['stern', 'blitz', 'schild', 'kristall', 'ziel', 'flagge', 'krone', 'welle'] as const;

export interface ChecklistItem {
  id: string; text: string; done: boolean; priority: Priority; note: string; foundation: boolean;
}
export interface Checklist { id: string; name: string; items: ChecklistItem[] }
export interface Idea { id: string; title: string; text: string; tag: string }
export interface Step {
  id: string; title: string; goal: string; prompt: string; status: StepStatus; level: Level;
  priority: Priority; foundation: boolean; note: string;
  /** tatsächlich verbrauchte Session-Prozent (Kalibrierung) */
  actualPct: number | null;
  /** unkorrigierte Schätzung (Mitte) zum Zeitpunkt der Eingabe */
  rawMid: number | null;
  actualAt: number | null;
}
export interface Concept {
  id: string; name: string; type: Platform; status: ConceptStatus; priority: Priority;
  color: string; icon: string; description: string;
  checklists: Checklist[]; ideas: Idea[]; steps: Step[];
  createdAt: number; updatedAt: number;
}
export interface Settings { theme: 'dark' | 'light'; usedPct: number; resetHours: number | null }
export interface AppData { syncBase?: import("./sync").Catalog; version: number; concepts: Concept[]; settings: Settings }

let counter = 0;
export function uid(): string {
  counter = (counter + 1) % 1e6;
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + counter.toString(36);
}

export function newConcept(p: Partial<Concept> = {}): Concept {
  const now = Date.now();
  return {
    id: uid(), name: 'Neues Konzept', type: 'pc', status: 'idee', priority: 'mittel',
    color: COLORS[0], icon: ICONS[0], description: '', checklists: [], ideas: [], steps: [],
    createdAt: now, updatedAt: now, ...p,
  };
}
export const newChecklist = (name = 'Neue Liste'): Checklist => ({ id: uid(), name, items: [] });
export const newItem = (text = ''): ChecklistItem =>
  ({ id: uid(), text, done: false, priority: 'mittel', note: '', foundation: false });
export const newIdea = (): Idea => ({ id: uid(), title: '', text: '', tag: '' });
export const newStep = (p: Partial<Step> = {}): Step => ({
  id: uid(), title: '', goal: '', prompt: '', status: 'geplant', level: 'mittel', priority: 'mittel',
  foundation: false, note: '', actualPct: null, rawMid: null, actualAt: null, ...p,
});
export const defaultSettings = (): Settings => ({ theme: 'dark', usedPct: 0, resetHours: null });
export const emptyData = (): AppData => ({ version: DATA_VERSION, concepts: [], settings: defaultSettings() });

/** Kopie mit neuen IDs */
export function cloneConcept(c: Concept): Concept {
  const copy: Concept = JSON.parse(JSON.stringify(c));
  copy.id = uid();
  copy.name = c.name + ' (Kopie)';
  copy.createdAt = copy.updatedAt = Date.now();
  copy.checklists.forEach((l) => { l.id = uid(); l.items.forEach((i) => (i.id = uid())); });
  copy.ideas.forEach((i) => (i.id = uid()));
  copy.steps.forEach((s) => (s.id = uid()));
  return copy;
}

// ---------- Migration / Normalisierung ----------
const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T =>
  (allowed as readonly unknown[]).includes(v) ? (v as T) : d;
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const num = (v: unknown): number | null => (typeof v === 'number' && isFinite(v) ? v : null);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const PRIOS = ['hoch', 'mittel', 'niedrig'] as const;

function normConcept(r: any): Concept {
  const base = newConcept();
  return {
    id: str(r?.id, base.id), name: str(r?.name, base.name),
    type: pick(r?.type, ['pc', 'mobile'] as const, 'pc'),
    status: pick(r?.status, ['idee', 'planung', 'bereit', 'arbeit', 'fertig'] as const, 'idee'),
    priority: pick(r?.priority, PRIOS, 'mittel'),
    color: str(r?.color, base.color), icon: str(r?.icon, base.icon), description: str(r?.description),
    checklists: arr(r?.checklists).map((l) => ({
      id: str(l?.id, uid()), name: str(l?.name, 'Liste'),
      items: arr(l?.items).map((i) => ({
        id: str(i?.id, uid()), text: str(i?.text), done: !!i?.done,
        priority: pick(i?.priority, PRIOS, 'mittel'), note: str(i?.note), foundation: !!i?.foundation,
      })),
    })),
    ideas: arr(r?.ideas).map((i) => ({ id: str(i?.id, uid()), title: str(i?.title), text: str(i?.text), tag: str(i?.tag) })),
    steps: arr(r?.steps).map((s) => newStep({
      id: str(s?.id, uid()), title: str(s?.title), goal: str(s?.goal), prompt: str(s?.prompt),
      status: pick(s?.status, ['geplant', 'prompt', 'gesendet', 'umgesetzt'] as const, 'geplant'),
      level: pick(s?.level, ['niedrig', 'mittel', 'hoch'] as const, 'mittel'),
      priority: pick(s?.priority, PRIOS, 'mittel'), foundation: !!s?.foundation, note: str(s?.note),
      actualPct: num(s?.actualPct), rawMid: num(s?.rawMid), actualAt: num(s?.actualAt),
    })),
    createdAt: num(r?.createdAt) ?? Date.now(), updatedAt: num(r?.updatedAt) ?? Date.now(),
  };
}

/** Bringt beliebige (ältere) Daten auf den aktuellen Stand. */
export function migrate(raw: any): AppData {
  if (!raw || typeof raw !== 'object') return emptyData();
  const v = typeof raw.version === 'number' ? raw.version : 0;
  if (v > DATA_VERSION) throw new Error('Die Daten stammen aus einer neueren App-Version.');
  // v0 -> v1: Felder ergänzen (Normalisierung erledigt das)
  const s = raw.settings ?? {};
  return {
    version: DATA_VERSION,
    ...(raw.syncBase?.version === 1 && Array.isArray(raw.syncBase.concepts) ? { syncBase: raw.syncBase } : {}),
    concepts: arr(raw.concepts).map(normConcept),
    settings: {
      theme: pick(s.theme, ['dark', 'light'] as const, 'dark'),
      usedPct: Math.min(100, Math.max(0, num(s.usedPct) ?? 0)),
      resetHours: num(s.resetHours),
    },
  };
}
