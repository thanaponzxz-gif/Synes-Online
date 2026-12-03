// DES-023 stage 2 frost look (src/render/frost.ts, FROST_TONE): every added mesh draws under the warnings (renderOrder < 10, so a
// warning at 10 with depth test off always paints over it), snowfall is off on Low, and no warning colour is used anywhere.
import { describe, it, expect } from 'vitest';
import { Color, type Mesh, type ShaderMaterial } from 'three';
import { makeAurora, makeSnowfall, makeSteam, makeHalos, makeIceSheet, FROST, FROST_ARENA_ATMOS } from '../src/render/frost.ts';
import { FROST_TONE } from '../src/render/tones.ts';
import { TIERS } from '../src/render/quality.ts';
import { NINJA_STAGE2_FROST_LEVEL } from '../shared/data/ninjaStage2.ts';

const WARN = [new Color(0xff7a1a), new Color(0xff3355)];
const farFromWarn = (hex: number) => { const c = new Color(hex); return WARN.every((w) => Math.hypot(c.r - w.r, c.g - w.g, c.b - w.b) > 0.3); };

describe('stage 2 frost look', () => {
  it('every added mesh draws under the warnings', () => {
    const L = NINJA_STAGE2_FROST_LEVEL;
    const meshes: Mesh[] = [makeAurora().mesh, makeSnowfall(TIERS.medium)!.mesh, makeSteam(L.spring.x, L.spring.z, L.spring.r, TIERS.medium).mesh,
      makeHalos([{ x: 0, y: 1, z: 0, w: 2, h: 3, color: FROST.lumen }]).mesh, makeIceSheet(L).mesh];
    for (const m of meshes) expect(m.renderOrder, m.name).toBeLessThan(10);
    expect((meshes[0].material as ShaderMaterial).depthWrite).toBe(false); // the sky never hides anything
  });
  it('snowfall is off on Low, on for Medium / High', () => {
    expect(makeSnowfall(TIERS.low)).toBeNull();
    expect(makeSnowfall(TIERS.medium)).not.toBeNull();
    expect(makeSnowfall(TIERS.high)!.count).toBeGreaterThan(makeSnowfall(TIERS.medium)!.count);
  });
  it('no colour of the tone, the palette or the arena haze is near #FF7A1A / #FF3355', () => {
    const t = FROST_TONE;
    for (const h of [t.fog, t.hemiSky, t.hemiGround, t.sun, t.grassA, t.grassB, t.path, t.pathEdge, t.rune, ...Object.values(FROST), FROST_ARENA_ATMOS.fog, FROST_ARENA_ATMOS.hemiSky, FROST_ARENA_ATMOS.hemiGround, FROST_ARENA_ATMOS.sun]) expect(farFromWarn(h), h.toString(16)).toBe(true);
    // the snow is a grey-blue white, never pure white (DES-023 §1.1: glare on a phone in the sun)
    for (const h of [t.grassA, t.grassB]) { const c = new Color(h); expect(Math.min(c.r, c.g, c.b)).toBeLessThan(0.95); expect(c.b).toBeGreaterThan(c.r); }
  });
});

describe('frost lake monsters (owner 2026-12-04 "มอนเพิ่มได้")', () => {
  it('the Yetis and Glub are frost-only species, each one mesh and one material (one draw call), with the clips the puppet plays', async () => {
    const fs = await import('node:fs');
    const { FROST_FILES, FROST_SPECIES } = await import('../src/render/monlib.ts');
    expect(FROST_SPECIES.length).toBeGreaterThanOrEqual(5); // the stage has 5 group + kind looks: one species each
    for (const f of FROST_FILES) {
      expect(FROST_SPECIES).toContain(f);
      const g = JSON.parse(fs.readFileSync(`public/assets/models/monlib/${f}.gltf`, 'utf8'));
      expect(g.meshes.reduce((n: number, m: { primitives: unknown[] }) => n + m.primitives.length, 0), f).toBe(1);
      expect(g.materials.length, f).toBe(1);
      const clips = g.animations.map((a: { name: string }) => a.name);
      for (const c of f.startsWith('Big') ? ['Idle', 'Walk', 'Punch', 'HitReact', 'Death'] : f.startsWith('Flying') ? ['Flying_Idle', 'Fast_Flying', 'Headbutt', 'HitReact', 'Death'] : ['Idle', 'Walk', 'Bite_Front', 'HitRecieve', 'Death']) expect(clips, `${f} ${c}`).toContain(c);
    }
    // the shared pool (every other stage) does not get them: monlib.ts loads them only when asked (main.ts: the frost ruleset)
    const src = fs.readFileSync('src/render/monlib.ts', 'utf8'), files = src.slice(src.indexOf('const FILES'), src.indexOf('];', src.indexOf('const FILES')));
    for (const f of FROST_FILES) expect(files).not.toContain(f);
  });
});
