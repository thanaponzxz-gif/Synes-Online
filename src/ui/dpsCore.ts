// DES-035 par.C: the live damage meter, counting part (pure). One real player today; rows are keyed by player id so a party fits later.
// Damage counted = HP the enemy really lost (overkill, heals and pulls are not damage). DPS5s = the last 150 ticks x 30 / 150, the
// window padded with zeros. A round opens on the first hit, keeps counting time through silence, and freezes after 300 silent ticks.
export const DPS = { windowTicks: 150, tps: 30, idleTicks: 300, uiEvery: 6 } as const;
export const DPS_KINDS = ['attack', 'spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom'] as const; // tie order: attack, 1, 2, 3, ult
export type DpsKind = (typeof DPS_KINDS)[number];
export interface DpsRow { kind: DpsKind; total: number; hits: number; share: number }

export function effective(amount: number, hpBefore: number): number { return amount <= 0 || hpBefore <= 0 ? 0 : amount > hpBefore ? hpBefore : amount; }

export class DpsCore {
  private ring = new Float64Array(DPS.windowTicks); private ringTick = -1;
  private total = new Map<DpsKind, number>(); private hits = new Map<DpsKind, number>();
  start = -1; last = -1; end = -1; sum = 0;
  reset() { this.ring.fill(0); this.ringTick = -1; this.total.clear(); this.hits.clear(); this.start = this.last = this.end = -1; this.sum = 0; }
  private roll(tick: number) {
    if (this.ringTick < 0 || tick - this.ringTick >= DPS.windowTicks) this.ring.fill(0);
    else for (let t = this.ringTick + 1; t <= tick; t++) this.ring[t % DPS.windowTicks] = 0;
    if (tick > this.ringTick) this.ringTick = tick;
  }
  /** call once per sim tick (also with no hit), then `add` for each hit of that tick */
  tick(tick: number) { this.roll(tick); if (this.start >= 0 && this.end < 0 && tick - this.last >= DPS.idleTicks) this.end = this.last + DPS.idleTicks; }
  add(tick: number, kind: string, amount: number) {
    if (!(amount > 0) || !(DPS_KINDS as readonly string[]).includes(kind)) return;
    const k = kind as DpsKind;
    if (this.start < 0 || this.end >= 0) { this.total.clear(); this.hits.clear(); this.sum = 0; this.start = tick; this.end = -1; } // a hit after a frozen round opens a new one
    this.roll(tick); this.ring[tick % DPS.windowTicks] += amount;
    this.total.set(k, (this.total.get(k) ?? 0) + amount); this.hits.set(k, (this.hits.get(k) ?? 0) + 1);
    this.sum += amount; this.last = tick;
  }
  dps5(tick: number): number { if (this.ringTick < 0 || tick - this.ringTick >= DPS.windowTicks) return 0; let s = 0; for (const v of this.ring) s += v; return (s * DPS.tps) / DPS.windowTicks; }
  dpsRound(tick: number): number { if (this.start < 0) return 0; const t = this.end >= 0 ? this.end : tick; return (this.sum * DPS.tps) / (t - this.start + 1); }
  rows(): DpsRow[] { return DPS_KINDS.map((kind) => { const total = this.total.get(kind) ?? 0; return { kind, total, hits: this.hits.get(kind) ?? 0, share: this.sum > 0 ? total / this.sum : 0 }; }); }
  /** the kind with the largest round total (ties: attack, 1, 2, 3, ult); null with no damage */
  top(): DpsRow | null { let best: DpsRow | null = null; for (const r of this.rows()) if (r.total > 0 && (!best || r.total > best.total)) best = r; return best; }
}
