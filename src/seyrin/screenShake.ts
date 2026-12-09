// DES-030 (team A, owner 2026-12-03): the screen shake of `ninja-roam-1`, pure: no engine, no DOM, no random.
// It replaces the 1-1.5 px camera impulse of DES-007 par.8.4.4 (src/seyrin/camImpulse.ts is kept only as that round's record).
// One controller for the whole screen: a fixed wave, amplitude A in CSS px at 844x390 (x the screen factor S by the caller),
// a direction in the screen plane and an age in 30 Hz ticks, all from the table below. Skills shake on their attack-pulse even
// when they hit nothing. Nothing is summed or queued; ages come from the picture's tick + alpha. Nothing here goes into the sim.
import type { SimEvent, NinjaActionKind } from '../../shared/sim/world.ts';

/** D = the attack's direction in the screen plane, V = vertical, H = horizontal */
export type ShakeDir = 'D' | '-D' | 'V' | 'H';
export interface ShakeAsk { a: number; dir: ShakeDir; ticks: number; /** exempt from the 3-tick gap: player hit, pillar break, boss death */ urgent?: boolean; actionId?: number; key?: string }

export const SHAKE = {
  capPx: 12, gapTicks: 3,
  strength: { off: 0, light: 0.4, full: 1 } as const,
  combo: [[0, 4], [0, 4], [4, 4]] as const,
  spin: [[5, 5, 'D'], [6, 5, '-D']] as const,
  knot: [7, 6] as const,
  storm: { first: [6, 5], mid: [2.5, 3], last: [9, 8], lastIndex: 6 } as const,
  loom: [[6, 3], [8, 3], [12, 9]] as const, // DES-035 par.A; DES-040 §5 (team meeting 2026-12-04): the heavy blow 300 ms, vertical
  crit: [5, 5] as const, hurt: [8, 7] as const, perfect: [4, 4] as const,
  pillar: [10, 9] as const, bossStun: [6, 6] as const, bossPhase: [9, 9] as const, bossRoar: [5, 8] as const, bossDeath: [12, 12] as const,
} as const;
export type ShakeStrength = keyof typeof SHAKE.strength;
/** value / A at normalised time */
const KEYS: readonly (readonly [number, number])[] = [[0, 0], [0.12, 1], [0.3, -0.8], [0.5, 0.5], [0.72, -0.25], [1, 0]];
export function shakeWave(q: number): number {
  if (!(q > 0 && q < 1)) return 0;
  for (let i = 1; i < KEYS.length; i++) if (q <= KEYS[i][0]) { const [t0, v0] = KEYS[i - 1], [t1, v1] = KEYS[i]; return v0 + ((v1 - v0) * (q - t0)) / (t1 - t0); }
  return 0;
}

export interface ShakeCtx { playerId: number; bossId: number | null; stepOf: (actionId: number) => number | undefined }
const ask = (p: readonly [number, number], dir: ShakeDir, more?: Partial<ShakeAsk>): ShakeAsk | null => (p[0] > 0 ? { a: p[0], ticks: p[1], dir, ...more } : null);
const at = <T,>(list: readonly T[], i: number) => list[Math.min(list.length - 1, Math.max(0, i))];

/** what one sim event asks for (null = no shake): the table of DES-030 */
export function shakeOf(e: SimEvent, c: ShakeCtx): ShakeAsk | null {
  switch (e.t) {
    case 'hit': {
      if (!e.byPlayer) return e.target === c.playerId ? ask(SHAKE.hurt, 'V', { urgent: true }) : null;
      // DES-032 stage 1: an attack shakes only when it really hits (a miss is silent); one shake per (action, pulse) however many targets
      const k = e.sourceActionKind as NinjaActionKind | undefined, i = e.pulseIndex ?? 0, aid = e.sourceActionId ?? -1, id = { actionId: aid, key: `p${aid}:${i}` };
      if (!k || !(e.amount > 0)) return null;
      if (k === 'attack') return e.crit ? ask(SHAKE.crit, 'D', { actionId: aid, key: `c${aid}` }) : ask(at(SHAKE.combo, c.stepOf(aid) ?? 0), 'D', id);
      if (k === 'spin_slash') { const s = at(SHAKE.spin, i); return ask([s[0], s[1]], s[2], id); }
      if (k === 'resonant_knot') return ask(SHAKE.knot, 'D', id);
      if (k === 'chime_storm') return ask(i <= 0 ? SHAKE.storm.first : i >= SHAKE.storm.lastIndex ? SHAKE.storm.last : SHAKE.storm.mid, 'V', id);
      // DES-041 §8 the long rain (10 blows in 3.5 s): the first shakes lightly, the heavy last as before, the ones between not at all
      if (k === 'lumen_loom' && e.beats !== undefined) return i >= e.beats - 1 ? ask(at(SHAKE.loom, SHAKE.loom.length - 1), 'V', id) : i === 0 ? ask(SHAKE.loom[0], 'D', id) : null;
      if (k === 'lumen_loom') return ask(at(SHAKE.loom, i), i >= SHAKE.loom.length - 1 ? 'V' : 'D', id);
      return null;
    }
    case 'perfect': return ask(SHAKE.perfect, 'H');
    case 'pillar-break': return ask(SHAKE.pillar, 'V', { urgent: true });
    case 'stun': return e.id === c.bossId ? ask(SHAKE.bossStun, 'V') : null;
    case 'boss-phase': return ask(SHAKE.bossPhase, 'V');
    case 'boss-roar': return ask(SHAKE.bossRoar, 'V');
    case 'death': return e.id === c.bossId ? ask(SHAKE.bossDeath, 'V', { urgent: true }) : null;
    default: return null;
  }
}

/** DES-045 §5 (owner approved 2026-12-07): the light shake on Low, feedback of the player's OWN hits only (a monster's blow, the
 *  boss, pillars: nothing). Basic 1 px / 3 ticks, a skill's hit 2 px / 4 ticks, the ult's last wave 4 px / 6 ticks (its earlier
 *  waves as a skill: team B's reading). Max px per axis; a running shake yields only to a stronger one, so hits never add up. */
export function shakeOfLow(e: SimEvent, table: { basic: readonly [number, number]; skill: readonly [number, number]; ultLast: readonly [number, number] }): ShakeAsk | null {
  if (e.t !== 'hit' || !e.byPlayer || !(e.amount > 0)) return null;
  const k = e.sourceActionKind as NinjaActionKind | undefined, i = e.pulseIndex ?? 0, aid = e.sourceActionId ?? -1, id = { actionId: aid, key: `L${aid}:${i}` };
  if (k === 'attack') return ask(table.basic, 'D', id);
  if (k === 'spin_slash') return ask(table.skill, i % 2 ? '-D' : 'D', id);
  if (k === 'resonant_knot') return ask(table.skill, 'D', id);
  if (k === 'chime_storm') return ask(table.skill, 'V', id);
  if (k === 'lumen_loom') return i >= SHAKE.loom.length - 1 ? ask(table.ultLast, 'V', id) : ask(table.skill, 'D', id);
  return null;
}

export class ScreenShake {
  private start = -Infinity; private amp = 0; private dur = 1; private ux = 1; private uy = 0;
  private seen: string[] = [];
  /** all the asks of one processed tick; `dirOf` gives the screen direction (unit, y down) of an action, or null */
  tick(tick: number, asks: readonly (ShakeAsk | null)[], dirOf: (actionId: number | undefined) => readonly [number, number] | null = () => null) {
    let best: ShakeAsk | null = null;
    for (const a of asks) {
      if (!a) continue;
      if (a.key) { if (this.seen.includes(a.key)) continue; this.seen.push(a.key); if (this.seen.length > 48) this.seen.shift(); }
      if (!best || a.a > best.a || (a.a === best.a && a.ticks > best.ticks)) best = a; // ties: the longer one, then the first event
    }
    if (!best) return;
    const age = tick - this.start;
    if (age < this.dur && best.a <= this.amp) return;      // a running shake yields only to a stronger one
    if (age < SHAKE.gapTicks && !best.urgent) return;        // at least 3 ticks between starts
    this.start = tick; this.amp = Math.min(SHAKE.capPx, best.a); this.dur = best.ticks;
    if (best.dir === 'V') { this.ux = 0; this.uy = 1; }
    else if (best.dir === 'H') { this.ux = 1; this.uy = 0; }
    else {
      const d = dirOf(best.actionId), l = d ? Math.hypot(d[0], d[1]) : 0, s = best.dir === '-D' ? -1 : 1;
      if (d && l >= 0.001) { this.ux = (s * d[0]) / l; this.uy = (s * d[1]) / l; } else { this.ux = s; this.uy = 0; }
    }
  }
  reset() { this.start = -Infinity; this.amp = 0; }
  /** offset in px (x S x strength `k`) at render tick t, written to out; k 0 (off, Low, reduced motion) = always 0 */
  offset(t: number, k: number, out: { x: number; y: number }) {
    const v = k > 0 ? this.amp * k * shakeWave((t - this.start) / this.dur) : 0;
    out.x = v * this.ux; out.y = v * this.uy;
    return out;
  }
}

const KEY = 'synes.shake';
/** the menu's choice, remembered; full by default */
export function loadShakeStrength(): ShakeStrength {
  try { const v = localStorage.getItem(KEY); if (v === 'off' || v === 'light' || v === 'full') return v; } catch { /* private mode */ }
  return 'full';
}
export function saveShakeStrength(v: ShakeStrength) { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } }
