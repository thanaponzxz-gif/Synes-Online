// P-D · DES-022 §2 L1 `?look=v2` (src/render/lookV2.ts): flag, tone, reserved warning colours, far backdrop layout, tier switches,
// field shaft spots. The pixel proof that the default path is unchanged (canvas hashes at a fixed seed) is in docs/qa/p-d-render-v2.
import { describe, it, expect } from 'vitest';
import { lookV2Tone, isV2Tone, v2Colors, buildBackdrop, V2, V2_TIERS, V2_SHAFT_SPOTS } from '../src/render/lookV2.ts';
import { DEFAULT_TONE, CANYON_TONE, GOLDBELL_TONE, SUNBLOOM_TONE, TONES } from '../src/render/tones.ts';
import { NINJA_LEVEL } from '../shared/data/ninjaStage.ts';
import type { Shape } from '../shared/data/level.ts';

const rgb = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
/** tools/qa/atmos-shots.mjs "warm vivid" band (the band the warning-colour screen checks count) */
function warmVivid([r8, g8, b8]: number[]) {
  const r = r8 / 255, g = g8 / 255, b = b8 / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
  let h = 0; if (mx !== mn) { h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h *= 60; if (h < 0) h += 360; }
  return (h >= 340 || h < 38) && s > 0.7 && mx > 0.55;
}
/** tools/qa/glb-check.mjs: sum |dR|+|dG|+|dB| < 60 from #FF7A1A or #FF3355 */
const nearReserved = (c: number[]) => [[0xff, 0x7a, 0x1a], [0xff, 0x33, 0x55]].some((r) => Math.abs(c[0] - r[0]) + Math.abs(c[1] - r[1]) + Math.abs(c[2] - r[2]) < 60);
/** tests/ninjaFx.test.ts: red full, green and blue low */
const warmRule = (c: number[]) => c[0] / 255 > 0.9 && c[2] / 255 < 0.45 && c[1] / 255 < 0.6;

describe('v2 tone', () => {
  it('the stage-1 meadow tone (also after env art) becomes the v2 tone; nothing else changes', () => {
    const t = lookV2Tone(DEFAULT_TONE);
    expect(t.id).toBe('dewlight-v2'); expect(isV2Tone(t)).toBe(true);
    expect(lookV2Tone({ ...DEFAULT_TONE, id: 'dewlight-env' }).id).toBe('dewlight-env-v2');
    expect(lookV2Tone(t)).toBe(t); // idempotent
    expect(t.fogFar).toBe(DEFAULT_TONE.fogFar); // the far plane (= fog far + 2) and with it the culled set stay as before
    expect(t.fogNear).toBeGreaterThan(DEFAULT_TONE.fogNear); // lighter fog: it starts later
    expect(DEFAULT_TONE.id).toBe('dewlight'); // the source tone object is not mutated
    for (const other of [CANYON_TONE, GOLDBELL_TONE, SUNBLOOM_TONE, ...TONES.filter((x) => x.id !== 'dewlight')]) {
      expect(lookV2Tone(other)).toBe(other); expect(isV2Tone(other)).toBe(false);
    }
  });
});

describe('reserved warning colours (#FF7A1A / #FF3355) never in the v2 palette', () => {
  it('every v2 colour is outside the warm band, the glb-check distance and the ninja-fx warm rule', () => {
    const cols = v2Colors();
    expect(cols.length).toBeGreaterThan(15);
    for (const hex of cols) { const c = rgb(hex); expect([hex, warmVivid(c), nearReserved(c), warmRule(c)]).toEqual([hex, false, false, false]); }
  });
  it('also the backdrop vertex colours as built (shaded facets, lit/dark trees)', () => {
    const d = buildBackdrop();
    for (let i = 0; i < d.col.length; i += 3) {
      const c = [d.col[i], d.col[i + 1], d.col[i + 2]].map((v) => Math.round(v * 255));
      if (warmVivid(c) || nearReserved(c) || warmRule(c)) throw new Error(`vertex colour ${c} is near a warning colour`);
    }
  });
});

describe('far backdrop (one mesh)', () => {
  const d = buildBackdrop();
  it('is deterministic and layered far -> near in draw order', () => {
    expect(buildBackdrop().position).toEqual(d.position);
    expect(d.layers.map((l) => l.name)).toEqual(['sky', 'mountains-far', 'mountains-mid', 'mountains-near', 'forest']);
    expect(d.layers.every((l) => l.count > 0)).toBe(true);
    expect(d.layers.find((l) => l.name === 'clouds')).toBeUndefined(); // round 2: no clouds (DES-023 R2)
  });
  it('stays cheap (well inside the +60k tris of DES-022 §6) and every vertex is a unit direction', () => {
    expect(d.tris).toBeLessThan(5000);
    for (let i = 0; i < d.position.length; i += 3) expect(Math.abs(Math.hypot(d.position[i], d.position[i + 1], d.position[i + 2]) - 1)).toBeLessThan(1e-5);
    for (const a of [d.col, d.haze]) for (const v of a) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    const sky = d.layers[0];
    for (let t = 0; t < d.tris; t++) expect(d.kind[t * 3]).toBe(t >= sky.first && t < sky.first + sky.count ? 0 : 1);
  });
  it('silhouettes sit in the band the field camera sees (about -4.2° .. +1.5°): forest lowest, far mountains highest', () => {
    const top = (name: string) => { const l = d.layers.find((x) => x.name === name)!; let m = -90; for (let i = l.first * 9; i < (l.first + l.count) * 9; i += 3) m = Math.max(m, Math.asin(d.position[i + 1]) * 180 / Math.PI); return m; };
    const [far, mid, near, forest] = ['mountains-far', 'mountains-mid', 'mountains-near', 'forest'].map(top);
    expect(forest).toBeLessThan(near); expect(near).toBeLessThan(mid); expect(mid).toBeLessThan(far);
    expect(forest).toBeLessThan(-1.5); expect(far).toBeLessThan(3);
  });
});

describe('tiers and field shafts', () => {
  it('Low: no shafts, rim or water patch; Medium and High: all on (DES-022 §2 shafts on Medium/High only)', () => {
    expect(V2_TIERS.low).toEqual({ shafts: false, rim: false, water: false });
    expect(V2_TIERS.medium).toEqual({ shafts: true, rim: true, water: true });
    expect(V2_TIERS.high).toEqual(V2_TIERS.medium);
  });
  it('shafts stand on stage-1 meadow ground: off the dirt paths, out of the pond and the arena, pale gold (not orange)', () => {
    const sdf = (x: number, z: number, s: Shape) => {
      if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) - s.r;
      const abx = s.bx - s.ax, abz = s.bz - s.az, k = Math.max(0, Math.min(1, ((x - s.ax) * abx + (z - s.az) * abz) / (abx * abx + abz * abz)));
      return Math.hypot(x - (s.ax + abx * k), z - (s.az + abz * k)) - s.r;
    };
    for (const [x, z] of V2_SHAFT_SPOTS) {
      expect(Math.min(...NINJA_LEVEL.paths.map((s) => sdf(x, z, s)))).toBeGreaterThan(1.5);
      for (const o of NINJA_LEVEL.obstacles) if (o.kind !== 'prop') expect(Math.hypot(x - o.x, z - o.z)).toBeGreaterThan(o.r + 1);
      expect(z).toBeGreaterThan(-52); // the arena keeps its own DES-004 shafts
      expect(x).toBeGreaterThan(NINJA_LEVEL.bounds.x0); expect(x).toBeLessThan(NINJA_LEVEL.bounds.x1);
    }
    expect(V2.shaft.color).toBeLessThanOrEqual(0xffffff);
    const [r, g, b] = rgb(V2.shaft.color); expect(g).toBeGreaterThanOrEqual(0xe0); expect(b).toBeGreaterThan(0x90); expect(r).toBe(0xff); // <= #FFE0A0 rule of atmosphere.ts
  });
});
