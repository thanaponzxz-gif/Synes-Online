// DES-040 / DES-041 (owner 2026-12-05 "อันติไฟลดูธรรมดามาก ถ้ามีลูกไฟลูกยังหล่นมาจากไฟล ใส่มอนเตอที่เราโจมตีอยุ่ไม่ใช่ใส่รอบตัวเอง"): the ult
// is a rain of meteors, three landing exactly on the sim's three blows, the big last one on the locked monster. The rain (owner
// 2026-12-07 "สกิลลูกไฟที่เพิ่มมามีลูกเดียว อยากให้มี5-6 ลูกหล่นลงมาแบบสุ่มในวงระยะของสกิล"; team A: 2 / 2 / 1-2 per blow, only on
// the three blows): five meteors, each on its own random spot inside the skill circle, hashed from the action id. Picture only: the sim is the DES-040 burst (R 4.5 m round the locked enemy, 24 / 32 / 64).
// Red stays an exception for the ult only: never near the warning colours, never flat on the ground, never filling the screen.
import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { FireUltCore, FIRE_ULT, FIRE_ULT_COLOURS, ART, rainPlan, rainSpots, splash, type FireSprite, type FireImpact } from '../src/render/fireUlt.ts';
import { CueMapper } from '../src/sound/realSfx.ts';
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
  for (let t = 0; t < until; t++) { impacts.push(...core.observe(byTick.get(t) ?? [])); frames.push({ t, s: core.frame(t + 0.5, low).map((x) => ({ ...x })) }); }
  return { core, frames, impacts };
}
/** the sim tick of an event (the ult's start: its start tick) */
const tickOf = (e: SimEvent) => ('tick' in e && typeof e.tick === 'number' ? e.tick : e.t === 'action-start' ? e.startTick : -1);
/** the least distance between two landings */
const minGap = (p: { x: number; z: number }[]) => { let g = Infinity; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) g = Math.min(g, Math.hypot(p[i].x - p[j].x, p[i].z - p[j].z)); return g; };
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

describe('the meteor ult on a skill-aim ruleset: a rain of five on the sim\'s three blows (2 / 2 / 1), the big one on the locked enemy', () => {
  const run = ultRun(), med = play(run.ev), low = play(run.ev, true);
  const o = run.ev.find((e): e is Start => e.t === 'action-start')!;
  const pulses = run.ev.filter((e): e is Pulse => e.t === 'attack-pulse' && e.kind === 'lumen_loom');
  const at = (f: typeof med.frames, t: number) => f.find((x) => x.t === t)!.s;
  /** the body of a meteor in the air (one quad per meteor: the projectile frame along its fall); `main` = only the blows' */
  const bodies = (s: FireSprite[]) => s.filter((x) => x.tag === 'meteor' && x.mode === 'beam' && x.cell === 'proj' && x.sub === 1);
  const mains = (s: FireSprite[]) => bodies(s).filter((x) => x.main);
  const plan = rainPlan(), spot = (n: number) => med.impacts.find((i) => i.n === n)!;
  it('the burst point is the locked enemy (the sim), and the blows come on the sim\'s blow ticks', () => {
    expect([o.tx, o.tz]).toEqual([run.ex, run.ez]);
    expect(pulses.map((p) => p.tick - run.t0)).toEqual([...NINJA.loom.hits]);
  });
  it('five meteors per press (the owner: 5-6; team A: 2 / 2 / 1-2 per blow), each falls and lands once, only on the sim\'s three blows', () => {
    expect(plan.length).toBeGreaterThanOrEqual(5); expect(plan.length).toBeLessThanOrEqual(6);
    expect(NINJA.loom.hits.map((_, i) => plan.filter((m) => m.blow === i).length)).toEqual([2, 2, 1]);
    for (const r of [med, low]) {
      expect(r.impacts.map((i) => i.n)).toEqual(plan.map((m) => m.n));
      expect(r.impacts.map((i) => i.tick - run.t0)).toEqual([6, 6, 12, 12, 18]);
      expect(new Set(r.frames.flatMap((f) => bodies(f.s).map((s) => s.n))).size).toBe(plan.length);
    }
    // the two of a blow start falling apart (seen one by one); never more than three in the air at once, each its own
    for (const i of [0, 1]) { const two = plan.filter((m) => m.blow === i); expect(two[0].land - two[0].fall).not.toBe(two[1].land - two[1].fall); }
    for (const f of med.frames) { const b = bodies(f.s); expect(b.length).toBeLessThanOrEqual(3); expect(new Set(b.map((s) => s.n)).size).toBe(b.length); }
  });
  it('each blow\'s own meteor keeps its look (01 / 02 / 03), a smaller second one lands with blows 01 and 02, the big 03 lands alone on the locked enemy (both tiers)', () => {
    for (const r of [med, low]) {
      const m = r.impacts.filter((i) => i.main), x = r.impacts.filter((i) => !i.main);
      expect(m.map((i) => [i.wave, i.tick - run.t0, i.big])).toEqual([[0, 6, false], [1, 12, false], [2, 18, true]]);
      expect([m[2].x, m[2].z]).toEqual([run.ex, run.ez]);
      expect(x.map((i) => [i.wave, i.tick - run.t0, i.big])).toEqual([[0, 6, false], [0, 12, false]]);
      expect(r.impacts.filter((i) => i.tick === m[2].tick)).toHaveLength(1); // the last blow: the big one alone
    }
  });
  it('every meteor lands at random INSIDE the skill circle with its whole splash, on its own spot (>= 1.2 m apart), off the caster and not behind him', () => {
    const ux = (run.ex - run.px) / Math.hypot(run.ex - run.px, run.ez - run.pz), uz = (run.ez - run.pz) / Math.hypot(run.ex - run.px, run.ez - run.pz);
    for (const i of med.impacts) {
      const m = plan[i.n], sp = splash(m.wave, m.k);
      expect(Math.hypot(i.x - o.tx!, i.z - o.tz!) + sp, `n${i.n}`).toBeLessThanOrEqual(NINJA_SKILL_AIM.ultR + 1e-9);
      if (!i.big) expect(Math.hypot(i.x - run.px, i.z - run.pz), `n${i.n}`).toBeGreaterThanOrEqual(FIRE_ULT.meteor.scatter.keep + sp - 1e-9);
      expect((i.x - run.px) * ux + (i.z - run.pz) * uz, `n${i.n}`).toBeGreaterThanOrEqual(-1e-9);
    }
    expect(minGap(med.impacts)).toBeGreaterThanOrEqual(1.2);
    expect(new Set(med.impacts.map((i) => `${i.x.toFixed(2)},${i.z.toFixed(2)}`)).size).toBe(plan.length); // not all on one point any more
  });
  it('"random" is hashed from the action id: the same id gives the same spots, another id other spots; over 500 ids all stay inside, off the caster, >= 1.2 m apart', () => {
    const c = { x: o.tx!, z: o.tz! }, a = rainSpots(o.id, o.x, o.z, o.fx, o.fz, c, plan);
    expect(rainSpots(o.id, o.x, o.z, o.fx, o.fz, c, plan)).toEqual(a);
    expect(med.impacts.map((i) => [i.x, i.z])).toEqual(a.map((s) => [s.x, s.z]));
    expect(rainSpots(o.id + 1, o.x, o.z, o.fx, o.fz, c, plan)).not.toEqual(a);
    for (let id = 1; id <= 500; id++) {
      const s = rainSpots(id, o.x, o.z, o.fx, o.fz, c, plan);
      expect(minGap(s), `id ${id}`).toBeGreaterThanOrEqual(1.2);
      s.forEach((p, i) => {
        const m = plan[i], sp = splash(m.wave, m.k);
        expect(Math.hypot(p.x - c.x, p.z - c.z) + sp).toBeLessThanOrEqual(NINJA_SKILL_AIM.ultR + 1e-9);
        if (!(m.main && m.blow === NINJA.loom.hits.length - 1)) expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeGreaterThanOrEqual(FIRE_ULT.meteor.scatter.keep + sp - 1e-9);
      });
    }
  });
  it('no Math.random / Date in the meteor code (QA shots and replays repeat)', () => {
    for (const f of ['src/render/fireUlt.ts', 'src/render/fireUltFx.ts']) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/Math\.random|Date\.now|new Date/);
  });
  it('each blow\'s meteor reaches its own spot exactly on its blow (render time = the pulse tick)', () => {
    pulses.forEach((p) => {
      const c = new FireUltCore(), byT = new Map<number, SimEvent[]>();
      for (const e of run.ev) { const tk = tickOf(e); if (tk >= 0 && tk <= p.tick) (byT.get(tk) ?? byT.set(tk, []).get(tk)!).push(e); }
      for (const [, es] of [...byT].sort((a, b) => a[0] - b[0])) c.observe(es);
      const m = mains([...c.frame(p.tick - 1e-6, false)].map((x) => ({ ...x }))).filter((s) => s.wave === p.pulseIndex), im = med.impacts.find((i) => i.main && i.wave === p.pulseIndex)!;
      expect(m.length, `wave ${p.pulseIndex}`).toBe(1);
      expect(Math.hypot(m[0].x - im.x, m[0].z - im.z)).toBeLessThan(0.05);
      expect(m[0].y).toBeLessThan(0.15);
    });
  });
  it('every meteor comes from high up and from the upper left of its own spot (the owner\'s concept), slanting down onto it', () => {
    for (const m of plan) {
      const s = bodies(at(med.frames, run.t0 + m.land - m.fall)).find((x) => x.n === m.n)!, im = spot(m.n);
      expect(s, `n${m.n}`).toBeDefined();
      expect(s.y).toBeGreaterThan(5);
      expect(s.x).toBeLessThan(im.x - 1.5);
      expect(s.dy!).toBeLessThan(-0.5); // falling
      expect(s.dx!).toBeGreaterThan(0.2); // moving right
    }
  });
  it('the second meteors are smaller than the blows\' 02 and 03, and grow through the rain', () => {
    const head = (n: number) => Math.max(...med.frames.flatMap((f) => bodies(f.s)).filter((x) => x.n === n).map((x) => x.w));
    const ex = plan.filter((m) => !m.main).map((m) => head(m.n)), b1 = head(plan.find((m) => m.main && m.blow === 1)!.n);
    for (const h of ex) expect(h).toBeLessThan(b1);
    expect(ex[0]).toBeLessThan(ex[1]);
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
  it('the meteor storm field: the burst\'s real circle (ultR) round the locked enemy from the start, brighter with every wave, gone within 6 ticks of the last (team A)', () => {
    const byT = new Map<number, SimEvent[]>();
    for (const e of run.ev) { const tk = 'tick' in e && typeof e.tick === 'number' ? e.tick : e.t === 'action-start' ? e.startTick : -1; (byT.get(tk) ?? byT.set(tk, []).get(tk)!).push(e); }
    const k = new FireUltCore(), seen: number[] = [];
    for (let t = run.t0; t <= run.t0 + 120; t++) {
      const es = byT.get(t); if (es) k.observe(es);
      const f = k.field(t + 0.5); seen.push(f.length ? f[0].a : 0);
      if (t === run.t0 + 1) { expect(f).toHaveLength(1); expect([f[0].x, f[0].z, f[0].r]).toEqual([run.ex, run.ez, NINJA_SKILL_AIM.ultR]); }
    }
    const before = (i: number) => seen[NINJA.loom.hits[i] - 1], after = (i: number) => Math.max(...seen.slice(NINJA.loom.hits[i], NINJA.loom.hits[i] + 6));
    expect(before(0)).toBeGreaterThan(0);
    expect(after(0)).toBeGreaterThan(before(0)); expect(after(1)).toBeGreaterThan(after(0)); expect(after(2)).toBeGreaterThan(after(1));
    expect(seen[NINJA.loom.hits[2] + 6]).toBe(0);
  });
  it('the last blow\'s meteor is the biggest of the rain', () => {
    const size = (n: number) => Math.max(...med.frames.flatMap((f) => f.s).filter((x) => x.tag === 'meteor' && x.n === n && x.mode === 'beam').map((x) => x.w));
    const big = plan.find((m) => m.main && m.blow === NINJA.loom.hits.length - 1)!.n;
    for (const m of plan) if (m.n !== big) expect(size(big), `n${m.n}`).toBeGreaterThan(size(m.n));
  });
  it('the real ult sounds stay on the sim\'s three blows (team A: 3, not one per meteor)', () => {
    const map = new CueMapper(), byT = new Map<number, SimEvent[]>(), heard: [string, number][] = [];
    for (const e of run.ev) { const tk = tickOf(e); (byT.get(tk) ?? byT.set(tk, []).get(tk)!).push(e); }
    for (const [tk, es] of [...byT].sort((a, b) => a[0] - b[0])) for (const c of map.map(es, 'knight', tk)) if (/^(ult_|fire_)/.test(c.id)) heard.push([c.id, tk - run.t0]);
    expect(heard).toEqual([['fire_down', 0], ['ult_hit', 6], ['ult_hit', 12], ['ult_final', 18], ['fire_tail', 18]]);
    // one landing per blow is `main`: a follower of onMeteorImpact plays that one; the second ones come as main: false
    expect(NINJA.loom.hits.map((h) => med.impacts.filter((x) => x.main && x.tick - run.t0 === h).length)).toEqual([1, 1, 1]);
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
  it('the field and its markers are pale golden lines: mixed with the fire and any ground they never come within 60 of a warning colour (team A: 0 near-warning pixels on a gold ring)', () => {
    const lines = [FIRE_ULT.field.col, FIRE_ULT.field.inner, FIRE_ULT.field.bracket].map(rgb), under = [...Object.values(FIRE_ULT_COLOURS).map(rgb), ...GROUNDS];
    let min = Infinity;
    for (const l of lines) for (const u of under) for (const g of GROUNDS) for (let a = 0; a <= 1.0001; a += 0.05) for (let b = 0; a + b <= 1.0001; b += 0.05) min = Math.min(min, near([0, 1, 2].map((i) => a * l[i] + b * u[i] + (1 - a - b) * g[i])));
    expect(min).toBeGreaterThanOrEqual(60);
    expect(lines).not.toContainEqual(rgb(0xffc857)); // the palette gold drifts toward #FF7A1A (Medium, over the fire)
    expect(FIRE_ULT.field.w).toBeLessThanOrEqual(0.12);
  });
  it('is not tall enough to fill the screen (no standing flame over 6 m)', () => {
    let top = 0; for (const f of med.frames) for (const s of f.s) if (s.mode === 'up' && s.tag !== 'ember') top = Math.max(top, artTop(s));
    expect(top).toBeLessThanOrEqual(6);
  });
  it('team A "no picture that still looks like damage": fire, cracks, smoke and embers gone within 30 ticks of the last blow; the field within 6 (both tiers)', () => {
    const lastHit = run.t0 + NINJA.loom.hits[2];
    for (const r of [med, low]) {
      const last = [...r.frames].reverse().find((x) => x.s.length > 0)!; // frames are drawn at t + 0.5
      expect(last.t + 0.5 - lastHit).toBeLessThanOrEqual(30);
      expect(last.t + 0.5 - lastHit).toBeGreaterThan(20); // still there for most of a second after the blow
      expect(r.core.field(lastHit + 6 + 1e-6)).toEqual([]);
    }
  });
  it('sparks fly out of every impact and come down', () => {
    const sp = med.frames.flatMap((f) => f.s).filter((s) => s.tag === 'spark');
    expect(sp.length).toBeGreaterThan(20);
    for (const s of sp) expect(s.y).toBeGreaterThanOrEqual(0);
  });
  it('team A\'s red rule: red only on standing flames, the meteors and smoke; a red fireball / flash only at >= 0.8 m (both tiers)', () => {
    const RED = new Set<number>([FIRE_ULT_COLOURS.blood, FIRE_ULT_COLOURS.body, FIRE_ULT_COLOURS.crimson]);
    for (const f of [...med.frames, ...low.frames]) for (const s of f.s) {
      if (!RED.has(s.col)) continue;
      const ok = s.mode === 'up' || s.tag === 'meteor' || (s.mode === 'face' && s.y >= 0.8);
      expect(ok, `${s.tag} ${s.cell} ${s.mode} y ${s.y.toFixed(2)}`).toBe(true);
    }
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
  it('no lock: the rain falls inside the circle the sim bursts round the player, on the side he faces, the big one ahead of him', () => {
    const w = createWorld(3, { ...DEFAULT_VARIANT, combatClass: 'knight' }, 'ninja-roam-2' as never) as NinjaWorld, p = w.player;
    for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
    (w as unknown as { setMeter(v: number): void }).setMeter(100);
    const ev: SimEvent[] = []; for (let i = 0; i < 30; i++) ev.push(...w.step(quantize(0, 0, i === 0 ? BTN.ULT : 0)));
    const o = ev.find((e): e is Start => e.t === 'action-start')!, { impacts } = play(ev), plan = rainPlan();
    expect([o.tx, o.tz]).toEqual([p.x, p.z]); // the sim bursts round him
    expect(impacts.length).toBe(plan.length);
    const big = impacts.find((i) => i.big)!;
    expect(big.x - p.x).toBeCloseTo(o.fx * FIRE_ULT.meteor.scatter.ahead, 6); expect(big.z - p.z).toBeCloseTo(o.fz * FIRE_ULT.meteor.scatter.ahead, 6);
    for (const i of impacts) {
      const m = plan[i.n], sp = splash(m.wave, m.k), d = Math.hypot(i.x - p.x, i.z - p.z);
      expect(d + sp).toBeLessThanOrEqual(NINJA_SKILL_AIM.ultR + 1e-9);
      if (!i.big) expect(d).toBeGreaterThanOrEqual(FIRE_ULT.meteor.scatter.keep + sp - 1e-9);
      expect((i.x - p.x) * o.fx + (i.z - p.z) * o.fz).toBeGreaterThanOrEqual(-1e-9);
    }
  });
  it('ninja-roam-1 (the old cone): every impact lands inside the sim\'s cone', () => {
    const run = ultRun('ninja-roam-1' as Ruleset), o = run.ev.find((e): e is Start => e.t === 'action-start')!;
    expect(o.tx).toBeUndefined();
    const { impacts } = play(run.ev);
    expect(impacts.length).toBe(rainPlan().length); // the whole rain
    expect(impacts.filter((i) => i.main).length).toBe(3); // one per blow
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
    expect(r.impacts.filter((i) => !i.main).map((i) => i.tick - run.t0)).toEqual([NINJA.loom.hits[0]]); // only blow 01's second meteor, with its blow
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
