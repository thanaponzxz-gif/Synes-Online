// forest-ref-A (src/render/forestRef.ts, team A's art-gap answer 2026-12-09): flag, tone, ring palette, vignette, warning gate.
// The pixel proof (default picture unchanged, ring contrast, budget) is in docs/qa/forestref-2026-12-09.
import { describe, it, expect } from 'vitest';
import {
  forestRefFromQuery, forestRefTone, FR_SCENE, FR_FOG, FR_GRADE, FR_VIG, FR_RINGS, vigAlpha, vigCss, vigGlsl, VigGate,
  strokeRole, fillRole, spriteCap, mPerCssPx, EDGE_MIN_W,
} from '../src/render/forestRef.ts';
import { GRADE_SHADER } from '../src/render/post.ts';
import { DEFAULT_TONE, CANYON_TONE, GOLDBELL_TONE, SUNBLOOM_TONE, FROST_TONE, WINDLEAF_TONE, TONES } from '../src/render/tones.ts';
import { lookV2Tone } from '../src/render/lookV2.ts';
import { envTone } from '../src/render/envArt.ts';

const q = (s: string) => new URLSearchParams(s);
const rgb = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
/** tools/qa/glb-check.mjs: sum |dR|+|dG|+|dB| < 60 from #FF7A1A or #FF3355 */
const nearReserved = (c: number[]) => [[0xff, 0x7a, 0x1a], [0xff, 0x33, 0x55]].some((r) => Math.abs(c[0] - r[0]) + Math.abs(c[1] - r[1]) + Math.abs(c[2] - r[2]) < 60);
const meadow = () => lookV2Tone(envTone(DEFAULT_TONE)); // what the view hands the preset: 'dewlight-env-v2'

describe('the flag', () => {
  it('?forestref=1..4 are the four cumulative levels, anything else is off', () => {
    expect(forestRefFromQuery(q(''))).toBe(0);
    for (const n of [1, 2, 3, 4] as const) expect(forestRefFromQuery(q(`forestref=${n}`))).toBe(n);
    for (const bad of ['0', '5', 'x', '', '1.5', '-1']) expect(forestRefFromQuery(q(`forestref=${bad}`))).toBe(0);
  });
  it('is never stacked with the evening preset (DES-046): `?evening=1` switches it off', () => {
    expect(forestRefFromQuery(q('forestref=4&evening=1'))).toBe(0);
    expect(forestRefFromQuery(q('forestref=4&evening=on'))).toBe(0);
    expect(forestRefFromQuery(q('forestref=4&evening=0'))).toBe(4);
    expect(forestRefFromQuery(q('forestref=2&evening=off'))).toBe(2);
  });
});

describe('A1 / A3 tone (the review par.2 table)', () => {
  it('only the stage-1 meadow tone changes; every other tone is returned as it is', () => {
    for (const t of [CANYON_TONE, GOLDBELL_TONE, SUNBLOOM_TONE, FROST_TONE, WINDLEAF_TONE, ...TONES.filter((x) => !x.id.startsWith('dewlight'))]) expect(forestRefTone(t, 4, 'medium')).toBe(t);
    expect(forestRefTone(meadow(), 0, 'low')).toEqual(meadow());
  });
  it('A1 = hemi, sun, grass, path from the table; hemi intensity 1.55 on Low and 1.50 on Medium; the sun offset is one vector [8,18,6]', () => {
    const lo = forestRefTone(meadow(), 1, 'low'), me = forestRefTone(meadow(), 1, 'medium'), hi = forestRefTone(meadow(), 1, 'high');
    expect(lo.hemiI).toBe(1.55); expect(me.hemiI).toBe(1.5); expect(hi.hemiI).toBe(1.5);
    for (const t of [lo, me]) {
      expect(t.hemiSky).toBe(0xd4e8e2); expect(t.hemiGround).toBe(0x52734e); expect(t.sun).toBe(0xfff0d2); expect(t.sunI).toBe(2.1);
      expect([t.grassA, t.grassB, t.path, t.pathEdge]).toEqual([0x71b64c, 0x43834b, 0xe2cb9b, 0xaa9670]);
    }
    expect(FR_SCENE.sunOffset).toEqual([8, 18, 6]);
  });
  it('A1 and A2 leave the fog alone (fog belongs to A3); A3 and A4 set #9DBDB4 22 / 60', () => {
    const m = meadow();
    for (const L of [1, 2] as const) { const t = forestRefTone(m, L, 'low'); expect([t.fog, t.fogNear, t.fogFar]).toEqual([m.fog, m.fogNear, m.fogFar]); }
    for (const L of [3, 4] as const) { const t = forestRefTone(m, L, 'medium'); expect([t.fog, t.fogNear, t.fogFar]).toEqual([0x9dbdb4, 22, 60]); }
    expect(FR_FOG).toEqual({ color: 0x9dbdb4, near: 22, far: 60 });
  });
  it('the exposure (the net ~.9975) and the tone id are not touched, and the source tone is not mutated', () => {
    const m = meadow(), t = forestRefTone(m, 4, 'medium');
    expect(t.exposure).toBe(m.exposure); expect(t.id).toBe(m.id); expect(t.id.endsWith('-v2')).toBe(true); // isV2Tone keeps working
    expect(m.hemiSky).not.toBe(0xd4e8e2);
  });
  it('the Medium grade of A3 is sat 1.04, contrast 1.10, warm [1.015, 1, .985]', () => {
    expect(FR_GRADE).toEqual({ sat: 1.04, contrast: 1.1, warm: [1.015, 1, 0.985] });
  });
});

describe('A2 ring palette (the review par.3 table)', () => {
  it('colours, alphas and widths are the table, Low = Medium', () => {
    expect(FR_RINGS.player).toEqual({ hex: 0x5cf2e6, a: 0.9, px: 2 });
    expect(FR_RINGS.target).toEqual({ hex: 0xffc857, a: 0.8, px: 2 });
    expect(FR_RINGS.edge).toEqual({ hex: 0x5cf2e6, a: 0.65, px: 2 });
    expect(FR_RINGS.fill).toEqual({ hex: 0x2bb3a3, a: 0.035, px: 0 });
    expect(FR_RINGS.pattern).toEqual({ hex: 0x2bb3a3, a: 0.18, px: 1 });
    expect(FR_RINGS.violet).toEqual({ hex: 0xa78bfa, a: 0.55, px: 2 });
    expect(FR_RINGS.violetFill).toEqual({ hex: 0xa78bfa, a: 0.025, px: 0 });
    expect(FR_RINGS.gold).toEqual({ hex: 0xffc857, a: 0.25, px: 1 });
    expect(FR_RINGS.heal).toEqual({ hex: 0xff9ec7, a: 0.55, px: 2 });
    expect(FR_RINGS.healFill.a).toBe(0.025);
  });
  it('no colour of the preset is near a warning colour (#FF7A1A / #FF3355)', () => {
    const cols = [...Object.values(FR_RINGS).map((r) => r.hex), FR_SCENE.hemiSky, FR_SCENE.hemiGround, FR_SCENE.sun, FR_SCENE.grassA, FR_SCENE.grassB, FR_SCENE.path, FR_SCENE.pathEdge, FR_FOG.color, FR_VIG.color];
    for (const hex of cols) expect([hex, nearReserved(rgb(hex))]).toEqual([hex, false]);
  });
  it('one 2 px edge per real area: a wide lumen / violet stroke is an edge, a thin one an inner pattern, the air and the rest patterns', () => {
    expect(strokeRole('lumen', 0.13, 0.05)).toBe('edge'); expect(strokeRole('lumen', EDGE_MIN_W, 0.05)).toBe('edge'); expect(strokeRole('lumen', 0.04, 0.05)).toBe('pattern');
    expect(strokeRole('violet', 0.13, 0.05)).toBe('violet'); expect(strokeRole('violet', 0.045, 0.05)).toBe('pattern');
    expect(strokeRole('violet', 0.1, 5.2)).toBe('pattern'); expect(strokeRole('lumen', 0.1, 1)).toBe('pattern'); // a halo in the air carries no play information
    for (const h of ['teal', 'hi', 'orchid', null] as const) expect(strokeRole(h, 0.2, 0.05)).toBe('pattern');
    expect(strokeRole('gold', 0.2, 0.05)).toBe('gold'); expect(strokeRole('blossom', 0.2, 0.05)).toBe('heal');
    expect(fillRole('violet')).toBe('violetFill'); expect(fillRole('lumen')).toBe('fill'); expect(fillRole('blossom')).toBe('healFill');
  });
  it('sprite layers: gold rings and stars are decoration (.25), lumen rings take the edge cap, the field rune is a teal pattern, the rest is untouched', () => {
    expect(spriteCap('circle_03', true)).toEqual({ cap: 0.25, teal: false });
    expect(spriteCap('circle_03', false)).toEqual({ cap: 0.65, teal: false });
    expect(spriteCap('magic_03', false)).toEqual({ cap: 0.18, teal: true });
    expect(spriteCap('star_06', false)).toEqual({ cap: 0.25, teal: false });
    for (const t of ['twirl_01', 'spark_05', 'zap', 'wind']) expect(spriteCap(t, true)).toBeNull();
  });
  it('a CSS px is the same width on the portrait and the landscape camera (about 2.5 cm per 100 px of the look point)', () => {
    const portrait = mPerCssPx(16.6, 66, 844), landscape = mPerCssPx(11.5, 48, 390);
    expect(portrait).toBeGreaterThan(0.025); expect(portrait).toBeLessThan(0.026);
    expect(Math.abs(portrait - landscape)).toBeLessThan(0.001);
    expect(2 * FR_RINGS.edge.px * portrait).toBeLessThan(0.13); // far under the layered batch's old 0.13 half-width bands
  });
});

describe('A4 vignette (the review par.2 table)', () => {
  it('stops: 0 up to 55 %, .06 at 82 %, .12 at 100 % and held beyond', () => {
    expect(vigAlpha(0)).toBe(0); expect(vigAlpha(0.55)).toBe(0); expect(vigAlpha(0.82)).toBeCloseTo(0.06, 6);
    expect(vigAlpha(1)).toBeCloseTo(0.12, 6); expect(vigAlpha(3)).toBeCloseTo(0.12, 6);
    expect(vigAlpha(0.685)).toBeCloseTo(0.03, 6);
    for (let t = 0; t <= 2; t += 0.01) { expect(vigAlpha(t)).toBeLessThanOrEqual(0.12 + 1e-9); expect(vigAlpha(t + 0.01)).toBeGreaterThanOrEqual(vigAlpha(t) - 1e-9); }
  });
  it('Low is one CSS radial gradient (colour #071C16, ellipse 70% 65% at 50% 55%) and Medium the same stops in GLSL', () => {
    const css = vigCss();
    expect(css).toContain('ellipse 70% 65% at 50% 55%'); expect(css).toContain('rgba(7, 28, 22, 0) 0%'); expect(css).toContain('rgba(7, 28, 22, 0) 55%');
    expect(css).toContain('rgba(7, 28, 22, 0.06) 82%'); expect(css).toContain('rgba(7, 28, 22, 0.12) 100%');
    const g = vigGlsl();
    expect(g).toContain('float frVig(float t)'); expect(g).toContain('if (t <= 0.55) return mix(0.0, 0.0, (t - 0.0) / 0.55);'); expect(g).toContain('mix(0.0, 0.06, (t - 0.55) / 0.27)'); expect(g).toContain('mix(0.06, 0.12, (t - 0.82) / 0.18)'); expect(g).toContain('return 0.12;');
  });
  it('the grade shader uses it and the new vignette is off until it is asked for (default picture unchanged)', () => {
    expect(GRADE_SHADER.uniforms.uVN.value).toBe(0); expect(GRADE_SHADER.fragmentShader).toContain('if (uVN > 0.0)'); expect(GRADE_SHADER.fragmentShader).toContain('frVig(');
    expect(GRADE_SHADER.uniforms.uSat.value).toBe(1.02); expect(GRADE_SHADER.uniforms.uCon.value).toBe(1.12); // the old grade is still the default
  });
  it('the warning gate: 0 the moment a warning is on screen, back to full within .15 s once it is gone', () => {
    const g = new VigGate();
    expect(g.update(1 / 60, false)).toBe(1);
    expect(g.update(1 / 60, true)).toBe(0); expect(g.update(1 / 60, true)).toBe(0); // at once, every frame it stays
    let t = 0, k = 0; while (k < 1 && t < 1) { k = g.update(1 / 60, false); t += 1 / 60; }
    expect(k).toBe(1); expect(t).toBeLessThanOrEqual(FR_VIG.backS + 1 / 60 + 1e-9);
    expect(g.update(1 / 60, true)).toBe(0); // and again
  });
});
