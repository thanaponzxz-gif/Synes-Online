// DES-047 (team A, owner "Approve DES-047" 2026-12-07): damage numbers in one column above the head. DOM-free: the FloatBook core.
// Expected values are worked out by hand from the DES-047 numbers (A = envelope top − 10, rows 42 apart, rise 18 px / 500 ms,
// merge [T, T + 3 ticks), caps attack 3 / hurt 1 / total 1, lifts 0 / 24 / 48, total 80 px above the default row).
import { describe, it, expect } from 'vitest';
import {
  FloatBook, COL, STYLE, colRise, colOpacity, paintOpacity, rowGap, mergeKey, inMergeWindow, mergeMasks, oldestRead,
  type FIn, type FKind, type Geo, type GlyphBox, type Rect, type Label,
} from '../src/ui/floatCore.ts';

const TICK = 1000 / 30;
/** 844 × 390, S = 1; actor bodies as rects; anchors separate (the cached envelope top, which ✦ stars never move) */
function screen() {
  const actors = new Map<number, Rect | 1 | 2>(), anchors = new Map<number, { x: number; y: number } | 1 | 2>();
  const prot: Rect[] = [];
  const geo: Geo = {
    S: 1, safe: { l: 0, t: 0, r: 844, b: 390 }, prot,
    actor(id, out) { const a = actors.get(id); if (a === undefined) return 1; if (a === 1 || a === 2) return a; Object.assign(out, a); return 0; },
    anchor(id, out) { const a = anchors.get(id); if (a === undefined) return 1; if (a === 1 || a === 2) return a; out.x = a.x; out.y = a.y; return 0; },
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

describe('DES-047 §4 path and timing', () => {
  it('rise 18 px over 500 ms with ease-out, straight up; none with reduced motion', () => {
    expect(colRise(0, false)).toBe(0);
    expect(colRise(500, false)).toBeCloseTo(18, 9);
    expect(colRise(250, false)).toBeCloseTo(18 * (1 - 0.5 ** 3), 9); // 15.75: ease-out
    expect(colRise(250, true)).toBe(0);
  });
  it('opacity 1 from the first frame, held to 350 ms, then a linear fade to 0 at 500 ms', () => {
    expect(colOpacity(0)).toBe(1); expect(colOpacity(350)).toBe(1);
    expect(colOpacity(425)).toBeCloseTo(0.5, 9); expect(colOpacity(500)).toBe(0);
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
    expect(l.ax).toBe(420); expect(bottom(l)).toBeCloseTo(190, 9);
    play(b, geo, 250);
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
  it('hits of one (target, action, normal/crit) within 3 ticks are one label counting up; tick 3 starts a new one', () => {
    const { geo } = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 7 })], geo, 0); b.ingest([hit(1, 6, { src: 7 })], geo, TICK); b.ingest([hit(1, 7, { src: 7 })], geo, 2 * TICK);
    expect(nums(b).map((l) => [l.text, l.count])).toEqual([['18', 3]]);
    const born = nums(b)[0].born;
    expect(born).toBe(0); // the window and the life are not restarted by a merge
    b.ingest([hit(1, 8, { src: 7 })], geo, 3 * TICK);
    expect(nums(b).map((l) => l.text)).toEqual(['18', '8']);
  });
  it('never merged across targets, presses, or normal vs crit', () => {
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).toBe(mergeKey({ actor: 1, src: 7, kind: 'part' }));
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).not.toBe(mergeKey({ actor: 1, src: 7, kind: 'bonus' }));
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).not.toBe(mergeKey({ actor: 1, src: 8, kind: 'damage' }));
    expect(mergeKey({ actor: 1, src: 7, kind: 'damage' })).not.toBe(mergeKey({ actor: 2, src: 7, kind: 'damage' }));
    expect(inMergeWindow(0, 2 * TICK)).toBe(true); expect(inMergeWindow(0, 3 * TICK)).toBe(false);
  });
});

describe('DES-047 §2 the stack', () => {
  it('a new number takes the bottom row; the older one moves up rowGap over 80 ms and never comes back down', () => {
    const { geo } = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 1 })], geo); play(b, geo, 200);
    b.ingest([hit(1, 6, { src: 2 })], geo); b.frame(geo);
    const [old, neu] = nums(b);
    expect(bottom(neu)).toBeCloseTo(190, 6);
    expect(rowGap(30, 30)).toBe(42);
    play(b, geo, 100);
    // both rise by their own age; the old one sits one row (42 px) higher than its own rise
    expect(bottom(old)).toBeCloseTo(190 - 42 - colRise(b.age(old), false), 6);
    expect(old.ax).toBe(neu.ax);
  });
  it('a third number replaces the oldest once it has been fully readable 180 ms, else it is dropped (no queue)', () => {
    const { geo } = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 1 })], geo); play(b, geo, 50);
    b.ingest([hit(1, 6, { src: 2 })], geo); play(b, geo, 50);
    b.ingest([hit(1, 7, { src: 3 })], geo); b.frame(geo);
    expect(nums(b).map((l) => l.text)).toEqual(['5', '6']); // the oldest was shown 100 ms only
    expect(b.stats.dropCap).toBe(1);
    play(b, geo, 100);
    b.ingest([hit(1, 8, { src: 4 })], geo); b.frame(geo);
    expect(nums(b).map((l) => l.text)).toEqual(['6', '8']);
    expect(b.stats.replaced).toBe(1);
  });
  it('oldestRead: only a label already fully readable for 180 ms (r2 §2); ties go by tick, then actor id, then order made', () => {
    const mk = (uid: number, born: number, actor: number) => ({ uid, born, actor, shownAt: 0, readable: true }) as Label;
    expect(oldestRead([mk(3, 5, 2), mk(2, 5, 1), mk(1, 9, 0)], 500)!.uid).toBe(2);
    expect(oldestRead([{ ...mk(1, 0, 0), readable: false }], 500)).toBeNull(); // shown long ago but masked / faint: never cut for room
  });
  it('a masked number is not readable, so it is never replaced; it becomes readable once 180 ms pass with every glyph unmasked', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 420, r: 600, t: 100, b: 300, k: 'body', id: 2 }); // half of the column under another body
    b.ingest([hit(1, 5, { src: 1 })], s.geo); play(b, s.geo, 80);
    const l = nums(b)[0];
    expect(l.lift).toBe(0); expect(l.painted).toBe(true); expect(l.readable).toBe(false);
    s.prot.length = 0; play(b, s.geo, 220); // 220 ms unmasked at opacity 1 (it fades below 0.8 only after 380 ms)
    expect(l.readable).toBe(true);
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

describe('DES-047 §5 conflicts', () => {
  it('a protected area over A lifts the whole column 24 then 48 px at the same x; the lift stays locked while the column lives', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 380, r: 460, t: 170, b: 186, k: 'bar' }); // just over A: lift 24 clears it (box bottom 166 + 4 pad = 170)
    b.ingest([hit(1, 5, { src: 1 })], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    expect(l.lift).toBe(24); expect(l.ax).toBe(420); expect(bottom(l)).toBeCloseTo(166, 6);
    s.prot.length = 0; play(b, s.geo, 200);
    b.ingest([hit(1, 6, { src: 2 })], s.geo); b.frame(s.geo);
    expect(nums(b).map((x) => x.lift)).toEqual([24, 24]);
  });
  it('no lift clears it: the small number is dropped, never moved sideways or below', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 300, r: 540, t: 60, b: 186, k: 'hud#boss' });
    b.ingest([hit(1, 5)], s.geo);
    expect(nums(b).length).toBe(0); expect(b.stats.dropPlace).toBe(1);
  });
  it('r2 §1-2: a body over A (its own, another one, the player) never lifts or drops a number: it starts at A, masked from its first frame', () => {
    for (const [k, id] of [['body', 1], ['body', 2], ['player', PLAYER]] as const) {
      const s = one(), b = new FloatBook();
      s.prot.push({ l: 394, r: 446, t: 120, b: 286, k, id }); // a body + 6 over A and both lifts (a hop, a monster behind the target)
      b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
      const l = nums(b)[0];
      expect(l.lift).toBe(0); expect(bottom(l)).toBeCloseTo(190, 6); expect(l.mask.length).toBe(1); expect(b.stats.dropPlace).toBe(0);
    }
  });
  it('r2 §1: the target\'s own ✦ (+4) only masks, another actor\'s ✦ still lifts; own ✦ / hit pop on or off gives the same start level', () => {
    const level = (prot: Rect[]) => { const s = one(), b = new FloatBook(); s.prot.push(...prot); b.ingest([hit(1, 5)], s.geo); b.frame(s.geo); return nums(b)[0]?.lift ?? null; };
    const star = (id: number): Rect => ({ l: 400, r: 440, t: 170, b: 186, k: 'star', id }); // ✦ circling just over A
    const pop: Rect = { l: 380, r: 460, t: 150, b: 286, k: 'body', id: 1 }; // the hit pop: its own body rect grows
    expect(level([])).toBe(0); expect(level([star(1)])).toBe(0); expect(level([star(1), pop])).toBe(0); expect(level([pop])).toBe(0);
    expect(level([star(2)])).toBe(24);
  });
  it('r2 §4: an owner off screen pauses the drawing (its life runs on); back on screen the number follows its current A at the same lift', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 380, r: 460, t: 170, b: 186, k: 'bar' }); // lift 24
    b.ingest([hit(1, 5)], s.geo); b.frame(s.geo);
    const l = nums(b)[0]; expect(l.lift).toBe(24);
    s.prot.length = 0; s.anchors.set(1, 2); play(b, s.geo, 100);
    expect(l.alive).toBe(true); expect(l.hide).toBe(true);
    s.anchors.set(1, { x: 300, y: 250 }); play(b, s.geo, 20);
    expect(l.hide).toBe(false); expect(l.ax).toBe(300); expect(l.lift).toBe(24);
    expect(bottom(l)).toBeCloseTo(240 - 24 - colRise(b.age(l), false), 6); // A = 250 − 10
    expect(b.age(l)).toBeGreaterThan(119); // not restarted
  });
  it('a warning that reaches a number ends it in that frame; a body or HUD moving over it only masks those pixels', () => {
    const s = one(), b = new FloatBook();
    b.ingest([hit(1, 5, { src: 1 })], s.geo); b.frame(s.geo);
    const l = nums(b)[0];
    s.prot.push({ l: 420, r: 600, t: 150, b: 175, k: 'player' }); play(b, s.geo, 20);
    expect(l.alive).toBe(true); expect(l.mask.length).toBe(1);
    expect(l.mask[0].l).toBeCloseTo(420, 6); // only the part under the body (the right half)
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
});

describe('DES-047 §6 the gold total', () => {
  it('80 px above the default bottom row of the locked target, same x; its press keeps one small row under it (no overlap)', () => {
    const s = one(), b = new FloatBook();
    s.anchors.set(PLAYER, { x: 420, y: 330 });
    b.ingest([press(1, 10, 5, 'spin_slash')], s.geo, 0); b.ingest([press(1, 12, 5, 'spin_slash')], s.geo, 4 * TICK); b.frame(s.geo);
    const t = b.labels.find((l) => l.kind === 'total')!;
    expect(t.text).toBe('22'); expect(t.ax).toBe(420);
    expect(t.ay).toBeCloseTo(190 - 15 - 80, 6); // default row centre = A − 30/2
    // a later small number of the press waits for the upper row to end instead of stacking under the total
    play(b, s.geo, 300);
    b.ingest([press(1, 9, 5, 'spin_slash')], s.geo); b.frame(s.geo);
    const small = nums(b);
    expect(small.length).toBeLessThanOrEqual(1);
    for (const n of small) expect(n.screen.t).toBeGreaterThan(t.ay + (t.box.h * 1.1) / 2 + 2 * COL.pad - 1e-6);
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
  it('no room over a target that is on screen: it waits (keeping its sum), it never jumps to the player', () => {
    const s = one(), b = new FloatBook();
    s.anchors.set(PLAYER, { x: 300, y: 300 });
    s.prot.push({ l: 380, r: 460, t: 0, b: 125, k: 'hud#boss' }); // the total's spot at every lift; the small numbers fit
    b.ingest([press(1, 10, 5, 'spin_slash')], s.geo, 0); b.ingest([press(1, 12, 5, 'spin_slash')], s.geo, 4 * TICK); b.frame(s.geo);
    expect(b.labels.some((l) => l.kind === 'total')).toBe(false);
    s.prot.length = 0; play(b, s.geo, 20);
    const t = b.labels.find((l) => l.kind === 'total')!;
    expect(t.ax).toBe(420); expect(t.text).toBe('22');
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
  });
});

describe('DES-047 r2 §3 acceptance counters', () => {
  /** four targets of a pack on screen, one off screen */
  function pack() {
    const s = screen();
    for (let i = 1; i <= 4; i++) { s.anchors.set(i, { x: 120 + i * 150, y: 220 }); s.actors.set(i, { l: 105 + i * 150, r: 135 + i * 150, t: 220, b: 300 }); }
    s.anchors.set(9, 2);
    return s;
  }
  it('one press hitting three targets twice within 3 ticks: three groups in N, three labels "รวม 2", the hit log shows the merges', () => {
    const s = pack(), b = new FloatBook(); b.hitLog = [];
    b.ingest([1, 2, 3].map((i) => hit(i, 10, { src: 5 })).concat([hit(9, 10, { src: 5 })]), s.geo, 0);
    b.ingest([1, 2, 3].map((i) => hit(i, 7, { src: 5 })), s.geo, 2 * TICK);
    const r = b.stats.r2.attack;
    expect([r.N, r.accepted]).toEqual([3, 3]); // the off-screen target is not in N
    expect(nums(b).map((l) => [l.text, l.count])).toEqual([['17', 2], ['17', 2], ['17', 2]]);
    expect(b.hitLog!.filter((h) => h.merged).map((h) => h.actor)).toEqual([1, 2, 3]);
    b.ingest([hit(4, 3, { src: 6 })], s.geo, 3 * TICK); // a fourth target with 3 attack numbers on screen, none read yet
    expect(r.N).toBe(4); expect(r.drop).toEqual({ cap: 1 });
  });
  it('an accepted number masked all its life is one "unseen" drop and not readable; one shown clear is readable', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 300, r: 540, t: 100, b: 300, k: 'body', id: 2 }); // another body over the whole column
    b.ingest([hit(1, 5, { src: 1 })], s.geo); play(b, s.geo, 600);
    const r = b.stats.r2.attack;
    expect([r.N, r.accepted, r.done, r.unseen, r.readable]).toEqual([1, 1, 1, 1, 0]); expect(r.drop).toEqual({ unseen: 1 });
    expect(b.stats.lift).toEqual({}); // never a drawn pixel: not in the A share either
    s.prot.length = 0;
    b.ingest([hit(1, 6, { src: 2 })], s.geo); play(b, s.geo, 600);
    expect([r.N, r.done, r.readable]).toEqual([2, 2, 1]); expect(b.stats.lift).toEqual({ 0: 1 });
  });
  it('a drop keeps one final reason, from the last level tried (HUD over A and both lifts = "hud")', () => {
    const s = one(), b = new FloatBook();
    s.prot.push({ l: 300, r: 540, t: 60, b: 186, k: 'hud#boss' });
    b.ingest([hit(1, 5)], s.geo);
    expect(b.stats.r2.attack.drop).toEqual({ hud: 1 }); expect(b.stats.r2.attack.N).toBe(1);
  });
});
