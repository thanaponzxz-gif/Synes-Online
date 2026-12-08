// DES-040 §4 (owner 2026-12-04 "ตัวเลขที่รัวๆ เวลาสกิลมีหลายดาเมจ อยากให้มีเลขรวมเป็นอีกสีนึงด้วย" + "Use team picks": gold-amber): one total per skill
// press, over the locked enemy, counting up live. DOM-free: the FloatBook core only.
import { describe, it, expect } from 'vitest';
import { FloatBook, opacityAt, scaleOf, STYLE, TOTAL, CAPS, type FIn, type FKind, type Geo, type GlyphBox, type Rect, type Label } from '../src/ui/floatCore.ts';

function screen() {
  const actors = new Map<number, Rect | 1 | 2>();
  const prot: (Rect & { k?: string })[] = [];
  const geo: Geo = {
    S: 1, safe: { l: 0, t: 0, r: 844, b: 390 }, prot,
    actor(id, out) { const a = actors.get(id); if (a === undefined) return 1; if (a === 1 || a === 2) return a; Object.assign(out, a); return 0; },
    box(kind: FKind, text: string, count: number): GlyphBox | null { const sz = STYLE[kind].size; return { w: (sz * 0.45) * text.length + 8, h: sz * 0.95, badgeW: count > 1 ? 40 : 0, badgeH: count > 1 ? 20 : 0, size: sz }; },
  };
  return { geo, actors, prot };
}
const PLAYER = 99;
/** a player hit of skill press `src` (its kind) on `actor`, the locked enemy being `anchor` */
const hit = (actor: number, amount: number, src: number, srcKind: string, anchor = 1, kind: FKind = 'damage'): FIn => ({ kind, actor, amount, dist: actor, order: 0, src, srcKind, anchor, self: PLAYER });
const totals = (b: FloatBook) => b.labels.filter((l) => l.alive && l.kind === 'total');
function play(b: FloatBook, geo: Geo, ms: number, step = 16) {
  for (let t = 0; t < ms; t += step) { b.advance(step); b.frame(geo); for (const l of b.labels) b.notePaint(l, opacityAt(l.kind, b.clock - l.born, l.life, b.reduced)); }
}
function world() {
  const s = screen();
  s.actors.set(1, { l: 380, r: 440, t: 200, b: 280 }); s.actors.set(2, { l: 160, r: 220, t: 220, b: 300 }); s.actors.set(3, { l: 600, r: 660, t: 220, b: 300 });
  s.actors.set(PLAYER, { l: 400, r: 440, t: 300, b: 370 });
  return s;
}

describe('the damage total (one per skill press)', () => {
  it.skip('[DES-047 replaces this DES-008/040 damage-number rule] a press with 2+ numbers gets one gold total of their sum over the locked enemy; its numbers shrink to 24 px', () => {
    const b = new FloatBook(), { geo } = world();
    b.ingest([hit(1, 6, 10, 'chime_storm'), hit(2, 6, 10, 'chime_storm')], geo);
    const t = totals(b);
    expect(t).toHaveLength(1);
    expect([t[0].actor, t[0].total, t[0].text]).toEqual([1, 12, '12']);
    const parts = b.labels.filter((l) => l.alive && l.src === 10 && l.kind !== 'total');
    expect(parts.map((l) => l.kind)).toEqual(['part', 'part']);
    expect(STYLE.part.size).toBe(24);
    expect(STYLE.total.size).toBeGreaterThanOrEqual(44); expect(STYLE.total.size).toBeLessThanOrEqual(52);
    expect(STYLE.total.fill).toEqual(['#FFF3B0', '#FFD36B', '#FFB02E']);
    expect(STYLE.total.outer[1]).toBe('#3A2308');
  });
  it('the ult always shows its total, even with one number; the combo never; a one-number knot keeps its normal number', () => {
    const b = new FloatBook(), { geo } = world();
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo);
    expect(totals(b).map((l) => l.total)).toEqual([24]);
    b.ingest([hit(2, 10, 30, 'attack', 2), hit(3, 12, 30, 'attack', 2)], geo);
    expect(b.labels.filter((l) => l.alive && l.src === 30).map((l) => l.kind)).toEqual(['damage', 'damage']);
    play(b, geo, 400); // the small numbers have ended (DES-047 r3: 300 ms; one per target), later than any merge window
    b.ingest([hit(3, 32, 40, 'resonant_knot', 3)], geo, b.clock);
    expect(totals(b)).toHaveLength(1); // still only the ult's
    expect(b.labels.find((l) => l.alive && l.src === 40)!.kind).toBe('damage');
  });
  it.skip('[DES-047 replaces this DES-008/040 damage-number rule] counts up in the same label, pops 1.15 -> 1 in 120 ms each time, holds 700 ms after the last number, then fades', () => {
    const b = new FloatBook(), { geo } = world();
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo);
    const l = totals(b)[0];
    play(b, geo, 200);
    b.ingest([hit(1, 32, 20, 'lumen_loom'), hit(2, 32, 20, 'lumen_loom')], geo, b.clock);
    expect(totals(b)).toEqual([l]); expect(l.total).toBe(88);
    expect(scaleOf(l, b.clock, b.q, false)).toBeCloseTo(Math.min(1.15, CAPS.medium.peakMax), 6);
    expect(scaleOf(l, b.clock + TOTAL.pop, b.q, false)).toBe(1);
    const last = b.clock;
    expect(opacityAt('total', last + TOTAL.hold - l.born, l.life, false)).toBe(1);
    expect(opacityAt('total', last + TOTAL.hold + TOTAL.fade - l.born, l.life, false)).toBe(0);
    play(b, geo, TOTAL.hold + TOTAL.fade + 50);
    expect(totals(b)).toHaveLength(0);
  });
  it.skip('[DES-047 replaces this DES-008/040 damage-number rule] sits higher than a normal number: its R ends lift + gap above the enemy', () => {
    const b = new FloatBook(), { geo } = world();
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo);
    const l = totals(b)[0];
    expect(l.place).toBe('above');
    expect(l.screen.b).toBeCloseTo(200 - 10 - TOTAL.lift, 6);
  });
  it('no locked enemy (or it is gone): over the player', () => {
    const b = new FloatBook(), { geo, actors } = world();
    actors.set(1, 1); // not drawn any more
    b.ingest([hit(2, 24, 20, 'lumen_loom', 1)], geo);
    expect(totals(b)[0].actor).toBe(PLAYER);
  });
  it.skip('[DES-047 replaces this DES-008/040 damage-number rule] never over a protected area: it takes another pattern', () => {
    const b = new FloatBook(), { geo, prot } = world();
    prot.push({ l: 300, r: 520, t: 0, b: 199, k: 'warn' });
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo);
    const l = totals(b)[0];
    expect(l.place).not.toBe('above');
    for (const p of prot) expect(Math.max(0, Math.min(l.screen.r, p.r) - Math.max(l.screen.l, p.l)) * Math.max(0, Math.min(l.screen.b, p.b) - Math.max(l.screen.t, p.t))).toBe(0);
  });
  it.skip('[DES-047 replaces this DES-008/040 damage-number rule] Low (cap 8): replaces the oldest damage / bonus number that has been read for 180 ms, never breaking the cap; until then it waits', () => {
    const b = new FloatBook(), { geo, actors } = world(); b.q = 'low';
    for (let i = 0; i < 8; i++) actors.set(10 + i, { l: 20 + i * 100, r: 60 + i * 100, t: 300, b: 360 });
    b.ingest(Array.from({ length: 8 }, (_, i): FIn => ({ kind: i < 6 ? 'damage' : 'stagger', actor: 10 + i, amount: i < 6 ? 7 : 0, dist: i, order: i })), geo); // Low: 6 numbers + 2 words
    const before = b.labels.filter((l) => l.alive).length;
    expect(before).toBe(CAPS.low.total);
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo, b.clock); // all 8 are fresh: nothing may go yet
    expect(totals(b)).toHaveLength(0);
    expect(b.labels.filter((l) => l.alive).length).toBeLessThanOrEqual(CAPS.low.total);
    play(b, geo, 200); // now they have been read: the oldest damage number makes room
    expect(totals(b)).toHaveLength(1);
    expect(b.labels.filter((l) => l.alive).length).toBeLessThanOrEqual(CAPS.low.total);
    expect(b.labels.filter((l) => l.alive && l.kind === 'stagger')).toHaveLength(2); // only a number was replaced
  });
  it('stays within the number pool too (Medium 8 numbers): a 9th number is never made for it', () => {
    const b = new FloatBook(), { geo, actors } = world();
    for (let i = 0; i < 8; i++) actors.set(10 + i, { l: 20 + i * 100, r: 60 + i * 100, t: 300, b: 360 });
    b.ingest(Array.from({ length: 8 }, (_, i): FIn => ({ kind: 'damage', actor: 10 + i, amount: 7, dist: i, order: i })), geo);
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo, b.clock);
    expect(b.labels.filter((l) => l.alive && (l.kind === 'damage' || l.kind === 'part' || l.kind === 'bonus' || l.kind === 'total')).length).toBeLessThanOrEqual(CAPS.medium.num);
    play(b, geo, 200);
    expect(totals(b)).toHaveLength(1);
    expect(b.labels.filter((l) => l.alive && (l.kind === 'damage' || l.kind === 'part' || l.kind === 'bonus' || l.kind === 'total')).length).toBeLessThanOrEqual(CAPS.medium.num);
  });
  it('an ordinary number never replaces a total', () => {
    const b = new FloatBook(), { geo } = world(); b.q = 'low';
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo); play(b, geo, 300);
    for (let i = 0; i < 12; i++) { b.ingest([{ kind: 'damage', actor: 2 + (i % 2), amount: 5, dist: 1, order: i }], geo, b.clock); play(b, geo, 40); }
    expect(totals(b)).toHaveLength(1);
  });
  it('clears with the book (a new run)', () => {
    const b = new FloatBook(), { geo } = world();
    b.ingest([hit(1, 24, 20, 'lumen_loom')], geo); b.clear('run');
    b.ingest([hit(1, 32, 20, 'lumen_loom')], geo);
    expect(totals(b)[0].total).toBe(32); // a fresh total, not 56
  });
});
export type { Label };
