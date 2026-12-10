// DES-050 §4 / §8.4: the hub's warp frames stay inside their budget (all three frames + veils: 2 meshes = 2 draw calls, <= 2,000
// triangles), use the palette only, have no ground ring, fade one frame at a time, and free everything they made.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { BufferAttribute, Color, Group, Mesh, PerspectiveCamera, SRGBColorSpace } from 'three';
import { HubGates, postShade } from '../src/hub/hubGates.ts';
import { CAMP_LUMEN as HUB, STAGES } from '../src/hub/route.ts';

const meshes = (g: Group) => { const out: Mesh[] = []; g.traverse((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };

describe('hub warp frames', () => {
  it('two meshes (= two draw calls) and at most 2,000 triangles for all three', () => {
    const parent = new Group(), g = new HubGates(parent, HUB);
    expect(meshes(parent)).toHaveLength(2);
    expect(g.triangles).toBeLessThanOrEqual(2000);
    g.dispose(); expect(parent.children).toHaveLength(0);
  });
  it('palette colours only: every vertex colour is one of lumen / violet / gold (or its darker post shade), never a warning hue', () => {
    const parent = new Group(), g = new HubGates(parent, HUB), allowed = STAGES.flatMap((s) => [new Color(s.colour), postShade(new Color(s.colour)), ...(s.edge === null ? [] : [new Color(s.edge)])]);
    for (const m of meshes(parent)) {
      const c = m.geometry.getAttribute('color') as BufferAttribute;
      for (let i = 0; i < c.count; i++) {
        const v = new Color(c.getX(i), c.getY(i), c.getZ(i));
        expect(allowed.some((a) => Math.abs(a.r - v.r) + Math.abs(a.g - v.g) + Math.abs(a.b - v.b) < 1e-4)).toBe(true);
      }
    }
    g.dispose();
  });
  it('every frame colour is clear of the reserved hue bands (owner rule: within 15 deg of #FF7A1A / #FF3355), the post shade included', () => {
    for (const s of STAGES) for (const c of [new Color(s.colour), postShade(new Color(s.colour)), ...(s.edge === null ? [] : [new Color(s.edge)])]) {
      const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl, SRGBColorSpace); const h = hsl.h * 360;
      const off = (a: number) => Math.min(Math.abs(h - a), 360 - Math.abs(h - a));
      expect(off(24), s.key).toBeGreaterThan(15); expect(off(350), s.key).toBeGreaterThan(15);
    }
  });
  it('no ground ring: nothing lies flat on the ground; the frames stand 1.4 m wide and 2.2 m tall (+ the sign above)', () => {
    const parent = new Group(), g = new HubGates(parent, HUB), [frames] = meshes(parent);
    frames.geometry.computeBoundingBox();
    const b = frames.geometry.boundingBox!;
    expect(b.min.y).toBeGreaterThanOrEqual(-0.061); // (the gold's dark edge round the posts' feet sits just under the ground)
    // each frame's own width across its posts (measured along its local x: the frames face the spawn, so check the post spread in 3D)
    const pos = frames.geometry.getAttribute('position');
    for (const s of HUB.warps) {
      const grow = STAGES.find((r) => r.key === s.key)!.edge === null ? 0 : 0.12; // the dark edge, both sides
      let maxD = 0, top = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) - s.x, z = pos.getZ(i) - s.z, d = Math.hypot(x, z);
        if (d > 1.2) continue; // another frame's vertex
        if (pos.getY(i) <= HUB.gateH + 1e-6) maxD = Math.max(maxD, d);
        top = Math.max(top, pos.getY(i));
      }
      expect(maxD * 2).toBeLessThanOrEqual(HUB.gateW + grow + 0.03);
      expect(maxD * 2).toBeGreaterThan(HUB.gateW + grow - 0.1);
      expect(top).toBeGreaterThan(HUB.gateH); // the sign sits above the arch
    }
    g.dispose();
  });
  it('team A A2: every frame carries a dark #20263D edge in the same mesh, all round its arch and sign (the gold one first)', () => {
    const parent = new Group(), g = new HubGates(parent, HUB), [frames] = meshes(parent), edge = new Color(0x20263d);
    const pos = frames.geometry.getAttribute('position'), col = frames.geometry.getAttribute('color');
    for (const s of HUB.warps) {
      const r = STAGES.find((x) => x.key === s.key)!; let dark = 0, top = 0, darkTop = 0;
      for (let i = 0; i < pos.count; i++) {
        if (Math.hypot(pos.getX(i) - s.x, pos.getZ(i) - s.z) > 1.2) continue;
        const isDark = Math.abs(col.getX(i) - edge.r) + Math.abs(col.getY(i) - edge.g) + Math.abs(col.getZ(i) - edge.b) < 1e-4;
        if (isDark) { dark++; darkTop = Math.max(darkTop, pos.getY(i)); } else top = Math.max(top, pos.getY(i));
      }
      expect(r.edge, s.key).toBe(0x20263d); expect(dark, s.key).toBeGreaterThan(100); expect(darkTop, s.key).toBeGreaterThan(top); // the sign's edge reaches past its top
    }
    expect(meshes(parent)).toHaveLength(2);
    g.dispose();
  });
  it('a frame between the camera and the hero fades alone; the others stay solid', () => {
    const parent = new Group(), g = new HubGates(parent, HUB), cam = new PerspectiveCamera();
    // camera south of the frost frame, hero north of it: only the frost frame (index 1) is in front of the hero
    cam.position.set(0, 9, 6); cam.updateMatrixWorld();
    for (let i = 0; i < 12; i++) g.update(cam, 0, -7.4);
    expect(g.alphas()[1]).toBeCloseTo(0.3, 5);
    expect(g.alphas()[0]).toBe(1); expect(g.alphas()[2]).toBe(1);
    for (let i = 0; i < 12; i++) g.update(cam, 0, 1.5); // the hero back at the spawn
    expect(g.alphas()).toEqual([1, 1, 1]);
    g.dispose();
  });
  it('the name tags: a dark #20263D border outside, the coloured ring INSIDE as an inset shadow (never a coloured CSS border: its rounded, anti-aliased edge let the trunks behind show through the gold)', () => {
    const css = readFileSync(new URL('../src/hub/hub.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const rule = /\.hub-tag \{([^}]*)\}/.exec(css)![1];
    expect(rule).toMatch(/border:\s*2px solid #20263d/i);
    // the coloured ring, with a 1 px dark line under its inner edge: both of its edges meet #20263D, not the see-through plate
    expect(rule).toMatch(/box-shadow:\s*inset 0 0 0 2px var\(--hub-c\),\s*inset 0 0 0 3px #20263d/i);
    expect(rule).not.toMatch(/border:[^;]*var\(--hub-c\)/);
    expect(/\.hub-tag\.last \{([^}]*)\}/.exec(css)![1]).toMatch(/inset 0 0 0 2px var\(--hub-c\),\s*inset 0 0 0 3px #20263d/i);
  });
  it('the hub sources never name a reserved warning colour', () => {
    const dir = new URL('../src/hub/', import.meta.url);
    for (const f of readdirSync(dir)) {
      const t = readFileSync(new URL(f, dir), 'utf8').toLowerCase().replace(/never the warning #ff7a1a \/ #ff3355/g, '').replace(/never #ff7a1a \/ #ff3355/g, '');
      expect(t, f).not.toMatch(/ff7a1a|ff3355|tele-o|tele-r/);
    }
  });
});
