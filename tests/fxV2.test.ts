// P-AB VFX v2 prototype (`?fx=v2` / `?vfxlab=1`, flag only, NOT APPROVED): the colour rule, the tier caps, pooling, the kit
// stamps and the flags-off gate. Picture code only: nothing here touches the sim.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FxV2Core, V2_STEPS } from '../src/exp/fxV2Core.ts';
import { V2_TIERS, CONCEPTS, CONCEPT_LOOP, drawConcept, type V2TierId, type AoeVariant } from '../src/exp/fxV2Concepts.ts';
import { allColours, PAL, V2HEX, type RGB, type V2Sink, type V2Cam } from '../src/exp/fxV2Prims.ts';
import { KIT, KIT_STATE, kitArc, kitStamp, type KitMesh } from '../src/exp/fxV2Kit.ts';
import { GAME, script, TARGET, TX, TZ, type GameFx } from '../src/exp/fxV2Script.ts';
import { FxV2Batch } from '../src/exp/fxV2.ts';

// ---- the reserved warning hues (PROJECT_SYNES §2: #FF7A1A / #FF3355 only for enemy warnings): the same two guards the
// existing VFX use: vfxstyle.ts (no hue in the warm band 320..50 deg, gold included) and ninjaFx.test (r > .9, g < .6, b < .45)
const toS = (u: number) => (u <= 0.0031308 ? u * 12.92 : 1.055 * Math.pow(u, 1 / 2.4) - 0.055);
function warm(c: RGB): boolean {
  const r = toS(c.r), g = toS(c.g), b = toS(c.b), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (r > 0.9 && b < 0.45 && g < 0.6) return true;
  if (mx <= 0 || d / mx < 0.15) return false; // white / grey: no hue
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
  return h >= 320 || h <= 50;
}

/** a sink that records every vertex (and enforces a cap like the real batch) */
class Rec implements V2Sink {
  tex: boolean; n = 0; cap: number; refused = 0; colours = new Set<RGB>(); maxA = 0; badAlpha = 0;
  constructor(cap: number, tex = true) { this.cap = cap; this.tex = tex; }
  begin() { this.n = 0; this.refused = 0; }
  room(k: number) { if (this.n / 3 + k <= this.cap) return true; this.refused += k; return false; }
  v(x: number, y: number, z: number, c: RGB, a: number, add: number) { this.vt(x, y, z, c, a, add); }
  vt(x: number, y: number, z: number, c: RGB, a: number, add: number) {
    this.n++; if (a > 0.02) this.colours.add(c); this.maxA = Math.max(this.maxA, a);
    if (!Number.isFinite(x + y + z + a + add)) this.badAlpha++;
  }
}
const CAM: V2Cam = { rx: -1, ry: 0, rz: 0, ux: 0, uy: 0.9, uz: 0.42, fx: 0, fy: -0.42, fz: 0.9 }; // the game camera, lab space
const at = { x: 0, z: 0, top: 1.4, r: 0.45 }, tat = { x: TX, z: TZ, top: 2, r: 0.45 };
const actorAt = (id: number) => (id === 1 ? at : id === TARGET ? tat : null);

/** replay an effect's events into a fresh core up to t and draw it (as the lab does) */
function drawGame(core: FxV2Core, fx: GameFx, t: number, s: V2Sink) {
  const scr = script(fx); core.reset();
  for (let k = 0; k <= Math.floor(t + 1); k++) {
    const dodging = !!scr.dodge && k >= scr.dodge[0] && k < scr.dodge[1];
    core.tick(k); const ev = scr.at.get(k); if (ev) core.observe(ev, 0, 0); core.player(k, dodging ? 0.2 * (k - scr.dodge![0]) : 0, 0, dodging);
  }
  core.draw(s, t, CAM, actorAt, { id: 1 });
}
const TIERS: V2TierId[] = ['low', 'medium', 'high'];
const AOES: AoeVariant[] = ['A', 'B', 'C'];

/** a small fake kit (stand-in for the CX-V GLBs, which the tests do not load): a 2-triangle strip with U 0..1 */
const fakeKit = (): KitMesh => {
  const p = new Float32Array([1, 0, 0.5, 1, 0, -0.5, 1.2, 0, 0, 1, 0, -0.5, 1.2, 0.1, 0, 1, 0, 0.5]);
  return { n: 6, p, a: new Float32Array([1, 1, 0.5, 1, 0.5, 1]), u: new Float32Array([0, 1, 0.5, 1, 0.5, 0]), v: new Float32Array(6) };
};

describe('P-AB v2: the reserved warning colours never appear', () => {
  it('the v2 palette has no warm hue (and no #FF7A1A / #FF3355)', () => {
    for (const c of allColours()) expect(warm(c)).toBe(false);
    for (const hex of Object.values(V2HEX)) expect([0xff7a1a, 0xff3355]).not.toContain(hex);
  });
  it.each(TIERS)('every colour drawn by every in-game effect, every concept and every skill 2 look (%s, with and without the atlas)', (tier) => {
    for (const tex of [true, false]) {
      const s = new Rec(1e9, tex), core = new FxV2Core(V2_TIERS[tier]);
      for (const fx of GAME) for (const v of fx === 'skill2' ? AOES : AOES.slice(0, 1)) { core.aoe = v; const L = script(fx).len; for (let t = 0; t < L; t += 2) { s.begin(); drawGame(core, fx, t, s); } }
      for (const id of CONCEPTS) for (let t = 0; t < CONCEPT_LOOP[id]; t += 2) { s.begin(); drawConcept(s, CAM, V2_TIERS[tier], id, t); }
      expect(s.colours.size).toBeGreaterThan(5);
      for (const c of s.colours) expect(warm(c), JSON.stringify(c)).toBe(false);
      expect(s.badAlpha).toBe(0);
    }
  });
  it('the kit stamps only draw the colour they are given', () => {
    const s = new Rec(1e9), m = fakeKit();
    kitStamp(s, m, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, PAL.lumen, 1, 0.5);
    kitArc(s, m, 0, 0, 0, 1, 1, 2, 1, 0.5, 0.3, 0, 1, PAL.violet, 1, 0.2);
    expect([...s.colours].every((c) => c === PAL.lumen || c === PAL.violet)).toBe(true);
  });
});

describe('P-AB v2: budget (its own batch cap per tier, ค่าทดลอง รอทีม A)', () => {
  it('the caps go up with the tier and fit the one buffer (High)', () => {
    expect(V2_TIERS.low.cap).toBeLessThan(V2_TIERS.medium.cap); expect(V2_TIERS.medium.cap).toBeLessThanOrEqual(V2_TIERS.high.cap);
  });
  it.each(TIERS)('no effect alone reaches the %s cap at any moment (nothing is cut)', (tier) => {
    const core = new FxV2Core(V2_TIERS[tier]);
    let worst = 0;
    for (const fx of GAME) for (const v of fx === 'skill2' ? AOES : AOES.slice(0, 1)) {
      core.aoe = v;
      { const L = script(fx).len; for (let t = 0; t < L; t += 1) { const s = new Rec(V2_TIERS[tier].cap); drawGame(core, fx, t, s); expect(s.refused).toBe(0); worst = Math.max(worst, s.n / 3); } }
    }
    for (const id of CONCEPTS) for (let t = 0; t < CONCEPT_LOOP[id]; t += 1) { const s = new Rec(V2_TIERS[tier].cap); drawConcept(s, CAM, V2_TIERS[tier], id, t); expect(s.refused, `${id} @${t}`).toBe(0); worst = Math.max(worst, s.n / 3); }
    expect(worst).toBeGreaterThan(0);
  });
  it('Low draws fewer triangles than High for the same moment (the storm at its busiest)', () => {
    const n = (tier: V2TierId) => { const s = new Rec(1e9), core = new FxV2Core(V2_TIERS[tier]); drawGame(core, 'skill2', 46, s); return s.n; };
    expect(n('low')).toBeLessThan(n('high'));
  });
  it('the batch refuses triangles over its cap (the cap is a hard ceiling, never raised)', () => {
    const b = new FxV2Batch(null, 100, 4, null); b.capTris = 10;
    b.begin(); let ok = 0; for (let i = 0; i < 20; i++) if (b.room(1)) { b.v(0, 0, 0, PAL.white, 1, 0); b.v(1, 0, 0, PAL.white, 1, 0); b.v(0, 1, 0, PAL.white, 1, 0); ok++; }
    b.end();
    expect(ok).toBe(10); expect(b.refused).toBe(10); expect(b.tris).toBe(10); expect(b.mesh.visible).toBe(true);
    b.begin(); b.end(); expect(b.mesh.visible).toBe(false); // empty: no draw call
    b.dispose();
  });
});

describe('P-AB v2: the batch sits under the warnings', () => {
  it('fx-v2: renderOrder below the telegraphs (10), depth test on, no depth write', () => {
    const b = new FxV2Batch(null, 10, 4, null), m = b.mesh.material as unknown as { depthWrite: boolean; depthTest: boolean };
    expect(b.mesh.name).toBe('fx-v2'); expect(b.mesh.renderOrder).toBeLessThan(10); expect(m.depthWrite).toBe(false); expect(m.depthTest).toBe(true);
    b.dispose();
  });
});

describe('P-AB v2: driven by sim events only, pooled', () => {
  it('a miss draws no impact; a hit does', () => {
    const core = new FxV2Core(V2_TIERS.medium), s = new Rec(1e9);
    core.tick(0); core.observe([{ t: 'action-start', id: 1, kind: 'attack', step: 0, startTick: 0, x: 0, z: 0, fx: 0, fz: 1 }]);
    core.draw(s, 6, CAM, actorAt, { id: 1 }); expect(core.last.hits).toBe(0);
    core.tick(5); core.observe([{ t: 'hit', target: TARGET, amount: 1, x: TX, z: TZ, crit: false, byPlayer: true, sourceActionId: 1, sourceActionKind: 'attack', pulseIndex: 0, counterApplied: false, targetStunnedAtHit: false, markConsumed: false }]);
    core.draw(s, 6, CAM, actorAt, { id: 1 }); expect(core.last.hits).toBe(1);
  });
  it('the three combo steps read differently (rising intensity, the finisher heavy, different arcs)', () => {
    expect(V2_STEPS.map((s) => s.I)).toEqual([1.0, 1.2, 1.5]); // DES-022 §4 L3
    expect(new Set(V2_STEPS.map((s) => s.arc)).size).toBe(3); expect(V2_STEPS[2].heavy).toBe(1); expect(V2_STEPS[0].dir).not.toBe(V2_STEPS[1].dir);
  });
  it('records are reused: 200 swings and hits later the pools have the same size', () => {
    const core = new FxV2Core(V2_TIERS.medium), s = new Rec(1e9), pools = core as unknown as { swings: unknown[]; hits: unknown[] };
    const n0 = pools.swings.length, h0 = pools.hits.length;
    for (let i = 0; i < 200; i++) {
      const k = i * 4; core.tick(k);
      core.observe([{ t: 'action-start', id: 100 + i, kind: 'attack', step: i % 3, startTick: k, x: 0, z: 0, fx: 0, fz: 1 },
        { t: 'hit', target: TARGET, amount: 1, x: TX, z: TZ, crit: i % 5 === 0, byPlayer: true, sourceActionId: 100 + i, sourceActionKind: 'attack', pulseIndex: 0, counterApplied: false, targetStunnedAtHit: false, markConsumed: false }]);
      core.draw(s, k + 1, CAM, actorAt, { id: 1 });
    }
    expect(pools.swings.length).toBe(n0); expect(pools.hits.length).toBe(h0);
  });
  it('a dodge is drawn while the dash is still going (drawn every frame, as in the game) and ends after it', () => {
    const core = new FxV2Core(V2_TIERS.medium), s = new Rec(1e9);
    core.tick(10); core.observe([{ t: 'action-start', id: 5, kind: 'dodge', step: 0, startTick: 10, x: 0, z: 0, fx: 1, fz: 0 }]);
    for (let k = 10; k < 18; k++) { core.player(k, (k - 10) * 0.4, 0, true); s.begin(); core.draw(s, k, CAM, actorAt, { id: 1 }); expect(core.last.dodges, `tick ${k}`).toBe(1); }
    core.player(18, 3.2, 0, false); core.draw(s, 30, CAM, actorAt, { id: 1 }); expect(core.last.dodges).toBe(0);
  });
  it('respawn clears everything', () => {
    const core = new FxV2Core(V2_TIERS.medium);
    const scr = script('skill2'); for (let k = 0; k <= 40; k++) { core.tick(k); const ev = scr.at.get(k); if (ev) core.observe(ev); }
    core.observe([{ t: 'respawn', at: 'start' }]);
    const s = new Rec(1e9); core.draw(s, 41, CAM, actorAt, { id: 1 }); expect(s.n).toBe(0);
  });
  it('the ult ends: nothing is left 60 ticks after its last pulse', () => {
    const core = new FxV2Core(V2_TIERS.high), s = new Rec(1e9);
    drawGame(core, 'ult', 21 + 60, s); expect(s.n).toBe(0);
  });
});

describe('P-AB v2: the CX-V mesh kit (stamped into the batch, +0 draw calls)', () => {
  it('a stamp writes exactly the kit triangles, an arc maps U to the sim cone', () => {
    const m = fakeKit(), s = new Rec(1e9);
    kitStamp(s, m, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, PAL.white, 1, 1); expect(s.n).toBe(6);
    s.begin(); kitArc(s, m, 0, 0, 0, 0.5, 1, 2, 1, 1, 0.35, 0, 1, PAL.white, 1, 0); expect(s.n).toBe(6);
  });
  it('with a kit piece loaded the slash draws it; with the kit switched off it falls back to the geometric band', () => {
    const core = new FxV2Core(V2_TIERS.medium), count = () => { const s = new Rec(1e9); drawGame(core, 'combo', 4, s); return s.n; };
    const without = count();
    KIT.slash_a = fakeKit(); KIT_STATE.on = true; const withKit = count();
    KIT_STATE.on = false; const off = count();
    delete KIT.slash_a; KIT_STATE.on = true;
    expect(withKit).not.toBe(without); expect(off).toBe(without);
  });
});

describe('P-AB v2: flags off = the default game (source gate)', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  it('main.ts never imports the v2 modules statically', () => {
    expect(main).not.toMatch(/^import[^\n]*fxV2/m); expect(main).not.toMatch(/^import[^\n]*vfxLab/m);
  });
  it('fx-v2 only under ?fx=v2 (replacing the REQ-016 batch); the default keeps withLayeredFx; the lab only under ?vfxlab=1 and NINJA_OK', () => {
    expect(main).toMatch(/if \(seyrin && Q\.get\('fx'\) === 'v2'\) \{ const v2 = await import\('\.\/exp\/fxV2\.ts'\)/);
    expect(main).toMatch(/else if \(seyrin && Q\.get\('vfx3d'\) !== '0'\) seyrin = \(await import\('\.\/exp\/vfxLayered\.ts'\)\)\.withLayeredFx/);
    expect(main).toMatch(/if \(NINJA_OK && Q\.get\('vfxlab'\) === '1'\) \{[^\n]*\n\s*await \(await import\('\.\/exp\/vfxLab\.ts'\)\)/);
    expect((main.match(/(?<![sS_])fxV2|vfxLab/g) ?? []).length).toBe(2); // the two dynamic imports, nothing else
  });
});
