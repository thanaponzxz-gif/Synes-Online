// Decision store + JSON schema for the review page. Pure functions, no DOM.
// review.js (browser copy) is GENERATED from this file: run `node reborn/tools/review/build.mjs`.


export const DECISION_THAI                           = { keep: 'เอา', reject: 'ไม่เอา', fix: 'แก้' };
export const SCHEMA_ID = 'synes-reborn-review';
export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'synes-reborn-review-v1';




















/** yyyymmdd in the reviewer's LOCAL time (toISOString would give the UTC day, wrong around midnight in Thailand). */
export function localDayStamp(d       = new Date())         {
  const p2 = (n        )         => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`;
}

export const fileKey = (name        , size        )         => `${name}|${size}`;

export function createStore(setName = '', now         = new Date().toISOString())              {
  return { schema: SCHEMA_ID, version: SCHEMA_VERSION, setName, createdAt: now, updatedAt: now, items: [] };
}

/** Add files not yet in the store (keeps existing decisions). Returns number added. */
export function ensureItems(s             , files                                       )         {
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

const touch = (s             , now         ) => {
  s.updatedAt = now ?? new Date().toISOString();
};

export function setDecision(s             , key        , d                 , now         )          {
  const it = s.items.find((i) => i.key === key);
  if (!it) return false;
  it.decision = d;
  touch(s, now);
  return true;
}
export function setNote(s             , key        , note        , now         )          {
  const it = s.items.find((i) => i.key === key);
  if (!it) return false;
  it.note = note;
  touch(s, now);
  return true;
}
export function setWarnings(s             , key        , codes          )       {
  const it = s.items.find((i) => i.key === key);
  if (it) it.warnings = [...codes];
}

export function progress(s             )                                                                                {
  const r = { total: s.items.length, decided: 0, keep: 0, reject: 0, fix: 0 };
  for (const i of s.items) {
    if (i.decision) {
      r.decided++;
      r[i.decision]++;
    }
  }
  return r;
}

export function filterItems(s             , f        )               {
  if (f === 'all') return s.items;
  if (f === 'undecided') return s.items.filter((i) => !i.decision);
  if (f === 'warned') return s.items.filter((i) => i.warnings.length > 0);
  return s.items.filter((i) => i.decision === f);
}

export const exportJSON = (s             )         => JSON.stringify(s, null, 2);

export function parseImport(text        )              {
  let v         ;
  try {
    v = JSON.parse(text);
  } catch {
    return { ok: false, error: 'ไฟล์นี้ไม่ใช่ JSON ที่อ่านได้ (ไฟล์อาจเสียหรือเลือกผิดไฟล์)' };
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    return { ok: false, error: 'รูปแบบไฟล์ไม่ถูกต้อง: ต้องเป็นผลตรวจที่บันทึกจากหน้านี้' };
  }
  const o = v                           ;
  if (o.schema !== SCHEMA_ID) return { ok: false, error: 'ไฟล์นี้ไม่ใช่ผลตรวจรูปของ Synes REBORN (schema ไม่ตรง)' };
  if (typeof o.version !== 'number' || o.version > SCHEMA_VERSION || o.version < 1) {
    return { ok: false, error: `เวอร์ชันไฟล์ ${String(o.version)} ใช้กับหน้านี้ไม่ได้ (รองรับถึงเวอร์ชัน ${SCHEMA_VERSION})` };
  }
  if (!Array.isArray(o.items)) return { ok: false, error: 'ไฟล์ไม่มีรายการรูป (items)' };
  const items               = [];
  for (let n = 0; n < o.items.length; n++) {
    const it = o.items[n]                                  ;
    const at = `รูปที่ ${n + 1}`;
    if (typeof it !== 'object' || it === null) return { ok: false, error: `${at}: ข้อมูลไม่ถูกต้อง` };
    if (typeof it.key !== 'string' || typeof it.name !== 'string') return { ok: false, error: `${at}: ขาดชื่อไฟล์` };
    if (it.decision !== null && it.decision !== 'keep' && it.decision !== 'reject' && it.decision !== 'fix') {
      return { ok: false, error: `${at}: ค่าตัดสินใจไม่ถูกต้อง (ต้องเป็น เอา / ไม่เอา / แก้ หรือว่าง)` };
    }
    if (typeof it.note !== 'string') return { ok: false, error: `${at}: โน้ตต้องเป็นข้อความ` };
    const w = Array.isArray(it.warnings) && it.warnings.every((x) => typeof x === 'string') ? (it.warnings            ) : [];
    items.push({ key: it.key, name: it.name, decision: it.decision                   , note: it.note, warnings: w });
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
