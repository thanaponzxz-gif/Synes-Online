// Decision store + JSON schema for the review page. Pure functions, no DOM.
// review.js (browser copy) is GENERATED from this file: run `node reborn/tools/review/build.mjs`.

export type Decision = 'keep' | 'reject' | 'fix';
export const DECISION_THAI: Record<Decision, string> = { keep: 'เอา', reject: 'ไม่เอา', fix: 'แก้' };
export const SCHEMA_ID = 'synes-reborn-review';
export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'synes-reborn-review-v1';

export interface ReviewItem {
  key: string; // name|size  (identifies the same local file across sessions)
  name: string;
  decision: Decision | null;
  note: string;
  warnings: string[]; // warning codes at last analysis (informational)
}
export interface ReviewStore {
  schema: string;
  version: number;
  setName: string;
  createdAt: string;
  updatedAt: string;
  items: ReviewItem[];
}
export type ParseResult = { ok: true; store: ReviewStore } | { ok: false; error: string };

export type Filter = 'all' | 'undecided' | Decision | 'warned';

/** yyyymmdd in the reviewer's LOCAL time (toISOString would give the UTC day, wrong around midnight in Thailand). */
export function localDayStamp(d: Date = new Date()): string {
  const p2 = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`;
}

export const fileKey = (name: string, size: number): string => `${name}|${size}`;

export function createStore(setName = '', now: string = new Date().toISOString()): ReviewStore {
  return { schema: SCHEMA_ID, version: SCHEMA_VERSION, setName, createdAt: now, updatedAt: now, items: [] };
}

/** Add files not yet in the store (keeps existing decisions). Returns number added. */
export function ensureItems(s: ReviewStore, files: Array<{ name: string; size: number }>): number {
  let added = 0;
  for (const f of files) {
    const key = fileKey(f.name, f.size);
    if (!s.items.some((i) => i.key === key)) {
      s.items.push({ key, name: f.name, decision: null, note: '', warnings: [] });
      added++;
    }
  }
  return added;
}

const touch = (s: ReviewStore, now?: string) => {
  s.updatedAt = now ?? new Date().toISOString();
};

export function setDecision(s: ReviewStore, key: string, d: Decision | null, now?: string): boolean {
  const it = s.items.find((i) => i.key === key);
  if (!it) return false;
  it.decision = d;
  touch(s, now);
  return true;
}
export function setNote(s: ReviewStore, key: string, note: string, now?: string): boolean {
  const it = s.items.find((i) => i.key === key);
  if (!it) return false;
  it.note = note;
  touch(s, now);
  return true;
}
export function setWarnings(s: ReviewStore, key: string, codes: string[]): void {
  const it = s.items.find((i) => i.key === key);
  if (it) it.warnings = [...codes];
}

export function progress(s: ReviewStore): { total: number; decided: number; keep: number; reject: number; fix: number } {
  const r = { total: s.items.length, decided: 0, keep: 0, reject: 0, fix: 0 };
  for (const i of s.items) {
    if (i.decision) {
      r.decided++;
      r[i.decision]++;
    }
  }
  return r;
}

export function filterItems(s: ReviewStore, f: Filter): ReviewItem[] {
  if (f === 'all') return s.items;
  if (f === 'undecided') return s.items.filter((i) => !i.decision);
  if (f === 'warned') return s.items.filter((i) => i.warnings.length > 0);
  return s.items.filter((i) => i.decision === f);
}

export const exportJSON = (s: ReviewStore): string => JSON.stringify(s, null, 2);

export function parseImport(text: string): ParseResult {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return { ok: false, error: 'ไฟล์นี้ไม่ใช่ JSON ที่อ่านได้ (ไฟล์อาจเสียหรือเลือกผิดไฟล์)' };
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    return { ok: false, error: 'รูปแบบไฟล์ไม่ถูกต้อง: ต้องเป็นผลตรวจที่บันทึกจากหน้านี้' };
  }
  const o = v as Record<string, unknown>;
  if (o.schema !== SCHEMA_ID) return { ok: false, error: 'ไฟล์นี้ไม่ใช่ผลตรวจรูปของ Synes REBORN (schema ไม่ตรง)' };
  if (typeof o.version !== 'number' || o.version > SCHEMA_VERSION || o.version < 1) {
    return { ok: false, error: `เวอร์ชันไฟล์ ${String(o.version)} ใช้กับหน้านี้ไม่ได้ (รองรับถึงเวอร์ชัน ${SCHEMA_VERSION})` };
  }
  if (!Array.isArray(o.items)) return { ok: false, error: 'ไฟล์ไม่มีรายการรูป (items)' };
  const items: ReviewItem[] = [];
  for (let n = 0; n < o.items.length; n++) {
    const it = o.items[n] as Record<string, unknown> | null;
    const at = `รูปที่ ${n + 1}`;
    if (typeof it !== 'object' || it === null) return { ok: false, error: `${at}: ข้อมูลไม่ถูกต้อง` };
    if (typeof it.key !== 'string' || typeof it.name !== 'string') return { ok: false, error: `${at}: ขาดชื่อไฟล์` };
    if (it.decision !== null && it.decision !== 'keep' && it.decision !== 'reject' && it.decision !== 'fix') {
      return { ok: false, error: `${at}: ค่าตัดสินใจไม่ถูกต้อง (ต้องเป็น เอา / ไม่เอา / แก้ หรือว่าง)` };
    }
    if (typeof it.note !== 'string') return { ok: false, error: `${at}: โน้ตต้องเป็นข้อความ` };
    const w = Array.isArray(it.warnings) && it.warnings.every((x) => typeof x === 'string') ? (it.warnings as string[]) : [];
    items.push({ key: it.key, name: it.name, decision: it.decision as Decision | null, note: it.note, warnings: w });
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    store: {
      schema: SCHEMA_ID,
      version: SCHEMA_VERSION,
      setName: typeof o.setName === 'string' ? o.setName : '',
      createdAt: typeof o.createdAt === 'string' ? o.createdAt : now,
      updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : now,
      items,
    },
  };
}
