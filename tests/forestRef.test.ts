// forest-ref-A round 2 (src/render/forestRef.ts, team A's docs/design/REVIEW-teamA-2026-12-09-forestref-r2.md): flag, tone, ring palette + decor trims,
// vignette, warning gate. The pixel proof (default picture unchanged, targets, ring contrast, budget) is in docs/qa/forestref-2026-12-09.
import { describe, it, expect } from 'vitest';
import {
  forestRefFromQuery, forestRefOverrides, forestRefTone, FR_SCENE, FR_FOG, FR_VIG, FR_RINGS, FR_TRIM, ringAlpha, vigAlpha, vigCss, vigGlsl, WarnGate,
  strokeRole, fillRole, spriteCap, mPerCssPx, EDGE_MIN_W,
} from '../src/render/forestRef.ts';
import { GRADE_SHADER } from '../src/render/post.ts';
import { DEFAULT_TONE, CANYON_TONE, GOLDBELL_TONE, SUNBLOOM_TONE, FROST_TONE, WINDLEAF_TONE, TONES } from '../src/render/tones.ts';
import { lookV2Tone } from '../src/render/lookV2.ts';
import { envTone } from '../src/render/envArt.ts';
import { LOOK } from '../src/render/look.ts';

const q = (s: string) => new URLSearchParams(s);
const rgb = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
/** tools/qa/glb-check.mjs: sum |dR|+|dG|+|dB| < 60 from #FF7A1A or #FF3355 */
const nearReserved = (c: number[]) => [[0xff, 0x7a, 0x1a], [0xff, 0x33, 0x55]].some((r) => Math.abs(c[0] - r[0]) + Math.abs(c[1] - r[1]) + Math.abs(c[2] - r[2]) < 60);
const meadow = () => lookV2Tone(envTone(DEFAULT_TONE)); // what the view hands the preset: 'dewlight-env-v2' (the real B0)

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
  it('the QA overrides are absent by default and read the two sweep knobs only', () => {
    expect(forestRefOverrides(q(''))).toEqual({ hemiDelta: 0, sunI: null });
    expect(forestRefOverrides(q('frhemid=-0.08&frsun=3.4'))).toEqual({ hemiDelta: -0.08, sunI: 3.4 });
    expect(forestRefOverrides(q('frhemid=x&frsun=0'))).toEqual({ hemiDelta: 0, sunI: null });
  });
});

describe('the real B0 the round-2 values were written against', () => {
  it('the meadow tone after env + look v2 is hemi #A9C4E8 at 1.24, sun 3.0, fog #C9E8F6 34 / 60 (not round 1\'s base-tone column)', () => {
    const m = meadow();
    expect([m.hemiSky, m.hemiI, m.sunI, m.fog, m.fogNear, m.fogFar]).toEqual([0xa9c4e8, 1.24, 3.0, 0xc9e8f6, 34, 60]);
    expect(m.exposure).toBeUndefined(); // the view writes (undefined ?? 1.05) * .95 = .9975 once
  });
});

describe('A1 / A3 tone (round 2 par.1 table)', () => {
  it('only the stage-1 meadow tone changes; every other tone is returned as it is', () => {
    for (const t of [CANYON_TONE, GOLDBELL_TONE, SUNBLOOM_TONE, FROST_TONE, WINDLEAF_TONE, ...TONES.filter((x) => !x.id.startsWith('dewlight'))]) expect(forestRefTone(t, 4, 'medium')).toBe(t);
    expect(forestRefTone(meadow(), 0, 'low')).toEqual(meadow());
  });
  it('A1 = lights and materials: hemi #A9C4E8 / #35543D at .78 (Low) / .72 (Medium, High), sun #FFF0D2 at 3.2, grass, path', () => {
    const lo = forestRefTone(meadow(), 1, 'low'), me = forestRefTone(meadow(), 1, 'medium'), hi = forestRefTone(meadow(), 1, 'high');
    expect(lo.hemiI).toBe(0.78); expect(me.hemiI).toBe(0.72); expect(hi.hemiI).toBe(0.72);
    for (const t of [lo, me]) {
      expect(t.hemiSky).toBe(0xa9c4e8); expect(t.hemiGround).toBe(0x35543d); expect(t.sun).toBe(0xfff0d2); expect(t.sunI).toBe(3.2);
      expect([t.grassA, t.grassB, t.path, t.pathEdge]).toEqual([0x68ad42, 0x2c643d, 0xf0d9aa, 0xa38e69]);
    }
  });
  it('the sun offset is one vector, [12,14,5]: B0\'s own (look.ts), so the sun\'s direction does not change', () => {
    expect(FR_SCENE.sunOffset).toEqual([12, 14, 5]); expect([...LOOK.sun]).toEqual([12, 14, 5]);
    const [x, y, z] = FR_SCENE.sunOffset;
    expect(Math.atan2(y, Math.hypot(x, z)) * 180 / Math.PI).toBeCloseTo(47.1, 0); expect(Math.atan2(x, z) * 180 / Math.PI).toBeCloseTo(67.4, 0);
  });
  it('A1 and A2 keep B0\'s fog; A3 and A4 set #9BB8AD 40 / 60 and nothing else', () => {
    const m = meadow();
    for (const L of [1, 2] as const) { const t = forestRefTone(m, L, 'low'); expect([t.fog, t.fogNear, t.fogFar]).toEqual([0xc9e8f6, 34, 60]); }
    for (const L of [3, 4] as const) { const t = forestRefTone(m, L, 'medium'); expect([t.fog, t.fogNear, t.fogFar]).toEqual([0x9bb8ad, 40, 60]); expect(t.hemiI).toBe(0.72); }
    expect(FR_FOG).toEqual({ color: 0x9bb8ad, near: 40, far: 60 });
  });
  it('the exposure (the net .9975) and the tone id are not touched, and the source tone is not mutated', () => {
    const m = meadow(), t = forestRefTone(m, 4, 'medium');
    expect(t.exposure).toBe(m.exposure); expect(t.id).toBe(m.id); expect(t.id.endsWith('-v2')).toBe(true); // isV2Tone keeps working
    expect(m.hemiSky).toBe(0xa9c4e8); expect(m.hemiGround).not.toBe(0x35543d); expect(m.hemiI).toBe(1.24);
  });
  it('the sweep overrides move the hemi (both tiers) and the sun only when given', () => {
    const t = forestRefTone(meadow(), 1, 'low', { hemiDelta: -0.08, sunI: 3.4 }), m = forestRefTone(meadow(), 1, 'medium', { hemiDelta: -0.08, sunI: null });
    expect(t.hemiI).toBe(0.7); expect(t.sunI).toBe(3.4); expect(m.hemiI).toBe(0.64); expect(m.sunI).toBe(3.2);
  });
  it('Medium keeps B0\'s grade and bloom: the grade shader\'s defaults are the proof-week values and the new vignette is off until asked for', () => {
    expect(GRADE_SHADER.uniforms.uSat.value).toBe(1.02); expect(GRADE_SHADER.uniforms.uCon.value).toBe(1.12); expect(GRADE_SHADER.uniforms.uWarm.value).toEqual([1.035, 1, 0.955]);
    expect(GRADE_SHADER.uniforms.uVN.value).toBe(0); expect(GRADE_SHADER.fragmentShader).toContain('if (uVN > 0.0)'); expect(GRADE_SHADER.fragmentShader).toContain('frVig(');
  });
});

describe('A2 ring palette (round 1 par.3 table) and the decor trims (round 2 par.3)', () => {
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
  it('while a warning is on screen only the decoration is thinned: pattern .08, teal fill .015, violet / blossom fill .010, gold .10', () => {
    expect(FR_TRIM).toEqual({ pattern: 0.08, fill: 0.015, violetFill: 0.01, healFill: 0.01, gold: 0.1 });
    expect(ringAlpha('pattern', true)).toBe(0.08); expect(ringAlpha('pattern', false)).toBe(0.18); expect(ringAlpha('gold', true)).toBe(0.1); expect(ringAlpha('fill', true)).toBe(0.015);
    for (const keep of ['edge', 'violet', 'heal', 'player', 'target'] as const) expect(ringAlpha(keep, true)).toBe(FR_RINGS[keep].a); // edges, the player's ring and the target ring keep theirs
    for (const [k, v] of Object.entries(FR_TRIM)) expect(v).toBeLessThan(FR_RINGS[k as keyof typeof FR_RINGS].a);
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
  it('sprite layers: gold rings and stars are decoration (.25, .10 in a warning), lumen rings the edge cap, the field rune a teal pattern (.18, .08), the rest untouched', () => {
    expect(spriteCap('circle_03', true)).toEqual({ cap: 0.25, teal: false }); expect(spriteCap('circle_03', true, true)).toEqual({ cap: 0.1, teal: false });
    expect(spriteCap('circle_03', false)).toEqual({ cap: 0.65, teal: false }); expect(spriteCap('circle_03', false, true)).toEqual({ cap: 0.65, teal: false });
    expect(spriteCap('magic_03', false)).toEqual({ cap: 0.18, teal: true }); expect(spriteCap('magic_03', false, true)).toEqual({ cap: 0.08, teal: true });
    expect(spriteCap('star_06', false)).toEqual({ cap: 0.25, teal: false }); expect(spriteCap('star_06', false, true)).toEqual({ cap: 0.1, teal: false });
    for (const t of ['twirl_01', 'spark_05', 'zap', 'wind']) expect(spriteCap(t, true, true)).toBeNull();
  });
  it('a CSS px is the same width on the portrait and the landscape camera (about 2.5 cm per 100 px of the look point)', () => {
    const portrait = mPerCssPx(16.6, 66, 844), landscape = mPerCssPx(11.5, 48, 390);
    expect(portrait).toBeGreaterThan(0.025); expect(portrait).toBeLessThan(0.026);
    expect(Math.abs(portrait - landscape)).toBeLessThan(0.001);
    expect(2 * FR_RINGS.edge.px * portrait).toBeLessThan(0.13); // far under the layered batch's old 0.13 half-width bands
  });
});

describe('A4 vignette (round 2 par.2)', () => {
  it('stops: 0 up to 50 %, .12 at 82 %, .24 at 100 % and held beyond', () => {
    expect(vigAlpha(0)).toBe(0); expect(vigAlpha(0.5)).toBe(0); expect(vigAlpha(0.82)).toBeCloseTo(0.12, 6);
    expect(vigAlpha(1)).toBeCloseTo(0.24, 6); expect(vigAlpha(3)).toBeCloseTo(0.24, 6);
    expect(vigAlpha(0.66)).toBeCloseTo(0.06, 6);
    for (let t = 0; t <= 2; t += 0.01) { expect(vigAlpha(t)).toBeLessThanOrEqual(0.24 + 1e-9); expect(vigAlpha(t + 0.01)).toBeGreaterThanOrEqual(vigAlpha(t) - 1e-9); }
  });
  it('Low is one CSS radial gradient (colour #071C16, ellipse 55% 60% at 50% 55%) and Medium the same stops in GLSL', () => {
    const css = vigCss();
    expect(css).toContain('ellipse 55% 60% at 50% 55%'); expect(css).toContain('rgba(7, 28, 22, 0) 0%'); expect(css).toContain('rgba(7, 28, 22, 0) 50%');
    expect(css).toContain('rgba(7, 28, 22, 0.12) 82%'); expect(css).toContain('rgba(7, 28, 22, 0.24) 100%');
    const g = vigGlsl();
    expect(g).toContain('float frVig(float t)'); expect(g).toContain('if (t <= 0.5) return mix(0.0, 0.0, (t - 0.0) / 0.5);'); expect(g).toContain('mix(0.0, 0.12, (t - 0.5) / 0.32)'); expect(g).toContain('mix(0.12, 0.24, (t - 0.82) / 0.18)'); expect(g).toContain('return 0.24;');
  });
  it('the grade pass puts the ellipse in the right place: centre (.5, .45 from the bottom), radii (.55, .60)', () => {
    [0.5, 0.45, 0.55, 0.6].forEach((v, i) => expect(GRADE_SHADER.uniforms.uVE.value[i]).toBeCloseTo(v, 9));
    expect(GRADE_SHADER.uniforms.uVC.value.map((x: number) => Math.round(x * 255))).toEqual([7, 28, 22]);
  });
  it('the warning gate: 0 and the decor thinned from the first warning frame; after the last one .30 s of nothing, then back to full over .25 s', () => {
    const g = new WarnGate();
    expect(g.update(1 / 60, false)).toBe(1); expect(g.trim).toBe(false);
    expect(g.update(1 / 60, true)).toBe(0); expect(g.trim).toBe(true); expect(g.update(1 / 60, true)).toBe(0); // at once, every frame it stays
    let t = 0; const ks: number[] = [];
    while (t < 1) { ks.push(g.update(1 / 60, false)); t += 1 / 60; if (ks[ks.length - 1] === 1) break; }
    const hold = ks.findIndex((k) => k > 0) / 60;
    expect(hold).toBeGreaterThanOrEqual(FR_VIG.holdS - 1 / 60); expect(hold).toBeLessThanOrEqual(FR_VIG.holdS + 2 / 60); // still 0 for .30 s
    expect(ks[ks.length - 1]).toBe(1); expect(t).toBeLessThanOrEqual(FR_VIG.holdS + FR_VIG.backS + 2 / 60); // full by .55 s after the last warning
    expect(g.trim).toBe(false); expect(g.update(1 / 60, true)).toBe(0); expect(g.trim).toBe(true); // and again
  });
});
