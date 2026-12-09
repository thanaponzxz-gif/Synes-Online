// DES-047 (team A, owner "Approve DES-047" 2026-12-07) with the round 3 answers (team A, main 130a3f0): damage numbers over the head.
// DOM-free: the FloatBook core. Expected values are worked out by hand from the r3 numbers (A = envelope top − 10, one small number per
// target, spots (dx, lift) = (0,0) (−40,0) (+40,0) (−80,0) (+80,0) then those x at lift 24, rise 8 px / 300 ms (opaque 240 + fade 60),
// merge [T, T + 3 ticks), caps attack 3 / hurt 1 / total 1, labels 8 px apart, total centre 80 px above the default row's centre).
import { describe, it, expect } from 'vitest';
import {
  FloatBook, COL, STYLE, causeOf, colRise, colOpacity, paintOpacity, mergeKey, inMergeWindow, mergeMasks, oldestRead, finalReason, dropReason, gapOf,
  type FIn, type FKind, type Geo, type GlyphBox, type Rect, type Label,
} from '../src/ui/floatCore.ts';

const TICK = 1000 / 30;
/** 844 × 390, S = 1; actor bodies as rects; anchors separate (the cached envelope top, which ✦ stars never move) */
function screen() {
  const actors = new Map<number, Rect | 1 | 2>(), anchors = new Map<number, { x: number; y: number; bar?: number } | 1 | 2>();
  const prot: Rect[] = [];
  const geo: Geo = {
    S: 1, safe: { l: 0, t: 0, r: 844, b: 390 }, prot,
    actor(id, out) { const a = actors.get(id); if (a === undefined) return 1; if (a === 1 || a === 2) return a; Object.assign(out, a); return 0; },
    anchor(id, out) { const a = anchors.get(id); if (a === undefined) return 1; if (a === 1 || a === 2) return a; out.x = a.x; out.y = a.y; if (a.bar !== undefined) out.bar = a.bar; return 0; }, // r4: + the reserved HP-bar top
    box(kind: FKind, text: string, count: number): GlyphBox | null { const size = STYLE[kind].size; return { w: 12 * text.length + 4, h: size + 6, badgeW: count > 1 ? 30 : 0, badgeH: count > 1 ? 16 : 0, size }; },
  };
  return { geo, actors, anchors, prot };
}
/** a target at x 420 whose envelope top is y 200 (A = 420, 190), its body rect a bit taller (a raised arm) */
function one() {
  const s = screen();
  s.anchors.set(1, { x: 420, y: 200 }); s.actors.set(1, { l: 400, r: 440, t: 196, b: 280 });
  return s;
}
const PLAYER = 99;
const hit = (actor: number, amount: number, extra: Partial<FIn> = {}): FIn => ({ kind: 'damage', actor, amount, dist: actor, order: 0, ...extra });
const press = (actor: number, amount: number, src: number, srcKind: string, anchor = actor, kind: FKind = 'damage'): FIn => ({ kind, actor, amount, dist: actor, order: 0, src, srcKind, anchor, self: PLAYER });
/** r2 §3 cover as the DOM layer reports it: 0 no mask, 1 part of the painted rect masked, 2 all of it */
const cover = (l: Label): 0 | 1 | 2 => !l.mask.length ? 0 : l.mask.some((m) => m.l <= l.screen.l + 0.5 && m.t <= l.screen.t + 0.5 && m.r >= l.screen.r - 0.5 && m.b >= l.screen.b - 0.5) ? 2 : 1;
/** what the DOM layer does each frame: advance, re-check, paint at the label's opacity (0 while held), with its mask cover */
function play(b: FloatBook, geo: Geo, ms: number, step = 1000 / 60) {
  for (let t = 0; t < ms - 1e-9; t += step) {
    b.advance(step); b.frame(geo);
    for (const l of b.labels) b.notePaint(l, l.hide ? 0 : paintOpacity(l, b.age(l), b.reduced), l.col >= 0 ? cover(l) : 0);
  }
}
const nums = (b: FloatBook) => b.labels.filter((l) => l.alive && l.kind !== 'total');
const bottom = (l: Label) => l.ay + l.box.h / 2;
/** a bar just over A at x 380–460: the spots at dx 0 / −40 / +40 (lift 0) meet it, dx −80 is the first free one */
const barOverA = (): Rect => ({ l: 380, r: 460, t: 170, b: 186, k: 'bar' });

describe('DES-047 r3 §1 path and timing', () => {
  it('rise 8 px over 300 ms with ease-out, straight up; none with reduced motion (same life)', () => {
    expect(colRise(0, false)).toBe(0);
    expect(colRise(300, false)).toBeCloseTo(8, 9);
    expect(colRise(150, false)).toBeCloseTo(8 * (1 - 0.5 ** 3), 9); // 7: ease-out
    expect(colRise(150, true)).toBe(0);
    expect([COL.life, COL.hold]).toEqual([300, 240]);
  });
  it('opacity 1 from the first frame, held to 240 ms, then a linear fade to 0 at 300 ms', () => {
    expect(colOpacity(0)).toBe(1); expect(colOpacity(240)).toBe(1);
    expect(colOpacity(270)).toBeCloseTo(0.5, 9); expect(colOpacity(300)).toBe(0);
  });
  it('§7 sizes: normal / small 24, crit 30, hurt 24 from the first hit (no 32 → 24 shrink in flight); outer 4 / inner 1', () => {
    expect([STYLE.damage.size, STYLE.part.size, STYLE.bonus.size, STYLE.hurt.size]).toEqual([24, 24, 30, 24]);
    for (const k of ['damage', 'part', 'bonus', 'hurt'] as const) { expect(STYLE[k].outer[0]).toBe(4); expect(STYLE[k].inner![0]).toBe(1); }
  });
  it('no number colour is a warning colour (#FF7A1A / #FF3355)', () => {
    for (const k of Object.keys(STYLE) as FKind[]) {
      const s = STYLE[k], all = [...(typeof s.fill === 'string' ? [s.fill] : s.fill), s.outer[1], s.inner?.[1] ?? ''].map((c) => c.toUpperCase());
      expect(all).not.toContain('#FF7A1A'); expect(all).not.toContain('#FF3355');
    }
  });
});

describe('DES-047 §2 the anchor', () => {
  it('A = envelope top − 10; the number box bottom sits on A, centred on its x, and only rises', () => {
    const { geo } = one(), b = new FloatBook();
    b.ingest([hit(1, 12)], geo); b.frame(geo);
    const l = nums(b)[0];
    expect(l.ax).toBe(420); expect(bottom(l)).toBeCloseTo(190, 9); expect([l.dx, l.lift]).toEqual([0, 0]);
    play(b, geo, 150);
    expect(l.ax).toBe(420); expect(bottom(l)).toBeCloseTo(190 - colRise(b.age(l), false), 6);
  });
  it('the ✦ stars (a taller body rect) never move the anchor: x and y stay on the envelope in flight', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 12)], s.geo); b.frame(s.geo);
    const l = nums(b)[0], x0 = l.ax;
    s.actors.set(1, { l: 380, r: 470, t: 150, b: 280 }); // stars spin above the head: the body rect grows up and sideways
    play(b, s.geo, 100);
    expect(l.ax).toBe(x0); expect(bottom(l)).toBeCloseTo(190 - colRise(b.age(l), false), 6);
  });
  it('the anchor follows the target as it walks; a target that dies keeps its last spot until the number ends', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 12)], s.geo); b.frame(s.geo);
    s.anchors.set(1, { x: 450, y: 210 }); play(b, s.geo, 50);
    const l = nums(b)[0];
    expect(l.ax).toBe(450);
    s.anchors.set(1, 1); play(b, s.geo, 50);
    expect(l.alive).toBe(true); expect(l.ax).toBe(450);
  });
});

describe('DES-047 §3 merge', () => {
  it('hits of one (target, action, normal/crit) within 3 ticks are one label counting up; at tick 3 the old one is not read yet: dropped', () => {
    const { geo } = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 7 })], geo, 0); b.ingest([hit(1, 6, { src: 7 })], geo, TICK); b.ingest([hit(1, 7, { src: 7 })], geo, 2 * TICK);
    expect(nums(b).map((l) => [l.text, l.count])).toEqual([['18', 3]]);
    expect(nums(b)[0].born).toBe(0); // the window and the life are not restarted by a merge
    b.ingest([hit(1, 8, { src: 7 })], geo, 3 * TICK); // a new group, but its target's only label is not yet read for 180 ms
    expect(nums(b).map((l) => l.text)).toEqual(['18']);
    expect(b.stats.r2.attack.drop).toEqual({ own: 1 });
  });
  it('never merged across targets, presses, or normal vs crit', () => {
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).toBe(mergeKey({ actor: 1, src: 7, kind: 'part' }));
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).not.toBe(mergeKey({ actor: 1, src: 7, kind: 'bonus' }));
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).not.toBe(mergeKey({ actor: 1, src: 8, kind: 'damage' }));
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).not.toBe(mergeKey({ actor: 2, src: 7, kind: 'damage' }));
    expect(inMergeWindow(0, 2 * TICK)).toBe(true); expect(inMergeWindow(0, 3 * TICK)).toBe(false);
  });
});

describe('DES-047 r3 §1 one small number per target', () => {
  it('a new number replaces its target\'s old one once that one has been fully readable 180 ms; before that it is dropped (no queue)', () => {
    const { geo } = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 1 })], geo); play(b, geo, 100);
    b.ingest([hit(1, 6, { src: 2 })], geo); b.frame(geo);
    expect(nums(b).map((l) => l.text)).toEqual(['5']); expect(b.stats.dropCap).toBe(1);
    play(b, geo, 100); // 200 ms of opaque paint
    b.ingest([hit(1, 8, { src: 3 })], geo); b.frame(geo);
    expect(nums(b).map((l) => [l.text, l.dx, l.lift])).toEqual([['8', 0, 0]]); // straight at A again, no second row
    expect(b.stats.replaced).toBe(1);
  });
  it('oldestRead: only a label already fully readable for 180 ms (r2 §2); ties go by tick, then actor id, then order made', () => {
    const mk = (uid: number, born: number, actor: number) => ({ uid, born, actor, shownAt: 0, readable: true }) as Label;
    expect(oldestRead([mk(3, 5, 2), mk(2, 5, 1), mk(1, 9, 0)], 500)!.uid).toBe(2);
    expect(oldestRead([{ ...mk(1, 0, 0), readable: false }], 500)).toBeNull(); // shown long ago but masked / faint: never cut for room
  });
  it('a pack of 3 hit together in one tick: A, then the first free sideways spot, 8 px apart, all crowded; again 6 ticks later and 9', () => {
    const s = screen(), b = new FloatBook();
    [400, 430, 460].forEach((x, i) => s.anchors.set(i + 1, { x, y: 200 })); // A y 190, 30 px apart: three-digit numbers (40 wide) meet
    const wave = () => b.ingest([1, 2, 3].map((i) => hit(i, 123, { src: 1, order: i })), s.geo);
    wave(); b.frame(s.geo);
    const first = nums(b);
    expect(first.map((l) => [l.actor, l.dx, l.lift])).toEqual([[1, 0, 0], [2, 40, 0], [3, 80, 0]]);
    for (const a of first) for (const o of first) if (a !== o) expect(Math.max(a.screen.l - o.screen.r, o.screen.l - a.screen.r)).toBeGreaterThanOrEqual(8);
    const r = b.stats.r2.attack;
    expect([r.byCrowd.crowd.N, r.byCrowd.clear.N]).toEqual([3, 0]);
    play(b, s.geo, 6 * TICK); wave(); b.frame(s.geo); // 200 ms later: every old number has been read, each is replaced at the same spots
    expect(nums(b).map((l) => [l.actor, l.dx])).toEqual([[1, 0], [2, 40], [3, 80]]);
    play(b, s.geo, 9 * TICK); wave(); b.frame(s.geo); // 300 ms later: the old ones have ended
    expect(nums(b).length).toBe(3);
    expect([r.N, r.accepted, r.drop]).toEqual([9, 9, {}]);
    expect(b.stats.replaced).toBe(3);
  });
  it('the attack cap (3): the oldest attack number already read 180 ms goes, even another target\'s; none read = dropped', () => {
    const s = screen(), b = new FloatBook();
    for (let i = 1; i <= 5; i++) s.anchors.set(i, { x: 100 + i * 120, y: 220 });
    b.ingest([1, 2, 3, 4].map((i) => hit(i, 10 + i)), s.geo); b.frame(s.geo);
    expect(nums(b).map((l) => l.actor)).toEqual([1, 2, 3]); expect(b.stats.r2.attack.drop).toEqual({ cap: 1 });
    play(b, s.geo, 200);
    b.ingest([hit(5, 9)], s.geo); b.frame(s.geo);
    expect(nums(b).map((l) => l.actor)).toEqual([2, 3, 5]); expect(b.stats.replaced).toBe(1);
  });
  it('no free spot because of other labels: the oldest blocking attack number already read 180 ms goes, then one more try', () => {
    for (const read of [true, false]) {
      const s = screen(), b = new FloatBook();
      s.anchors.set(1, { x: 420, y: 200 }); s.anchors.set(2, { x: 420, y: 200 }); // one behind the other: the same A
      s.prot.push({ l: 0, r: 330, t: 0, b: 186, k: 'hud#top-left' }, { l: 510, r: 844, t: 0, b: 186, k: 'hud#top-right' }); // the ±80 spots
      b.ingest([hit(1, 123)], s.geo); b.frame(s.geo);
      if (read) play(b, s.geo, 200); else play(b, s.geo, 100);
      b.ingest([hit(2, 456)], s.geo); b.frame(s.geo);
      if (read) { expect(nums(b).map((l) => [l.actor, l.dx, l.lift])).toEqual([[2, 0, 0]]); expect(b.stats.replaced).toBe(1); }
      else { expect(nums(b).map((l) => l.actor)).toEqual([1]); expect(b.stats.r2.attack.drop).toEqual({ label: 1 }); } // 6 spots met the label, 4 the HUD
    }
  });
  it('a masked number is not readable, so it is never replaced; it becomes readable once 180 ms pass with every glyph unmasked', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 1 })], s.geo); b.frame(s.geo);
    s.prot.push({ l: 420, r: 600, t: 100, b: 300, k: 'hud#top-right' }); play(b, s.geo, 20); // a HUD part slides over half of it
    const l = nums(b)[0];
    expect(l.painted).toBe(true); expect(l.readable).toBe(false); expect(b.stats.maskBy).toEqual({ hud: 2 });
    s.prot.length = 0; play(b, s.geo, 200); // 183 ms unmasked at opacity ≥ 0.8 (it fades below 0.8 only after 252 ms)
    expect(l.readable).toBe(true);
  });
  it('final reason of a drop: the reason most spots gave (ties: the first met)', () => {
    expect(dropReason('-40,24:prot:hud#boss')).toBe('hud'); expect(dropReason('80,0:prot:star')).toBe('mark');
    expect(finalReason(['0,0:label', '-40,0:edge', '40,0:label'])).toBe('label');
    expect(finalReason(['0,0:edge', '-40,0:label'])).toBe('edge');
  });
});

describe('DES-047 §3 screen caps', () => {
  it('attack numbers ≤ 3 on screen, player hurt ≤ 1', () => {
    const s = screen(), b = new FloatBook();
    for (let i = 1; i <= 5; i++) { s.anchors.set(i, { x: 100 + i * 120, y: 220 }); s.actors.set(i, { l: 85 + i * 120, r: 115 + i * 120, t: 220, b: 300 }); }
    s.anchors.set(PLAYER, { x: 420, y: 330 }); s.actors.set(PLAYER, { l: 405, r: 435, t: 330, b: 380 });
    b.ingest([1, 2, 3, 4, 5].map((i) => hit(i, 10 + i)), s.geo); b.frame(s.geo);
    expect(nums(b).filter((l) => l.kind !== 'hurt').length).toBe(3);
    b.ingest([{ kind: 'hurt', actor: PLAYER, amount: 4, dist: 0, order: 0 }], s.geo, 0);
    b.ingest([{ kind: 'hurt', actor: PLAYER, amount: 9, dist: 0, order: 0 }], s.geo, 5 * TICK); b.frame(s.geo);
    expect(b.labels.filter((l) => l.kind === 'hurt').map((l) => l.text)).toEqual(['−4']);
  });
});

describe('DES-047 r3 §1-2 spots and areas', () => {
  it('an area over A moves the number sideways first: −40, +40, −80, +80 at lift 0 (the first free one), locked for its life', () => {
    const s = one(), b = new FloatBook();
    s.prot.push(barOverA());
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    expect([l.dx, l.lift, l.ax]).toEqual([-80, 0, 340]); expect(bottom(l)).toBeCloseTo(190, 6);
    expect(b.stats.why['moved 0,0:prot:bar']).toBe(1);
    s.prot.length = 0; s.anchors.set(1, { x: 450, y: 200 }); play(b, s.geo, 100); // the bar goes, the target walks: no swing back
    expect([l.dx, l.ax]).toEqual([-80, 370]);
  });
  it('QA counter offA: what refused A for a shown number off A; its own HP bar apart from another target\'s (both still refuse)', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ ...barOverA(), id: 1 }); // the target's own bar
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    expect(nums(b)[0].dx).toBe(-80);
    const c = b.stats.r2.attack.byCrowd.clear;
    expect(c.offA).toEqual({ 'bar-own': 1 });
    const s2 = one(), b2 = new FloatBook();
    s2.prot.push({ ...barOverA(), id: 7 }); // another target's bar
    b2.ingest([hit(1, 5)], s2.geo); b2.frame(s2.geo);
    expect(nums(b2)[0].dx).toBe(-80);
    expect(b2.stats.r2.attack.byCrowd.clear.offA).toEqual({}); // r5: another target's bar makes the group crowded (c), so it is counted there
    expect(b2.stats.r2.attack.byCrowd.crowd.offA).toEqual({ bar: 1 });
  });
  it('when every x at lift 0 is refused it tries those x at lift 24 (never 48)', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 300, r: 540, t: 170, b: 186, k: 'bar' }); // across all five x just over A; the lift-24 path ends at 170
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    expect([l.dx, l.lift]).toEqual([0, 24]); expect(bottom(l)).toBeCloseTo(166, 6);
    expect(COL.lifts).toEqual([0, 24]); expect(COL.dxs).toEqual([0, -40, 40, -80, 80]);
  });
  it('no spot clears it: the small number is dropped, never moved below or farther', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 300, r: 540, t: 60, b: 186, k: 'hud#boss' });
    b.ingest([hit(1, 5)], s.geo);
    expect(nums(b).length).toBe(0); expect(b.stats.dropPlace).toBe(1); expect(b.stats.r2.attack.drop).toEqual({ hud: 1 });
  });
  it('r3 §2: bodies (its own, another one, the player) and its own ✦ neither move nor mask a number: opaque at A', () => {
    for (const p of [{ k: 'body', id: 1 }, { k: 'body', id: 2 }, { k: 'player', id: PLAYER }, { k: 'star', id: 1 }]) {
      const s = one(), b = new FloatBook();
      s.prot.push({ l: 394, r: 446, t: 120, b: 286, ...p }); // over A and both lifts (a hop, a monster behind the target, its ✦)
      b.ingest([hit(1, 5)], s.geo); play(b, s.geo, 200);
      const l = nums(b)[0];
      expect([l.dx, l.lift]).toEqual([0, 0]); expect(l.mask.length).toBe(0); expect(l.readable).toBe(true); expect(b.stats.dropPlace).toBe(0);
    }
  });
  it('another actor\'s ✦ (a mark, +4) still refuses: the number takes the next spot; ✦ / hit pop of its own on or off gives the same spot', () => {
    const spot = (prot: Rect[]) => { const s = one(), b = new FloatBook(); s.prot.push(...prot); b.ingest([hit(1, 5)], s.geo); b.frame(s.geo); const l = nums(b)[0]; return l ? [l.dx, l.lift] : null; };
    const star = (id: number): Rect => ({ l: 400, r: 440, t: 170, b: 186, k: 'star', id }); // ✦ circling just over A
    const pop: Rect = { l: 380, r: 460, t: 150, b: 286, k: 'body', id: 1 }; // the hit pop: its own body rect grows
    expect(spot([])).toEqual([0, 0]); expect(spot([star(1)])).toEqual([0, 0]); expect(spot([star(1), pop])).toEqual([0, 0]); expect(spot([pop])).toEqual([0, 0]);
    expect(spot([star(2)])).toEqual([-40, 0]);
  });
  it('r2 §4: an owner off screen pauses the drawing (its life runs on); back on screen the number follows its current A with the same offset', () => {
    const s = one(), b = new FloatBook();
    s.prot.push(barOverA()); // dx −80
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    const l = nums(b)[0]; expect(l.dx).toBe(-80);
    s.prot.length = 0; s.anchors.set(1, 2); play(b, s.geo, 100);
    expect(l.alive).toBe(true); expect(l.hide).toBe(true); expect(l.offSeen).toBe(true);
    s.anchors.set(1, { x: 300, y: 250 }); play(b, s.geo, 20);
    expect(l.hide).toBe(false); expect([l.ax, l.dx, l.lift]).toEqual([220, -80, 0]);
    expect(bottom(l)).toBeCloseTo(240 - colRise(b.age(l), false), 6); // A = 250 − 10
    expect(b.age(l)).toBeGreaterThan(119); // not restarted
    play(b, s.geo, 300);
    expect(b.stats.r2.attack.offscreen).toBe(1); expect(b.stats.r2.attack.done).toBe(1); // in the readable denominator
  });
  it('a warning that reaches a number ends it in that frame; HUD moving over it masks those pixels; a body moving over it masks nothing', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 1 })], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    s.prot.push({ l: 420, r: 600, t: 150, b: 175, k: 'player' }); play(b, s.geo, 20);
    expect(l.mask.length).toBe(0);
    s.prot.length = 0; s.prot.push({ l: 420, r: 600, t: 150, b: 175, k: 'hud#top-right' }); play(b, s.geo, 20);
    expect(l.alive).toBe(true); expect(l.mask.length).toBe(1);
    expect(l.mask[0].l).toBeCloseTo(420, 6); // only the part under the HUD (the right half)
    s.prot.length = 0; s.prot.push({ l: 410, r: 600, t: 150, b: 175, k: 'warn' }); play(b, s.geo, 20);
    expect(l.alive).toBe(false); expect(b.stats.ringCut).toBe(1);
  });
  it('a warning too close to project: the number is not painted that frame, then comes back', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    s.prot.push({ l: -1e6, t: -1e6, r: 1e6, b: 1e6, k: 'warn-near' }); b.frame(s.geo);
    expect(nums(b)[0].hide).toBe(true);
    s.prot.length = 0; b.frame(s.geo);
    expect(nums(b)[0].hide).toBe(false);
  });
  it('mergeMasks joins overlapping holes (an even-odd clip never shows a doubly cut part)', () => {
    expect(mergeMasks([{ l: 0, t: 0, r: 10, b: 10 }, { l: 5, t: 5, r: 20, b: 20 }, { l: 30, t: 0, r: 40, b: 5 }])).toEqual([{ l: 0, t: 0, r: 20, b: 20 }, { l: 30, t: 0, r: 40, b: 5 }]);
  });
  it('a long crit (6 digits, 30 px) gets the same spot order, its own box; reduced motion keeps it still for the same life', () => {
    const s = one(), b = new FloatBook(); b.reduced = true;
    b.ingest([hit(1, 123456, { kind: 'bonus' })], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    expect([l.kind, l.dx, l.lift, l.box.w, l.box.h]).toEqual(['bonus', 0, 0, 76, 36]);
    play(b, s.geo, 200); expect(bottom(l)).toBeCloseTo(190, 6); expect(l.life).toBe(300);
  });
});

describe('DES-047 r3 §2 the gold total', () => {
  it('centre 80 px above the default bottom row\'s centre, no column lift; a later small number stays 8 px clear of it', () => {
    const s = one(), b = new FloatBook();
    s.anchors.set(PLAYER, { x: 420, y: 330 });
    b.ingest([press(1, 10, 5, 'spin_slash')], s.geo, 0); b.ingest([press(1, 12, 5, 'spin_slash')], s.geo, 4 * TICK); b.frame(s.geo);
    const t = b.labels.find((l) => l.kind === 'total')!;
    expect(t.text).toBe('22'); expect(t.ax).toBe(420);
    expect(t.ay).toBeCloseTo(190 - 15 - 80, 6); // default row centre = A − 30/2
    play(b, s.geo, 300);
    b.ingest([press(1, 9, 5, 'spin_slash')], s.geo); b.frame(s.geo);
    const small = nums(b);
    expect(small.length).toBe(1);
    for (const n of small) expect(n.screen.t).toBeGreaterThan(t.ay + (t.box.h * 1.1) / 2 + 2 * COL.pad - 1e-6);
  });
  it('the total takes the dx of its target\'s live small number (locked when it shows)', () => {
    const s = one(), b = new FloatBook();
    s.prot.push(barOverA()); // the small number goes to dx −80
    b.ingest([press(1, 10, 5, 'lumen_loom')], s.geo, 0); b.frame(s.geo);
    const t = b.labels.find((l) => l.kind === 'total')!, n = nums(b)[0];
    expect([n.dx, t.dx, t.ax]).toEqual([-80, -80, 340]);
  });
  it('over the player only when the locked target is off screen or gone; a target that died on screen keeps its spot', () => {
    for (const [state, want] of [[2, 'player'], [1, 'last']] as const) {
      const s = one(), b = new FloatBook();
      s.anchors.set(PLAYER, { x: 300, y: 300 });
      b.ingest([press(1, 10, 5, 'lumen_loom')], s.geo); // the ult: a total from its first hit
      b.labels.find((l) => l.kind === 'total')!; b.clear();
      b.ingest([press(1, 10, 6, 'spin_slash')], s.geo, 0); // seen on screen once (its number)
      s.anchors.set(1, state);
      b.ingest([press(1, 11, 6, 'spin_slash')], s.geo, 4 * TICK); b.frame(s.geo);
      const t = b.labels.find((l) => l.kind === 'total')!;
      expect(t.ax).toBe(want === 'player' ? 300 : 420);
    }
  });
  it('no room over a target that is on screen: it waits (keeping its sum), it never jumps to the player; the wait is counted', () => {
    const s = one(), b = new FloatBook();
    s.anchors.set(PLAYER, { x: 300, y: 300 });
    s.prot.push({ l: 380, r: 460, t: 0, b: 125, k: 'hud#boss' }); // the total's spot; the small numbers fit
    b.ingest([press(1, 10, 5, 'spin_slash')], s.geo, 0); b.advance(4 * TICK); b.ingest([press(1, 12, 5, 'spin_slash')], s.geo, 4 * TICK); b.frame(s.geo);
    expect(b.labels.some((l) => l.kind === 'total')).toBe(false);
    play(b, s.geo, 50); s.prot.length = 0; play(b, s.geo, 200);
    const t = b.labels.find((l) => l.kind === 'total')!;
    expect(t.ax).toBe(420); expect(t.text).toBe('22');
    const tc = b.stats.tot;
    expect([tc.due, tc.shown, tc.waitN]).toEqual([1, 1, 1]); expect(tc.waitMax).toBeCloseTo(t.born - 4 * TICK, 6); expect(tc.waitMax).toBeGreaterThan(49);
  });
  it('one total on screen: a second press waits for the first to end', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 200, y: 250 }); s.anchors.set(2, { x: 600, y: 250 });
    b.ingest([press(1, 10, 5, 'lumen_loom')], s.geo, 0); b.ingest([press(2, 10, 6, 'lumen_loom')], s.geo, 0); b.frame(s.geo);
    expect(b.labels.filter((l) => l.kind === 'total').map((l) => l.src)).toEqual([5]);
    play(b, s.geo, 1000);
    expect(b.labels.filter((l) => l.kind === 'total').map((l) => l.src)).toEqual([6]);
  });
  it('a warning cutting the total keeps its sum: shown again after 180 ms of a safe spot, latest sum, fresh hold', () => {
    const s = one(), b = new FloatBook();
    b.ingest([press(1, 10, 5, 'lumen_loom')], s.geo, 0); b.frame(s.geo);
    s.prot.push({ l: 0, r: 844, t: 0, b: 120, k: 'warn' }); b.advance(16); b.frame(s.geo);
    expect(b.labels.some((l) => l.kind === 'total')).toBe(false);
    b.ingest([press(1, 5, 5, 'lumen_loom')], s.geo); // counts while hidden
    s.prot.length = 0; play(b, s.geo, 100);
    expect(b.labels.some((l) => l.kind === 'total')).toBe(false);
    play(b, s.geo, 120);
    const t = b.labels.find((l) => l.kind === 'total')!;
    expect(t.text).toBe('15'); expect(t.life).toBe(950);
    expect([b.stats.tot.ringCut, b.stats.tot.reshown]).toEqual([1, 1]);
  });
});

describe('DES-047 r2/r3 §3 acceptance counters', () => {
  /** four targets of a pack on screen, far apart, one off screen */
  function pack() {
    const s = screen();
    for (let i = 1; i <= 4; i++) { s.anchors.set(i, { x: 120 + i * 150, y: 220 }); s.actors.set(i, { l: 105 + i * 150, r: 135 + i * 150, t: 220, b: 300 }); }
    s.anchors.set(9, 2);
    return s;
  }
  it('one press hitting three targets twice within 3 ticks: three uncrowded groups in N, three labels "รวม 2", the hit log shows the merges', () => {
    const s = pack(), b = new FloatBook(); b.hitLog = [];
    b.ingest([1, 2, 3].map((i) => hit(i, 10, { src: 5 })).concat([hit(9, 10, { src: 5 })]), s.geo, 0);
    b.ingest([1, 2, 3].map((i) => hit(i, 7, { src: 5 })), s.geo, 2 * TICK);
    const r = b.stats.r2.attack;
    expect([r.N, r.accepted, r.byCrowd.clear.N]).toEqual([3, 3, 3]); // the off-screen target is not in N
    expect(nums(b).map((l) => [l.text, l.count])).toEqual([['17', 2], ['17', 2], ['17', 2]]);
    expect(b.hitLog!.filter((h) => h.merged).map((h) => h.actor)).toEqual([1, 2, 3]);
    b.ingest([hit(4, 3, { src: 6 })], s.geo, 3 * TICK); // a fourth target with 3 attack numbers on screen, none read yet
    expect(r.N).toBe(4); expect(r.drop).toEqual({ cap: 1 }); expect(r.byCrowd.clear.drop).toEqual({ cap: 1 });
    play(b, s.geo, 300);
    expect(r.byCrowd.clear.place).toEqual({ '0,0': 3 }); expect(r.byCrowd.clear.shown).toBe(3);
  });
  it('a live attack number of another target over this A makes the group crowded (decided before it is placed)', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 400, y: 200 }); s.anchors.set(2, { x: 440, y: 200 });
    b.ingest([hit(1, 123)], s.geo); play(b, s.geo, 50);
    b.ingest([hit(2, 456)], s.geo); b.frame(s.geo);
    const r = b.stats.r2.attack;
    expect([r.byCrowd.clear.N, r.byCrowd.crowd.N]).toEqual([1, 1]);
    expect(nums(b).map((l) => [l.actor, l.dx, !!l.crowd])).toEqual([[1, 0, false], [2, 40, true]]);
  });
  it('an accepted number fully masked all its life is one "unseen" drop and not readable; one shown clear is readable', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 1 })], s.geo);
    s.prot.push({ l: 300, r: 540, t: 100, b: 300, k: 'hud#boss' }); // a HUD panel over the whole number from its first frame on
    play(b, s.geo, 400);
    const r = b.stats.r2.attack;
    expect([r.N, r.accepted, r.done, r.unseen, r.readable]).toEqual([1, 1, 1, 1, 0]); expect(r.drop).toEqual({ unseen: 1 });
    expect(b.stats.lift).toEqual({}); // never a drawn pixel: not in the A share either
    s.prot.length = 0;
    b.ingest([hit(1, 6, { src: 2 })], s.geo); play(b, s.geo, 400);
    expect([r.N, r.done, r.readable]).toEqual([2, 2, 1]); expect(b.stats.lift).toEqual({ 0: 1 });
  });
});

describe('DES-047 r4 §1 A above the reserved HP-bar box', () => {
  /** the drawn bar box (46 × 8 from the reserved top) grown by its +4 no-go margin, tagged with its owner */
  const barAt = (id: number, x: number, top: number): Rect => ({ l: x - 22 - 4, r: x + 24 + 4, t: top - 4, b: top + 8 + 4, k: 'bar', id });
  it('A.y = min(envelope top − 10, reserved bar top − 8); x stays the centre; the rise is reported apart from the 0/24 lift', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 420, y: 200, bar: 190 }); // env − 10 = 190, bar − 8 = 182
    s.prot.push(barAt(1, 420, 190)); // its own bar showing at the reserved spot: 8 px under the number box, not over it
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    expect([l.dx, l.lift, l.ax, l.aUp]).toEqual([0, 0, 420, 8]); expect(bottom(l)).toBeCloseTo(182, 6);
    expect(b.stats.aUp).toEqual({ n: 1, raised: 1, sum: 8, max: 8 });
    expect(b.stats.r2.attack.byCrowd.clear.offA).toEqual({});
  });
  it('the bar hidden before the first hit and shown after it: A does not jump (the box is reserved either way)', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 420, y: 200, bar: 190 });
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    const first = bottom(nums(b)[0]);
    play(b, s.geo, 400);
    s.prot.push(barAt(1, 420, 190)); // damaged now: the bar shows
    b.ingest([hit(1, 6)], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    expect(first).toBeCloseTo(182, 6); expect(bottom(l)).toBeCloseTo(182, 6); expect(l.dx).toBe(0);
  });
  it('no bar, or a bar under envelope − 10: A stays at envelope − 10 (no rise)', () => {
    for (const bar of [undefined, 240]) {
      const s = screen(), b = new FloatBook();
      s.anchors.set(1, { x: 420, y: 200, bar });
      b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
      expect(bottom(nums(b)[0])).toBeCloseTo(190, 6); expect(nums(b)[0].aUp).toBe(0);
      expect(b.stats.aUp).toEqual({ n: 1, raised: 0, sum: 0, max: 0 });
    }
  });
  it('the gold total stands on the new A: centre 80 px above its default row, nothing more', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 420, y: 200, bar: 190 });
    b.ingest([press(1, 10, 5, 'lumen_loom')], s.geo, 0); b.frame(s.geo);
    const t = b.labels.find((l) => l.kind === 'total')!;
    expect(t.ay).toBeCloseTo(182 - 15 - 80, 6);
  });
});

describe('DES-047 r4 §2 8 px between drawn numbers on every frame', () => {
  /** two targets 200 px apart, a number on each (target 2 one tick later); A at y 190 */
  function pair() {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 300, y: 200 }); s.anchors.set(2, { x: 500, y: 200 });
    b.ingest([hit(1, 5)], s.geo, 0); b.frame(s.geo);
    b.advance(TICK); b.ingest([hit(2, 6)], s.geo); b.frame(s.geo);
    const [l1, l2] = nums(b);
    return { s, b, l1, l2 };
  }
  it('owners walking together: the newer number is not drawn (α 0) under 8 px from a kept one, not moved, and comes back in place', () => {
    const { s, b, l1, l2 } = pair();
    play(b, s.geo, 50);
    s.anchors.set(2, { x: 320, y: 200 }); // its number 312..328 vs 292..308: 4 px apart
    play(b, s.geo, 100);
    expect([l1.hide, l2.hide, l2.gapHid, l2.alive]).toEqual([false, true, true, true]);
    expect([l2.dx, l2.ax]).toEqual([0, 320]); // its own locked dx from its own A
    s.anchors.set(2, { x: 500, y: 200 });
    play(b, s.geo, 50);
    expect([l2.hide, l2.ax]).toEqual([false, 500]);
    play(b, s.geo, 200);
    expect(l2.alive).toBe(false); // its own life: no fresh one, no second label
    expect(b.stats.created).toBe(2);
    const g = b.stats.gap;
    expect([g.labels, g.back, g.underRead, g.pairs]).toEqual([1, 1, 1, 1]); expect(g.byPair).toEqual({ 'damage>damage': 1 });
    expect(g.frames).toBe(6); expect(g.ms).toBeCloseTo(100, 6);
  });
  it('hidden time is not readable and breaks the run: under 180 ms, hidden, back for 130 ms → never readable (still in the denominator)', () => {
    const { s, b, l1, l2 } = pair();
    play(b, s.geo, 50); s.anchors.set(2, { x: 320, y: 200 }); play(b, s.geo, 100); s.anchors.set(2, { x: 500, y: 200 }); play(b, s.geo, 250);
    expect([l1.readable, l2.readable]).toEqual([true, false]);
    expect(l2.runMax!).toBeLessThan(180); expect(l1.runMax!).toBeGreaterThanOrEqual(180);
    const r = b.stats.r2.attack, runs = b.stats.runs.attack;
    expect([r.done, r.readable]).toEqual([2, 1]);
    expect([runs.n, runs.lt180]).toEqual([2, 1]); expect(runs.max).toBeCloseTo(l1.runMax!, 6);
  });
  it('order: the player\'s hurt number is kept over an older attack number', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 300, y: 200 }); s.anchors.set(PLAYER, { x: 600, y: 200 });
    b.ingest([hit(1, 5)], s.geo, 0); b.frame(s.geo);
    b.advance(TICK); b.ingest([{ kind: 'hurt', actor: PLAYER, amount: 4, dist: 0, order: 0 }], s.geo); b.frame(s.geo);
    s.anchors.set(PLAYER, { x: 318, y: 200 }); play(b, s.geo, 20);
    const atk = b.labels.find((l) => l.kind === 'damage')!, hurt = b.labels.find((l) => l.kind === 'hurt')!;
    expect([hurt.hide, atk.hide, atk.gapHid]).toEqual([false, true, true]);
    expect(b.stats.gap.byPair).toEqual({ 'hurt>damage': 1 });
  });
  it('order: the gold total is kept over a small number that walks into it', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 420, y: 200 }); s.anchors.set(2, { x: 650, y: 160 }); // target 2's A at y 150: its number reaches y 120
    b.ingest([press(1, 10, 5, 'lumen_loom')], s.geo, 0); b.frame(s.geo); // a small number + the total (centre y 95) over target 1
    b.advance(TICK); b.ingest([hit(2, 7)], s.geo); b.frame(s.geo);
    s.anchors.set(2, { x: 420, y: 160 }); play(b, s.geo, 20);
    const t = b.labels.find((l) => l.kind === 'total')!, n2 = b.labels.find((l) => l.actor === 2)!;
    expect([t.hide, n2.hide, n2.gapHid]).toEqual([false, true, true]);
    expect(b.stats.gap.byPair).toEqual({ 'total>damage': 1 });
  });
  it('the warning cut is checked first: a hidden number touched by a warning ends now', () => {
    const { s, b, l2 } = pair();
    play(b, s.geo, 50); s.anchors.set(2, { x: 320, y: 200 }); play(b, s.geo, 20);
    expect(l2.gapHid).toBe(true);
    s.prot.push({ l: 310, r: 330, t: 150, b: 200, k: 'warn' }); play(b, s.geo, 20);
    expect(l2.alive).toBe(false); expect(b.stats.ringCut).toBe(1);
  });
  it('a hidden number still counts on the caps (no room is opened for a 4th attack number)', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 200, y: 200 }); s.anchors.set(2, { x: 400, y: 200 }); s.anchors.set(3, { x: 600, y: 200 }); s.anchors.set(4, { x: 760, y: 200 });
    b.ingest([hit(1, 5), hit(2, 5), hit(3, 5)], s.geo, 0); play(b, s.geo, 20);
    s.anchors.set(3, { x: 410, y: 200 }); play(b, s.geo, 20);
    expect(b.labels.filter((l) => l.gapHid).map((l) => l.actor)).toEqual([3]);
    b.ingest([hit(4, 5)], s.geo); b.frame(s.geo);
    expect(nums(b).length).toBe(3); expect(b.stats.r2.attack.drop).toEqual({ cap: 1 });
  });
  it('with reduced motion (no rise) the same rule holds', () => {
    const { s, b, l2 } = pair();
    b.reduced = true;
    s.anchors.set(2, { x: 320, y: 200 }); play(b, s.geo, 20);
    expect(l2.gapHid).toBe(true);
  });
});

describe('DES-047 r4 §2 case: 3 monsters walking together', () => {
  it('hit together every 6 / 9 ticks while they close in: drawn numbers never under 8 px apart, offsets stay locked, caps hold', () => {
    const s = screen(), b = new FloatBook(), xs = [300, 420, 540], dxOf = new Map<number, number>();
    let minGap = Infinity;
    for (let f = 0; f < 60; f++) { // 2 s at 30 fps; they end 24 px apart
      const k = f / 59;
      for (let i = 0; i < 3; i++) s.anchors.set(i + 1, { x: xs[i] + (420 - xs[i]) * 0.8 * k, y: 200 });
      if (f % 6 === 0 || f % 9 === 0) b.ingest([1, 2, 3].map((id, j) => hit(id, 12 + f, { order: j })), s.geo);
      b.advance(TICK); b.frame(s.geo);
      for (const l of b.labels) b.notePaint(l, l.hide ? 0 : paintOpacity(l, b.age(l), b.reduced), cover(l));
      const drawn = b.labels.filter((l) => l.alive && !l.hide);
      for (let i = 0; i < drawn.length; i++) for (let j = i + 1; j < drawn.length; j++) minGap = Math.min(minGap, gapOf(drawn[i].screen, drawn[j].screen));
      for (const l of b.labels) { if (!dxOf.has(l.uid)) dxOf.set(l.uid, l.dx); expect(l.dx).toBe(dxOf.get(l.uid)); }
      expect(b.labels.filter((l) => l.alive && l.kind !== 'hurt' && l.kind !== 'total').length).toBeLessThanOrEqual(3);
    }
    expect(minGap).toBeGreaterThanOrEqual(8 - 1e-3);
    expect(b.stats.gap.labels).toBeGreaterThan(0); // they did meet
  });
});

describe('DES-047 r5 §1 crowded = a live reserved path, or another target\'s HP bar / box (fixed at spawn, never by the outcome)', () => {
  it('(b) a player hurt number over this A makes the group crowded, whatever the attack-only rule (a) said', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(PLAYER, { x: 420, y: 200 }); s.anchors.set(1, { x: 440, y: 200 });
    b.ingest([{ kind: 'hurt', actor: PLAYER, amount: 4, dist: 0, order: 0 }], s.geo); play(b, s.geo, 50);
    b.ingest([hit(1, 456)], s.geo); b.frame(s.geo);
    const r = b.stats.r2.attack;
    expect([r.byCrowd.clear.N, r.byCrowd.crowd.N]).toEqual([0, 1]);
    expect(b.stats.crowdCause).toEqual({ 'b-hurt': 1 });
  });
  it('(b) an attack number another target\'s own A moved sideways blocks this A at its real position (rule (a) looks at its A only)', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 500, y: 200 }); s.anchors.set(2, { x: 420, y: 200 });
    s.prot.push({ l: 460, r: 540, t: 170, b: 186, k: 'hud#boss' }); // over target 1's A (a HUD panel: it moves the number, it never changes the group): dx −80, x 420
    b.ingest([hit(1, 5)], s.geo); play(b, s.geo, 50);
    expect(nums(b)[0].dx).toBe(-80);
    b.ingest([hit(2, 56)], s.geo); b.frame(s.geo);
    const r = b.stats.r2.attack;
    expect([r.byCrowd.clear.N, r.byCrowd.crowd.N]).toEqual([1, 1]);
    expect(b.stats.crowdCause).toEqual({ 'b-attack': 1 });
  });
  it('(b) a hidden label (its owner off screen) still reserves its path: counted with the hidden cause', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 420, y: 200 }); s.anchors.set(2, { x: 430, y: 200 });
    b.ingest([hit(1, 5)], s.geo); play(b, s.geo, 50);
    s.anchors.set(1, 2); play(b, s.geo, 50); // target 1 left the screen: its number is held, its path stays reserved
    expect(nums(b)[0].hide).toBe(true);
    b.ingest([hit(2, 56)], s.geo); b.frame(s.geo);
    expect(b.stats.crowdCause['b-hidden']).toBe(1); expect(b.stats.r2.attack.byCrowd.crowd.N).toBe(1);
  });
  it('(b) a live gold total on the path counts; one still waiting (no label) does not', () => {
    const s = screen(), b = new FloatBook();
    s.anchors.set(1, { x: 420, y: 200 }); s.anchors.set(2, { x: 430, y: 120 }); // target 2's number reaches up into the total's rect
    b.ingest([press(1, 10, 5, 'lumen_loom')], s.geo, 0); b.frame(s.geo);
    expect(b.labels.some((l) => l.kind === 'total')).toBe(true);
    b.ingest([hit(2, 7)], s.geo); b.frame(s.geo);
    expect(b.stats.crowdCause['b-total']).toBe(1);
    const s2 = screen(), b2 = new FloatBook();
    s2.anchors.set(1, { x: 420, y: 200 }); s2.anchors.set(2, { x: 430, y: 120 });
    s2.prot.push({ l: 0, r: 844, t: 0, b: 390, k: 'hud#all' }); // no room for the total: it waits, it is not a label
    b2.ingest([press(1, 10, 5, 'lumen_loom')], s2.geo, 0); b2.frame(s2.geo);
    expect(b2.labels.some((l) => l.kind === 'total')).toBe(false);
    s2.prot.length = 0;
    b2.ingest([hit(2, 7)], s2.geo); b2.frame(s2.geo);
    expect(b2.stats.crowdCause['b-total']).toBeUndefined();
  });
  it('(c) another target\'s reserved HP box (+4), bar shown or not, makes it crowded; its own box does not', () => {
    const box = (id: number): Rect => ({ l: 440 - 22, t: 170, r: 440 + 24, b: 178, id }); // reserved box over A (420, 190)'s path
    for (const [id, crowded] of [[7, true], [1, false]] as const) {
      const s = one(), b = new FloatBook();
      s.geo.reserved = [box(id)];
      b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
      const r = b.stats.r2.attack;
      expect([r.byCrowd.crowd.N, r.byCrowd.clear.N]).toEqual(crowded ? [1, 0] : [0, 1]);
      if (crowded) expect(b.stats.crowdCause).toEqual({ 'c-box': 1 });
    }
  });
  it('HUD, marks and its own bar refuse A but never change the group; the class is fixed before any spot is tried', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 380, r: 460, t: 150, b: 195, k: 'hud#boss' }, { l: 380, r: 460, t: 150, b: 195, k: 'star', id: 7 });
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    const l = nums(b)[0], r = b.stats.r2.attack;
    expect(l.dx).not.toBe(0); expect(l.crowd).toBe(false);
    expect([r.byCrowd.clear.N, r.byCrowd.crowd.N, r.byCrowd.clear.accepted]).toEqual([1, 0, 1]);
    expect(b.stats.crowdCause).toEqual({});
  });
  it('its own target\'s earlier small number is not a crowd (replaced or waited for)', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 5)], s.geo); play(b, s.geo, 200); // read 180 ms
    b.ingest([hit(1, 6)], s.geo); b.frame(s.geo);
    const r = b.stats.r2.attack;
    expect([r.byCrowd.clear.N, r.byCrowd.crowd.N, r.accepted]).toEqual([2, 0, 2]);
  });
  it('the cause names are counted once per group and kind', () => {
    expect(causeOf('a:group#3')).toEqual(['a-group']); expect(causeOf('a:atk#7')).toEqual(['a-label']);
    expect(causeOf('b:total#7*')).toEqual(['b-total', 'b-hidden']); expect(causeOf('b:bonus#2')).toEqual(['b-crit']); expect(causeOf('b:part#2')).toEqual(['b-attack']);
    expect(causeOf('c:bar#2')).toEqual(['c-bar']); expect(causeOf('c:box#2')).toEqual(['c-box']);
  });
});

describe('DES-047 r5 §2 per-label trace and one frame count per picture clock', () => {
  it('an accepted label: spawn, life, first pixel, read run, draw interval, ended by its life within a frame', () => {
    const s = one(), b = new FloatBook(); b.trace = [];
    b.ingest([hit(1, 5)], s.geo); play(b, s.geo, 400);
    expect(b.trace!.length).toBe(1);
    const t = b.trace![0];
    expect([t.result, t.kind, t.actor, t.inN, t.crowd, t.spawn, t.life, t.end]).toEqual(['accepted', 'damage', 1, true, false, 0, 300, 'life']);
    expect(t.uid).toBeGreaterThan(0); expect(Math.abs(t.over!)).toBeLessThan(20);
    expect([t.readable, t.first !== undefined, t.run! >= 180]).toEqual([true, true, true]);
    expect(t.iv[0].s).toBe('draw'); expect(t.iv.every((v) => v.ticks <= v.paints)).toBe(true);
  });
  it('a dropped group: the final reason, the crowd class and the labels that blocked it', () => {
    const s = one(), b = new FloatBook(); b.trace = [];
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    b.advance(6 * TICK); b.ingest([hit(1, 6)], s.geo); b.frame(s.geo); // 6 ticks later (outside the merge window): its target's number is not read yet
    const [a, d] = b.trace!;
    expect([a.result, d.result, d.uid]).toEqual(['accepted', 'drop:own', null]);
    expect(d.hit).toBeCloseTo(6 * TICK, 6);
  });
  it('a label hidden for the 8 px gap: its hide interval names the label that kept the gap; it still ends with its life', () => {
    const s = screen(), b = new FloatBook(); b.trace = [];
    s.anchors.set(1, { x: 300, y: 200 }); s.anchors.set(2, { x: 500, y: 200 });
    b.ingest([hit(1, 5)], s.geo, 0); b.frame(s.geo);
    b.advance(TICK); b.ingest([hit(2, 6)], s.geo); b.frame(s.geo);
    const [l1, l2] = nums(b);
    play(b, s.geo, 50); s.anchors.set(2, { x: 320, y: 200 }); play(b, s.geo, 100); s.anchors.set(2, { x: 500, y: 200 }); play(b, s.geo, 250);
    const t2 = b.trace!.find((t) => t.uid === l2.uid)!;
    const states = t2.iv.map((v) => [v.s, v.why, v.with]);
    expect(states).toEqual([['draw', '', undefined], ['hide', 'gap', l1.uid], ['draw', '', undefined]]);
    expect(t2.end).toBe('life'); expect(Math.abs(t2.over!)).toBeLessThan(20);
    expect(t2.iv.reduce((n, v) => n + v.ticks, 0)).toBeLessThanOrEqual(Math.ceil(300 / (1000 / 60)) + 2); // never drawn or hidden longer than its life
  });
  it('a label whose owner leaves the screen: the off-screen frames are counted and the hide interval says why', () => {
    const s = one(), b = new FloatBook(); b.trace = [];
    b.ingest([hit(1, 5)], s.geo); play(b, s.geo, 50);
    s.anchors.set(1, 2); play(b, s.geo, 100); s.anchors.set(1, { x: 420, y: 200 }); play(b, s.geo, 200);
    const t = b.trace![0];
    expect(t.offFrames).toBeGreaterThan(0); expect(t.iv.map((v) => v.why)).toEqual(['', 'offscreen', '']);
  });
  it('a repaint at the same picture clock is not another frame: the hidden frames and ms count once per label per clock', () => {
    const run = (repaints: number) => {
      const s = screen(), b = new FloatBook();
      s.anchors.set(1, { x: 300, y: 200 }); s.anchors.set(2, { x: 500, y: 200 });
      b.ingest([hit(1, 5)], s.geo, 0); b.frame(s.geo);
      b.advance(TICK); b.ingest([hit(2, 6)], s.geo); b.frame(s.geo);
      const step = 1000 / 30;
      for (let t = 0; t < 600; t += step) {
        if (t === 100) s.anchors.set(2, { x: 320, y: 200 }); if (t === 200) s.anchors.set(2, { x: 500, y: 200 });
        b.advance(step); b.frame(s.geo);
        for (let k = 0; k < repaints; k++) for (const l of b.labels) b.notePaint(l, l.hide ? 0 : paintOpacity(l, b.age(l), b.reduced), l.col >= 0 ? cover(l) : 0);
      }
      return b.stats.gap;
    };
    const one1 = run(1), three = run(3);
    expect(one1.frames).toBeGreaterThan(0);
    expect([three.frames, three.ms, three.labels, three.back]).toEqual([one1.frames, one1.ms, one1.labels, one1.back]);
    expect(one1.ms).toBeLessThanOrEqual(300 + 1e-6); // a small number's whole life
  });
});
