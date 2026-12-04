// DES-040 §1-2 (owner 2026-12-04 "ปรับสกิลอันติเป็นสายไฟเน้นสีแดง ... ลูกบอกสกิล3ยังโหดกว่าอีก"): the red fire ult picture. Picture only: it
// reads the sim's events. Red is an exception to PROJECT_SYNES §2 for the ult only, so it must never come near the warning colours, never
// lie flat on the ground, and be bigger and last longer than skill 3's picture.
import { describe, it, expect } from 'vitest';
import { FireUltCore, FIRE_ULT, FIRE_ULT_COLOURS, type FireSprite } from '../src/render/fireUlt.ts';
import { FIRE_ULT_LOOKS, fireUltLook } from '../src/exp/kaykitFx.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { Actor, SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { DEFAULT_VARIANT } from '../shared/sim/variant.ts';
import { NINJA } from '../shared/data/tuning.ts';

const rgb = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const WARN = [0xff7a1a, 0xff3355].map(rgb);
const near = (c: number[]) => Math.min(...WARN.map((w) => Math.hypot(c[0] - w[0], c[1] - w[1], c[2] - w[2])));
/** grounds the flames are seen over: grass, dark grass, stone, sand, snow, night */
const GROUNDS = [0x46783c, 0x284628, 0x6e6e76, 0xcdb98c, 0xebf2fa, 0x0f0f19].map(rgb);

/** a real ult on ninja-roam-2 (knight): one sturdy enemy 2 m ahead (it is hit by all three blows); returns every event + start tick */
function ultRun(extra?: (w: NinjaWorld) => void, ticks = NINJA.loom.end + 2): { ev: SimEvent[]; t0: number; enemy: Actor } {
  const w = createWorld(3, { ...DEFAULT_VARIANT, combatClass: 'knight' }, 'ninja-roam-2' as never) as NinjaWorld, p = w.player;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  p.fx = 0; p.fz = -1;
  const e = w.actors.find((a) => a.kind === 'puffcap')!;
  Object.assign(e, { alive: true, hp: 9999, maxHp: 9999, x: p.x, z: p.z - 2, state: 'recover', st: 1e9, active: true, flinch: 0 });
  (w as unknown as { setMeter(v: number): void }).setMeter(100);
  extra?.(w);
  const t0 = w.tick, ev: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) { ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.ULT : 0))); w.player.hp = w.player.maxHp; }
  return { ev, t0, enemy: e };
}
/** feed the events tick by tick as the renderer does (afterStep), and sample frames */
function play(ev: SimEvent[], low = false, until = 400) {
  const core = new FireUltCore(), frames: { t: number; s: FireSprite[] }[] = [];
  const byTick = new Map<number, SimEvent[]>();
  let tick = 0;
  for (const e of ev) { if ('tick' in e && typeof e.tick === 'number') tick = e.tick; else if (e.t === 'action-start') tick = e.startTick; (byTick.get(tick) ?? byTick.set(tick, []).get(tick)!).push(e); }
  for (let t = 0; t < until; t++) { const es = byTick.get(t); if (es) core.observe(es); frames.push({ t, s: core.frame(t + 0.5, low).map((x) => ({ ...x })) }); }
  return { core, frames };
}

describe('the fire colours (an exception for the ult only: red, never the warning red / orange)', () => {
  it('the flame body is dark red (red well above green and blue); the core is golden yellow', () => {
    const [r, g, b] = rgb(FIRE_ULT_COLOURS.crimson), [br, bg, bb] = rgb(FIRE_ULT_COLOURS.blood);
    expect(r).toBeGreaterThan(4 * g); expect(r).toBeGreaterThan(4 * b); expect(br).toBeGreaterThan(4 * bg);
    expect(r).toBeLessThanOrEqual(160); // dark: bright red is the warning's
    const [cr, cg, cb] = rgb(FIRE_ULT_COLOURS.core); expect(cr).toBe(255); expect(cg).toBeGreaterThan(200); expect(cb).toBeLessThan(cg);
  });
  it('no mix of the fire colours over any ground comes within 60 (RGB) of #FF7A1A or #FF3355', () => {
    const fire = Object.values(FIRE_ULT_COLOURS).map(rgb);
    let min = Infinity;
    for (const g of GROUNDS) for (const c1 of fire) for (const c2 of fire) for (let a = 0; a <= 1.0001; a += 0.05) for (let b = 0; a + b <= 1.0001; b += 0.05) {
      const k = 1 - a - b, c = [0, 1, 2].map((i) => a * c1[i] + b * c2[i] + k * g[i]);
      min = Math.min(min, near(c));
    }
    expect(min).toBeGreaterThanOrEqual(60);
  });
  it('the fire is never added on top (no additive light, no bloom): every colour is at most 1.0', () => {
    expect(FIRE_ULT.blend).toBe('normal');
  });
});

describe('the fire ult picture, driven by a real ult', () => {
  const run = ultRun(), med = play(run.ev), low = play(run.ev, true);
  const first = (f: typeof med.frames) => f.find((x) => x.s.length > 0)!;
  const last = (f: typeof med.frames) => [...f].reverse().find((x) => x.s.length > 0)!;
  it('starts on the tick the ult starts', () => { expect(first(med.frames).t).toBe(run.t0); });
  it('nothing lies flat on the ground: flames stand up, and what faces the camera is in the air', () => {
    for (const f of med.frames) for (const s of f.s) {
      expect(['up', 'face']).toContain(s.mode);
      if (s.mode === 'face') expect(s.y, s.tag).toBeGreaterThanOrEqual(0.8);
    }
  });
  it('lasts clearly longer than skill 3 (its circle: cast + life + fade-out) — at least 1.25 x', () => {
    const storm = NINJA.storm.spawnTick + NINJA.storm.life + 6;
    expect(last(med.frames).t - run.t0).toBeGreaterThanOrEqual(1.25 * storm);
    expect(last(low.frames).t - run.t0).toBeGreaterThanOrEqual(1.25 * storm);
  });
  it('stands taller than any skill 3 picture (the mage storm column, 7 m) — at least 1.25 x', () => {
    let top = 0; for (const f of med.frames) for (const s of f.s) if (s.mode === 'up') top = Math.max(top, s.y + s.h);
    expect(top).toBeGreaterThanOrEqual(1.25 * 7);
  });
  it('the eruptions sit inside the sim\'s ult cone (±60°, range 4.5 m) and reach its far end', () => {
    const o = run.ev.find((e) => e.t === 'action-start') as Extract<SimEvent, { t: 'action-start' }>;
    let far = 0;
    for (const f of med.frames) for (const s of f.s) if (s.tag === 'erupt') {
      const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz);
      expect(d).toBeLessThanOrEqual(NINJA.loom.range + 1e-9);
      expect((dx * o.fx + dz * o.fz) / d).toBeGreaterThanOrEqual(NINJA.loom.cosHalf);
      far = Math.max(far, d);
    }
    expect(far).toBeGreaterThan(3.8);
  });
  it('the heavy blow raises the fire column on the enemy it hit', () => {
    const col = med.frames.flatMap((f) => f.s).filter((s) => s.tag === 'pillar' && s.mode === 'up').sort((a, b) => b.h - a.h)[0];
    expect([col.x, col.z]).toEqual([run.enemy.x, run.enemy.z]);
    expect(col.h).toBeGreaterThanOrEqual(9);
  });
  it('every hit enemy bursts into a fireball', () => {
    const balls = new Set(med.frames.flatMap((f) => f.s).filter((s) => s.tag === 'ball').map((s) => `${s.x},${s.z}`));
    expect(balls.has(`${run.enemy.x},${run.enemy.z}`)).toBe(true);
  });
  it('red leads: at the heavy blow the red flame area is larger than the gold', () => {
    const f = med.frames.find((x) => x.t === run.t0 + NINJA.loom.hits[2] + 2)!;
    let red = 0, gold = 0; for (const s of f.s) { const k = s.w * s.h * s.a; if (s.col === FIRE_ULT_COLOURS.core) gold += k; else if (s.col !== FIRE_ULT_COLOURS.smoke) red += k; }
    expect(red).toBeGreaterThan(1.5 * gold);
  });
  it('keeps to the sprite cap of each tier, and Low draws fewer', () => {
    let pm = 0, pl = 0;
    for (const f of med.frames) { expect(f.s.length).toBeLessThanOrEqual(FIRE_ULT.cap.medium); pm = Math.max(pm, f.s.length); }
    for (const f of low.frames) { expect(f.s.length).toBeLessThanOrEqual(FIRE_ULT.cap.low); pl = Math.max(pl, f.s.length); }
    expect(pl).toBeLessThan(pm);
  });
  it('is the same picture every time for the same events (no randomness)', () => {
    expect(JSON.stringify(play(run.ev).frames)).toBe(JSON.stringify(med.frames));
  });
});

describe('the fire ult follows the sim', () => {
  it('a dodge that cancels the ult after its first blow: only the first row erupts, no fire column', () => {
    const run = ultRun(undefined, NINJA.loom.hits[0] + 2); // the first blow has landed; the sim is stopped there (as a dodge would)
    const o = run.ev.find((e) => e.t === 'action-start') as Extract<SimEvent, { t: 'action-start' }>;
    const cancel: SimEvent = { t: 'action-cancel', id: o.id, kind: 'lumen_loom', tick: run.t0 + NINJA.loom.hits[0] + 2 };
    const all = play([...run.ev, cancel]).frames.flatMap((f) => f.s);
    const far = Math.max(...all.filter((s) => s.tag === 'erupt').map((s) => Math.hypot(s.x - o.x, s.z - o.z)));
    expect(far).toBeLessThan(FIRE_ULT.rows[1].d - 0.3);
    expect(all.some((s) => s.tag === 'pillar')).toBe(false);
  });
  it('a fall or a respawn clears it at once', () => {
    const run = ultRun(), core = new FireUltCore();
    core.observe(run.ev);
    expect(core.frame(run.t0 + 20, false).length).toBeGreaterThan(0);
    core.observe([{ t: 'respawn' } as SimEvent]);
    expect(core.frame(run.t0 + 21, false).length).toBe(0);
  });
  it('other actions draw nothing', () => {
    const w = createWorld(3, { ...DEFAULT_VARIANT, combatClass: 'knight' }, 'ninja-roam-2' as never) as NinjaWorld, ev: SimEvent[] = [];
    for (let i = 0; i < 60; i++) ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.SKILL3 : i === 30 ? BTN.SKILL : 0)));
    expect(play(ev).frames.every((f) => f.s.length === 0)).toBe(true);
  });
});

describe('which bodies get the fire ult', () => {
  it('none until the fire layer turns them on; the older layers ask fireUltLook', () => {
    FIRE_ULT_LOOKS.clear();
    expect(fireUltLook('knight')).toBe(false);
    FIRE_ULT_LOOKS.add('knight');
    expect(fireUltLook('knight')).toBe(true); expect(fireUltLook('mage')).toBe(false); expect(fireUltLook(null)).toBe(false);
    FIRE_ULT_LOOKS.clear();
  });
});
