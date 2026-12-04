// DES-040 §1-2 (owner 2026-12-04 "ปรับสกิลอันติเป็นสายไฟเน้นสีแดง ... ลูกบอกสกิล3ยังโหดกว่าอีก"; "Use team picks"): the red fire ult picture.
// Picture only: it reads the sim's events. Red is an exception to PROJECT_SYNES §2 for the ult only, so it must never come near the warning
// colours and never lie flat on the ground. Owner: "เราไม่ได้จะให้เต็มจอขนาดนั้น": the fire stays inside the ult's real hit area and is
// not tall enough to fill the screen; it outlasts skill 3's picture, and the punch comes from the timing (ultFeel.ts).
import { describe, it, expect } from 'vitest';
import { FireUltCore, FIRE_ULT, FIRE_ULT_COLOURS, ART, type FireSprite } from '../src/render/fireUlt.ts';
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

/** a real ult (knight): one sturdy enemy 2 m ahead + two more round it; returns every event, the start tick and the enemy's spot at the press */
function ultRun(r: Ruleset = 'ninja-roam-2' as Ruleset, ticks = NINJA.loom.end + 2): { ev: SimEvent[]; t0: number; enemy: Actor; ex: number; ez: number } {
  const w = createWorld(3, { ...DEFAULT_VARIANT, combatClass: 'knight' }, r) as NinjaWorld, p = w.player;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  p.fx = 0; p.fz = -1;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap');
  [[0, -2], [1.6, -3], [-1.6, -3]].forEach(([dx, dz], i) => Object.assign(mobs[i], { alive: true, hp: 9999, maxHp: 9999, x: p.x + dx, z: p.z + dz, state: 'recover', st: 1e9, active: true, flinch: 0 }));
  const e = mobs[0], ex = e.x, ez = e.z;
  (w as unknown as { setMeter(v: number): void }).setMeter(100);
  const t0 = w.tick, ev: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) { ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.ULT : 0))); w.player.hp = w.player.maxHp; }
  return { ev, t0, enemy: e, ex, ez };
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
/** how far the drawn art of a sprite reaches on the ground from (cx, cz) (the art fills ART[cell].w of its quad's width) */
const reach = (s: FireSprite, cx: number, cz: number) => Math.hypot(s.x - cx, s.z - cz) + (s.w * ART[s.cell].w) / 2;
/** the top of the drawn art of a standing sprite */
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

describe('the fire ult on a skill-aim ruleset: a burst round the locked enemy', () => {
  const run = ultRun(), med = play(run.ev), low = play(run.ev, true);
  const o = run.ev.find((e): e is Start => e.t === 'action-start')!;
  const first = (f: typeof med.frames) => f.find((x) => x.s.length > 0)!;
  const last = (f: typeof med.frames) => [...f].reverse().find((x) => x.s.length > 0)!;
  it('starts on the tick the ult starts', () => { expect(first(med.frames).t).toBe(run.t0); });
  it('nothing lies flat on the ground: flames stand up, and what faces the camera is in the air', () => {
    for (const f of med.frames) for (const s of f.s) { expect(['up', 'face']).toContain(s.mode); if (s.mode === 'face') expect(s.y, s.tag).toBeGreaterThanOrEqual(0.8); }
  });
  it('stays inside the real hit area: the burst within ultR of its centre, the ignite at the caster\'s feet', () => {
    expect([o.tx, o.tz]).toEqual([run.ex, run.ez]);
    for (const f of [...med.frames, ...low.frames]) for (const s of f.s) {
      if (s.tag === 'ignite') expect(reach(s, o.x, o.z)).toBeLessThanOrEqual(1.5);
      else if (s.tag !== 'smoke' && s.tag !== 'ember' && s.tag !== 'ball') expect(reach(s, o.tx!, o.tz!), s.tag).toBeLessThanOrEqual(NINJA_SKILL_AIM.ultR + 0.05); // a fireball sits on an enemy really hit
    }
  });
  it('is not tall enough to fill the screen (no flame over 6 m)', () => {
    let top = 0; for (const f of med.frames) for (const s of f.s) if (s.mode === 'up' && s.tag !== 'ember') top = Math.max(top, artTop(s));
    expect(top).toBeLessThanOrEqual(6);
    expect(top).toBeGreaterThan(4); // still the tallest fire of the kit
    for (const f of med.frames) for (const s of f.s) if (s.mode === 'up') expect(s.y + s.h * ART[s.cell].bottom, s.tag).toBeCloseTo(s.tag === 'ember' ? s.y + s.h * ART.ember.bottom : 0, 6); // flames stand on the ground
  });
  it('the fire reaches all round the centre (every quarter), not a cone', () => {
    const q = new Set<number>();
    for (const f of med.frames) for (const s of f.s) if (s.tag === 'erupt' && Math.hypot(s.x - o.tx!, s.z - o.tz!) > 1) q.add(Math.floor(((Math.atan2(s.z - o.tz!, s.x - o.tx!) + Math.PI) / (Math.PI / 2)) % 4));
    expect([...q].sort()).toEqual([0, 1, 2, 3]);
  });
  it('lasts clearly longer than skill 3 (its circle: cast + life + fade-out) — at least 1.25 x, both tiers', () => {
    const storm = NINJA.storm.spawnTick + NINJA.storm.life + 6;
    expect(last(med.frames).t - run.t0).toBeGreaterThanOrEqual(1.25 * storm);
    expect(last(low.frames).t - run.t0).toBeGreaterThanOrEqual(1.25 * storm);
  });
  it('the heavy blow raises the fire column on the locked enemy (the burst\'s centre)', () => {
    const col = med.frames.flatMap((f) => f.s).filter((s) => s.tag === 'pillar' && s.mode === 'up').sort((a, b) => b.h - a.h)[0];
    expect([col.x, col.z]).toEqual([run.ex, run.ez]);
  });
  it('every hit enemy bursts into a fireball', () => {
    const balls = med.frames.flatMap((f) => f.s).filter((s) => s.tag === 'ball');
    expect(balls.length).toBeGreaterThan(0);
    const hit = run.ev.filter((e): e is Extract<SimEvent, { t: 'hit' }> => e.t === 'hit' && e.byPlayer === true && e.sourceActionKind === 'lumen_loom');
    for (const h of hit) expect(balls.some((b) => b.x === h.x && b.z === h.z)).toBe(true);
  });
  it('red leads: at the heavy blow the red flame area is larger than the gold', () => {
    const f = med.frames.find((x) => x.t === run.t0 + NINJA.loom.hits[2] + 2)!;
    let red = 0, gold = 0; for (const s of f.s) { const k = s.w * s.h * s.a; if (s.col === FIRE_ULT_COLOURS.core || s.col === FIRE_ULT_COLOURS.hot) gold += k; else if (s.col !== FIRE_ULT_COLOURS.smoke) red += k; }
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

describe('the fire ult on an old ruleset keeps the sim\'s cone', () => {
  it('ninja-roam-1: the eruptions stay inside the cone (±60°, 4.5 m) and reach its far end', () => {
    const run = ultRun('ninja-roam-1' as Ruleset), o = run.ev.find((e): e is Start => e.t === 'action-start')!;
    expect(o.tx).toBeUndefined();
    let far = 0;
    for (const f of play(run.ev).frames) for (const s of f.s) if (s.tag === 'erupt') {
      const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz);
      expect(d).toBeLessThanOrEqual(NINJA.loom.range + 1e-9);
      expect((dx * o.fx + dz * o.fz) / d).toBeGreaterThanOrEqual(NINJA.loom.cosHalf);
      far = Math.max(far, d);
    }
    expect(far).toBeGreaterThan(3.6);
  });
});

describe('the fire ult follows the sim', () => {
  it('a dodge that cancels the ult after its first blow: only the first ring erupts, no fire column', () => {
    const run = ultRun(undefined, NINJA.loom.hits[0] + 2);
    const o = run.ev.find((e): e is Start => e.t === 'action-start')!;
    const cancel: SimEvent = { t: 'action-cancel', id: o.id, kind: 'lumen_loom', tick: run.t0 + NINJA.loom.hits[0] + 2 };
    const all = play([...run.ev, cancel]).frames.flatMap((f) => f.s);
    const far = Math.max(...all.filter((s) => s.tag === 'erupt').map((s) => Math.hypot(s.x - o.tx!, s.z - o.tz!)));
    expect(far).toBeLessThan(FIRE_ULT.ring[1].r - 0.3);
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
