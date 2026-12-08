// DES-050 §6: the hub's progress marks: which stages were cleared ("ผ่านแล้ว" on the warp) and the last stage taken (its frame is
// highlighted). Display only: they never unlock anything, never pay anything, and are kept apart from the vault (no loot / gold / EXP).
// - Offline (no game server, ADR-027 style): this browser's localStorage `synes.offlineHub`, written from the offline run's own win.
//   No storage (private mode / full): kept in memory with "ปิดหน้าแล้วหาย". Damaged or another version: a new record, said once; the
//   vault is not touched. Clearing the trial vault clears this too.
// - Online: the server keeps it after checking the replay (later; no endpoint yet). The client only shows what the server sends and
//   never reads or writes the trial record there, so nothing edited in localStorage counts online.
// Pure (the storage is passed in), tested in tests/hub.test.ts.
import { STAGE_KEYS, type StageKey } from './route.ts';

export const HUB_KEY = 'synes.offlineHub';
export const HUB_VER = 1;
export const HUB_OFFLINE_LABEL = 'ทดลองออฟไลน์ · เก็บในเครื่องนี้ ไม่บันทึกที่ server';

export interface HubSave { v: typeof HUB_VER; cleared: StageKey[]; lastStage: StageKey | null }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const fresh = (): HubSave => ({ v: HUB_VER, cleared: [], lastStage: null });
const isKey = (v: unknown): v is StageKey => STAGE_KEYS.includes(v as StageKey);

/** read a stored record: `damaged` = something was there but it is not a version-1 record (it is replaced, never half-used) */
export function parseHubSave(raw: string | null): { s: HubSave; damaged: boolean } {
  if (raw == null) return { s: fresh(), damaged: false };
  let j: unknown; try { j = JSON.parse(raw); } catch { return { s: fresh(), damaged: true }; }
  const o = j as Partial<HubSave> | null;
  if (!o || typeof o !== 'object' || o.v !== HUB_VER || !Array.isArray(o.cleared) || !o.cleared.every(isKey) || !(o.lastStage === null || isKey(o.lastStage))) return { s: fresh(), damaged: true };
  return { s: { v: HUB_VER, cleared: STAGE_KEYS.filter((k) => o.cleared!.includes(k)), lastStage: o.lastStage ?? null }, damaged: false };
}

export class HubProgress {
  /** false = this browser does not keep it (memory only: gone when the page closes) */
  persistent = true;
  private s: HubSave = fresh();
  private notice: string | null = null;
  /** `mode`: 'offline' = the trial record in `store`; 'online' = the server's (shown only; nothing is written here) */
  readonly mode: 'offline' | 'online';
  private store: Store | null;
  constructor(mode: 'offline' | 'online', store: Store | null) {
    this.mode = mode; this.store = store;
    if (mode !== 'offline') return;
    let raw: string | null = null;
    try { raw = store?.getItem(HUB_KEY) ?? null; if (!store) this.persistent = false; } catch { this.persistent = false; }
    const r = parseHubSave(raw);
    this.s = r.s;
    if (r.damaged) { this.notice = 'บันทึกความคืบหน้าฮับเดิมอ่านไม่ได้ จึงเริ่มบันทึกใหม่ (คลังของไม่เปลี่ยน)'; this.save(); }
  }
  private save() {
    if (this.mode !== 'offline') return;
    try { if (!this.store) throw new Error('no storage'); this.store.setItem(HUB_KEY, JSON.stringify(this.s)); this.persistent = true; } catch { this.persistent = false; }
  }
  cleared(key: StageKey): boolean { return this.s.cleared.includes(key); }
  get last(): StageKey | null { return this.s.lastStage; }
  /** offline: the offline run's own win marks the stage. Online: ignored (only the server's checked result may mark it). */
  markCleared(key: StageKey) {
    if (this.mode !== 'offline' || this.s.cleared.includes(key)) return;
    this.s = { ...this.s, cleared: STAGE_KEYS.filter((k) => k === key || this.s.cleared.includes(k)) }; this.save();
  }
  /** the stage just taken (its frame is highlighted); online it lives in this page only */
  setLast(key: StageKey) { this.s = { ...this.s, lastStage: key }; this.save(); }
  /** online: what the server sent (later). Replaces the marks; never stored here. */
  fromServer(cleared: readonly string[]) { if (this.mode === 'online') this.s = { ...this.s, cleared: STAGE_KEYS.filter((k) => cleared.includes(k)) }; }
  /** the trial vault was cleared: the trial hub record goes with it */
  clear() {
    if (this.mode !== 'offline') return;
    this.s = fresh();
    try { this.store?.removeItem(HUB_KEY); } catch { /* nothing kept anyway */ }
  }
  /** the one-time note (a damaged record was replaced), then null */
  takeNotice(): string | null { const n = this.notice; this.notice = null; return n; }
  /** the small line under the warps (offline only) */
  label(): string { return this.mode !== 'offline' ? '' : HUB_OFFLINE_LABEL + (this.persistent ? '' : ' · เบราว์เซอร์นี้ไม่เก็บ ปิดหน้าแล้วหาย'); }
}
