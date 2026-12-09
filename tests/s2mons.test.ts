// T1 trial ?s2mons=1 (owner 2026-12-07): the owner's stage-2 golem / yeti draw the frost lake's puffcap / thornling, render only.
// The attack clips are timed from the sim actor's own countdowns (src/render/s2mons.ts): these tests run the real `ninja-stage2-2`
// sim and check that the predicted impact tick is the sim's own hit / landing / contact tick, that the warning ring is up for its full
// time before it, and that the clip (the real GLB, played at 60 fps against the 30 Hz sim) never shows the impact before the sim hit.
import fs from 'node:fs';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { Group } from 'three';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { Actor, SimEvent } from '../shared/sim/world.ts';
import { quantize } from '../shared/sim/input.ts';
import { NINJA_STAGE2_FROST_RULESET } from '../shared/sim/ruleset.ts';
import { NINJA, TICK } from '../shared/data/tuning.ts';
import { NINJA_ENEMIES } from '../shared/data/ninjaStage.ts';

vi.mock('three/examples/jsm/loaders/GLTFLoader.js', async () => {
  const real = await vi.importActual<typeof import('three/examples/jsm/loaders/GLTFLoader.js')>('three/examples/jsm/loaders/GLTFLoader.js');
  return {
    GLTFLoader: class {
      async loadAsync(url: string) {
        const b = fs.readFileSync('public/assets/models/stage2/' + url.split('/').pop());
        return new real.GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
      }
    },
  };
});
// node has no image decoder: the textures only need a size here
(globalThis as any).self ??= globalThis;
(globalThis as any).createImageBitmap ??= async (blob: Blob) => { const b = Buffer.from(await blob.arrayBuffer()); return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), close() {} }; };

const S2 = await import('../src/render/s2mons.ts');
type Open = { rng: { int(n: number): number } };
type Tell = { id: number; kind: 'puffcap' | 'thornling'; atk: string; at: number; predicted: number; lead: number; actual?: number; ringFrom?: number; ringTo?: number };

/** every common monster of the frost lake awake, `gap` m from a player who never moves or dies; roll 0 = the ringed skill when allowed */
function crowd(seed: number, roll: number, gap = 1.7) {
  const w = createWorld(seed, undefined, NINJA_STAGE2_FROST_RULESET) as NinjaWorld, p = w.player;
  (w as unknown as Open).rng.int = () => roll;
  const mobs = w.actors.filter((a) => a.kind === 'puffcap' || a.kind === 'thornling').slice(0, 6);
  for (const a of w.actors) if ((a.kind === 'puffcap' || a.kind === 'thornling') && !mobs.includes(a)) { a.x = 30; a.z = 10; a.active = false; a.state = 'idle'; }
  mobs.forEach((a, i) => { const ang = (i / mobs.length) * 6.2831853; a.x = p.x + Math.cos(ang) * gap; a.z = p.z + Math.sin(ang) * gap; a.active = true; a.state = 'approach'; });
  return { w, mobs };
}

/** steps the sim; records every tell with its predicted impact and the sim's own impact tick (basic: strike · hop: landing · rush: contact) */
function run(w: NinjaWorld, mobs: Actor[], ticks: number, perTick?: (tick: number) => void) {
  const tells: Tell[] = [], open = new Map<number, Tell>(), prev = new Map<number, string>();
  for (let t = 1; t <= ticks; t++) {
    const ev: SimEvent[] = w.step(quantize(0, 0, 0));
    w.player.hp = w.player.maxHp;
    for (const a of mobs) {
      const was = prev.get(a.id) ?? '', o = open.get(a.id);
      if (a.state === 'windup' && was !== 'windup') {
        const kind = a.kind as Tell['kind'], tell: Tell = { id: a.id, kind, atk: a.atk, at: t, predicted: t + S2.impactTicks(a)!, lead: S2.leadTicks(kind, a.atk) };
        tells.push(tell); open.set(a.id, tell);
        if (w.tele.some((x) => x.owner === a.id)) tell.ringFrom = t;
      } else if (o) {
        if (o.ringFrom !== undefined && o.ringTo === undefined && !w.tele.some((x) => x.owner === a.id)) o.ringTo = t;
        if (o.atk === 'basic' && ev.some((e) => e.t === 'mob-strike' && e.id === a.id)) { o.actual = t; open.delete(a.id); }
        else if (o.atk === 'hop' && was === 'hop' && a.state !== 'hop') { o.actual = t; open.delete(a.id); }
        else if (o.atk === 'rush' && a.state === 'rush' && a.hitDone) { o.actual = t; open.delete(a.id); }
        else if (a.state === 'recover' && was !== 'hop' && was !== 'rush' && o.atk !== 'basic' && was !== 'windup') open.delete(a.id);
      }
      prev.set(a.id, a.state);
    }
    perTick?.(t);
  }
  return tells;
}

describe('?s2mons T1 trial: attack timing from the sim (render only)', () => {
  it('the predicted impact is the sim tick of the hit (basic) and the landing (hop); the rush contact never comes after it', () => {
    const seen = new Set<string>();
    for (const roll of [99, 0]) for (const seed of [1, 2, 3]) {
      const { w, mobs } = crowd(seed, roll), tells = run(w, mobs, 400);
      for (const t of tells) {
        if (t.actual === undefined) continue; // interrupted / the rush missed (a player who never moves is always met)
        seen.add(`${t.kind}/${t.atk}`);
        expect(t.predicted - t.at, `${t.kind} ${t.atk} lead`).toBe(t.lead);
        if (t.atk !== 'rush') expect(t.actual, `${t.kind} ${t.atk} seed ${seed}`).toBe(t.predicted);
        else { // contact depends on the distance: met on dash tick 1 or 2 from the round's start range, never after the drawn impact
          expect(t.actual, `rush seed ${seed}`).toBeLessThanOrEqual(t.predicted);
          expect(t.predicted - t.actual).toBeLessThanOrEqual(1);
        }
      }
    }
    expect([...seen].sort()).toEqual(['puffcap/basic', 'puffcap/hop', 'thornling/basic', 'thornling/rush']);
  });

  it('leads (ticks): basic 21 / 24 as tuned, hop = its 1.2 s ring + the 3-tick fall, rush = 0.9 s ring + 2 ticks of dash', () => {
    expect(S2.leadTicks('puffcap', 'basic')).toBe(NINJA.mob.puffcap.basic.hit);
    expect(S2.leadTicks('thornling', 'basic')).toBe(NINJA.mob.thornling.basic.hit);
    expect(S2.leadTicks('puffcap', 'hop')).toBe(38);
    expect(S2.RUSH_CONTACT_TICKS).toBe(2);
    expect(S2.leadTicks('thornling', 'rush')).toBe(30);
  });

  it('a ringed attack keeps its ring up for its whole warning, and the visual impact is never before the ring hits', () => {
    let rings = 0;
    for (const seed of [1, 2, 3]) {
      const { w, mobs } = crowd(seed, 0), tells = run(w, mobs, 400);
      for (const t of tells) {
        if (t.atk === 'basic' || t.actual === undefined || t.ringFrom === undefined || t.ringTo === undefined) continue;
        rings++;
        const windup = (t.atk === 'hop' ? NINJA_ENEMIES.puffcap.attacks.hop! : NINJA_ENEMIES.thornling.attacks.rush!).windup;
        expect(t.ringFrom).toBe(t.at); // drawn from the tell's first tick
        expect((t.ringTo - t.ringFrom) * TICK).toBeGreaterThanOrEqual(windup - TICK - 1e-9); // the whole warning
        expect(t.predicted).toBeGreaterThanOrEqual(t.ringTo - 1); // the ring's own damage tick is the last tick it is up
      }
    }
    expect(rings).toBeGreaterThan(3);
  });
});

describe('?s2mons T1 trial: the real models', () => {
  beforeAll(async () => { expect(await S2.loadS2Mons('m/')).toBe(2); });

  it('both files load with their clips; sized from the hit radius (3.2 r tall, as the library Big monsters)', () => {
    const fake = { kind: 'puffcap', state: 'idle', st: 0, atk: '', alive: true };
    const g = S2.makeS2Puppet('puffcap', NINJA_ENEMIES.puffcap.radius, fake)!, y = S2.makeS2Puppet('thornling', NINJA_ENEMIES.thornling.radius, { ...fake, kind: 'thornling' })!;
    expect(g.species).toBe('S2_Golem_52ca'); expect(y.species).toBe('S2_Yeti_eade');
    expect(g.scale).toBeCloseTo((3.2 * 0.55) / 1.015, 2); expect(y.scale).toBeCloseTo((3.2 * 0.5) / 1.019, 2);
    expect(S2.makeS2Puppet('prismback', 1.9, fake)).toBeNull(); // the boss keeps its own model
    let meshes = 0; g.model.traverse((o) => { if ((o as any).isMesh) meshes++; });
    expect(meshes).toBe(1); // one draw call per monster, like the library picture it replaces
  });

  it('played at 60 fps against the 30 Hz sim, the clip reaches its impact frame in the sim impact tick, never before', () => {
    let checked = 0; const kinds = new Set<string>();
    for (const roll of [99, 0]) for (const seed of [1, 2]) {
      const { w, mobs } = crowd(seed, roll);
      const pups = new Map(mobs.map((a) => { const p = S2.makeS2Puppet(a.kind, a.r, a)!; new Group().add(p.model); return [a.id, p] as const; }));
      const frames = new Map<number, { tick: number; clip: string | null; time: number; impactT: number }[]>(mobs.map((a) => [a.id, []]));
      const tells = run(w, mobs, 300, (tick) => {
        for (let f = 0; f < 2; f++) for (const a of mobs) {
          const p = pups.get(a.id)!; (p.model.parent as Group).position.set(a.x, 0, a.z);
          p.update(a.alive, a.state, 0, TICK / 2);
          const q = p.qa(); frames.get(a.id)!.push({ tick, clip: q.clip, time: q.time, impactT: q.impactT });
        }
      });
      for (const t of tells) {
        if (t.actual === undefined) continue;
        const clip = S2.S2_LOOKS[t.kind].attack, fr = frames.get(t.id)!.filter((x) => x.tick >= t.at && x.tick <= t.predicted);
        expect(fr[0].clip, `${t.kind} ${t.atk}: the tell starts the attack clip`).toBe(clip);
        const first = fr.find((x) => x.clip === clip && x.time >= x.impactT - 1e-6);
        expect(first?.tick, `${t.kind} ${t.atk} seed ${seed}: first impact frame`).toBe(t.predicted);
        expect(first!.tick).toBeGreaterThanOrEqual(t.actual); // never before the sim hit
        checked++; kinds.add(`${t.kind}/${t.atk}`);
      }
    }
    expect(checked).toBeGreaterThan(8);
    expect([...kinds].sort()).toEqual(['puffcap/basic', 'puffcap/hop', 'thornling/basic', 'thornling/rush']);
  });
});
