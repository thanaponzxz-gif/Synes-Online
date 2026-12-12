// REBORN VFX Director (VFX_SYSTEM_PLAN section 3). Engine-free. ADAPT of Gen-1 fxV2Core (event intake, one record per action),
// fxV2Lib (a layer = data, a particle = a pure function of seed / index / age) and fireUlt (meteor plan), rewritten for 2D draw items.
//
// Contract: evaluate(tick, alpha) is a PURE function of (events with event.tick <= tick, tick, alpha, definitions, tier).
// So seek, replay, repeat and restart give identical output; an event from the future cannot leak into the picture; a duplicate event
// is dropped by its key. State (events, seeds, spot plans) lives here, never in the adapter. The Director never reads or writes the sim.
import type { VfxEvent } from '../../view/dto/vfxEvents';
import { compareEvents, eventKey } from '../../view/dto/vfxEvents';
import { applyGuard, DEFAULT_VIEW_AREA_M2, type GuardResult } from './guard';
import { at, clamp, evalCurve, flipFrame, lerp } from './hash';
import { flightOf, planSpots, sparkOf, type Spot } from './emitter';
import { parseEffectDef } from './effectDef';
import { ObjectPool } from './pool';
import {
  ALLOWED_LAYERS, TIER_CAPS, type ComponentDef, type CutClass, type EffectDef, type PartRole, type Tier, type VfxDrawItem,
} from './types';

export interface DirectorOptions {
  defs?: readonly EffectDef[];
  tier?: Tier;
  /** ground area (m^2) the camera shows: the divisor of every coverage number */
  viewAreaM2?: number;
  /** most simultaneous action records (the latest ones win) */
  maxRecords?: number;
}

export interface DirectorStats {
  rawItems: number;
  guard: GuardResult;
  poolCap: number;
  poolReservedCore: number;
  poolHighWater: number;
  poolRefused: number;
  rejectedLayer: number;
  duplicateEvents: number;
  ignoredEvents: number;
  recordsOver: number;
}

interface Rec {
  key: string;
  def: EffectDef;
  start: VfxEvent;
  pulses: VfxEvent[];
  cancelTick: number;
  endTick: number;
  spots: readonly Spot[];
}

const blankItem = (): VfxDrawItem => ({
  id: '', assetId: '', frame: 0, tint: 0, blend: 'normal', space: 'ground', layer: 1, sortKey: 0, tieOrder: 0,
  x: 0, y: 0, z: 0, scale: 1, size: 1, stretch: 1, rotation: 0, opacity: 1,
  cut: 'core', ult: false, part: 'plain', secondary: false, recordKey: '',
});
const RESERVED_CORE = 16;
const emptyGuard = (): GuardResult => ({ kept: 0, droppedDetail: 0, droppedField: 0, trailsShortened: 0, droppedMeteor: 0, coreOverBudget: false, sprites: 0, coverage: 0, additive: 0, maxUltCoverage: 0 });

export class VfxDirector {
  private readonly defs = new Map<string, EffectDef>();
  private events: VfxEvent[] = [];
  private readonly keys = new Set<string>();
  private readonly plans = new Map<string, readonly Spot[]>();
  private tierNow: Tier;
  private readonly viewArea: number;
  private pool!: ObjectPool<VfxDrawItem>;
  private readonly recPool: ObjectPool<Rec>;
  private scratch: VfxDrawItem[] = [];
  private duplicates = 0;
  private ignored = 0;
  private rejectedLayer = 0;
  private recordsOver = 0;
  private lastGuard: GuardResult = emptyGuard();
  private lastRaw = 0;

  constructor(opts: DirectorOptions = {}) {
    this.tierNow = opts.tier ?? 'medium';
    this.viewArea = opts.viewAreaM2 ?? DEFAULT_VIEW_AREA_M2;
    this.recPool = new ObjectPool<Rec>(
      () => ({ key: '', def: undefined as unknown as EffectDef, start: undefined as unknown as VfxEvent, pulses: [], cancelTick: Infinity, endTick: Infinity, spots: [] }),
      (r) => { r.pulses.length = 0; r.cancelTick = Infinity; r.endTick = Infinity; },
      Math.max(2, (opts.maxRecords ?? 32) + 1), 1,
    );
    this.buildPool();
    for (const d of opts.defs ?? []) this.addDef(d);
  }

  get tier(): Tier { return this.tierNow; }
  /** the tier changes pictures only: never the events, the pulse ticks or anything the sim sees */
  setTier(t: Tier): void { if (t !== this.tierNow) { this.tierNow = t; this.buildPool(); } }

  private buildPool(): void {
    const cap = TIER_CAPS[this.tierNow].sprites * 2; // raw candidates; the guard then trims to the tier's real cap
    this.pool = new ObjectPool<VfxDrawItem>(blankItem, (o) => { o.stretch = 1; o.rotation = 0; o.opacity = 1; o.frame = 0; o.y = 0; o.secondary = false; o.part = 'plain'; }, cap, RESERVED_CORE);
  }

  /** Validates (layer 5/6 and every layer other than 1/2/4 are refused) and registers a definition. Throws EffectDefError. */
  addDef(def: EffectDef): void { this.defs.set(def.actionId, parseEffectDef(def)); }

  /** Takes one event or a batch. Returns how many were new. Duplicates (same key) are dropped, first wins; events of unknown actions are ignored. */
  ingest(input: VfxEvent | readonly VfxEvent[]): number {
    const list = Array.isArray(input) ? (input as readonly VfxEvent[]) : [input as VfxEvent];
    let added = 0;
    for (const e of list) {
      const k = eventKey(e);
      if (this.keys.has(k)) { this.duplicates++; continue; }
      this.keys.add(k);
      if (!this.defs.has(e.actionId)) { this.ignored++; continue; }
      let lo = 0, hi = this.events.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (compareEvents(this.events[mid], e) <= 0) lo = mid + 1; else hi = mid; }
      this.events.splice(lo, 0, e);
      added++;
    }
    return added;
  }

  /** forgets every event (a restart); definitions and tier stay */
  reset(): void { this.events = []; this.keys.clear(); this.plans.clear(); this.duplicates = 0; this.ignored = 0; this.rejectedLayer = 0; this.recordsOver = 0; }

  stats(): DirectorStats {
    return {
      rawItems: this.lastRaw, guard: this.lastGuard, poolCap: this.pool.cap, poolReservedCore: this.pool.reservedCore, poolHighWater: this.pool.highWater,
      poolRefused: this.pool.refusedCount, rejectedLayer: this.rejectedLayer, duplicateEvents: this.duplicates, ignoredEvents: this.ignored, recordsOver: this.recordsOver,
    };
  }

  private buildRecords(tick: number): Rec[] {
    this.recPool.releaseAll();
    const starts = this.events.filter((e) => e.kind === 'start' && e.tick <= tick);
    const recs: Rec[] = [];
    const from = Math.max(0, starts.length - (this.recPool.cap - 1));
    this.recordsOver += from;
    for (let si = from; si < starts.length; si++) {
      const s = starts[si];
      const r = this.recPool.acquire(true);
      if (!r) break;
      let nextTick = Infinity;
      for (let j = si + 1; j < starts.length; j++) if (starts[j].runId === s.runId && starts[j].actionId === s.actionId) { nextTick = starts[j].tick; break; }
      const def = this.defs.get(s.actionId) as EffectDef;
      r.key = `${s.runId}|${s.actionId}|${s.tick}`;
      r.def = def; r.start = s;
      for (const e of this.events) {
        if (e.tick > tick) break;
        if (e.runId !== s.runId || e.actionId !== s.actionId || e.tick < s.tick || e.tick >= nextTick) continue;
        if (e.kind === 'pulse') r.pulses.push(e);
        else if (e.kind === 'cancel' && r.cancelTick === Infinity) r.cancelTick = e.tick;
        else if (e.kind === 'end' && r.endTick === Infinity) r.endTick = e.tick;
      }
      if (def.meteor) {
        let sp = this.plans.get(r.key);
        if (!sp) { sp = planSpots(s, def.meteor); this.plans.set(r.key, sp); }
        r.spots = sp;
      } else r.spots = [];
      recs.push(r);
    }
    return recs;
  }

  /** The picture at sim tick `tick` plus `alpha` (0 <= alpha < 1) of the way to the next. The returned array is reused by the next call. */
  evaluate(tick: number, alpha = 0): readonly VfxDrawItem[] {
    const tier = this.tierNow, t = tick + clamp(alpha, 0, 0.999999);
    this.pool.releaseAll();
    this.scratch.length = 0;
    for (const r of this.buildRecords(tick)) this.evalRecord(r, tier, tick, t);
    this.lastRaw = this.scratch.length;
    const g = applyGuard(this.scratch, this.scratch.length, tier, this.viewArea);
    this.scratch.length = g.n;
    this.lastGuard = g.result;
    this.scratch.sort((a, b) => a.layer - b.layer || a.sortKey - b.sortKey || a.tieOrder - b.tieOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return this.scratch;
  }

  // ---------------------------------------------------------------------------------------------------------------------------
  private evalRecord(r: Rec, tier: Tier, tick: number, t: number): void {
    const def = r.def, S = r.start, B = S.tick, m = def.meteor;
    const cancelled = r.cancelTick <= tick;
    r.def.components.forEach((c, ci) => {
      const v = c.tiers?.[tier];
      if (v && v.enabled === false) return;
      if (c.trigger === 'start') {
        if (cancelled) return;
        const dur = c.track.duration === 'untilEnd' ? def.endOffset - c.track.start : c.track.duration;
        const age = t - (B + c.track.start);
        if (age < 0 || age >= dur) return;
        if (c.track.duration === 'untilEnd' && r.endTick <= tick) return;
        this.put(r, c, ci, `${r.key}|${c.id}`, 0, 0, false, S.centre.x, 0, S.centre.z, age, dur, 1, 1, 0, 1);
      } else if (c.trigger === 'pulse') {
        if (cancelled) return;
        for (const p of r.pulses) {
          if (p.tick > r.cancelTick) continue;
          const wave = p.ordinal - 1;
          const dur = c.track.duration === 'untilEnd' ? def.endOffset - c.track.start : c.track.duration;
          const age = t - (p.tick + c.track.start);
          if (age < 0 || age >= dur) continue;
          const anchor = c.anchor ?? 'spot';
          if (!m || anchor === 'centre') {
            this.put(r, c, ci, `${r.key}|${c.id}|w${wave}`, wave, 0, false, S.centre.x, 0, S.centre.z, age, dur, 1, 1, 0, 1);
            continue;
          }
          const count = at(m.counts[tier], wave);
          for (const sp of r.spots) {
            if (sp.wave !== wave || sp.idx >= count || (anchor === 'primarySpot' && sp.idx !== 0)) continue;
            if (c.emitter && c.emitter.type === 'burst') {
              const n = c.emitter.count[tier];
              const norm = clamp(age / dur, 0, 1), out = 1 - (1 - norm) * (1 - norm);
              for (let k = 0; k < n; k++) {
                const sk = sparkOf(S.visualSeed, wave, sp.idx, k);
                const d = c.emitter.radius * sk.speed * out;
                this.put(r, c, ci, `${r.key}|${c.id}|w${wave}m${sp.idx}s${k}`, wave, sp.idx, sp.secondary,
                  sp.x + Math.cos(sk.angle) * d, c.emitter.rise * sk.speed * out, sp.z + Math.sin(sk.angle) * d, age, dur, 1, 1, 0, 1);
              }
            } else {
              this.put(r, c, ci, `${r.key}|${c.id}|w${wave}m${sp.idx}`, wave, sp.idx, sp.secondary, sp.x, 0, sp.z, age, dur, sp.secondary ? m.secondaryK : 1, 1, 0, 1);
            }
          }
        }
      } else if (m && c.emitter && c.emitter.type === 'meteor') {
        const count = (w: number) => at(m.counts[tier], w);
        for (const sp of r.spots) {
          if (sp.idx >= count(sp.wave)) continue;
          const f = flightOf(S, m, sp.wave, sp.idx);
          const launch = B + f.launch, land = B + f.land;
          let tEff = t, fade = 1;
          if (cancelled) {
            const C = r.cancelTick;
            if (launch > C || land <= C) continue; // not launched yet, or already landed (impact cleared by the cancel)
            const since = t - C;
            if (since >= m.cancelFade) continue;
            fade = 1 - since / Math.max(1e-9, m.cancelFade);
            tEff = C;
          } else if (t >= land) continue; // the impact (from the real pulse event) takes over at the pulse tick
          if (tEff < launch) continue;
          const u = clamp((tEff - launch) / (land - launch), 0, 1), p = Math.pow(u, m.ease);
          const fx = sp.x + m.from.dx, fz = sp.z + m.from.dz;
          const x = lerp(fx, sp.x, p), z = lerp(fz, sp.z, p), y = m.from.y * (1 - p);
          const rot = Math.atan2(0 - m.from.y, -m.from.dx); // direction of travel in the (x, height) plane
          const sec = sp.secondary ? m.secondaryK : 1;
          const stretch = c.emitter.part === 'trail' ? at(m.trailLen, sp.wave) * sec : 1;
          this.put(r, c, ci, `${r.key}|${c.id}|w${sp.wave}m${sp.idx}`, sp.wave, sp.idx, sp.secondary, x, y, z, t - launch, land - launch, sec, stretch, rot, fade, u);
        }
      }
    });
  }

  /** builds one draw item into the pool. `norm` (optional) overrides the normalised age used by the curves. */
  private put(r: Rec, c: ComponentDef, ci: number, id: string, wave: number, idx: number, secondary: boolean,
    x: number, y: number, z: number, age: number, dur: number, sizeMul: number, stretch: number, rotation: number, opacityMul: number, norm?: number): void {
    if (!ALLOWED_LAYERS.includes(c.layer)) { this.rejectedLayer++; return; }
    const cut: CutClass = c.cut === 'core' && secondary ? 'meteor' : c.cut;
    const it = this.pool.acquire(cut === 'core');
    if (!it) return;
    const n = norm ?? clamp(age / dur, 0, 1);
    const v = c.tiers?.[this.tierNow];
    const waveK = c.waveScale ? at(c.waveScale, wave) : 1;
    it.id = id; it.assetId = c.assetId; it.tint = c.tint; it.blend = c.blend; it.space = c.space; it.layer = c.layer;
    it.frame = c.frames ? flipFrame(age, c.frames.fps, c.frames.count, c.frames.loop) : 0;
    it.x = x; it.y = y; it.z = z; it.sortKey = z; it.tieOrder = ci;
    it.size = c.size;
    it.scale = evalCurve(c.curves?.scale, n, 1) * waveK * sizeMul * (v?.sizeK ?? 1);
    it.stretch = stretch;
    it.rotation = rotation + evalCurve(c.curves?.rotation, n, 0);
    it.opacity = clamp(evalCurve(c.curves?.opacity, n, 1) * (v?.opacityK ?? 1) * opacityMul, 0, 1);
    it.cut = cut; it.ult = r.def.class === 'ultimate'; it.secondary = secondary; it.recordKey = r.key;
    it.part = c.emitter && c.emitter.type === 'meteor' ? (c.emitter.part as PartRole) : 'plain';
    this.scratch.push(it);
  }
}
