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
import { fallbackSpot, flightInto, planSpots, sparkInto, type Flight, type Spark, type Spot } from './emitter';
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
  /** core requests the pool refused (cumulative since the pool was built). Should stay 0: the pool is sized for maxRecords x the most core items a definition can make */
  poolCoreRefused: number;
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
  /** last tick (inclusive) at which this record can still put anything on screen (same formula the prune uses) */
  visibleUntil: number;
  /** draw-item id strings, built once per (component, wave, meteor, spark) and reused every frame */
  ids: Map<number, string>;
}

/** what a definition says about how long it lives and how many core items it can make; computed once per addDef */
interface DefInfo {
  /** longest start-trigger component end, from the start tick */
  startEnd: number;
  /** longest pulse-trigger component end, from the pulse tick */
  pulseEnd: number;
  /** flight components: last planned landing + the hold, from the start tick (0 without flights) */
  flightEnd: number;
  /** a cancel adds this many ticks of fade (flights only) */
  fadeTail: number;
  /** most core items one record can make */
  coreMax: number;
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
/** evaluate looks this many ticks further back than the longest definition life for records that are still visible (a very late pulse can extend a record) */
const SCAN_SLACK_TICKS = 300;
/** pulses beyond the plan (or in a def without a meteor plan) the core budget allows per record before the pool reports a refusal */
const CORE_PULSE_ALLOWANCE = 4;
const sortItems = (a: VfxDrawItem, b: VfxDrawItem): number =>
  a.layer - b.layer || a.sortKey - b.sortKey || a.tieOrder - b.tieOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** draw-item id shapes: record|component, +|w<wave>, +|w<wave>m<idx>s<spark>, +|w<wave>m<idx> */
const ID_PLAIN = 0, ID_WAVE = 1, ID_SPARK = 2, ID_SPOT = 3;
const seenOrdinals = new Set<number>();

function deepFreeze<T>(o: T): T {
  if (typeof o === 'object' && o !== null && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); }
  return o;
}

/** a definition's visual lifetimes and core-item bound */
function infoOf(def: EffectDef): DefInfo {
  const m = def.meteor;
  let startEnd = 0, pulseEnd = 0, hasFlight = false, coreMax = 0;
  const waves = m ? m.pulseOffsets.length : 0;
  let spotsMax = 0;
  if (m) for (let w = 0; w < waves; w++) spotsMax += Math.max(m.counts.low[w], m.counts.medium[w], m.counts.high[w]);
  for (const c of def.components) {
    const dur = c.track.duration === 'untilEnd' ? def.endOffset - c.track.start : c.track.duration;
    const end = c.track.start + dur;
    const core = c.cut === 'core';
    if (c.trigger === 'start') { if (end > startEnd) startEnd = end; if (core) coreMax += 1; }
    else if (c.trigger === 'pulse') {
      if (end > pulseEnd) pulseEnd = end;
      if (core) {
        const per = c.emitter && c.emitter.type === 'burst' ? Math.max(1, c.emitter.count.low, c.emitter.count.medium, c.emitter.count.high) : 1;
        const places = !m || c.anchor === 'centre' ? CORE_PULSE_ALLOWANCE : c.anchor === 'primarySpot' ? waves + CORE_PULSE_ALLOWANCE : spotsMax + CORE_PULSE_ALLOWANCE;
        coreMax += places * per;
      }
    } else { hasFlight = true; if (core) coreMax += spotsMax; }
    if (c.emitter && c.emitter.type === 'meteor' && c.trigger !== 'flight') hasFlight = true;
  }
  let flightEnd = 0;
  if (m && hasFlight) for (const o of m.pulseOffsets) if (o + HOLD_MAX_TICKS > flightEnd) flightEnd = o + HOLD_MAX_TICKS;
  return { startEnd, pulseEnd, flightEnd: hasFlight ? flightEnd : 0, fadeTail: hasFlight && m ? m.cancelFade : 0, coreMax };
}

/** last tick at which a record starting at `B` can still draw something: the single formula behind both the visible-record count and pruneBefore,
 *  so a pruned director and an unpruned one always show the same picture. Conservative (it may say visible one tick too long, never too short). */
function visibleUntil(info: DefInfo, B: number, cancelTick: number, lastPulseTick: number): number {
  let e = B + Math.max(info.startEnd, info.flightEnd);
  if (lastPulseTick > -Infinity && lastPulseTick + info.pulseEnd > e) e = lastPulseTick + info.pulseEnd;
  if (cancelTick < Infinity && cancelTick + info.fadeTail > e) e = cancelTick + info.fadeTail;
  return e;
}const emptyGuard = (): GuardResult => ({ kept: 0, droppedDetail: 0, droppedField: 0, trailsShortened: 0, droppedMeteor: 0, coreOverBudget: false, sprites: 0, coverage: 0, additive: 0, maxUltCoverage: 0 });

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
  private readonly infos = new Map<string, DefInfo>();
  private scanHorizon = SCAN_SLACK_TICKS;
  private coreMaxAll = 1;
  private ready = false;
  private readonly acts = new Map<string, Act>();
  private starts: StartRef[] = [];
  private readonly keys = new Set<string>();
  private floor = -Infinity;
  /** (run|action) keys whose every record was pruned: a later pulse/cancel/end of such a run is ignored instead of becoming an orphan (bounded) */
  private readonly tomb = new Set<string>();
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
  private readonly fl: Flight = { wave: 0, idx: 0, launch: 0, land: 0 };
  private readonly spk: Spark = { angle: 0, speed: 0 };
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
    for (const d of opts.defs ?? []) this.addDef(d);
    this.ready = true;
    this.buildPool();
  }

  get tier(): Tier { return this.tierNow; }
  /** the tier changes pictures only: never the events, the pulse ticks or anything the sim sees */
  setTier(t: Tier): void { if (t !== this.tierNow) { this.tierNow = t; this.buildPool(); } }

  private buildPool(): void {
    // Non-core candidates: 2 x the tier's sprite cap (the guard then trims to the real cap). Core slots are reserved for maxRecords x the most core items one
    // definition can make, so a core item is never refused for pool reasons while the plan holds (a refusal is counted and reported as coreOverBudget).
    const reserved = Math.max(RESERVED_CORE, this.maxRec * this.coreMaxAll);
    const cap = TIER_CAPS[this.tierNow].sprites * 2 + reserved;
    this.pool = new ObjectPool<VfxDrawItem>(blankItem, (o) => { o.stretch = 1; o.rotation = 0; o.opacity = 1; o.frame = 0; o.y = 0; o.secondary = false; o.part = 'plain'; }, cap, reserved);
  }

  /** Validates (layer 5/6 and every layer other than 1/2/4 are refused) and registers a definition. Throws EffectDefError.
   *  The definition is deep-cloned and frozen: changing the caller's object afterwards cannot change the picture.
   *  Events ingested earlier for this action were ignored (and not remembered): ingest them again. */
  addDef(def: EffectDef): void {
    const own = deepFreeze(parseEffectDef(structuredClone(def)));
    const info = infoOf(own);
    this.defs.set(own.actionId, own);
    this.infos.set(own.actionId, info);
    let horizon = 0, core = 1;
    for (const i of this.infos.values()) { horizon = Math.max(horizon, i.startEnd, i.flightEnd, i.pulseEnd); core = Math.max(core, i.coreMax); }
    this.scanHorizon = horizon + SCAN_SLACK_TICKS;
    const grew = core !== this.coreMaxAll;
    this.coreMaxAll = core;
    if (this.ready && grew) this.buildPool();
    for (const a of this.acts.values()) a.version++; // cached records point at the old definition
  }

  /** Takes one event or a batch. Returns how many were new. Duplicates (same key) are dropped, first wins; events of unknown actions are ignored
   *  (not remembered, so they can be ingested again after addDef); events before the pruneBefore floor are ignored. */
  ingest(input: VfxEvent | readonly VfxEvent[]): number {
    const list = Array.isArray(input) ? (input as readonly VfxEvent[]) : [input as VfxEvent];
    let added = 0;
    for (const e of list) {
      if (!this.defs.has(e.actionId) || e.tick < this.floor) { this.ignored++; continue; }
      const ak = `${e.runId}|${e.actionId}`;
      if (e.kind !== 'start' && this.tomb.has(ak) && !this.acts.has(ak)) { this.ignored++; continue; } // late event of a record that was already pruned
      const k = eventKey(e);
      if (this.keys.has(k)) { this.duplicates++; continue; }
      this.keys.add(k);
      if (e.kind === 'start') this.tomb.delete(ak);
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
    this.acts.clear(); this.starts = []; this.keys.clear(); this.cached = 0; this.floor = -Infinity; this.tomb.clear();
    this.duplicates = 0; this.ignored = 0; this.rejectedLayer = 0; this.over = 0; this.overPeak = 0;
  }

  /** Drops the events of records that finished well before `floorTick` (start + endOffset and the last event, plus a tail) so a long session stays bounded.
   *  The caller promises never to evaluate a tick below `floorTick` again (no seek back past it) and not to ingest events older than it (they are ignored).
   *  Everything at or after the floor is picture-identical to a director that never pruned, PROVIDED the caller never sends a later pulse/cancel/end for a record
   *  that was old enough to be pruned: such a late event is ignored (counted in ignoredEvents, not kept as an orphan). A new 'start' of the same run + action begins a fresh record.
   *  Returns the number of events dropped. */
  pruneBefore(floorTick: number): number {
    this.floor = Math.max(this.floor, floorTick);
    let dropped = 0;
    const deadStarts = new Set<VfxEvent>();
    for (const [ak, act] of [...this.acts]) {
      const ev = act.events, keep: VfxEvent[] = [];
      const info = this.infos.get(act.actionId);
      let i = 0;
      while (i < ev.length) {
        let j = i + 1;
        while (j < ev.length && ev[j].kind !== 'start') j++;
        const first = ev[i];
        const lastTick = ev[j - 1].tick;
        let life = lastTick;
        if (first.kind === 'start' && info) {
          // the record's true last visible tick (every component, the last pulse, the cancel fade): the same formula evaluate uses
          let cancel = Infinity, lastPulse = -Infinity;
          for (let q = i + 1; q < j; q++) {
            if (ev[q].kind === 'pulse') lastPulse = Math.max(lastPulse, ev[q].tick);
            else if (ev[q].kind === 'cancel' && cancel === Infinity) cancel = ev[q].tick;
          }
          life = Math.max(visibleUntil(info, first.tick, cancel, lastPulse), lastTick);
        }
        if (life < floorTick) {
          for (let q = i; q < j; q++) this.keys.delete(eventKey(ev[q]));
          if (first.kind === 'start') deadStarts.add(first);
          dropped += j - i;
        } else for (let q = i; q < j; q++) keep.push(ev[q]);
        i = j;
      }
      if (keep.length === 0) {
        this.acts.delete(ak);
        if (ev.length > 0 && ev[0].kind === 'start') { this.tomb.add(ak); if (this.tomb.size > 4096) this.tomb.delete(this.tomb.values().next().value as string); }
      }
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
      poolRefused: this.pool.refusedCount, poolCoreRefused: this.pool.coreRefusedCount, rejectedLayer: this.rejectedLayer, duplicateEvents: this.duplicates, ignoredEvents: this.ignored,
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
      r = { key: `${s.runId}|${s.actionId}|${s.tick}`, version: 0, def: undefined as unknown as EffectDef, start: s, pulses: [], cancelTick: Infinity, endTick: Infinity, spots: null, fallback: null, usedFrame: 0, visibleUntil: -Infinity, ids: new Map() };
      ref.rec = r; this.cached++;
    }
    r.version = act.version; r.def = this.defs.get(s.actionId) as EffectDef;
    r.pulses = []; r.cancelTick = Infinity; r.endTick = Infinity; r.spots = null; r.fallback = null; r.ids.clear();
    const ev = act.events;
    seenOrdinals.clear();
    let lastPulse = -Infinity;
    for (let j = upper(ev, s); j < ev.length && ev[j].kind !== 'start'; j++) {
      const e = ev[j];
      // Two pulses with the same ordinal: only the FIRST (earliest tick) counts, so every draw-item id of a record stays unique.
      if (e.kind === 'pulse') { if (!seenOrdinals.has(e.ordinal)) { seenOrdinals.add(e.ordinal); r.pulses.push(e); if (e.tick > lastPulse) lastPulse = e.tick; } }
      else if (e.kind === 'cancel' && r.cancelTick === Infinity) r.cancelTick = e.tick;
      else if (e.kind === 'end' && r.endTick === Infinity) r.endTick = e.tick;
    }
    r.visibleUntil = visibleUntil(this.infos.get(s.actionId) as DefInfo, s.tick, r.cancelTick, lastPulse);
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

  /** The picture at sim tick `tick` plus `alpha` (0 <= alpha < 1) of the way to the next. The returned array is reused by the next call.
   *  A non-finite alpha counts as 0; a non-finite tick draws nothing. */
  evaluate(tick: number, alpha = 0): readonly VfxDrawItem[] {
    const tier = this.tierNow;
    this.pool.releaseAll();
    this.scratch.length = 0;
    this.frameNo++;
    if (!Number.isFinite(tick)) { this.over = 0; this.lastRaw = 0; this.lastGuard = emptyGuard(); return this.scratch; }
    const t = tick + (Number.isFinite(alpha) ? clamp(alpha, 0, 0.999999) : 0);
    // starts are sorted by tick: those at or before `tick` are a prefix
    let lo = 0, hi = this.starts.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.starts[mid].ev.tick <= tick) lo = mid + 1; else hi = mid; }
    // The latest maxRecords records that can STILL DRAW at this tick (a finished record never takes a slot from a live one). Newest first.
    this.active.length = 0;
    let over = 0;
    const minStart = tick - this.scanHorizon;
    for (let i = lo - 1; i >= 0; i--) {
      const ref = this.starts[i];
      if (ref.ev.tick < minStart) break;
      const r = this.recOf(ref);
      if (r.visibleUntil < tick) continue;
      if (this.active.length < this.maxRec) { r.usedFrame = this.frameNo; this.active.push(r); } else over++;
    }
    this.over = over; if (over > this.overPeak) this.overPeak = over;
    const refusedBefore = this.pool.coreRefusedCount;
    const act = this.active;
    // core items of EVERY record first (newest record first, so if the pool ever runs out the OLDEST record loses, never the latest action), then the rest
    // (oldest first): decoration of one record can never take the slot of another record's core impact
    this.pass = 0;
    for (let i = 0; i < act.length; i++) this.evalRecord(act[i], tier, tick, t);
    this.pass = 1;
    for (let i = act.length - 1; i >= 0; i--) this.evalRecord(act[i], tier, tick, t);
    if (this.cached > this.cacheCap) this.trimCache();
    this.lastRaw = this.scratch.length;
    const g = applyGuard(this.scratch, this.scratch.length, tier, this.viewArea);
    this.scratch.length = g.n;
    this.lastGuard = g.result;
    if (this.pool.coreRefusedCount > refusedBefore) g.result.coreOverBudget = true; // core was refused by the pool: reported, never hidden
    this.scratch.sort(sortItems);
    return this.scratch;
  }

  // ---------------------------------------------------------------------------------------------------------------------------
  private evalRecord(r: Rec, tier: Tier, tick: number, t: number): void {
    const def = r.def, S = r.start, B = S.tick, m = def.meteor;
    const cancelled = r.cancelTick <= tick;
    const waves = m ? m.pulseOffsets.length : 0;
    const comps = def.components;
    for (let ci = 0; ci < comps.length; ci++) {
      const c = comps[ci];
      const v = c.tiers?.[tier];
      if (v && v.enabled === false) continue;
      if (c.trigger === 'start') {
        if (cancelled) continue;
        const dur = c.track.duration === 'untilEnd' ? def.endOffset - c.track.start : c.track.duration;
        const age = t - (B + c.track.start);
        if (age < 0 || age >= dur) continue;
        if (c.track.duration === 'untilEnd' && r.endTick <= tick) continue;
        this.put(r, c, ci, ID_PLAIN, 0, 0, 0, false, S.centre.x, 0, S.centre.z, age, dur, 1, 1, 0, 1);
      } else if (c.trigger === 'pulse') {
        // NOTE (team A, VFX review #4): a pulse on the SAME tick as a cancel draws nothing here (a cancelled record skips every pulse component), while its
        // meteor head still fades. Left as is on purpose: which of the two should win is a design call, not a bug fix.
        if (cancelled) continue;
        const pulses = r.pulses;
        for (let pi = 0; pi < pulses.length; pi++) {
          const p = pulses[pi];
          if (p.tick > tick) break; // an event from the future never shows (pulses are sorted by tick)
          if (p.tick > r.cancelTick) continue;
          const wave = p.ordinal - 1;
          const dur = c.track.duration === 'untilEnd' ? def.endOffset - c.track.start : c.track.duration;
          const age = t - (p.tick + c.track.start);
          if (age < 0 || age >= dur) continue;
          const anchor = c.anchor ?? 'spot';
          if (!m || anchor === 'centre') {
            this.put(r, c, ci, ID_WAVE, wave, 0, 0, false, S.centre.x, 0, S.centre.z, age, dur, 1, 1, 0, 1);
            continue;
          }
          // a pulse whose ordinal is outside the plan still gets its impact, from the event shape (never lost)
          const spots = wave >= 0 && wave < waves ? this.spotsOf(r) : this.fallbackOf(r, wave);
          const count = at(m.counts[tier], wave);
          for (let si = 0; si < spots.length; si++) {
            const sp = spots[si];
            if (sp.wave !== wave || sp.idx >= count || (anchor === 'primarySpot' && sp.idx !== 0)) continue;
            if (c.emitter && c.emitter.type === 'burst') {
              const em = c.emitter, n = em.count[tier];
              const norm = clamp(age / dur, 0, 1), out = 1 - (1 - norm) * (1 - norm);
              for (let k = 0; k < n; k++) {
                const sk = sparkInto(this.spk, S.visualSeed, wave, sp.idx, k);
                const d = em.radius * sk.speed * out;
                this.put(r, c, ci, ID_SPARK, wave, sp.idx, k, sp.secondary,
                  sp.x + Math.cos(sk.angle) * d, em.rise * sk.speed * out, sp.z + Math.sin(sk.angle) * d, age, dur, 1, 1, 0, 1);
              }
            } else {
              // NOTE (team A, VFX review #10): decal / light-pool components are cut class 'field' (the cut order's second step) and share the field scope with
              // the residual flame. Splitting them into their own scope is a design call; left as is.
              this.put(r, c, ci, ID_SPOT, wave, sp.idx, 0, sp.secondary, sp.x, 0, sp.z, age, dur, sp.secondary ? m.secondaryK : 1, 1, 0, 1);
            }
          }
        }
      } else if (m && c.emitter && c.emitter.type === 'meteor') {
        const spots = this.spotsOf(r);
        for (let si = 0; si < spots.length; si++) {
          const sp = spots[si];
          if (sp.idx >= at(m.counts[tier], sp.wave)) continue;
          const f = flightInto(this.fl, S, m, sp.wave, sp.idx);
          const launch = B + f.launch, land = B + f.land;
          // the real pulse of this wave (ordinal = wave + 1): the first one at or before `tick`
          let pt = Infinity;
          const pulses = r.pulses;
          for (let pi = 0; pi < pulses.length; pi++) { const p = pulses[pi]; if (p.tick > tick) break; if (p.ordinal === sp.wave + 1) { pt = p.tick; break; } }
          let tEff = t, fade = 1;
          if (cancelled) {
            const C = r.cancelTick;
            // not launched yet, already landed, or already replaced by its (earlier) real pulse: a cancel never brings the head back
            if (launch > C || land <= C || pt < C) continue;
            const since = t - C;
            if (since >= m.cancelFade) continue;
            fade = 1 - since / Math.max(1e-9, m.cancelFade);
            tEff = C;
          } else {
            // the real pulse takes over at ITS tick: a pulse later than planned keeps the head on the spot until it arrives
            // (at most HOLD_MAX_TICKS, and not past the end event); an earlier pulse ends the flight early.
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
          this.put(r, c, ci, ID_SPOT, sp.wave, sp.idx, 0, sp.secondary, x, y, z, t - launch, land - launch, sec, stretch, rot, fade, u);
        }
      }
    }
  }

  /** the draw-item id: `<record>|<component>` plus the wave / meteor / spark it belongs to. Built once and cached per record (never rebuilt per frame). */
  private idOf(r: Rec, c: ComponentDef, ci: number, kind: number, wave: number, idx: number, k: number): string {
    const wb = wave + 8;
    const cacheable = wb >= 0 && wb < 4096 && idx < 32 && k < 64;
    let key = 0;
    if (cacheable) {
      key = kind + 4 * (k + 64 * (idx + 32 * (wb + 4096 * ci)));
      const hit = r.ids.get(key);
      if (hit !== undefined) return hit;
    }
    const base = `${r.key}|${c.id}`;
    const id = kind === ID_PLAIN ? base : kind === ID_WAVE ? `${base}|w${wave}` : kind === ID_SPARK ? `${base}|w${wave}m${idx}s${k}` : `${base}|w${wave}m${idx}`;
    if (cacheable) r.ids.set(key, id);
    return id;
  }

  /** builds one draw item into the pool. `norm` (optional) overrides the normalised age used by the curves. Pass 0 builds only core items, pass 1 the rest.
   *  The pass is checked before anything else (no id string, no pool slot) so a frame builds each item once. */
  private put(r: Rec, c: ComponentDef, ci: number, kind: number, wave: number, idx: number, k: number, secondary: boolean,
    x: number, y: number, z: number, age: number, dur: number, sizeMul: number, stretch: number, rotation: number, opacityMul: number, norm?: number): void {
    const cut: CutClass = c.cut === 'core' && secondary ? 'meteor' : c.cut;
    if ((cut === 'core') !== (this.pass === 0)) return;
    if (!ALLOWED_LAYERS.includes(c.layer)) { this.rejectedLayer++; return; }
    const it = this.pool.acquire(cut === 'core');
    if (!it) return;
    const n = norm ?? clamp(age / dur, 0, 1);
    const v = c.tiers?.[this.tierNow];
    const waveK = c.waveScale ? at(c.waveScale, wave) : 1;
    it.id = this.idOf(r, c, ci, kind, wave, idx, k); it.assetId = c.assetId; it.tint = c.tint; it.blend = c.blend; it.space = c.space; it.layer = c.layer;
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
