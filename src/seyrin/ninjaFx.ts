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
import { lookOf, grandLook, fireUltLook } from '../exp/kaykitFx.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import { ScreenShake, shakeOf, shakeOfLow, SHAKE, loadShakeStrength, type ShakeStrength, type ShakeAsk } from './screenShake.ts';
import { liveScreenS } from './screenFactor.ts';
import { ninjaTones, playTones, realReplaces } from './ninjaSfx.ts';
import { fxAtlas } from '../render/fxAtlas.ts';
import { fxBusy, fxLayers } from '../render/fxBusy.ts';
import { LayerRecorder } from '../render/fxLayerRecorder.ts';
import { WHITE_UV } from '../render/fxAtlasCells.ts';
import { HitStop, heroClock } from './hitStop.ts';
import { FEEL_LOW, R45, perLayer } from './fx45.ts';

const rgb = (hex: number): V3 => { const c = new Color(hex); return [c.r, c.g, c.b]; };
/** Synes palette (PROJECT_SYNES §2); #FF7A1A / #FF3355 belong to the warnings and are not here */
const PAL = { lumen: rgb(0x5cf2e6), violet: rgb(0xa78bfa), gold: rgb(0xffc857), white: rgb(0xc6faf6), teal: rgb(0x2bb3a3), blossom: rgb(0xff9ec7), orchid: rgb(0xd395e2) };
const MAX_TRIS = 640, MAX_NOTE_TRIS = 32;
/** DES-045: the layered look writes more (soft rings, two-layer strokes, sprites); still one batch, one draw call */
const MAX_TRIS_45 = 1600;

/** DES-045: the layered look from the VFX atlas, on by default; `?fx45=0` = the picture before (every older layer as it was) */
export const fx45On = (q: URLSearchParams) => q.get('fx45') !== '0';

export function withNinjaFx(view: View, sfx: Sfx, hero: SeyrinHero | null, opt: { fx45?: boolean } = {}): SeyrinHero {
  const core = new NinjaFxCore(PAL, view.q.tier === 'low');
  const fx45 = !!opt.fx45;
  core.fx45 = fx45;
  // DES-045 §7: the batch samples the tier's atlas (+0 draw calls: the same mesh, a UV per vertex); without the look, no texture at all
  const buf = new FxBuf(view.scene, fx45 ? MAX_TRIS_45 : MAX_TRIS, 5, true, fx45 ? { tex: () => fxAtlas(view.q.tier === 'low'), white: WHITE_UV } : undefined);
  buf.mesh.name = 'ninja-fx';
  /** B9 / B18: with the layered look the frame's triangles go through the layer budget first (fxLayers) */
  const rec = fx45 ? new LayerRecorder(MAX_TRIS_45) : null, proj = view.project.bind(view);
  // DES-045 §5: the Low hit-stop (the player's own picture clock) and the Low shake
  const stop = new HitStop(), impLow = new ScreenShake();
  core.held = (tt) => stop.at(tt);
  if (fx45) heroClock.at = (tt) => stop.at(tt);
  const noteBuf = new FxBuf(view.scene, MAX_NOTE_TRIS, 8, false);
  noteBuf.mesh.name = 'ninja-fx-notes';
  const F = new Facing(), tops = new WeakMap<Object3D, number>(), box = new Box3(), a = new Vector3(), b = new Vector3(), a2 = new Vector3(), b2 = new Vector3();
  const cam = { r: [1, 0, 0] as V3, u: [0, 1, 0] as V3, f: [0, 0, -1] as V3 };
  const at: { x: number; z: number; top: number; r?: number; box?: [number, number, number, number]; fx?: number; fz?: number } = { x: 0, z: 0, top: 0 };
  const shownBox = new Box3(), boxOut: [number, number, number, number] = [0, 0, 0, 0];
  let world: World | null = null, t = 0, on = true;
  view.fxOwner = 'ninja'; // DES-007 §8.4.4 / answers F8: this module owns the hit / perfect / dodge feedback and the camera impulse
  // DES-030: one screen shake for every class (replaces the 1-1.5 px impulse); strength from the pause menu, 0 on Low / reduced motion
  const imp = new ScreenShake(), steps = new Map<number, number>(), dirs = new Map<number, [number, number]>(), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const asks: (ShakeAsk | null)[] = [], shakeOut = { x: 0, y: 0 }, dA = { x: 0, y: 0, vis: false }, dB = { x: 0, y: 0, vis: false };
  let strength: ShakeStrength = loadShakeStrength();
  /** DES-045 §5: Low hit-stop + shake are on: Low, no reduced motion, the shake menu not at "off" */
  const lowFeel = () => fx45 && view.q.tier === 'low' && !reduced.matches && strength !== 'off';
  const lowAsks: (ShakeAsk | null)[] = [];
  const still = () => { imp.reset(); impLow.reset(); stop.reset(); view.impulsePx = 0; view.impulsePy = 0; };
  addEventListener('synes-shake', (e) => { strength = (e as CustomEvent<ShakeStrength>).detail; still(); });
  addEventListener('synes-pause', still);
  document.addEventListener('visibilitychange', () => { if (document.hidden) still(); });
  /** an action's direction in the screen plane (unit, y down), from where it started */
  const noteDir = (id: number, x: number, z: number, fx: number, fz: number) => {
    view.project(x, 0.9, z, dA); view.project(x + fx, 0.9, z + fz, dB);
    dirs.set(id, [dB.x - dA.x, dB.y - dA.y]); if (dirs.size > 12) dirs.delete(dirs.keys().next().value!);
  };
  const shakeCtx = { playerId: -1, bossId: null as number | null, stepOf: (id: number) => steps.get(id) };
  const pt = { x: 0, y: 0, vis: false }, pt2 = { x: 0, y: 0, vis: false };
  /** the screen factor S of DES-008, from the safe area (answers round 2, item 5): one value for the VFX and the camera impulse */
  const S = liveScreenS();
  // DES-045 §3: one effect layer inside a warning stays <= the per-layer share of .15, near a monster winding up of .30
  const capRing = perLayer(R45.dim.ring, R45.dim.layers), capWind = perLayer(R45.dim.windup, R45.dim.layers);
  const screen = {
    S: 1, reduced: false,
    pxPerM(x: number, y: number, z: number, d: V3 = cam.r) { view.project(x, y, z, pt); view.project(x + d[0], y + d[1], z + d[2], pt2); return pt.vis && pt2.vis ? Math.hypot(pt2.x - pt.x, pt2.y - pt.y) : 0; },
    busy(x: number, y: number, z: number, r: number) { view.project(x, y, z, pt); if (pt.vis) fxBusy.add(pt.x, pt.y, r); },
    rockNear(x: number, z: number, t: number) { return fxBusy.groundNear(x, z, t); },
    cap(x: number, z: number) {
      const w = world;
      if (!w) return 1;
      for (const tl of w.tele) if (w.insideTele(tl, x, z, 0.2)) return capRing;
      for (const e of w.actors) if (e.alive && e.state === 'windup' && Math.hypot(e.x - x, e.z - z) <= e.r + R45.dim.windupM) return capWind;
      return 1;
    },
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
    buf.begin(); noteBuf.begin(); fxBusy.clear();
    fxLayers.sync(view.renderer.info.render.frame, innerWidth, innerHeight); // the first batch of the frame starts the layer grid
    if (world && on) {
      core.quiet = grandLook(hero?.look?.()); core.noUlt = fireUltLook(hero?.look?.()); // DES-040 §1: the red fire ult draws it
      core.look = lookOf(hero?.look?.()); // DES-021 §4.2: the look of the body on screen (Seyrin's by default)
      const sockets = hero?.blade?.(), tb = fx45 ? stop.at(t) : t; // DES-045 §5: the swing is sampled on the player's own (held) clock
      if (sockets) {
        sockets[0].getWorldPosition(a); sockets[1].getWorldPosition(b);
        if (sockets.length === 4 && core.look.trail.two) { sockets[2].getWorldPosition(a2); sockets[3].getWorldPosition(b2); core.blade(tb, [a.x, a.y, a.z], [b.x, b.y, b.z], [a2.x, a2.y, a2.z], [b2.x, b2.y, b2.z]); }
        else core.blade(tb, [a.x, a.y, a.z], [b.x, b.y, b.z]);
      }
      F.from(view.camera);
      cam.r = [F.r.x, F.r.y, F.r.z]; cam.u = [F.u.x, F.u.y, F.u.z]; cam.f = [F.f.x, F.f.y, F.f.z];
      core.low = view.q.tier === 'low';
      const nw = world as unknown as NinjaWorld;
      screen.S = S(); screen.reduced = reduced.matches;
      notes.player = view.occluderFade(world.boss.id) < 1; // the boss is fading because it stands between the camera and the player
      const me = { id: world.player.id, fx: world.player.fx, fz: world.player.fz, counterReady: world.tick - 1 < nw.ns.counterUntil, down: !!nw.ns.down };
      if (rec) { rec.begin(); core.draw(rec, t, cam, actorAt, me, screen, notes); rec.flush(buf, proj); }
      else core.draw(buf, t, cam, actorAt, me, screen, notes);
    }
    buf.end(); noteBuf.end();
  };
  (window as unknown as Record<string, unknown>).__ninjaFx = {
    snapshot: () => ({ tris: buf.n, noteTris: noteBuf.n, S: S(), visible: buf.mesh.visible, low: core.low, blade: !!hero?.blade?.(), last: core.last, impulsePx: view.impulsePx, impulsePy: view.impulsePy, shake: strength, reduced: reduced.matches,
      fx45, n45: { ...core.n45 }, uvTris: buf.uvTris, holding: stop.holding(t), heldT: stop.at(t), t, dropped: rec?.dropped ?? 0, layersGrid: fxLayers.most(), refused: [...fxLayers.refused] }),
    /** QA: draw calls of this very frame with and without the batch */
    calls: () => {
      const r = view.renderer, was = on, n = () => { r.render(view.scene, view.camera); return r.info.render.calls; };
      on = true; const withFx = n(); on = false; const without = n(); on = was;
      return { withFx, without };
    },
    /** QA (DES-045 §5): the player's held picture time and the shake offset (CSS px) at any picture time tt, as beforeRender would draw it */
    feelAt: (tt: number) => {
      const o = { x: 0, y: 0 };
      if (fx45 && view.q.tier === 'low') impLow.offset(tt, lowFeel() ? SHAKE.strength[strength] * Math.min(1, S()) : 0, o);
      else imp.offset(tt, view.q.tier !== 'low' && !reduced.matches ? SHAKE.strength[strength] * S() : 0, o);
      return { held: stop.at(tt), x: o.x, y: o.y, lowFeel: lowFeel() };
    },
  };
  return {
    blade: () => hero?.blade?.() ?? null,
    look: () => hero?.look?.() ?? null,
    onRun(w) { world = w; core.reset(); still(); steps.clear(); dirs.clear(); hero?.onRun(w); },
    afterStep(w, events: readonly SimEvent[]) {
      hero?.afterStep(w, events);
      const tick = w.tick - 1, nw = w as unknown as NinjaWorld;
      core.tick(tick); core.player(tick, w.player.x, w.player.z, nw.ns.action?.kind === 'dodge'); core.observe(events);
      for (const e of events) {
        if (e.t === 'action-start' && e.kind === 'attack') { steps.set(e.id, e.step); if (steps.size > 8) steps.delete(steps.keys().next().value!); }
        if (e.t === 'action-start') noteDir(e.id, e.x, e.z, e.fx, e.fz);
        if (e.t === 'respawn' || e.t === 'player-down') { still(); asks.length = 0; lowAsks.length = 0; continue; }
        asks.push(shakeOf(e, shakeCtx));
        if (fx45) lowAsks.push(shakeOfLow(e, FEEL_LOW.shake));
      }
      shakeCtx.playerId = w.player.id; shakeCtx.bossId = w.actors.find((a) => a.kind === 'prismback')?.id ?? null;
      imp.tick(tick, asks, (id) => (id === undefined ? null : dirs.get(id) ?? null)); asks.length = 0;
      // DES-045 §5: Low's own light feel (not with reduced motion; the shake menu at "off" turns both the shake and the hold off)
      if (fx45) { impLow.tick(tick, lowAsks, (id) => (id === undefined ? null : dirs.get(id) ?? null)); lowAsks.length = 0; stop.observe(tick, events, lowFeel()); }
      playTones(sfx, ninjaTones(events, sfx.realCombat ? realReplaces(sfx.realIds) : undefined)); // real combat sounds replace the hit / bolt / skill tones
    },
    beforeRender(w, alpha, dt) {
      world = w; t = w.tick - 2 + alpha;
      // Medium only; Low and reduced motion get no camera impulse at all (§8.4.4)
      imp.offset(t, view.q.tier !== 'low' && !reduced.matches ? SHAKE.strength[strength] * S() : 0, shakeOut);
      // DES-045 §5: Low gets its own light shake (max px per axis: the screen factor only ever lowers it)
      if (fx45 && view.q.tier === 'low') impLow.offset(t, lowFeel() ? SHAKE.strength[strength] * Math.min(1, S()) : 0, shakeOut);
      view.impulsePx = shakeOut.x; view.impulsePy = shakeOut.y;
      hero?.beforeRender(w, alpha, dt);
    },
  };
}
