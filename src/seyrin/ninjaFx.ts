// Player VFX + sounds of `ninja-roam-1` in the scene (DES-007 §3.4). Loaded only with the ninja ruleset (main.ts imports it
// under NINJA_OK), so a normal published build carries none of it and the old rulesets draw exactly as before.
// One pre-allocated batch for the whole set = +1 draw call on Medium and Low (ceiling +5 / +3). renderOrder 5 with depth test,
// under the telegraphs (renderOrder 10, no depth test): a warning always draws over these (ADR-005).
// A second small batch (renderOrder 8, no depth test) is drawn only while a fading boss stands in front of the player or carries
// the mark: the perfect diamond, the counter stroke and that mark stay readable (DES-010 §11.2 item 2). +1 draw call then, +0 otherwise.
// The batch is filled in scene.onBeforeRender: three.js calls it after the frame's world matrices are final, so the blade
// sockets, the camera and the actors are this frame's, not the last one's.
import { Box3, Color, Vector3, type Object3D } from 'three';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import { FxBuf, Facing } from '../render/vfxskill.ts';
import type { Sfx } from '../audio.ts';
import type { SeyrinHero } from './ninjaHero.ts';
import { NinjaFxCore, type V3 } from './ninjaFxCore.ts';
import { lookOf, grandLook } from '../exp/kaykitFx.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import { CamImpulse, impulseOf } from './camImpulse.ts';
import { liveScreenS } from './screenFactor.ts';
import { ninjaTones, playTones } from './ninjaSfx.ts';

const rgb = (hex: number): V3 => { const c = new Color(hex); return [c.r, c.g, c.b]; };
/** Synes palette (PROJECT_SYNES §2); #FF7A1A / #FF3355 belong to the warnings and are not here */
const PAL = { lumen: rgb(0x5cf2e6), violet: rgb(0xa78bfa), gold: rgb(0xffc857), white: rgb(0xc6faf6), teal: rgb(0x2bb3a3), blossom: rgb(0xff9ec7), orchid: rgb(0xd395e2) };
const MAX_TRIS = 640, MAX_NOTE_TRIS = 32;

export function withNinjaFx(view: View, sfx: Sfx, hero: SeyrinHero | null): SeyrinHero {
  const core = new NinjaFxCore(PAL, view.q.tier === 'low');
  const buf = new FxBuf(view.scene, MAX_TRIS, 5, true);
  buf.mesh.name = 'ninja-fx';
  const noteBuf = new FxBuf(view.scene, MAX_NOTE_TRIS, 8, false);
  noteBuf.mesh.name = 'ninja-fx-notes';
  const F = new Facing(), tops = new WeakMap<Object3D, number>(), box = new Box3(), a = new Vector3(), b = new Vector3(), a2 = new Vector3(), b2 = new Vector3();
  const cam = { r: [1, 0, 0] as V3, u: [0, 1, 0] as V3, f: [0, 0, -1] as V3 };
  const at: { x: number; z: number; top: number; r?: number; box?: [number, number, number, number]; fx?: number; fz?: number } = { x: 0, z: 0, top: 0 };
  const shownBox = new Box3(), boxOut: [number, number, number, number] = [0, 0, 0, 0];
  let world: World | null = null, t = 0, on = true;
  view.fxOwner = 'ninja'; // DES-007 §8.4.4 / answers F8: this module owns the hit / perfect / dodge feedback and the camera impulse
  const imp = new CamImpulse(), steps = new Map<number, number>(), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pt = { x: 0, y: 0, vis: false }, pt2 = { x: 0, y: 0, vis: false };
  /** the screen factor S of DES-008, from the safe area (answers round 2, item 5): one value for the VFX and the camera impulse */
  const S = liveScreenS();
  const screen = {
    S: 1, reduced: false,
    pxPerM(x: number, y: number, z: number, d: V3 = cam.r) { view.project(x, y, z, pt); view.project(x + d[0], y + d[1], z + d[2], pt2); return pt.vis && pt2.vis ? Math.hypot(pt2.x - pt.x, pt2.y - pt.y) : 0; },
  };
  const notes = { sink: noteBuf, player: false, mark: (id: number) => view.occluderFade(id) < 1 };
  const actorAt = (id: number) => {
    const m = view.actorModel(id), root = m?.parent;
    if (!m || !root) return null;
    const actor = world?.actors.find((e) => e.id === id);
    at.r = actor?.r; at.fx = actor?.fx; at.fz = actor?.fz; at.box = undefined;
    if (view.actorBox.get(id)?.(shownBox)) { boxOut[0] = shownBox.min.x; boxOut[1] = shownBox.max.x; boxOut[2] = shownBox.min.z; boxOut[3] = shownBox.max.z; at.box = boxOut; } // the pose shown (the crab)
    const shown = view.actorTopM.get(id); // an actor drawn by another module (the crab): the top of what is shown
    if (shown !== undefined) { at.x = root.position.x; at.z = root.position.z; at.top = shown; return at; }
    let top = tops.get(m);
    if (top === undefined) { top = box.setFromObject(m).max.y - m.position.y; tops.set(m, top); } // measured once, at the pose it has then
    at.x = root.position.x; at.z = root.position.z; at.top = top + m.position.y;
    return at;
  };
  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    buf.begin(); noteBuf.begin();
    if (world && on) {
      core.quiet = grandLook(hero?.look?.());
      core.look = lookOf(hero?.look?.()); // DES-021 §4.2: the look of the body on screen (Seyrin's by default)
      const sockets = hero?.blade?.();
      if (sockets) {
        sockets[0].getWorldPosition(a); sockets[1].getWorldPosition(b);
        if (sockets.length === 4 && core.look.trail.two) { sockets[2].getWorldPosition(a2); sockets[3].getWorldPosition(b2); core.blade(t, [a.x, a.y, a.z], [b.x, b.y, b.z], [a2.x, a2.y, a2.z], [b2.x, b2.y, b2.z]); }
        else core.blade(t, [a.x, a.y, a.z], [b.x, b.y, b.z]);
      }
      F.from(view.camera);
      cam.r = [F.r.x, F.r.y, F.r.z]; cam.u = [F.u.x, F.u.y, F.u.z]; cam.f = [F.f.x, F.f.y, F.f.z];
      core.low = view.q.tier === 'low';
      const nw = world as unknown as NinjaWorld;
      screen.S = S(); screen.reduced = reduced.matches;
      notes.player = view.occluderFade(world.boss.id) < 1; // the boss is fading because it stands between the camera and the player
      core.draw(buf, t, cam, actorAt, { id: world.player.id, fx: world.player.fx, fz: world.player.fz, counterReady: world.tick - 1 < nw.ns.counterUntil, down: !!nw.ns.down }, screen, notes);
    }
    buf.end(); noteBuf.end();
  };
  (window as unknown as Record<string, unknown>).__ninjaFx = {
    snapshot: () => ({ tris: buf.n, noteTris: noteBuf.n, S: S(), visible: buf.mesh.visible, low: core.low, blade: !!hero?.blade?.(), last: core.last, impulsePx: view.impulsePx, reduced: reduced.matches }),
    /** QA: draw calls of this very frame with and without the batch */
    calls: () => {
      const r = view.renderer, was = on, n = () => { r.render(view.scene, view.camera); return r.info.render.calls; };
      on = true; const withFx = n(); on = false; const without = n(); on = was;
      return { withFx, without };
    },
  };
  return {
    blade: () => hero?.blade?.() ?? null,
    look: () => hero?.look?.() ?? null,
    onRun(w) { world = w; core.reset(); imp.reset(); steps.clear(); view.impulsePx = 0; hero?.onRun(w); },
    afterStep(w, events: readonly SimEvent[]) {
      hero?.afterStep(w, events);
      const tick = w.tick - 1, nw = w as unknown as NinjaWorld;
      core.tick(tick); core.player(tick, w.player.x, w.player.z, nw.ns.action?.kind === 'dodge'); core.observe(events);
      for (const e of events) {
        if (e.t === 'action-start' && e.kind === 'attack') { steps.set(e.id, e.step); if (steps.size > 8) steps.delete(steps.keys().next().value!); }
        if (e.t === 'respawn') imp.reset();
        imp.event(tick, impulseOf(e, w.player.id, (id) => steps.get(id)));
      }
      playTones(sfx, ninjaTones(events));
    },
    beforeRender(w, alpha, dt) {
      world = w; t = w.tick - 2 + alpha;
      // Medium only; Low and reduced motion get no camera impulse at all (§8.4.4)
      view.impulsePx = imp.offset(t, view.q.tier !== 'low' && !reduced.matches) * S();
      hero?.beforeRender(w, alpha, dt);
    },
  };
}
