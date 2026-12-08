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
