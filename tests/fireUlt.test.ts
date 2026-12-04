// DES-040 / DES-041 (owner 2026-12-05 "อันติไฟลดูธรรมดามาก ถ้ามีลูกไฟลูกยังหล่นมาจากไฟล ใส่มอนเตอที่เราโจมตีอยุ่ไม่ใช่ใส่รอบตัวเอง"): the ult
// is a rain of meteors falling onto the locked monster, three waves landing exactly on the sim's three blows. Picture only: the sim is the
// DES-040 burst (R 4.5 m round the locked enemy, 24 / 32 / 64). Red stays an exception for the ult only: never near the warning colours, never
// flat on the ground, never filling the screen.
import { describe, it, expect } from 'vitest';
import { FireUltCore, FIRE_ULT, FIRE_ULT_COLOURS, ART, type FireSprite, type FireImpact } from '../src/render/fireUlt.ts';
import { FIRE_ULT_LOOKS, fireUltLook } from '../src/exp/kaykitFx.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { Actor, SimEvent } from '../shared/sim/world.ts';
import { quantize, BTN } from '../shared/sim/input.ts';
import { DEFAULT_VARIANT } from '../shared/sim/variant.ts';
import { NINJA, NINJA_SKILL_AIM } from '../shared/data/tuning.ts';
import type { Ruleset } from '../shared/sim/ruleset.ts';

const rgb = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const WARN = [0xff7a1a, 0xff3355].map(rgb);
const near = (c: number[]) => Math.min(...WARN.map((w) => Math.hypot(c[0] - w[0], c[1] - w[1], c[2] - w[2])));
/** grounds the flames are seen over: grass, dark grass, stone, sand, snow, night */
const GROUNDS = [0x46783c, 0x284628, 0x6e6e76, 0xcdb98c, 0xebf2fa, 0x0f0f19].map(rgb);
type Start = Extract<SimEvent, { t: 'action-start' }>;
type Pulse = Extract<SimEvent, { t: 'attack-pulse' }>;

/** a real ult (knight): one sturdy enemy 2 m ahead + two more round it; returns every event, the start tick and the enemy's spot at the press */
function ultRun(r: Ruleset = 'ninja-roam-2' as Ruleset, ticks = NINJA.loom.end + 2): { ev: SimEvent[]; t0: number; enemy: Actor; ex: number; ez: number; px: number; pz: number } {
  const w = createWorld(3, { ...DEFAULT_VARIANT, combatClass: 'knight' }, r) as NinjaWorld, p = w.player;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  p.fx = 0; p.fz = -1;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap');
  [[0, -2], [1.6, -3], [-1.6, -3]].forEach(([dx, dz], i) => Object.assign(mobs[i], { alive: true, hp: 9999, maxHp: 9999, x: p.x + dx, z: p.z + dz, state: 'recover', st: 1e9, active: true, flinch: 0 }));
  const e = mobs[0], ex = e.x, ez = e.z, px = p.x, pz = p.z;
  (w as unknown as { setMeter(v: number): void }).setMeter(100);
  const t0 = w.tick, ev: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) { ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.ULT : 0))); w.player.hp = w.player.maxHp; }
  return { ev, t0, enemy: e, ex, ez, px, pz };
}
/** feed the events tick by tick as the renderer does (afterStep), and sample frames (render time t + 0.5, as fireUltFx does mid-tick) */
function play(ev: SimEvent[], low = false, until = 400) {
  const core = new FireUltCore(low), frames: { t: number; s: FireSprite[] }[] = [], impacts: FireImpact[] = [];
  const byTick = new Map<number, SimEvent[]>();
  let tick = 0;
  for (const e of ev) { if ('tick' in e && typeof e.tick === 'number') tick = e.tick; else if (e.t === 'action-start') tick = e.startTick; (byTick.get(tick) ?? byTick.set(tick, []).get(tick)!).push(e); }
  for (let t = 0; t < until; t++) { const es = byTick.get(t); if (es) impacts.push(...core.observe(es)); frames.push({ t, s: core.frame(t + 0.5, low).map((x) => ({ ...x })) }); }
  return { core, frames, impacts };
}
/** how far the drawn art of a standing / facing sprite reaches on the ground from (cx, cz) */
const reach = (s: FireSprite, cx: number, cz: number) => Math.hypot(s.x - cx, s.z - cz) + (s.w * ART[s.cell].w) / 2;
const artTop = (s: FireSprite) => s.y + s.h * ART[s.cell].top;

describe('the fire colours (an exception for the ult only: red, never the warning red / orange)', () => {
  it('the flame bodies are dark reds (red at least 3.5x green and blue, never bright); the core is golden yellow', () => {
    for (const k of ['blood', 'body', 'crimson'] as const) {
      const [r, g, b] = rgb(FIRE_ULT_COLOURS[k]);
      expect(r, k).toBeGreaterThanOrEqual(3.5 * Math.max(g, b)); expect(r, k).toBeLessThanOrEqual(180);
    }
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
  it('the fire is never added on top (no additive light, no bloom)', () => { expect(FIRE_ULT.blend).toBe('normal'); });
});

describe('the meteor ult on a skill-aim ruleset: three waves fall onto the locked enemy', () => {
  const run = ultRun(), med = play(run.ev), low = play(run.ev, true);
  const o = run.ev.find((e): e is Start => e.t === 'action-start')!;
  const pulses = run.ev.filter((e): e is Pulse => e.t === 'attack-pulse' && e.kind === 'lumen_loom');
  const at = (f: typeof med.frames, t: number) => f.find((x) => x.t === t)!.s;
  /** the body of a main meteor (one quad per meteor: the projectile frame along its fall) */
  const mains = (s: FireSprite[]) => s.filter((x) => x.tag === 'meteor' && x.main && x.mode === 'beam' && x.cell === 'proj' && x.sub === 1);
  it('the burst point is the locked enemy (the sim), and every wave lands on the sim\'s blow ticks', () => {
    expect([o.tx, o.tz]).toEqual([run.ex, run.ez]);
    expect(pulses.map((p) => p.tick - run.t0)).toEqual([...NINJA.loom.hits]);
  });
  it('each wave\'s main meteor reaches the burst point exactly on its blow (render time = the pulse tick)', () => {
    pulses.forEach((p) => {
      const c = new FireUltCore(), byT = new Map<number, SimEvent[]>();
      for (const e of run.ev) { const tk = 'tick' in e && typeof e.tick === 'number' ? e.tick : e.t === 'action-start' ? e.startTick : -1; if (tk >= 0 && tk <= p.tick) (byT.get(tk) ?? byT.set(tk, []).get(tk)!).push(e); }
      for (const [, es] of [...byT].sort((a, b) => a[0] - b[0])) c.observe(es);
      const m = mains([...c.frame(p.tick - 1e-6, false)].map((x) => ({ ...x })));
      expect(m.length, `wave ${p.pulseIndex}`).toBeGreaterThan(0);
      expect(Math.hypot(m[0].x - p.x, m[0].z - p.z)).toBeLessThan(0.05);
      expect(m[0].y).toBeLessThan(0.15);
    });
  });
  it('a meteor comes from high up and from the upper left (the owner\'s concept), slanting down onto its point', () => {
    const s = mains(at(med.frames, run.t0));
    expect(s.length).toBe(1);
    expect(s[0].y).toBeGreaterThan(5);
    expect(s[0].x).toBeLessThan(run.ex - 1.5);
    expect(s[0].dy!).toBeLessThan(-0.5); // falling
    expect(s[0].dx!).toBeGreaterThan(0.2); // moving right
  });
  it('one meteor per wave (the concept\'s three panels)', () => {
    for (const i of [0, 1, 2]) {
      const f = med.frames.find((x) => mains(x.s).some((m) => m.wave === i))!;
      expect(f.s.filter((x) => x.tag === 'meteor' && x.mode === 'beam' && x.cell === 'proj' && x.sub === 1 && x.wave === i).length, `wave ${i}`).toBe(1);
    }
  });
  it('wave by wave like the concept: 01 no fire on the ground; 02 flames start and thin cracks glow; 03 flames engulf the monster above its head', () => {
    const ground = (t: number) => at(med.frames, t).filter((s) => s.tag === 'burn' || s.tag === 'erupt');
    expect(ground(run.t0 + NINJA.loom.hits[0] + 3).length).toBe(0);
    expect(ground(run.t0 + NINJA.loom.hits[1] + 3).length).toBeGreaterThan(0);
    expect(at(med.frames, run.t0 + NINJA.loom.hits[1] + 3).some((s) => s.cell === 'crack')).toBe(true);
    expect(at(med.frames, run.t0 + NINJA.loom.hits[0] + 3).some((s) => s.cell === 'crack')).toBe(false);
    const tall = Math.max(...at(med.frames, run.t0 + NINJA.loom.hits[2] + 5).filter((s) => s.mode === 'up' && s.tag !== 'ember' && Math.hypot(s.x - run.ex, s.z - run.ez) < 1.3).map(artTop));
    expect(tall).toBeGreaterThan(2.5);
  });
  it('the meteor storm field: the burst\'s real circle (ultR) round the locked enemy from the start, brighter after every wave, gone ~2 s after the last', () => {
    const byT = new Map<number, SimEvent[]>();
    for (const e of run.ev) { const tk = 'tick' in e && typeof e.tick === 'number' ? e.tick : e.t === 'action-start' ? e.startTick : -1; (byT.get(tk) ?? byT.set(tk, []).get(tk)!).push(e); }
    const k = new FireUltCore(), seen: number[] = [];
    for (let t = run.t0; t <= run.t0 + 120; t++) {
      const es = byT.get(t); if (es) k.observe(es);
      const f = k.field(t + 0.5); seen.push(f.length ? f[0].a : 0);
      if (t === run.t0 + 1) { expect(f).toHaveLength(1); expect([f[0].x, f[0].z, f[0].r]).toEqual([run.ex, run.ez, NINJA_SKILL_AIM.ultR]); }
    }
    const before = (i: number) => seen[NINJA.loom.hits[i] - 1], after = (i: number) => seen[NINJA.loom.hits[i] + 5];
    expect(before(0)).toBeGreaterThan(0);
    expect(after(0)).toBeGreaterThan(before(0)); expect(after(1)).toBeGreaterThan(after(0)); expect(after(2)).toBeGreaterThan(after(1));
    expect(seen[NINJA.loom.hits[2] + 70]).toBe(0);
  });
  it('the last wave\'s main meteor is the biggest', () => {
    const size = (i: number) => Math.max(...med.frames.flatMap((f) => f.s).filter((x) => x.tag === 'meteor' && x.main && x.wave === i && x.mode === 'beam').map((x) => x.w));
    expect(size(2)).toBeGreaterThan(size(1)); expect(size(2)).toBeGreaterThan(size(0));
  });
  it('impacts only come with the sim\'s blows: one per wave on the burst point, the last one big (both tiers)', () => {
    for (const r of [med, low]) expect(r.impacts.map((i) => [i.wave, i.tick - run.t0, i.big, i.x, i.z])).toEqual([[0, 6, false, run.ex, run.ez], [1, 12, false, run.ex, run.ez], [2, 18, true, run.ex, run.ez]]);
  });
  it('nothing is drawn round the caster: the fire is on the enemy, not round yourself', () => {
    // (what flies: the meteors coming down, sparks thrown out, embers and smoke rising, may pass near; nothing burns or erupts there)
    for (const f of med.frames) for (const s of f.s) if (s.tag !== 'meteor' && s.tag !== 'spark' && s.tag !== 'smoke' && s.tag !== 'ember') expect(Math.hypot(s.x - run.px, s.z - run.pz), s.tag).toBeGreaterThan(0.9);
  });
  it('the fire on the ground stays inside the real hit area (ultR round the burst point)', () => {
    for (const f of [...med.frames, ...low.frames]) for (const s of f.s) if (s.mode !== 'beam' && s.tag !== 'smoke' && s.tag !== 'spark' && s.tag !== 'meteor') expect(reach(s, o.tx!, o.tz!), s.tag).toBeLessThanOrEqual(NINJA_SKILL_AIM.ultR + 0.05);
  });
  it('nothing red lies flat on the ground: the only flat sprites are the thin golden cracks; flames stand up, fireballs are in the air', () => {
    for (const f of med.frames) for (const s of f.s) {
      expect(['up', 'face', 'beam', 'flat']).toContain(s.mode);
      if (s.mode === 'flat') { expect(s.cell).toBe('crack'); expect([FIRE_ULT_COLOURS.core, FIRE_ULT_COLOURS.hot]).toContain(s.col); }
      if (s.mode === 'face' && s.tag !== 'spark') expect(s.y, s.tag).toBeGreaterThanOrEqual(0.8);
    }
  });
  it('the field and its markers are golden lines (never a warning colour, never filled)', () => {
    expect(FIRE_ULT.field.col).toBe(0xffc857); expect(FIRE_ULT.field.inner).toBe(0xffe9a0); expect(FIRE_ULT.field.bracket).toBe(0xfff6d8);
    expect(FIRE_ULT.field.w).toBeLessThanOrEqual(0.12);
  });
  it('is not tall enough to fill the screen (no standing flame over 6 m)', () => {
    let top = 0; for (const f of med.frames) for (const s of f.s) if (s.mode === 'up' && s.tag !== 'ember') top = Math.max(top, artTop(s));
    expect(top).toBeLessThanOrEqual(6);
  });
  it('lasts clearly longer than skill 3 (its circle: cast + life + fade-out): at least 1.25 x, both tiers', () => {
    const storm = NINJA.storm.spawnTick + NINJA.storm.life + 6, last = (f: typeof med.frames) => [...f].reverse().find((x) => x.s.length > 0)!;
    expect(last(med.frames).t - run.t0).toBeGreaterThanOrEqual(1.25 * storm);
    expect(last(low.frames).t - run.t0).toBeGreaterThanOrEqual(1.25 * storm);
  });
  it('sparks fly out of every impact and come down', () => {
    const sp = med.frames.flatMap((f) => f.s).filter((s) => s.tag === 'spark');
    expect(sp.length).toBeGreaterThan(20);
    for (const s of sp) expect(s.y).toBeGreaterThanOrEqual(0);
  });
  it('red leads: at the last impact the red area is larger than the gold', () => {
    const f = at(med.frames, run.t0 + NINJA.loom.hits[2] + 2);
    let red = 0, gold = 0; for (const s of f) { const k = s.w * s.h * s.a; if (s.col === FIRE_ULT_COLOURS.core || s.col === FIRE_ULT_COLOURS.hot) gold += k; else if (s.col !== FIRE_ULT_COLOURS.smoke) red += k; }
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

describe('the meteor ult elsewhere', () => {
  it('no lock: the meteors fall where the sim bursts (round the player)', () => {
    const w = createWorld(3, { ...DEFAULT_VARIANT, combatClass: 'knight' }, 'ninja-roam-2' as never) as NinjaWorld, p = w.player;
    for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
    (w as unknown as { setMeter(v: number): void }).setMeter(100);
    const ev: SimEvent[] = []; for (let i = 0; i < 30; i++) ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.ULT : 0)));
    const { impacts } = play(ev);
    expect(impacts.filter((i) => i.main).map((i) => [i.x, i.z])).toEqual([[p.x, p.z], [p.x, p.z], [p.x, p.z]]);
  });
  it('ninja-roam-1 (the old cone): every impact lands inside the sim\'s cone', () => {
    const run = ultRun('ninja-roam-1' as Ruleset), o = run.ev.find((e): e is Start => e.t === 'action-start')!;
    expect(o.tx).toBeUndefined();
    const { impacts } = play(run.ev);
    expect(impacts.length).toBe(3); // one per wave
    for (const i of impacts) {
      const dx = i.x - o.x, dz = i.z - o.z, d = Math.hypot(dx, dz);
      expect(d).toBeLessThanOrEqual(NINJA.loom.range + 1e-9);
      expect((dx * o.fx + dz * o.fz) / d).toBeGreaterThanOrEqual(NINJA.loom.cosHalf);
    }
  });
  it('a dodge that cancels the ult after its first blow: the later meteors never land, they fade in the air', () => {
    const run = ultRun(undefined, NINJA.loom.hits[0] + 2);
    const o = run.ev.find((e): e is Start => e.t === 'action-start')!, ct = run.t0 + NINJA.loom.hits[0] + 2;
    const r = play([...run.ev, { t: 'action-cancel', id: o.id, kind: 'lumen_loom', tick: ct } as SimEvent]);
    expect(r.impacts.filter((i) => i.main).map((i) => i.wave)).toEqual([0]);
    expect(r.frames.filter((f) => f.t > ct + 4).flatMap((f) => f.s).some((s) => s.tag === 'meteor')).toBe(false);
    expect(r.frames.flatMap((f) => f.s).some((s) => s.tag === 'pillar')).toBe(false);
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
