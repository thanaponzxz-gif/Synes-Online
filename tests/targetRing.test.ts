// Target ring (owner 2026-12-04: a ring under the enemy we hit, facing us; owner picked gold over red so red / orange stay the warning
// colours): picture only, reads the same aim the attack uses, never changes the sim.
import { describe, it, expect } from 'vitest';
import { ringTarget, ringFor, ringGeometry, TARGET_RING, TargetRing } from '../src/render/targetRing.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NO_INPUT } from '../shared/sim/input.ts';
import type { World, Actor } from '../shared/sim/world.ts';
import { Group } from 'three';

describe('which enemy gets the ring', () => {
  it('the aimed enemy first; else the last one hit for 1.5 s; else none', () => {
    expect(ringTarget(7, 3, 0.2)).toBe(7);
    expect(ringTarget(0, 3, 1.4)).toBe(3);
    expect(ringTarget(0, 3, 1.6)).toBe(0);
    expect(ringTarget(0, 0, 0)).toBe(0);
  });
  it('the sim reports the same target the next basic attack aims at, and asking changes nothing', () => {
    const w = createWorld(3, undefined, 'ninja-roam-2' as never) as World & { aimTargetId(): number };
    expect(w.aimTargetId()).toBe(0); // nothing aggroed yet
    const e = w.actors.find((a) => a.kind === 'puffcap') as Actor;
    e.x = w.player.x + 1.5; e.z = w.player.z; e.active = true; e.state = 'approach';
    const snap = JSON.stringify(w.actors.map((a) => [a.id, a.x, a.z, a.hp, a.state, a.active]));
    expect(w.aimTargetId()).toBe(e.id);
    expect(JSON.stringify(w.actors.map((a) => [a.id, a.x, a.z, a.hp, a.state, a.active]))).toBe(snap);
    w.step(NO_INPUT); // still steps normally
  });
});

describe('DES-040 §3: on a skill-aim ruleset the ring is exactly where skills go', () => {
  it('ninja-roam-2: the sim lock (lingering on the last enemy hit, in ticks); ninja-roam-1: the old picture rule', () => {
    const w = createWorld(3, undefined, 'ninja-roam-2' as never) as World & { aimTargetId(): number; skillTargetId(): number; skillAim: boolean };
    const e = w.actors.find((a) => a.kind === 'puffcap') as Actor;
    e.x = w.player.x + 1.5; e.z = w.player.z; e.active = true; e.state = 'approach';
    expect(ringFor(w, 0, 99)).toBe(e.id);
    // the view's own last-hit memory is not used there: the sim decides (no hit yet -> 0 once it is out of reach)
    e.x = w.player.x + 9;
    expect(ringFor(w, e.id, 0.1)).toBe(w.skillTargetId());
    const old = createWorld(3, undefined, 'ninja-roam-1' as never) as World & { aimTargetId(): number };
    expect(ringFor(old, 5, 0.2)).toBe(ringTarget(old.aimTargetId(), 5, 0.2));
    expect(ringFor(old, 5, 2)).toBe(ringTarget(old.aimTargetId(), 5, 2));
  });
});

describe('the ring itself', () => {
  it('is palette gold, never a warning colour, and draws under the warnings (10) and the player (11+)', () => {
    expect(TARGET_RING.color).toBe(0xffc857);
    expect([0xff7a1a, 0xff3355]).not.toContain(TARGET_RING.color);
    const r = new TargetRing();
    expect(r.mesh.renderOrder).toBe(9);
    expect((r.mesh.material as { depthTest: boolean }).depthTest).toBe(false);
  });
  it('is flat, open at +Z, with the chevron tip pointing at +Z (the player)', () => {
    const g = ringGeometry(1), p = g.getAttribute('position');
    let maxZ = -Infinity, ringAtGap = 0;
    for (let i = 0; i < p.count; i++) {
      expect(p.getY(i)).toBe(0);
      const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z), a = Math.atan2(x, z);
      maxZ = Math.max(maxZ, z);
      if (rr < 1.05 && Math.abs(a) < TARGET_RING.gapHalf - 0.05) ringAtGap++;
    }
    expect(ringAtGap).toBe(0); // the gap is empty (only the chevron sits outside it)
    expect(maxZ).toBeCloseTo(1 + 0.06 + TARGET_RING.chevLen, 1);
  });
  it('fades in under the target, turns its chevron to the player, and fades out with no target', () => {
    const r = new TargetRing(), parent = new Group();
    for (let i = 0; i < 30; i++) r.update(5, { x: 0, z: 0, r: 0.55 }, 4, 0, 1 / 30, parent);
    expect(r.mesh.visible).toBe(true); expect(r.mesh.parent).toBe(parent);
    expect(r.mesh.rotation.y).toBeCloseTo(Math.PI / 2, 1); // the player is at +X: local +Z turned to +X
    for (let i = 0; i < 60; i++) r.update(0, null, 4, 0, 1 / 30, parent);
    expect(r.mesh.visible).toBe(false);
  });
});
