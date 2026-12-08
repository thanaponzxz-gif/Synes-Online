// DES-045 B9 / B18 (team A review 2026-12-09): at most 4 effect layers on a pixel in every frame, all VFX together. The frame's layer
// grid (fxLayers) and the player batch's recorder (LayerRecorder): main shapes and cores always draw, lines / glow / trace / smoke yield
// in that order, a layer counts once however many quads it has, and the kept triangles keep their draw order.
import { describe, it, expect } from 'vitest';
import { fxLayers, TIER } from '../src/render/fxBusy.ts';
import { LayerRecorder } from '../src/render/fxLayerRecorder.ts';

type V3 = [number, number, number];
let frame = 1000;
const fresh = () => { fxLayers.early.length = 0; fxLayers.sync(++frame, 120, 60); };
/** world = screen px here (x, y), so the boxes are easy to read */
const project = (x: number, y: number, _z: number, o: { x: number; y: number; vis: boolean }) => { o.x = x; o.y = y; o.vis = true; return o; };
/** a quad (two triangles) covering [x0, x1] x [y0, y1] with alpha `a` (the tag) */
function quad(r: LayerRecorder, x0: number, y0: number, x1: number, y1: number, a: number) {
  const p = (x: number, y: number): V3 => [x, y, 0], c: [number, number, number, number] = [1, 1, 1, a];
  r.tri(p(x0, y0), p(x1, y0), p(x1, y1), c, c, c, [0, 0], [1, 0], [1, 1]);
  r.tri(p(x0, y0), p(x1, y1), p(x0, y1), c, c, c, [0, 0], [1, 1], [0, 1]);
}
class Out { tags: number[] = []; tri(_a: V3, _b: V3, _c: V3, ca: number[]) { this.tags.push(ca[3]); } }

describe('the frame layer grid', () => {
  it('a must always draws; a detail only where every cell is under 4', () => {
    fresh();
    for (let i = 0; i < 4; i++) expect(fxLayers.take(10, 10, 20, 20, TIER.shape, fxLayers.group())).toBe(true);
    expect(fxLayers.take(12, 12, 14, 14, TIER.glow, fxLayers.group())).toBe(false);
    expect(fxLayers.take(12, 12, 14, 14, TIER.core, fxLayers.group())).toBe(true); // a core is never refused
    expect(fxLayers.take(60, 30, 70, 40, TIER.smoke, fxLayers.group())).toBe(true); // elsewhere there is room
    expect(fxLayers.most()).toBe(5);
  });
  it('one layer counts once on a cell, however many of its quads touch it', () => {
    fresh();
    const g = fxLayers.group();
    for (let i = 0; i < 6; i++) fxLayers.take(10, 10, 20, 20, TIER.line, g);
    expect(fxLayers.most()).toBe(1);
  });
  it('a new frame starts empty and runs the early hooks first', () => {
    fresh(); fxLayers.take(0, 0, 50, 50, TIER.shape, fxLayers.group());
    let ran = 0; fxLayers.early.push(() => { ran++; fxLayers.take(0, 0, 10, 10, TIER.shape, fxLayers.group()); });
    fxLayers.sync(++frame, 120, 60); fxLayers.sync(frame, 120, 60);
    expect(ran).toBe(1); expect(fxLayers.most()).toBe(1);
    fxLayers.early.length = 0;
  });
});

describe('the player batch through the budget', () => {
  it('musts first, then the glow, then the trace, then the smoke: with room for one, the glow stays even when the smoke came first', () => {
    fresh();
    const r = new LayerRecorder(64), out = new Out(); r.begin();
    r.piece(TIER.smoke); quad(r, 10, 10, 20, 20, 0.5); r.piece(-1);
    for (let i = 0; i < 3; i++) { r.piece(TIER.shape); quad(r, 10, 10, 20, 20, 0.1 + i * 0.01); r.piece(-1); }
    r.piece(TIER.trace); quad(r, 10, 10, 20, 20, 0.6); r.piece(-1);
    r.piece(TIER.glow); quad(r, 10, 10, 20, 20, 0.7); r.piece(-1);
    r.flush(out, project);
    // kept in draw order: the three shapes and the glow (2 triangles each); the smoke and the trace dropped
    expect(out.tags.map((x) => +x.toFixed(2))).toEqual([0.1, 0.1, 0.11, 0.11, 0.12, 0.12, 0.7, 0.7]);
    expect(r.dropped).toBe(4);
    expect(fxLayers.most()).toBe(4);
  });
  it('a stroke of many quads is one layer (its joints are not counted twice); its under-line is another', () => {
    fresh();
    const r = new LayerRecorder(64), out = new Out(); r.begin();
    r.piece(TIER.shape); for (let x = 0; x < 60; x += 10) quad(r, x, 10, x + 12, 16, 0.3); // overlapping segments
    r.piece(TIER.shape); for (let x = 0; x < 60; x += 10) quad(r, x, 10, x + 12, 16, 0.4); r.piece(-1);
    r.flush(out, project);
    expect(fxLayers.most()).toBe(2);
  });
  it('loose triangles (the older shapes) are musts, a group per quad', () => {
    fresh();
    const r = new LayerRecorder(64), out = new Out(); r.begin();
    for (let i = 0; i < 5; i++) quad(r, 10, 10, 20, 20, 0.2);
    r.piece(TIER.trace); quad(r, 10, 10, 20, 20, 0.9); r.piece(-1);
    r.flush(out, project);
    expect(out.tags.length).toBe(10); // 5 loose quads drawn, the trace dropped
    expect(fxLayers.most()).toBe(5); // the musts are reported, not hidden: QA sees 5
  });
});

describe('the player core through the recorder (the layer bounds reach it)', () => {
  it('with every pixel already holding 4 layers, the knot hit keeps its shapes and core but loses its glow and traces', async () => {
    const { NinjaFxCore } = await import('../src/seyrin/ninjaFxCore.ts');
    const { RGB } = await import('../src/seyrin/fx45.ts');
    const { LOOKS } = await import('../src/exp/kaykitFx.ts');
    const run = (full: boolean) => {
      fxLayers.early.length = 0; fxLayers.sync(++frame, 844, 390);
      if (full) for (let i = 0; i < 4; i++) fxLayers.take(0, 0, 844, 390, TIER.shape, fxLayers.group());
      const c = new NinjaFxCore({ lumen: RGB.L, violet: RGB.V, gold: RGB.G, white: RGB.H, teal: RGB.T, blossom: RGB.P, orchid: RGB.V }, true);
      c.fx45 = true; c.look = LOOKS.seyrin; c.player(99, 0, 0, false); c.tick(114);
      c.observe([{ t: 'action-start', id: 1, kind: 'resonant_knot', step: 0, startTick: 100, x: 0, z: 0, fx: 0, fz: 1 },
        { t: 'attack-pulse', actionId: 1, kind: 'resonant_knot', pulseIndex: 0, tick: 114, x: 0, z: 0, fx: 0, fz: 1 },
        { t: 'hit', target: 9, amount: 10, x: 0, z: 3, crit: false, byPlayer: true, sourceActionId: 1, sourceActionKind: 'resonant_knot', pulseIndex: 0, counterApplied: false, targetStunnedAtHit: false, markConsumed: false }] as never);
      const r = new LayerRecorder(1600), out = new Out(); r.begin();
      c.draw(r, 115, { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] }, (id) => (id === 9 ? { x: 0, z: 3, top: 1.4, r: 0.5 } : null), { id: 5, fx: 0, fz: 1, counterReady: false, down: false }, { S: 1, reduced: false, pxPerM: () => 30, cap: () => 1 });
      // world -> screen: 30 px per metre, x right, y up the screen, z away (up the screen, foreshortened)
      r.flush(out, (x, y, z, o) => { o.x = 422 + x * 30; o.y = 330 - y * 30 - z * 12; o.vis = true; return o; });
      return { n: r.n, kept: out.tags.length, dropped: r.dropped };
    };
    const free = run(false), full = run(true);
    expect(full.dropped).toBeGreaterThan(free.dropped); // the glow and the traces (and the smoke) went
    expect(full.kept).toBeGreaterThan(0); // the slash and the core stayed
    expect(free.kept).toBeGreaterThan(full.kept);
    expect(free.dropped).toBeLessThan(free.n / 4); // on an empty screen the hit's own layers mostly fit
  });
});
