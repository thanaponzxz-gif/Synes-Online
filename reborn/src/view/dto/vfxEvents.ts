// REBORN VFX Director event DTOs (VFX_SYSTEM_PLAN section 3, DTO (T1)). Engine-free: no DOM, no Math.random, no Date.
// visualSeed is a pure hash of the event identity and is NEVER fed back into the sim RNG (it only drives look/stagger).

export type VfxEventKind = 'start' | 'pulse' | 'hit' | 'cancel' | 'end';
/** Sort rank within one tick: start first, end last. */
export const KIND_ORDER: Readonly<Record<VfxEventKind, number>> = { start: 0, pulse: 1, hit: 2, cancel: 3, end: 4 };

export interface Vec2 { readonly x: number; readonly z: number }

/** aimed circle: centred on the real target. cone: base at caster, along facing. rune: open ground rune, no closed edge / danger pattern. */
export type VfxShape =
  | { readonly kind: 'circle'; readonly radius: number }
  | { readonly kind: 'cone'; readonly range: number; readonly cosHalf: number }
  | { readonly kind: 'rune' };

export interface VfxEvent {
  readonly runId: string;
  readonly actionId: string;
  readonly kind: VfxEventKind;
  /** sim tick the event belongs to (absolute) */
  readonly tick: number;
  /** 0 for start/end/cancel; 1-based pulse (or hit) number */
  readonly ordinal: number;
  readonly visualSeed: number;
  readonly shape: VfxShape;
  readonly centre: Vec2;
  readonly facing: Vec2;
  readonly ruleset: string;
  /** sim damage of this pulse (read from the sim tuning; display only, never authoritative) */
  readonly damage?: number;
}

/** 32-bit FNV-1a + avalanche; deterministic across calls and platforms. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

export function visualSeed(runId: string, actionId: string, tick: number, ordinal: number, kind: VfxEventKind): number {
  return hashSeed(`vfx|${runId}|${actionId}|${kind}|${tick}|${ordinal}`);
}

export function eventKey(e: Pick<VfxEvent, 'runId' | 'actionId' | 'kind' | 'tick' | 'ordinal'>): string {
  return `${e.runId}|${e.actionId}|${e.kind}|${e.tick}|${e.ordinal}`;
}

/** Code-unit string compare (locale independent, so the order is the same on every device). */
const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** tick, then kind, then ordinal; ties (events of different runs/actions in one tick) break on runId, then actionId, so the order never depends on input order. */
export function compareEvents(a: VfxEvent, b: VfxEvent): number {
  return a.tick - b.tick || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.ordinal - b.ordinal || cmpStr(a.runId, b.runId) || cmpStr(a.actionId, b.actionId);
}

/** Drops repeated events (same key), keeps the first, returns them in order. Pure; does not mutate the input. */
export function dedupeEvents(events: readonly VfxEvent[]): VfxEvent[] {
  const seen = new Set<string>();
  const out: VfxEvent[] = [];
  for (const e of events) {
    const k = eventKey(e);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  return out.sort(compareEvents);
}

export interface EventBase {
  runId: string; actionId: string; ruleset: string; shape: VfxShape; centre: Vec2; facing: Vec2;
}

/** Builder: fills visualSeed from the identity so callers cannot desync it. */
export function makeEvent(base: EventBase, kind: VfxEventKind, tick: number, ordinal = 0, damage?: number): VfxEvent {
  const e: VfxEvent = {
    runId: base.runId, actionId: base.actionId, kind, tick, ordinal,
    visualSeed: visualSeed(base.runId, base.actionId, tick, ordinal, kind),
    shape: base.shape, centre: base.centre, facing: base.facing, ruleset: base.ruleset,
  };
  return damage === undefined ? e : { ...e, damage };
}
