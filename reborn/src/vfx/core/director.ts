// REBORN VFX Director (VFX_SYSTEM_PLAN section 3). Engine-free. ADAPT of Gen-1 fxV2Core (event intake, one record per action),
// fxV2Lib (a layer = data, a particle = a pure function of seed / index / age) and fireUlt (meteor plan), rewritten for 2D draw items.
//
// Contract: evaluate(tick, alpha) is a PURE function of (events with event.tick <= tick, tick, alpha, definitions, tier).
// So seek, replay, repeat and restart give identical output; an event from the future cannot leak into the picture; a duplicate event
// is dropped by its key. State (events, seeds, spot plans) lives here, never in the adapter. The Director never reads or writes the sim.
//
// TODO(design, not implemented on purpose): 'hit' events are ignored. VFX_ASSET_SPEC section 4 says hit sparks only on REAL hits; drawing them is a
// visual-behaviour decision (which component, which cut class) for team A / the owner. Do not add it here without a design.
//
// Memory: events are kept compactly, indexed once per (run, action) at ingest. Per-record caches (pulse list + spot plan) are bounded and
// rebuilt on demand (same result). pruneBefore(tick) drops old finished records for a very long session.
import type { VfxEvent } from '../../view/dto/vfxEvents';
import { compareEvents, eventKey } from '../../view/dto/vfxEvents';
import { applyGuard, DEFAULT_VIEW_AREA_M2, type GuardResult } from './guard';
import { at, clamp, evalCurve, flipFrame, lerp } from './hash';
import { fallbackSpot, flightOf, planSpots, sparkOf, type Spot } from './emitter';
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
  /** most per-record caches (pulse list + spot plan) kept; older ones are rebuilt on demand, so the picture never changes. default max(256, 8 x maxRecords) */
  cacheRecords?: number;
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
  /** records over maxRecords (older ones not drawn) in the MOST RECENT evaluate. A gauge: evaluating the same tick twice does not add up */
  recordsOver: number;
  /** the largest recordsOver seen since construction / reset */
  recordsOverPeak: number;
  cachedRecords: number;
}

/** sizes of the structures that grow with the event count (for soak tests and the debug overlay) */
export interface DirectorSizes { events: number; starts: number; keys: number; actions: number; cachedRecords: number }

/** one record = one `start` event plus the events up to the next start of the same (run, action). Compact: references to events, a spot plan built lazily. */
interface Rec {
  key: string;
  version: number;
  def: EffectDef;
  start: VfxEvent;
  pulses: VfxEvent[];
  cancelTick: number;
  endTick: number;
  spots: readonly Spot[] | null;
  fallback: Map<number, Spot[]> | null;
  usedFrame: number;
}

/** every event of one (run, action), sorted. `version` bumps on ingest so cached records know they are stale. */
interface Act { key: string; actionId: string; events: VfxEvent[]; version: number }
interface StartRef { ev: VfxEvent; act: Act; rec: Rec | null }

const blankItem = (): VfxDrawItem => ({
  id: '', assetId: '', frame: 0, tint: 0, blend: 'normal', space: 'ground', layer: 1, sortKey: 0, tieOrder: 0,
  x: 0, y: 0, z: 0, scale: 1, size: 1, stretch: 1, rotation: 0, opacity: 1,
  cut: 'core', ult: false, part: 'plain', secondary: false, recordKey: '',
});
const RESERVED_CORE = 16;
/** a meteor whose real pulse has not arrived stays on its landing spot at most this many ticks past the planned landing (never forever) */
const HOLD_MAX_TICKS = 12;
/** pruneBefore keeps a record whose last sign of life (start + endOffset, last event) is within this many ticks of the floor */
const PRUNE_TAIL_TICKS = 48;
const emptyGuard = (): GuardResult => ({ kept: 0, droppedDetail: 0, droppedField: 0, trailsShortened: 0, droppedMeteor: 0, coreOverBudget: false, sprites: 0, coverage: 0, additive: 0, maxUltCoverage: 0 });

/** total order, independent of the order events were ingested in */
function cmp(a: VfxEvent, b: VfxEvent): number {
  return compareEvents(a, b) || (a.runId < b.runId ? -1 : a.runId > b.runId ? 1 : 0) || (a.actionId < b.actionId ? -1 : a.actionId > b.actionId ? 1 : 0);
}
/** first index whose element is > e */
function upper(list: readonly VfxEvent[], e: VfxEvent): number {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cmp(list[mid], e) <= 0) lo = mid + 1; else hi = mid; }
  return lo;
}

export class VfxDirector {
  private readonly defs = new Map<string, EffectDef>();
  private readonly acts = new Map<string, Act>();
  private starts: StartRef[] = [];
  private readonly keys = new Set<string>();
  private floor = -Infinity;
  private tierNow: Tier;
  private readonly viewArea: number;
  private readonly maxRec: number;
  private readonly cacheCap: number;
  private cached = 0;
  private frameNo = 0;
  private pass = 0;
  private pool!: ObjectPool<VfxDrawItem>;
  private scratch: VfxDrawItem[] = [];
  private readonly active: Rec[] = [];
  private duplicates = 0;
  private ignored = 0;
  private rejectedLayer = 0;
  private over = 0;
  private overPeak = 0;
  private lastGuard: GuardResult = emptyGuard();
  private lastRaw = 0;

  constructor(opts: DirectorOptions = {}) {
    this.tierNow = opts.tier ?? 'medium';
    this.viewArea = opts.viewAreaM2 ?? DEFAULT_VIEW_AREA_M2;
    this.maxRec = Math.max(1, opts.maxRecords ?? 32);
    this.cacheCap = Math.max(this.maxRec + 1, opts.cacheRecords ?? Math.max(256, this.maxRec * 8));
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

  /** Validates (layer 5/6 and every layer other than 1/2/4 are refused) and registers a definition. Throws EffectDefError.
   *  Events ingested earlier for this action were ignored (and not remembered): ingest them again. */
  addDef(def: EffectDef): void {
    this.defs.set(def.actionId, parseEffectDef(def));
    for (const a of this.acts.values()) a.version++; // cached records point at the old definition
  }

  /** Takes one event or a batch. Returns how many were new. Duplicates (same key) are dropped, first wins; events of unknown actions are ignored
   *  (not remembered, so they can be ingested again after addDef); events before the pruneBefore floor are ignored. */
  ingest(input: VfxEvent | readonly VfxEvent[]): number {
    const list = Array.isArray(input) ? (input as readonly VfxEvent[]) : [input as VfxEvent];
    let added = 0;
    for (const e of list) {
      if (!this.defs.has(e.actionId) || e.tick < this.floor) { this.ignored++; continue; }
      const k = eventKey(e);
      if (this.keys.has(k)) { this.duplicates++; continue; }
      this.keys.add(k);
      const ak = `${e.runId}|${e.actionId}`;
      let act = this.acts.get(ak);
      if (!act) { act = { key: ak, actionId: e.actionId, events: [], version: 0 }; this.acts.set(ak, act); }
      act.events.splice(upper(act.events, e), 0, e);
      act.version++;
      if (e.kind === 'start') {
        let lo = 0, hi = this.starts.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (cmp(this.starts[mid].ev, e) <= 0) lo = mid + 1; else hi = mid; }
        this.starts.splice(lo, 0, { ev: e, act, rec: null });
      }
      added++;
    }
    return added;
  }

  /** forgets every event (a restart); definitions and tier stay */
  reset(): void {
    this.acts.clear(); this.starts = []; this.keys.clear(); this.cached = 0; this.floor = -Infinity;
    this.duplicates = 0; this.ignored = 0; this.rejectedLayer = 0; this.over = 0; this.overPeak = 0;
  }

  /** Drops the events of records that finished well before `floorTick` (start + endOffset and the last event, plus a tail) so a long session stays bounded.
   *  The caller promises never to evaluate a tick below `floorTick` again (no seek back past it) and not to ingest events older than it (they are ignored).
   *  Everything at or after the floor is picture-identical to a director that never pruned. Returns the number of events dropped. */
  pruneBefore(floorTick: number): number {
    this.floor = Math.max(this.floor, floorTick);
    let dropped = 0;
    const deadStarts = new Set<VfxEvent>();
    for (const [ak, act] of [...this.acts]) {
      const ev = act.events, keep: VfxEvent[] = [];
      const end = this.defs.get(act.actionId)?.endOffset ?? 0;
      let i = 0;
      while (i < ev.length) {
        let j = i + 1;
        while (j < ev.length && ev[j].kind !== 'start') j++;
        const first = ev[i];
        const lastTick = ev[j - 1].tick;
        const life = first.kind === 'start' ? Math.max(first.tick + end, lastTick) : lastTick;
        if (life + PRUNE_TAIL_TICKS < floorTick) {
          for (let q = i; q < j; q++) this.keys.delete(eventKey(ev[q]));
          if (first.kind === 'start') deadStarts.add(first);
          dropped += j - i;
        } else for (let q = i; q < j; q++) keep.push(ev[q]);
        i = j;
      }
      if (keep.length === 0) this.acts.delete(ak);
      else if (keep.length !== ev.length) { act.events = keep; act.version++; }
    }
    if (deadStarts.size > 0) {
      const live: StartRef[] = [];
      for (const s of this.starts) { if (deadStarts.has(s.ev)) { if (s.rec) this.cached--; } else live.push(s); }
      this.starts = live;
    }
    return dropped;
  }

  sizes(): DirectorSizes {
    let events = 0;
    for (const a of this.acts.values()) events += a.events.length;
    return { events, starts: this.starts.length, keys: this.keys.size, actions: this.acts.size, cachedRecords: this.cached };
  }

  stats(): DirectorStats {
    return {
      rawItems: this.lastRaw, guard: this.lastGuard, poolCap: this.pool.cap, poolReservedCore: this.pool.reservedCore, poolHighWater: this.pool.highWater,
      poolRefused: this.pool.refusedCount, rejectedLayer: this.rejectedLayer, duplicateEvents: this.duplicates, ignoredEvents: this.ignored,
      recordsOver: this.over, recordsOverPeak: this.overPeak, cachedRecords: this.cached,
    };
  }

  /** the record of one start event: pulses / cancel / end up to the next start of the same (run, action). Cached; rebuilt when its action changed. */
  private recOf(ref: StartRef): Rec {
    const act = ref.act;
    let r = ref.rec;
    if (r && r.version === act.version) return r;
    const s = ref.ev;
    if (!r) {
      r = { key: `${s.runId}|${s.actionId}|${s.tick}`, version: 0, def: undefined as unknown as EffectDef, start: s, pulses: [], cancelTick: Infinity, endTick: Infinity, spots: null, fallback: null, usedFrame: 0 };
      ref.rec = r; this.cached++;
    }
    r.version = act.version; r.def = this.defs.get(s.actionId) as EffectDef;
    r.pulses = []; r.cancelTick = Infinity; r.endTick = Infinity; r.spots = null; r.fallback = null;
    const ev = act.events;
    for (let j = upper(ev, s); j < ev.length && ev[j].kind !== 'start'; j++) {
      const e = ev[j];
      if (e.kind === 'pulse') r.pulses.push(e);
      else if (e.kind === 'cancel' && r.cancelTick === Infinity) r.cancelTick = e.tick;
      else if (e.kind === 'end' && r.endTick === Infinity) r.endTick = e.tick;
    }
    return r;
  }

  private spotsOf(r: Rec): readonly Spot[] {
    if (!r.spots) r.spots = r.def.meteor ? planSpots(r.start, r.def.meteor) : [];
    return r.spots;
  }

  /** impact spot for a pulse whose ordinal is not in the plan: from the event shape, never lost */
  private fallbackOf(r: Rec, wave: number): readonly Spot[] {
    if (!r.fallback) r.fallback = new Map();
    let l = r.fallback.get(wave);
    if (!l) { l = [fallbackSpot(r.start, r.def.meteor as NonNullable<EffectDef['meteor']>, wave, this.spotsOf(r))]; r.fallback.set(wave, l); }
    return l;
  }

  private trimCache(): void {
    for (const s of this.starts) if (s.rec && s.rec.usedFrame < this.frameNo) { s.rec = null; this.cached--; }
  }

  /** The picture at sim tick `tick` plus `alpha` (0 <= alpha < 1) of the way to the next. The returned array is reused by the next call. */
  evaluate(tick: number, alpha = 0): readonly VfxDrawItem[] {
    const tier = this.tierNow, t = tick + clamp(alpha, 0, 0.999999);
    this.pool.releaseAll();
    this.scratch.length = 0;
    this.frameNo++;
    // starts are sorted by tick: those at or before `tick` are a prefix
    let lo = 0, hi = this.starts.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.starts[mid].ev.tick <= tick) lo = mid + 1; else hi = mid; }
    const from = Math.max(0, lo - this.maxRec);
    this.over = from; if (from > this.overPeak) this.overPeak = from;
    this.active.length = 0;
    for (let i = from; i < lo; i++) { const r = this.recOf(this.starts[i]); r.usedFrame = this.frameNo; this.active.push(r); }
    // core items of EVERY record first, then the rest: decoration of one record can never take the slot of another record's core impact
    for (this.pass = 0; this.pass < 2; this.pass++) for (const r of this.active) this.evalRecord(r, tier, tick, t);
    if (this.cached > this.cacheCap) this.trimCache();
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
    const waves = m ? m.pulseOffsets.length : 0;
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
          if (p.tick > tick) break; // an event from the future never shows (pulses are sorted by tick)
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
          // a pulse whose ordinal is outside the plan still gets its impact, from the event shape (never lost)
          const spots = wave >= 0 && wave < waves ? this.spotsOf(r) : this.fallbackOf(r, wave);
          const count = at(m.counts[tier], wave);
          for (const sp of spots) {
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
        for (const sp of this.spotsOf(r)) {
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
          } else {
            // the real pulse (ordinal = wave + 1) takes over at ITS tick: a pulse later than planned keeps the head on the spot until it arrives
            // (at most HOLD_MAX_TICKS, and not past the end event); an earlier pulse ends the flight early.
            let pt = Infinity;
            for (const p of r.pulses) { if (p.tick > tick) break; if (p.ordinal === sp.wave + 1) { pt = p.tick; break; } }
            if (t >= pt) continue;
            if (t >= land && (r.endTick <= tick || t >= land + HOLD_MAX_TICKS)) continue;
          }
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

  /** builds one draw item into the pool. `norm` (optional) overrides the normalised age used by the curves. Pass 0 builds only core items, pass 1 the rest. */
  private put(r: Rec, c: ComponentDef, ci: number, id: string, wave: number, idx: number, secondary: boolean,
    x: number, y: number, z: number, age: number, dur: number, sizeMul: number, stretch: number, rotation: number, opacityMul: number, norm?: number): void {
    const cut: CutClass = c.cut === 'core' && secondary ? 'meteor' : c.cut;
    if ((cut === 'core') !== (this.pass === 0)) return;
    if (!ALLOWED_LAYERS.includes(c.layer)) { this.rejectedLayer++; return; }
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
