// DES-048 §3 (team A, owner approved 2026-12-07): what the result card's item grid shows, from the AUTHORITATIVE run result only
// (the server's `items` / `bag` / `mailed`, or the offline trial vault's, ADR-027). Pure: no DOM, no rolls, nothing invented; the
// order here never changes what the vault keeps.
// - weapons one slot each (×1, +N when the result carries a level), highest tier first (same tier: the result's order);
// - materials summed per id over the whole run (horn, then dewlight), even when they landed in several 99-stacks;
// - junk summed per id in JUNK_IDS order;
// - at most 12 slots: past 12 the first 11 + one "ดูอีก N รายการ" slot that opens the full list (nothing is cut from the totals).
// Where each item went: applyGrant (shared/rules/vault.ts) puts materials and junk first, then the weapons in order, and a weapon goes to
// the mailbox only once the bag is full, so the i-th weapon of `items` is the i-th of the bag's weapons, or of the mailbox's after them.
import { JUNK, JUNK_IDS, MATS, RARITY, WEAPON_TH, type ClassId, type JunkId, type MatId, type RarityId } from '../../shared/rules/loot.ts';

export type ResItem = { k: 'mat'; id: MatId; n: number } | { k: 'junk'; id: JunkId; n: number } | { k: 'wpn'; classId: ClassId; rarity: RarityId; uid?: string; plus?: number };
export interface HaulSlot {
  key: string;
  k: 'wpn' | 'mat' | 'junk';
  id: MatId | JunkId | ClassId;
  /** null = junk (no tier) */
  rarity: RarityId | null;
  n: number;
  /** +0..+6 (weapons; a run's drops are +0 today) */
  plus: number;
  /** how many went into the bag / the mailbox; null = the result did not say (then the vault page is the place to look) */
  where: { bag: number; mail: number } | null;
  name: string;
  uid?: string;
}
export const GRID_MAX = 12;
/** DES-048 §3: materials horn first, then dewlight */
export const MAT_ORDER: readonly MatId[] = ['prism_horn_fragment', 'dewlight_shard'];
const SHAPE_TH = { circle: 'วงกลม', square: 'สี่เหลี่ยม', triangle: 'สามเหลี่ยม', diamond: 'ข้าวหลามตัด', pentagon: 'ห้าเหลี่ยม', hexagon: 'หกเหลี่ยม' } as const;

export function haulSlots(items: readonly ResItem[], bag?: readonly ResItem[] | null, mailed?: readonly ResItem[] | null): HaulSlot[] {
  const known = !!(bag?.length || mailed?.length);
  const B = bag ?? [], M = mailed ?? [];
  const bagW = B.filter((x): x is Extract<ResItem, { k: 'wpn' }> => x.k === 'wpn'), mailW = M.filter((x): x is Extract<ResItem, { k: 'wpn' }> => x.k === 'wpn');
  const weps = items.filter((x): x is Extract<ResItem, { k: 'wpn' }> => x.k === 'wpn').map((w, i) => {
    const toMail = i >= bagW.length, dest = toMail ? mailW[i - bagW.length] : bagW[i];
    const slot: HaulSlot = { key: `w${i}`, k: 'wpn', id: w.classId, rarity: w.rarity, n: 1, plus: Math.max(0, Math.floor(w.plus ?? 0)), where: known ? { bag: toMail ? 0 : 1, mail: toMail ? 1 : 0 } : null, name: WEAPON_TH[w.classId]?.nameTh ?? w.classId };
    const uid = w.uid ?? dest?.uid; if (uid) slot.uid = uid;
    return { slot, i };
  }).sort((a, b) => RARITY[b.slot.rarity!].tier - RARITY[a.slot.rarity!].tier || a.i - b.i).map((x) => x.slot);
  const sum = (list: readonly ResItem[], k: 'mat' | 'junk', id: string) => list.reduce((n, x) => n + (x.k === k && x.id === id ? x.n : 0), 0);
  const stacks = <T extends MatId | JunkId>(k: 'mat' | 'junk', ids: readonly T[]): HaulSlot[] => ids.flatMap((id) => {
    const n = sum(items, k, id); if (n <= 0) return [];
    return [{ key: `${k}:${id}`, k, id, rarity: k === 'mat' ? MATS[id as MatId].rarity : null, n, plus: 0, where: known ? { bag: sum(B, k, id), mail: sum(M, k, id) } : null, name: k === 'mat' ? MATS[id as MatId].nameTh : JUNK[id as JunkId].nameTh }];
  });
  return [...weps, ...stacks('mat', MAT_ORDER), ...stacks('junk', JUNK_IDS)];
}

/** what the grid draws: all slots up to 12; past that the first 11 and `more` for the "ดูอีก N รายการ" slot */
export function gridView(slots: readonly HaulSlot[], max = GRID_MAX): { shown: HaulSlot[]; more: number } {
  if (slots.length <= max) return { shown: slots.slice(), more: 0 };
  return { shown: slots.slice(0, max - 1), more: slots.length - (max - 1) };
}

/** the highest tier in a set (junk and materials included; junk counts as the common sound): 0 = nothing */
export function topTier(slots: readonly HaulSlot[]): number {
  return slots.reduce((t, s) => Math.max(t, s.rarity ? RARITY[s.rarity].tier : 1), 0);
}

/** the tier words of a slot: "ทอง · ชั้น5 · ห้าเหลี่ยม", junk: "ขยะ · ขายได้อย่างเดียว" */
export function tierWords(s: HaulSlot): string {
  if (!s.rarity) return 'ขยะ · ขายได้อย่างเดียว';
  const d = RARITY[s.rarity];
  return `${d.nameTh} · ชั้น${d.tier} · ${SHAPE_TH[d.shape]}`;
}
/** where it went, in words ("เข้ากระเป๋า 3 · ส่งจดหมาย 2"; 99 per stack); null = unknown */
export function whereWords(s: HaulSlot): string {
  if (!s.where) return 'ดูปลายทางในคลัง';
  const parts = [s.where.bag ? (s.k === 'wpn' ? 'เข้ากระเป๋า' : `เข้ากระเป๋า ${s.where.bag}${s.where.bag > 99 ? ' (กองละไม่เกิน 99)' : ''}`) : '', s.where.mail ? (s.k === 'wpn' ? 'กระเป๋าเต็ม · ส่งจดหมาย' : `ส่งจดหมาย ${s.where.mail}`) : ''];
  return parts.filter(Boolean).join(' · ') || 'ดูปลายทางในคลัง';
}
/** one line for a screen reader / the full list: name +N, tier words, count, where */
export function slotLabel(s: HaulSlot): string {
  return `${s.name}${s.plus ? ` +${s.plus}` : ''} · ${tierWords(s)} · ×${s.n} · ${whereWords(s)} · ใหม่ (ได้ในรันนี้)`;
}

/** the run's totals in pieces: every piece went to the bag or the mailbox, so n = bag + mail when the result says where (known) */
export function haulTotals(slots: readonly HaulSlot[]): { n: number; bag: number; mail: number; known: boolean } {
  let n = 0, bag = 0, mail = 0, known = true;
  for (const s of slots) { n += s.n; if (s.where) { bag += s.where.bag; mail += s.where.mail; } else known = false; }
  return { n, bag, mail, known };
}

/** Team A review 2026-12-08 item 10: what the result card may say about a finish answer.
 *  - 'ok': a verified result;
 *  - 'final': the server / the trial vault CLOSED the run with nothing (its own result: verified false, a reason, no items; the replay
 *    failed or the run expired). Only this says "ไม่ได้รับของ", and only this has no "ตรวจอีกครั้ง";
 *  - 'reject': the server refused the request without a closed result (an HTTP error: storage, rate limit, unknown run, no token…):
 *    "ตรวจผลไม่ผ่าน · ดูเหตุผล", but that is not "no reward": the re-check stays and nothing says the items are lost;
 *  - 'unknown': no answer, the network, anything unclear: "ยังไม่ทราบผล · ตรวจอีกครั้ง" (the same run id). */
export type VerdictState = 'ok' | 'final' | 'reject' | 'unknown';
export function verdictState(res: unknown): VerdictState {
  if (!res || typeof res !== 'object') return 'unknown';
  const r = res as { verified?: unknown; loot?: unknown; reason?: unknown; items?: unknown; error?: unknown };
  if (r.verified === true) return 'ok';
  if (r.verified === false && r.loot === true && typeof r.reason === 'string' && Array.isArray(r.items) && r.items.length === 0) return 'final';
  if (r.error == null || r.error === 'network' || r.error === 'offline') return 'unknown';
  return 'reject';
}
const REASON_TH: Record<string, string> = {
  expired: 'รันเปิดค้างนานเกินกำหนด server จึงปิดรันโดยไม่มีของ',
  'faster-than-real-time': 'บันทึกการเล่นเร็วกว่าเวลาจริง',
  'too-long': 'บันทึกการเล่นยาวเกินกำหนด',
  'bad-log-shape': 'บันทึกการเล่นไม่ถูกต้อง', 'non-integer': 'บันทึกการเล่นไม่ถูกต้อง', 'out-of-range': 'บันทึกการเล่นไม่ถูกต้อง', 'bad-auto-cmd': 'บันทึกการเล่นไม่ถูกต้อง',
  'storage-broken': 'ที่เก็บของของ server มีปัญหา', 'storage-error': 'ที่เก็บของของ server มีปัญหา', 'storage-low': 'ที่เก็บของของ server พื้นที่ไม่พอ',
  'rate-limited': 'ส่งถี่เกินไป รอสักครู่แล้วตรวจอีกครั้ง', 'unknown-run': 'ไม่พบรันนี้', 'no-token': 'ไม่พบตัวตนผู้เล่นในเครื่องนี้',
};
/** the reason in words, with the server's own code */
export function reasonWords(res: unknown): string {
  const r = (res ?? {}) as { reason?: unknown; error?: unknown };
  const code = String(r.reason ?? r.error ?? 'unknown');
  const th = REASON_TH[code] ?? (/^\d+$/.test(code) ? `server ตอบรหัส ${code}` : 'server ไม่ยอมรับผลนี้');
  return `${th} (${code})`;
}
