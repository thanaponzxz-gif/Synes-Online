// Hymar's effects in the scene (DES-023 §3.4), stage 2 frost ruleset only (main.ts adds this wrapper for `ninja-stage2-2`;
// `?hyfx=0` = without). Render only: reads the sim after each step, never writes it. Two batches, both under the warnings
// (renderOrder 5 < 10): one ice-shard InstancedMesh (+1 draw call while anything shows) and one ground FxBuf for rings and frost
// streaks (+1 while anything shows; none on Low). The picture of each effect is in hymarFxCore.ts (pure, tested).
import { Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshLambertMaterial, OctahedronGeometry, Quaternion, Vector3 } from 'three';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import type { FrostWorld } from '../../shared/sim/frostWorld.ts';
import { HYMAR } from '../../shared/data/tuning.ts';
import { DIRS16 } from '../../shared/sim/math.ts';
import type { View } from '../render/view.ts';
import { FxBuf } from '../render/vfxskill.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { HymarFxCore, HYMAR_FX, type HyEvent, type HySnap, type V3 } from './hymarFxCore.ts';

export function hymarSnap(w: World): HySnap {
  const b = w.boss, hy = (w as unknown as Partial<FrostWorld>).hy, P = HYMAR.prison, pr = hy?.prison;
  return {
    tick: w.tick, started: w.bossStarted, alive: b.alive, down: w.ps.down, phase: w.phase,
    boss: { x: b.x, z: b.z, r: b.r, state: b.state, atk: b.atk, st: b.st },
    teles: w.tele.filter((t) => t.owner === b.id).map((t) => ({ id: t.id, atk: t.atk.id, shape: t.shape, x: t.x, z: t.z, dx: t.dx, dz: t.dz, r: t.r, ri: t.ri, t: t.t, total: t.total, safe: t.safe, exits: t.exits })),
    pillars: w.level.pillars.map((p, i) => ({ x: p.x, z: p.z, alive: w.pillars[i]?.alive ?? true })),
    // S6 (DES-023): the prison's walls and the chunks of the burst one, as the sim has them (render only)
    prison: pr ? { x: pr.x, z: pr.z, R: P.R, wallT: P.wallT, exitCos: P.exitCos, exits: pr.exits.map((k) => [DIRS16[k][0], DIRS16[k][1]] as [number, number]), at: pr.at } : null,
    shards: (hy?.shards ?? []).map((c) => ({ x: c.x, z: c.z, r: c.r, from: c.until - P.shardTicks, until: c.until })),
  };
}

export function withHymarFx(view: View, inner: SeyrinHero | null): SeyrinHero {
  const core = new HymarFxCore(view.q.tier === 'low');
  const lines = new FxBuf(view.scene, HYMAR_FX.lineTris, HYMAR_FX.order, true); lines.mesh.name = 'hymar-fx-lines';
  const geo = new OctahedronGeometry(0.5, 0), mat = new MeshLambertMaterial({ flatShading: true, emissive: 0x16324a, emissiveIntensity: 0.6 });
  const shards = new InstancedMesh(geo, mat, HYMAR_FX.cap.medium);
  shards.name = 'hymar-fx-shards'; shards.instanceMatrix.setUsage(DynamicDrawUsage); shards.frustumCulled = false; shards.renderOrder = HYMAR_FX.order;
  shards.count = 0; shards.visible = false; shards.setColorAt(0, new Color(1, 1, 1)); view.scene.add(shards);
  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), C = new Color();
  let n = 0, rt = 0, live = false;
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, tilt: number, c: V3) => {
    if (n >= HYMAR_FX.cap.medium) return;
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(tilt, yaw, 0, 'YXZ')), S.set(sx, sy, sz)); shards.setMatrixAt(n, M); shards.setColorAt(n, C.setRGB(c[0], c[1], c[2])); n++;
  };
  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    lines.begin(); n = 0;
    if (live) { core.low = view.q.tier === 'low'; core.draw(rt, core.low ? null : lines, put); }
    lines.end();
    shards.count = n; shards.visible = n > 0;
    if (n) { shards.instanceMatrix.needsUpdate = true; if (shards.instanceColor) shards.instanceColor.needsUpdate = true; }
  };
  addEventListener('pagehide', (e) => { if (e.persisted) return; lines.dispose(); shards.removeFromParent(); geo.dispose(); mat.dispose(); });
  const api: SeyrinHero = {
    blade: () => inner?.blade?.() ?? null,
    look: () => inner?.look?.() ?? null,
    onRun(w) { inner?.onRun(w); core.reset(); core.observe(hymarSnap(w), []); live = true; },
    afterStep(w, events: readonly SimEvent[]) { inner?.afterStep(w, events); core.observe(hymarSnap(w), events as HyEvent[]); },
    beforeRender(w, alpha, dt) { inner?.beforeRender(w, alpha, dt); rt = w.tick - 1 + alpha; },
  };
  (window as unknown as Record<string, unknown>).__hymarFx = { last: () => ({ ...core.last }) };
  return api;
}
