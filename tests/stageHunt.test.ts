// DES-038 (owner 2026-12-04 "มอนเตอร์น้อยไป เพิ่มในป่าสักนิดนึง ... ต้องเคลียมอนที่เกิดเรื่อยๆ เช่น 30ตัว เพื่อไปตีบอสได้"): stage 1 as
// ruleset `ninja-roam-2`: four forest groups on top of the six guards, fallen enemies come back out of the player's sight, and 30
// kills open the way to the boss. `ninja-roam-1` keeps its old rule (tests/ninjaGolden.test.ts proves it tick by tick).
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NO_INPUT } from '../shared/sim/input.ts';
import { NINJA_HUNT } from '../shared/data/tuning.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { InputLog } from '../shared/sim/input.ts';
import type { World, Actor } from '../shared/sim/world.ts';

const hunt = () => createWorld(7, undefined, 'ninja-roam-2' as never) as World;
const field = (w: World) => w.actors.filter((a) => a.kind !== 'player' && a.kind !== 'prismback');
const fell = (w: World, e: Actor) => (w as unknown as { kill(e: Actor): void }).kill(e);
const steps = (w: World, n: number) => { for (let i = 0; i < n; i++) w.step(NO_INPUT); };

describe('stage 1 hunt (ninja-roam-2)', () => {
  it('has the six guards plus four forest groups of three, and the way to the boss starts shut', () => {
    const w = hunt();
    expect(field(w).length).toBe(18);
    expect(field(w).filter((a) => a.group.startsWith('forest-')).length).toBe(12);
    expect(w.gates.clearingExit).toBe(false);
    expect(w.objective()).toEqual({ id: 'hunt', n: 0, of: NINJA_HUNT.need });
  });

  it('a fallen enemy far from the player stands up again at its own spot after the respawn time, fresh', () => {
    const w = hunt(), e = field(w).find((a) => a.group === 'clearing')!; // ~40 m from the camp
    e.x += 1.5; e.hp = 10; fell(w, e);
    expect(w.kills).toBe(1); expect(e.alive).toBe(false);
    steps(w, NINJA_HUNT.respawnTicks - 2); expect(e.alive).toBe(false);
    steps(w, 3);
    expect(e.alive).toBe(true); expect(e.hp).toBe(e.maxHp); expect([e.x, e.z]).toEqual([e.sx, e.sz]); expect(e.active).toBe(false);
  });

  it('never stands up within reach of the player (waits until the player moved on)', () => {
    const w = hunt(), near = field(w).find((a) => a.group === 'forest-meadowS')!; // ~9.5 m from the camp start
    expect(Math.hypot(near.sx - w.player.x, near.sz - w.player.z)).toBeLessThan(NINJA_HUNT.respawnMinDist);
    fell(w, near); steps(w, NINJA_HUNT.respawnTicks + 30);
    expect(near.alive).toBe(false);
  });

  it(`${NINJA_HUNT.need} kills open the way; after that nothing comes back`, () => {
    const w = hunt(), es = field(w).filter((a) => a.group === 'clearing');
    w.kills = NINJA_HUNT.need - 2;
    fell(w, es[0]); steps(w, 1);
    expect(w.gates.clearingExit).toBe(false); expect(w.objective()).toEqual({ id: 'hunt', n: NINJA_HUNT.need - 1, of: NINJA_HUNT.need });
    fell(w, es[1]); const ev = w.step(NO_INPUT);
    expect(w.gates.clearingExit).toBe(true); expect(ev).toContainEqual({ t: 'gate', id: 'clearingExit', open: true });
    expect(w.objective().id).toBe('gate');
    steps(w, NINJA_HUNT.respawnTicks * 2);
    expect(es[0].alive).toBe(false); expect(es[1].alive).toBe(false);
  });

  it('killing the clearing guards alone no longer opens the way (the old rule is off here)', () => {
    const w = hunt();
    for (const e of field(w).filter((a) => a.group === 'clearing')) fell(w, e);
    steps(w, 1);
    expect(w.gates.clearingExit).toBe(false);
  });

  it('is deterministic and replays through the server path', () => {
    const log = new InputLog();
    for (let i = 0; i < 900; i++) log.push({ mx: i % 200 < 100 ? 0 : 20, mz: -64, b: i % 9 === 0 ? 1 : 0 });
    const a = replayRun(7, log.data, undefined, undefined, 'ninja-roam-2' as never), b = replayRun(7, log.data, undefined, undefined, 'ninja-roam-2' as never);
    expect(a).toEqual(b);
  });
});

describe('the HUD says how many are left', () => {
  it('"ล้มมอน n/30 (อีก m)": short enough for the landscape box (owner: "ไม่มีเลขบอกหรอว่ากำจัดมอนอีกกี่ตัว")', async () => {
    const { objectiveText } = await import('../src/ui/objective.ts');
    expect(objectiveText({ id: 'hunt', n: 14, of: 30 })).toBe('ล้มมอน 14/30 (อีก 16)');
    expect(objectiveText(hunt().objective())).toBe('ล้มมอน 0/30 (อีก 30)');
    expect(objectiveText({ id: 'hunt', n: 29, of: 30 }).length).toBeLessThanOrEqual(22);
  });
});

describe('the stage stays beatable', () => {
  it.each([3, 11])('the test bot (seed %i) gets the 30 kills, goes through and beats the boss within 5 minutes', async (seed) => {
    const { Bot } = await import('./bot.ts');
    const w = createWorld(seed, undefined, 'ninja-roam-2' as never) as World, bot = new Bot(1);
    let opened = -1;
    for (let i = 0; i < 30 * 60 * 5 && !w.finished; i++) { w.step(bot.think(w)); if (opened < 0 && w.gates.clearingExit) opened = w.tick; }
    expect(w.kills).toBeGreaterThanOrEqual(NINJA_HUNT.need);
    expect(opened).toBeGreaterThan(0);
    expect(w.victory).toBe(true);
  });
});

describe('stage 1 before DES-038 (ninja-roam-1) is untouched', () => {
  it('six enemies, the clearing guards open the way, no hunt objective', () => {
    const w = createWorld(7, undefined, 'ninja-roam-1' as never) as World;
    expect(field(w).length).toBe(6); expect(w.level.hunt).toBeUndefined();
    for (const e of field(w).filter((a) => a.group === 'clearing')) fell(w, e);
    steps(w, 1);
    expect(w.gates.clearingExit).toBe(true);
  });
});
