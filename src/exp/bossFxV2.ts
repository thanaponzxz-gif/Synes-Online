// W2-G boss presentation prototype, `?bossfx=v2` only (src/main.ts loads this chunk lazily; without the flag it is never fetched).
// VISUAL ONLY: reads sim events and state, never writes them; no camera move, no hitbox / timing / damage change. Prismback only
// (main.ts never creates it for the crab picture). Every look decision here is "Claude's choice, needs team A ruling" (ADR-007).
//
// Draw calls (round 2, DES-023 X3 target +2): two pooled dynamic meshes (vfxskill.ts FxBuf: pre-sized buffers rewritten each frame,
// hidden when empty = 0 calls):
//   ground  additive, depth-tested, renderOrder 4  : intro ripples + dust, phase shockwave, stun window ring + pop gems, victory floor glow
//            + shards, phase-2 violet environment (far floating spires; the near crystal columns are off, see counts().near), rising motes
//   flare   additive, no depth test, renderOrder 9 : phase crystal flare, intro crown glint, stun glints + daze orbit,
//            victory light column / core glow / rising motes (+ held afterglow motes only with the sub-flag bossfxafter=1)
// Both draw BEFORE the telegraphs (renderOrder 10, depth test off) and before the player (13), so a warning or the player is
// always painted over them (ADR-005). Light accents reuse what the scene already has (crystal halos, fog): 0 calls.
// Round 2 (DES-023 section 5): BP2 no arena rim line; BP3 phase-shift pieces rise (round motes), nothing falls; BP5 no held afterglow
// by default; BP6 phase-2 violet on crystals + far spires, not fog only; BP8 every hook is also a window event 'synes-bossfx-hook'.
// Positions are pure functions of (moment clock, piece index) with a fixed hash: no per-event allocation, the same picture every run.
import { AdditiveBlending, Color, Vector3, type BufferAttribute, type Fog, type Material, type Mesh, type MeshBasicMaterial, type Object3D, type ShaderMaterial } from 'three';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import { ENEMIES, TICK } from '../../shared/data/tuning.ts';
import type { View } from '../render/view.ts';
import { FxBuf, Facing } from '../render/vfxskill.ts';
import { arenaGlowAnchors } from '../render/arena.ts';
import {
  P2ENV, HOOK_EVENT, riseMote, BFX, INTRO, PHASE, STUN, WIN, IDLE, PULSE_HZ, type Levels, clamp01, smooth, easeOut, envelope, pulse, hash, fall,
  isCool, fightLevels, introLevels, phaseLevels, victoryLevels, teleAtten, cardAt, splitName, dissolveAt, hidesPlayer, counts, p2Env, spireAt,
} from './bossFxCore.ts';
export { bossFxOn } from './bossFxCore.ts';

/** BP8: every hook below is also dispatched as a `window` CustomEvent 'synes-bossfx-hook' with detail { hook, t } (t = seconds on the moment's
 *  clock), at the same instant, so the audio lane can listen without importing this module or touching sim events. */
export { HOOK_EVENT };
/** Named sync points for the audio lane (no sound here). Each fires once per moment; `long` = the pillar stun. */
export interface BossFxHooks {
  onIntroStart?(): void; onIntroPeak?(): void; onPhaseShift?(): void; onStunStart?(long: boolean): void; onVictoryStart?(): void; onVictoryPeak?(): void;
}

type RGB = Float32Array;
type C4 = [number, number, number, number];
const lin = (hex: number): RGB => { const c = new Color(hex); return new Float32Array([c.r, c.g, c.b]); };
const C = { lumen: lin(BFX.lumen), violet: lin(BFX.violet), teal: lin(BFX.teal), white: lin(BFX.white), hi: lin(BFX.lumenHi), dust: lin(BFX.dust) };
const TAU = Math.PI * 2;
const ease = (cur: number, to: number, rate: number, dt: number) => cur + (to - cur) * Math.min(1, dt * rate);
const BOSS_SCALE = 1.05; // View.addActor render scale for Prismback

/** colour/number in the scene that the View also writes: we blend from whatever it last wrote, never accumulate */
class ColorTrack {
  base = new Color(); last = new Color(); has = false;
  apply(target: Color, to: Color, k: number) {
    if (!this.has || !target.equals(this.last)) { this.base.copy(target); this.has = true; }
    target.copy(this.base); if (k > 0) target.lerp(to, k);
    this.last.copy(target);
  }
  release(target: Color) { if (this.has && target.equals(this.last)) target.copy(this.base); this.has = false; }
}
class NumTrack {
  base = 0; last = NaN; has = false;
  apply(v: number, mul: number): number { if (!this.has || v !== this.last) { this.base = v; this.has = true; } this.last = this.base * mul; return this.last; }
  release(): number | null { const r = this.has ? this.base : null; this.has = false; return r; }
}

type EmissiveMat = Material & { emissive?: Color; emissiveIntensity?: number };

export class BossFxV2 {
  readonly hooks: BossFxHooks = {};
  /** QA: the hooks that fired, with the moment clock value */
  readonly fired: { hook: string; t: number }[] = [];
  private ground: FxBuf; private flare: FxBuf; private F = new Facing();
  /** BP5 sub-flag bossfxafter=1: keep the held afterglow after the victory card (default off) */
  private afterOn = false;
  private n = counts('medium', false); private tier = '';
  private world: World | null = null;
  // moment clocks (s since the sim event, -1 = not running)
  // intro / phase / stun run on SIM time (world.tick of the event; frozen while paused, the same in a replay and in QA stepping);
  // victory runs on render time from the event (the sim stops ticking at the kill)
  private introT = -1; private phaseT = -1; private stunT = -1; private winT = -1;
  private introK = -1; private phaseK = -1; private stunTk = -1; private qaOff = 0;
  /** render time since the sim stopped (victory): a stun pop or any moment still running then keeps moving instead of freezing */
  private afterT = 0;
  private stunLong = false; private introPeakDone = false; private winPeakDone = false;
  private fightK = 0; private p2K = 0; private stunK = 0; private teleK = 0;
  private bx = 0; private bz = 0; private wx = 0; private wz = 0;
  /** direction (rad, on the floor) from the camera through the boss at the moment's start: pieces fly to the far side, never at the lens */
  private away = 0; private v3 = new Vector3();
  // light accents
  private lv: Levels = { ...IDLE }; private skyTrack = new ColorTrack(); private fogTrack = new ColorTrack(); private hemiTrack = new NumTrack();
  private toSky = new Color(); private toFog = new Color();
  private glowMesh: Mesh | null = null;
  private arena: { x: number; z: number; r: number } | null = null;
  /** BP6: crystal anchors (world x, z, height) of the arena, and the halo colours the scene gave them (to blend toward violet and back) */
  private anchors: { x: number; z: number; h: number }[] = []; private haloAttr: BufferAttribute | null = null; private haloBase: Float32Array | null = null; private haloTint = -1; private haloP2 = 0;
  // boss body
  private model: Object3D | null = null; private shellMats: EmissiveMat[] = [];
  private bodyMats: EmissiveMat[] = []; private bodyOrig: Color[] = Array.from({ length: 64 }, () => new Color()); private bodyOrigI = new Float32Array(64);
  /** the body's own emissive before the victory glow touched it (QA flag-off render) */
  private bodyTrue: Color[] = Array.from({ length: 64 }, () => new Color());
  private glowTo = new Color(BFX.lumen);
  /** what this frame applied on top of the View's values (the QA flag-off render takes it back out) */
  private haloMul = 1; private emAdd = 0; private wr = 2; private ghostAtt = 1;
  // title card (DOM, same type and stroke as the HUD's numbers / names)
  private card: HTMLDivElement; private cardShown = -1; private cardDx = 0; private cardTop = ''; private hintEl: HTMLElement | null = null;
  // scratch (no allocation per frame)
  private p = [new Float32Array(3), new Float32Array(3), new Float32Array(3), new Float32Array(3), new Float32Array(3), new Float32Array(3)];
  private c0: C4 = [0, 0, 0, 0]; private c1: C4 = [0, 0, 0, 0]; private c2: C4 = [0, 0, 0, 0];
  private view: View;

  constructor(view: View) {
    this.view = view;
    const sc = view.scene;
    try { this.afterOn = new URLSearchParams(location.search).get('bossfxafter') === '1'; } catch { /* no location: default off */ }
    this.ground = new FxBuf(sc, 2200, 4, true); this.ground.mesh.name = 'bossfx_ground';
    this.flare = new FxBuf(sc, 2200, 9, false); this.flare.mesh.name = 'bossfx_flare';
    for (const b of [this.ground, this.flare]) (b.mesh.material as MeshBasicMaterial).blending = AdditiveBlending;
    this.card = this.makeCard();
    view.preDraw = (w, a, dt) => this.frame(w, a, dt);
    (window as unknown as { __synesBossFx?: unknown }).__synesBossFx = this;
  }

  /** QA only: let `s` seconds pass on the effect clocks at the next drawn frame (the sim is not touched) */
  advance(s: number) { s = Math.max(0, s); this.qaOff += s; if (this.winT >= 0) this.winT += s; }
  /** QA only: run `fn` (e.g. renderer.render + readPixels) with everything this module changes taken back out for that call: its
   *  meshes hidden, sky light / haze / background / crystal halos / emissive levels at the View's own values. The result is the same
   *  frame as with the flag off, so final pixels can be compared one by one. Everything is put back afterwards. */
  qaFlagOff<T>(fn: () => T): T {
    const s = this.view.scene, fog = s.fog as Fog | null, hemi = this.view.hemi, bg = s.background as Color | null;
    const meshes = [this.ground.mesh, this.flare.mesh], vis = meshes.map((m) => m.visible);
    const gm = this.glowMesh?.material as ShaderMaterial | undefined, uI = gm?.uniforms?.uI ? (gm.uniforms.uI.value as number) : 0;
    const hc = hemi.color.clone(), hi = hemi.intensity, fc = fog ? fog.color.clone() : null, bc = bg?.isColor ? bg.clone() : null;
    const tintNow = this.haloP2; this.setHaloTint(0);
    const bodyNow = this.bodyMats.map((m) => [m.emissive!.clone(), m.emissiveIntensity ?? 1] as const);
    meshes.forEach((m) => (m.visible = false));
    if (gm?.uniforms?.uI && this.haloMul > 0) gm.uniforms.uI.value = uI / this.haloMul;
    if (this.skyTrack.has) hemi.color.copy(this.skyTrack.base);
    if (this.hemiTrack.has) hemi.intensity = this.hemiTrack.base;
    if (fog && this.fogTrack.has) { fog.color.copy(this.fogTrack.base); if (bc) bg!.copy(this.fogTrack.base); }
    if (this.emAdd) for (const m of this.shellMats) m.emissiveIntensity = (m.emissiveIntensity ?? 0) - this.emAdd;
    if (this.winT >= 0) for (let i = 0; i < this.bodyMats.length; i++) { this.bodyMats[i].emissive!.copy(this.bodyTrue[i]); this.bodyMats[i].emissiveIntensity = this.bodyOrigI[i]; }
    try { return fn(); } finally {
      meshes.forEach((m, i) => (m.visible = vis[i]));
      if (gm?.uniforms?.uI) gm.uniforms.uI.value = uI;
      this.setHaloTint(tintNow);
      hemi.color.copy(hc); hemi.intensity = hi; if (fog && fc) fog.color.copy(fc); if (bc) bg!.copy(bc);
      if (this.emAdd) for (const m of this.shellMats) m.emissiveIntensity = (m.emissiveIntensity ?? 0) + this.emAdd;
      bodyNow.forEach(([c, k], i) => { this.bodyMats[i].emissive!.copy(c); this.bodyMats[i].emissiveIntensity = k; });
    }
  }
  /** QA only: the current clocks and accents */
  state() { return { introT: this.introT, phaseT: this.phaseT, stunT: this.stunT, winT: this.winT, fightK: this.fightK, p2K: this.p2K, stunK: this.stunK, teleK: this.teleK, levels: { ...this.lv }, card: this.cardShown, tris: [this.ground.n, this.ground.n, this.flare.n] }; }

  onEvents(evts: SimEvent[], world: World) {
    if (world !== this.world) this.reset(world);
    for (const e of evts) {
      switch (e.t) {
        case 'boss-start': {
          this.introK = world.tick; this.introT = 0; this.introPeakDone = false; this.bx = world.boss.x; this.bz = world.boss.z;
          // the title card takes the place of the HUD's big name banner (same words), so the name is not on screen twice
          const b = document.getElementById('banner'); if (b && b.textContent?.startsWith('⚔')) b.className = '';
          this.fire('onIntroStart', 0); this.hooks.onIntroStart?.();
          break;
        }
        case 'boss-phase': this.phaseK = world.tick; this.phaseT = 0; this.bx = world.boss.x; this.bz = world.boss.z; this.away = this.awayFrom(this.bx, this.bz); this.fire('onPhaseShift', 0); this.hooks.onPhaseShift?.(); break;
        case 'stun': if (e.id === world.boss.id) { this.stunTk = world.tick; this.stunT = 0; this.stunLong = e.long; this.fire('onStunStart', 0); this.hooks.onStunStart?.(e.long); } break;
        case 'victory': {
          this.winT = 0; this.winPeakDone = false; this.qaOff = 0; this.wr = world.boss.r;
          const r = this.view.actorNode(world.boss.id)?.parent; this.wx = r ? r.position.x : world.boss.x; this.wz = r ? r.position.z : world.boss.z;
          this.away = this.awayFrom(this.wx, this.wz);
          this.collectBody(); this.fire('onVictoryStart', 0); this.hooks.onVictoryStart?.();
          break;
        }
      }
    }
  }

  dispose() {
    this.view.preDraw = null;
    this.release();
    this.ground.dispose(); this.flare.dispose(); this.card.remove();
  }

  // ------------------------------------------------------------------ per frame (View.render, after the camera, before drawing)
  private frame(world: World, alpha: number, dt: number) {
    if (world !== this.world) this.reset(world);
    if (this.tier !== this.view.q.tier) { this.tier = this.view.q.tier; this.n = counts(this.view.q.tier, this.afterOn); }
    if (world.finished) this.afterT += dt;
    this.introT = this.simT(world, this.introK, alpha); this.phaseT = this.simT(world, this.phaseK, alpha); this.stunT = this.simT(world, this.stunTk, alpha);
    if (this.winT >= 0) this.winT += dt;
    const boss = world.boss, fight = world.bossStarted && boss.alive;
    this.fightK = ease(this.fightK, fight ? 1 : 0, 2.5, dt);
    this.p2K = ease(this.p2K, fight && world.phase === 2 ? 1 : 0, 1.5, dt);
    this.stunK = boss.alive && boss.state === 'stunned' && this.stunT >= 0 ? Math.min(1, this.stunK + dt / 0.12) : Math.max(0, this.stunK - dt / STUN.fade);
    this.teleK = ease(this.teleK, world.tele.length ? 1 : 0, 10, dt);
    if (this.introT >= INTRO.peak && !this.introPeakDone) { this.introPeakDone = true; this.fire('onIntroPeak', this.introT); this.hooks.onIntroPeak?.(); }
    if (this.winT >= WIN.peak && !this.winPeakDone) { this.winPeakDone = true; this.fire('onVictoryPeak', this.winT); this.hooks.onVictoryPeak?.(); }

    const node = this.view.actorNode(boss.id), root = node?.parent ?? null;
    if (node !== this.model) { this.model = node; this.collectShell(); }
    if (root && boss.alive) { this.bx = root.position.x; this.bz = root.position.z; }

    this.lights(world);
    this.body(world, root);
    const cam = this.view.camera; cam.updateMatrixWorld(); this.F.from(cam);
    this.ground.begin(); this.flare.begin();
    this.drawIntro(world); this.drawPhase(); this.drawP2Env(); this.drawStun(); this.drawWin();
    this.ground.end(); this.flare.end();
    this.drawCard();
  }

  /** seconds since the sim tick `k0` (-1 = not running), on the interpolated sim clock; keeps going on render time after the sim stops */
  private simT(world: World, k0: number, alpha: number) { return k0 < 0 ? -1 : (world.tick - k0 + alpha) * TICK + this.qaOff + this.afterT; }

  private reset(world: World) {
    this.world = world;
    this.introT = this.phaseT = this.stunT = this.winT = -1; this.introK = this.phaseK = this.stunTk = -1; this.qaOff = 0; this.afterT = 0; this.introPeakDone = this.winPeakDone = false;
    this.fightK = this.p2K = this.stunK = this.teleK = 0; this.model = null; this.shellMats.length = 0; this.bodyMats.length = 0;
    this.release(); this.glowMesh = null; this.haloAttr = null; this.haloBase = null; this.haloTint = -1; this.haloP2 = 0;
    const ar = world.level.walkable.find((sh) => sh.id === 'arena'); this.arena = ar && ar.type === 'circle' ? { x: ar.x, z: ar.z, r: ar.r } : null;
    this.anchors = this.arena ? arenaGlowAnchors(this.arena).filter((a) => a.h >= 3).sort((a, b) => b.h - a.h).map((a) => ({ x: a.x, z: a.z, h: a.h })) : [];
  }
  private release() {
    this.setHaloTint(0);
    const s = this.view.scene, fog = s.fog as Fog | null;
    this.skyTrack.release(this.view.hemi.color);
    if (fog) { this.fogTrack.release(fog.color); if (s.background && (s.background as Color).isColor) (s.background as Color).copy(fog.color); }
    const h = this.hemiTrack.release(); if (h !== null && this.view.hemi.intensity === this.hemiTrack.last) this.view.hemi.intensity = h;
  }
  private fire(hook: string, t: number) {
    const tt = +t.toFixed(3);
    if (this.fired.length < 64) this.fired.push({ hook, t: tt });
    try { window.dispatchEvent(new CustomEvent(HOOK_EVENT, { detail: { hook, t: tt } })); } catch { /* no window: the callbacks still ran */ }
  }

  // ------------------------------------------------------------------ light accents (no draw calls)
  private lights(world: World) {
    const L = fightLevels(this.fightK, this.p2K, this.lv);
    if (this.introT >= 0 && this.introT < INTRO.end && world.bossStarted) introLevels(this.introT, L);
    if (this.phaseT >= 0 && this.phaseT < PHASE.end) phaseLevels(this.phaseT, L);
    if (this.winT >= 0) victoryLevels(this.winT, L, this.afterOn);
    // crystal halos (atmosphere.ts): the View writes uI every frame, we scale its value
    if (!this.glowMesh || !this.glowMesh.parent) this.glowMesh = (this.view.scene.getObjectByName('arena_glow') as Mesh | undefined) ?? null;
    const gm = this.glowMesh?.material as ShaderMaterial | undefined;
    this.haloMul = L.halo * (1 + 0.06 * (pulse(this.view.time, PULSE_HZ.haloBreath) - 0.5) * this.fightK);
    if (gm?.uniforms?.uI) gm.uniforms.uI.value *= this.haloMul;
    this.setHaloTint(0.95 * Math.min(1, p2Env(this.p2K, this.phaseT) / 0.5));
    // sky light colour + strength, haze colour (blend from the View's own value; it rewrites them when the player moves)
    const hemi = this.view.hemi;
    this.skyTrack.apply(hemi.color, this.toSky.set(L.skyTo), L.sky);
    hemi.intensity = this.hemiTrack.apply(hemi.intensity, L.hemi);
    const s = this.view.scene, fog = s.fog as Fog | null;
    if (fog) {
      this.fogTrack.apply(fog.color, this.toFog.set(L.fogTo), L.fog);
      if (s.background && (s.background as Color).isColor) (s.background as Color).copy(fog.color);
    }
  }

  /** BP6: blend the crystal halos (the scene's own additive halo mesh, 0 draw calls) from their lumen / violet toward violet by k 0..1.
   *  Colours live in the mesh's aColor attribute; the originals are kept so k = 0 puts them back exactly. */
  private setHaloTint(k: number) {
    const geo = this.glowMesh?.geometry; if (!geo) { this.haloP2 = 0; return; }
    const a = geo.getAttribute('aColor') as BufferAttribute | undefined; if (!a) return;
    if (a !== this.haloAttr) { this.haloAttr = a; this.haloBase = Float32Array.from(a.array as Float32Array); this.haloTint = -1; }
    k = Math.round(clamp01(k) * 50) / 50; this.haloP2 = k;
    if (k === this.haloTint) return;
    this.haloTint = k;
    const base = this.haloBase!, arr = a.array as Float32Array, v = C.violet;
    for (let i = 0; i < base.length; i += 3) for (let j = 0; j < 3; j++) arr[i + j] = base[i + j] + (v[j] - base[i + j]) * k;
    a.needsUpdate = true;
  }

  // ------------------------------------------------------------------ the boss body (emissive pulse, victory dissolve)
  private collectShell() {
    this.shellMats.length = 0;
    // only cool emissives get the pulse: raising a warm one (a blossom crystal) would push its pixels toward the warning hues
    this.model?.getObjectByName('prismback_shell')?.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      for (const mt of ([] as Material[]).concat(m.material)) { const e = mt as EmissiveMat; if ('emissiveIntensity' in mt && (!e.emissive || isCool(e.emissive.getHex()))) this.shellMats.push(e); }
    });
  }
  private collectBody() {
    this.bodyMats.length = 0;
    this.view.actorNode(this.world?.boss.id ?? -1)?.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      for (const mt of ([] as Material[]).concat(m.material)) {
        const e = mt as EmissiveMat; if (!e.emissive || this.bodyMats.length >= this.bodyOrig.length || this.bodyMats.includes(e)) continue;
        // a warm emissive (the blossom crystal) starts from lumen, so the dissolve never brightens a warm hue
        const k = this.bodyMats.length; this.bodyTrue[k].copy(e.emissive);
        this.bodyOrig[k].copy(isCool(e.emissive.getHex()) ? e.emissive : this.glowTo); this.bodyOrigI[k] = e.emissiveIntensity ?? 1; this.bodyMats.push(e);
      }
    });
  }
  private body(world: World, root: Object3D | null) {
    const boss = world.boss;
    this.emAdd = 0;
    if (boss.alive) { // the View set the shell's level this frame (0.55 / 0.9 / stun pulse); the moments add on top
      const add = this.lv.emissive;
      if (add > 0.001) { this.emAdd = add; for (const m of this.shellMats) m.emissiveIntensity = (m.emissiveIntensity ?? 0) + add; }
      return;
    }
    if (this.winT < 0 || !root || !this.model) return;
    // the View shrinks the dead body away in its own 0.45 s (never held longer here: its draw calls end when they do with the flag
    // off); inside that time the body glows toward lumen, then the light shards in drawWin carry the dissolve on
    const d = dissolveAt(this.winT);
    for (let i = 0; i < this.bodyMats.length; i++) { const m = this.bodyMats[i]; m.emissive!.copy(this.bodyOrig[i]).lerp(this.glowTo, d.glow); m.emissiveIntensity = this.bodyOrigI[i] + 0.6 * d.glow; }
    // where the body stood between the camera and the player (same test as the View's fade), its light shards stay faint
    const cam = this.view.camera.position, pr = this.view.actorNode(world.player.id)?.parent?.position;
    const px = pr ? pr.x : world.player.x, pz = pr ? pr.z : world.player.z;
    const slope = Math.max(0.86, Math.min(1.8, (cam.z - pz) / Math.max(1, cam.y - 1)));
    this.ghostAtt = hidesPlayer(this.wx, this.wz, px, pz, this.view.camYaw, slope, boss.r, 3.6) ? 0.35 : 1;
  }

  // ------------------------------------------------------------------ moments
  private drawIntro(world: World) {
    const t = this.introT; if (t < 0 || t > INTRO.end) return;
    const att = teleAtten(this.teleK), seg = this.n.seg;
    for (let i = 0; i < INTRO.ripples.length; i++) {
      const tau = t - INTRO.ripples[i]; if (tau <= 0 || tau >= INTRO.rippleLife) continue;
      const k = tau / INTRO.rippleLife;
      this.ring(this.ground, this.bx, this.bz, 0.07, 2.2 + 5.3 * easeOut(k), 0.22 + 0.3 * k, i % 2 ? C.teal : C.lumen, 0.7 * Math.pow(1 - k, 1.4) * att, seg);
    }
    { // dust kicked out at the first heartbeat (pale cool motes, soft discs)
      const tau = t - INTRO.dustAt;
      if (tau > 0 && tau < INTRO.dustLife) {
        const k = tau / INTRO.dustLife, a = 0.5 * Math.pow(1 - k, 1.2) * att;
        for (let i = 0; i < this.n.dust; i++) {
          const ang = (i / this.n.dust) * TAU + hash(i, 1) * 0.5, v = 2.2 + 2.4 * hash(i, 2), dd = 2.0 + (v * (1 - Math.exp(-3 * tau))) / 3;
          const y = 0.15 + 0.6 * hash(i, 3) * easeOut(k * 1.5);
          this.disc(this.ground, this.bx + Math.cos(ang) * dd, y, this.bz + Math.sin(ang) * dd, (0.22 + 0.2 * hash(i, 4)) * (1 + 0.6 * k), C.dust, a);
        }
      }
    }
    // crown glint on each heartbeat (the shell top flares with the emissive pulse)
    let beat = 0; for (const b of INTRO.beats) beat = Math.max(beat, envelope(t, b - 0.12, 0.12, 0.04, 0.3));
    if (beat > 0.01 && world.boss.alive) this.star(this.flare, this.bx, this.onScreenY(this.bx, 3.4 * BOSS_SCALE, this.bz), this.bz, 1.3 * beat, 4, t * 0.8, C.white, C.lumen, 0.85 * beat);
  }
  private drawPhase() {
    const t = this.phaseT; if (t < 0 || t > PHASE.end) return;
    const att = teleAtten(this.teleK), seg = this.n.seg;
    // crystal flare on the shell
    if (t < PHASE.flare) {
      const R = 2.4 * easeOut(t / 0.2) * (1 - smooth((t - 0.2) / 0.5)), a = 1 - smooth((t - 0.25) / 0.45);
      const y = this.onScreenY(this.bx, 3.5, this.bz);
      this.disc(this.flare, this.bx, y - 0.2, this.bz, R * 0.85, C.violet, 0.45 * a);
      this.star(this.flare, this.bx, y, this.bz, R, 8, t * 0.6, C.white, C.lumen, 0.95 * a);
    }
    // shockwave: lumen ring then a teal echo. Round 2: a white / violet ring lit the base of tree trunks (dark brown, V just under 0.5) across the
    // reserved band; a lumen / teal add is G / B-heavy, so by the time R passes the edge the hue and saturation are already outside it
    for (let i = 0; i < PHASE.shock.length; i++) {
      const tau = t - PHASE.shock[i]; if (tau <= 0 || tau >= PHASE.shockLife) continue;
      const k = tau / PHASE.shockLife;
      this.ring(this.ground, this.bx, this.bz, 0.08, 2 + 10 * easeOut(k), (i ? 0.25 : 0.35) + 0.25 * k, i ? C.teal : C.lumen, (i ? 0.55 : 0.75) * Math.pow(1 - k, 1.3) * att, seg + 12);
    }
    // BP3: round energy motes rise from a ring around the boss's feet (soft glow + a faint cross, additive). Nothing falls and nothing is
    // faceted, so it cannot be read as the crystal-rain attack; each mote lives PHASE.riseLife s and is gone by ~2 s after the roar starts.
    for (let i = 0; i < this.n.rise; i++) {
      const m = riseMote(i, t); if (!m) continue;
      this.mote(this.bx + Math.cos(m.ang) * m.rad, m.y, this.bz + Math.sin(m.ang) * m.rad, 0.1 + 0.08 * hash(i, 25), i % 2 ? C.lumen : C.hi, m.a * att); // lumen / lumen-white only: a violet (blue-heavy) add lowered the hue of one dark-gold shell pixel into the band
    }
  }
  /** BP6: phase-2 environment, violet, light and localized: tall soft light columns at the arena's big crystals and a row of far spires
   *  beyond the arena wall (background). Depth-tested additive in the ground batch (anything nearer hides them), cut to 30% under a
   *  warning, breathing at 0.35 Hz. Boss / player / warnings are never under them: they only add light behind the scene's solids. */
  private drawP2Env() {
    const ar = this.arena; if (!ar) return;
    const k = p2Env(this.p2K, this.phaseT), att = teleAtten(this.teleK); if (k < 0.01) return;
    const near = Math.min(this.n.near, this.anchors.length);
    for (let i = 0; i < near; i++) {
      const an = this.anchors[i], br = 0.85 + 0.3 * (pulse(this.view.time + i * 0.9, PULSE_HZ.haloBreath) - 0.5) + 0.15;
      this.column(this.ground, an.x, an.z, an.h * P2ENV.nearFrom, an.h * 1.4, 1.3 + 0.12 * an.h, C.violet, 0.5 * k * br * att, 0);
    }
    for (let i = 0; i < this.n.spires; i++) {
      const [dx, dz, h, w] = spireAt(i, this.n.spires, ar.r), br = 0.8 + 0.4 * pulse(this.view.time + i * 1.7, PULSE_HZ.haloBreath);
      this.column(this.ground, ar.x + dx, ar.z + dz, P2ENV.spireBase, P2ENV.spireBase + h, w, C.violet, 0.5 * k * br, 0);
    }
  }
  /** floor direction from the camera through (x, z) */
  private awayFrom(x: number, z: number) { const c = this.view.camera.position; return Math.atan2(z - c.z, x - c.x); }
  /** a height at (x, z) that is on screen below the boss bar (NDC y <= 0.6): a close boss's shell top is above the frame */
  private onScreenY(x: number, y: number, z: number, min = 1.4) {
    const cam = this.view.camera;
    for (let yy = y; yy > min; yy -= 0.25) { this.v3.set(x, yy, z).project(cam); if (this.v3.y <= 0.6) return yy; }
    return min;
  }

  private drawStun() {
    if (this.stunT < 0) return;
    const t = this.stunT, k = this.stunK, s = BOSS_SCALE;
    if (t < STUN.popLife) { // gems popping off the shell at the impact
      for (let i = 0; i < this.n.pop; i++) {
        const ang = hash(i, 31) * TAU, v = 1.5 + 2 * hash(i, 32), vy = 2.5 + 2 * hash(i, 33), y = fall(2.8 * s, vy, 9.8, t, 0.12);
        const a = 1 - smooth((t / STUN.popLife - 0.6) / 0.4);
        this.gem(this.ground, this.bx + Math.cos(ang) * (0.8 + v * t), y, this.bz + Math.sin(ang) * (0.8 + v * t), 0.12 + 0.07 * hash(i, 34), t * 9 + i, C.hi, C.violet, a);
      }
    }
    if (k <= 0.01) return;
    const att = teleAtten(this.teleK);
    // the ✦ window, on the floor: a lumen ring around the stunned boss, breathing at 1.25 Hz (under the 3 flashes/s limit)
    this.ring(this.ground, this.bx, this.bz, 0.07, 2.4, 0.3, C.lumen, k * (0.3 + 0.25 * pulse(t, PULSE_HZ.stunRing)) * att, this.n.seg);
    // daze orbit: a dashed lumen track at the height the View's ✦ stars circle (4.2 x render scale), turning with them
    this.ring(this.flare, this.bx, this.bz, 4.2 * s, 1.26 * s, 0.06, C.lumen, 0.5 * k, 24, this.view.time * 4, true);
    // stagger glints on the shell crystals: each one twinkles for 0.5 s (2 per second at most), then moves to a new spot
    const n = this.n.glints + (this.stunLong ? 2 : 0);
    for (let i = 0; i < n; i++) {
      const cyc = t * PULSE_HZ.glint + hash(i, 41), c = cyc - Math.floor(cyc), seed = i * 7 + Math.floor(cyc);
      const tw = Math.sin(Math.PI * c); const a = tw * tw * k; if (a < 0.02) continue;
      const ang = hash(seed, 42) * TAU, rad = 0.5 + 0.8 * hash(seed, 43);
      this.star(this.flare, this.bx + Math.cos(ang) * rad * s, (2.3 + 1.2 * hash(seed, 44)) * s, this.bz + Math.sin(ang) * rad * s, (0.35 + 0.25 * hash(seed, 45)) * (0.6 + 0.4 * tw), 4, hash(seed, 46), C.white, i % 2 ? C.lumen : C.violet, a);
    }
  }
  private drawWin() {
    const t = this.winT; if (t < 0) return;
    const x = this.wx, z = this.wz, d = dissolveAt(t), seg = this.n.seg;
    // floor glow where the body stood: blooms, then stays as a faint calm ring
    this.ring(this.ground, x, z, 0.06, 1 + 2.2 * easeOut(t / 1.2), 0.9 + 0.4 * easeOut(t / 1.2), C.hi, 0.42 * envelope(t, 0, 0.3, 0.6, 1.2) + (this.afterOn ? 0.12 * smooth((t - 0.8) / 1.0) : 0), seg);
    // light column (localised: ~2.4 m wide at most; never a full-screen flash)
    const [c0, c1, c2, c3] = WIN.column, ca = envelope(t, c0, c1 - c0, c2 - c1, c3 - c2) * 0.5;
    if (ca > 0.01) this.column(this.flare, x, z, 0, 2 + 8 * easeOut((t - c0) / 0.45), 2.4 - 1.2 * smooth(t / 1.4), C.hi, ca * 0.85);
    // the dissolve after the View has shrunk the body away (0.45 s): light shards in the body's shape (a cloud inside the shell's
    // volume) that shrink, rise and fade by WIN.dissolve, around a soft core glow. Same two batches as the rest: no extra draw call
    const g = d.ghost * this.ghostAtt;
    if (g > 0.01) {
      this.disc(this.flare, x, 1.8 + d.lift, z, 2.4 * (0.5 + 0.5 * d.scale), C.lumen, 0.3 * g);
      const R = this.wr * 0.85 * BOSS_SCALE;
      for (let i = 0; i < this.n.ghost; i++) {
        const ang = hash(i, 81) * TAU, rr = R * Math.sqrt(hash(i, 82)) * (0.35 + 0.65 * d.scale), y = (0.5 + 2.4 * hash(i, 83)) * BOSS_SCALE * (0.5 + 0.5 * d.scale) + d.lift + 0.9 * hash(i, 84) * (1 - d.scale);
        const px = x + Math.cos(ang) * rr, pz = z + Math.sin(ang) * rr, a = g * (0.6 + 0.4 * hash(i, 85));
        this.gem(this.ground, px, y, pz, (0.16 + 0.12 * hash(i, 86)) * (0.55 + 0.45 * d.scale), hash(i, 87) * 6 + d.lift * 3, i % 2 ? C.hi : C.white, C.violet, a);
        if (i % 2 === 0) this.disc(this.flare, px, y, pz, 0.45 * (0.6 + 0.4 * d.scale), C.lumen, 0.22 * a);
      }
    }
    // crystal shards breaking away
    if (t < WIN.shardLife) for (let i = 0; i < this.n.shards; i++) {
      const tau = t - 0.15 * hash(i, 51); if (tau <= 0) continue;
      const ang = this.away + (hash(i, 52) - 0.5) * 4.4, v = 1.2 + 2.6 * hash(i, 53), vy = 1.5 + 3.5 * hash(i, 54), y = fall(1.2 + 1.8 * hash(i, 55), vy, 6, tau, 0.12);
      const a = 1 - smooth((tau / (WIN.shardLife - 0.15) - 0.55) / 0.45);
      this.gem(this.ground, x + Math.cos(ang) * (0.6 + v * tau), y, z + Math.sin(ang) * (0.6 + v * tau), 0.16 + 0.14 * hash(i, 56), tau * 6 + i, i % 2 ? C.hi : C.white, C.violet, a);
    }
    // motes rising out of the body
    for (let i = 0; i < this.n.motes; i++) {
      const tau = t - 1.0 * hash(i, 61); if (tau <= 0 || tau > 2.4) continue;
      const k = tau / 2.4, ang = hash(i, 62) * TAU + tau * 0.8, rad = 0.4 + 1.3 * hash(i, 63);
      this.mote(x + Math.cos(ang) * rad, 0.4 + 1.6 * hash(i, 64) + 2.2 * tau, z + Math.sin(ang) * rad, 0.1 + 0.08 * hash(i, 65), i % 3 ? C.lumen : C.violet, Math.sin(Math.PI * k) * 0.85);
    }
    // calm afterglow (BP5: sub-flag bossfxafter=1 only; n.after is 0 otherwise): a few slow motes keep drifting up from the spot
    const after = smooth((t - 1.6) / 1.0);
    if (after > 0.01) for (let i = 0; i < this.n.after; i++) {
      const cyc = t / 3.2 + hash(i, 71), c = cyc - Math.floor(cyc), ang = hash(i + Math.floor(cyc) * 13, 72) * TAU, rad = 0.6 + 2.4 * hash(i + Math.floor(cyc) * 13, 73);
      this.mote(x + Math.cos(ang) * rad, 0.25 + 3.4 * c, z + Math.sin(ang) * rad, 0.09 + 0.05 * hash(i, 74), i % 2 ? C.lumen : C.violet, Math.sin(Math.PI * c) * 0.55 * after);
    }
  }
  // ------------------------------------------------------------------ title card
  private makeCard(): HTMLDivElement {
    if (!document.getElementById('bfx-style')) {
      const st = document.createElement('style'); st.id = 'bfx-style';
      st.textContent = `
#bfx-card { position: absolute; left: calc(16px + var(--sl, 0px)); top: 31%; pointer-events: none; opacity: 0; display: none; max-width: min(40vw, 420px); }
#bfx-card .t { font-weight: 700; font-size: clamp(12px, 2.4vmin, 18px); color: var(--violet, #a78bfa); -webkit-text-stroke: 3px rgba(18, 12, 40, 0.92); paint-order: stroke fill; text-shadow: 0 1px 2px #000; }
#bfx-card .n { font-weight: 800; font-size: clamp(24px, 6vmin, 44px); line-height: 1.12; color: #fff; -webkit-text-stroke: 4px rgba(18, 12, 40, 0.92); paint-order: stroke fill; text-shadow: 0 0 14px rgba(92, 242, 230, 0.55), 0 2px 4px #000; }
#bfx-card .l { height: 2px; margin-top: 5px; background: linear-gradient(90deg, var(--lumen, #5cf2e6), rgba(167, 139, 250, 0.85) 55%, rgba(167, 139, 250, 0)); }`;
      document.head.appendChild(st);
    }
    const el = document.createElement('div'); el.id = 'bfx-card'; el.setAttribute('aria-hidden', 'true');
    const [name, title] = splitName(ENEMIES.prismback.nameTh);
    const t = document.createElement('div'); t.className = 't'; t.textContent = title ? `✦ ${title}` : '';
    const n = document.createElement('div'); n.className = 'n'; n.textContent = name;
    const l = document.createElement('div'); l.className = 'l';
    el.append(t, n, l);
    (document.getElementById('hud') ?? document.body).appendChild(el);
    return el;
  }
  private drawCard() {
    const t = this.introT, c = t >= 0 && t < INTRO.end && this.world?.bossStarted ? cardAt(t) : { opacity: 0, dx: 0 };
    const op = Math.round(c.opacity * 100) / 100, dx = Math.round(c.dx);
    // BP1: the card stays at top 31 % (DES-023 prototype placement) unless the HUD's own hint box (left column, under the HP bar) would
    // reach it on a small screen; then the card steps down to just under the hint, so it never covers a HUD element.
    let top = '';
    if (op > 0) {
      const h = this.hintEl ?? (this.hintEl = document.getElementById('hint'));
      if (h && h.classList.contains('show')) { const b = h.getBoundingClientRect().bottom + 6, base = window.innerHeight * 0.31; if (b > base) top = Math.ceil(b) + 'px'; }
    }
    if (top !== this.cardTop) { this.cardTop = top; this.card.style.top = top; }
    if (op === this.cardShown && dx === this.cardDx) return;
    this.cardShown = op; this.cardDx = dx;
    this.card.style.display = op > 0 ? 'block' : 'none';
    this.card.style.opacity = String(op);
    this.card.style.transform = `translateX(${dx}px)`;
  }

  // ------------------------------------------------------------------ emitters (write into the pooled buffers, no allocation)
  private col(out: C4, c: RGB, a: number): C4 { out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; out[3] = a; return out; }
  /** soft flat ring (band of half-width w around radius r) at height y; dashed = every other segment at 25%; arc a0..a1 (rad) */
  private ring(b: FxBuf, x: number, z: number, y: number, r: number, w: number, c: RGB, a: number, seg: number, spin = 0, dashed = false, a0 = 0, a1 = TAU) {
    if (a < 0.01 || r <= 0) return;
    const [i0, m0, o0, i1, m1, o1] = this.p, span = a1 - a0, ri = Math.max(0, r - w), ro = r + w;
    const ce = this.col(this.c0, c, 0);
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + spin + (span * i) / seg, t1 = a0 + spin + (span * (i + 1)) / seg, al = dashed && i % 2 ? a * 0.25 : a;
      const cm = this.col(this.c1, c, al);
      const c0s = Math.cos(t0), s0 = Math.sin(t0), c1s = Math.cos(t1), s1 = Math.sin(t1);
      i0[0] = x + c0s * ri; i0[1] = y; i0[2] = z + s0 * ri; m0[0] = x + c0s * r; m0[1] = y; m0[2] = z + s0 * r; o0[0] = x + c0s * ro; o0[1] = y; o0[2] = z + s0 * ro;
      i1[0] = x + c1s * ri; i1[1] = y; i1[2] = z + s1 * ri; m1[0] = x + c1s * r; m1[1] = y; m1[2] = z + s1 * r; o1[0] = x + c1s * ro; o1[1] = y; o1[2] = z + s1 * ro;
      b.quad(i0, i1, m1, m0, ce, ce, cm, cm);
      b.quad(m0, m1, o1, o0, cm, cm, ce, ce);
    }
  }
  private pt(out: Float32Array, x: number, y: number, z: number, sx: number, sy: number) {
    const F = this.F; out[0] = x + F.r.x * sx + F.u.x * sy; out[1] = y + F.r.y * sx + F.u.y * sy; out[2] = z + F.r.z * sx + F.u.z * sy; return out;
  }
  /** camera-facing soft disc (octagon fan, alpha a at the centre -> 0 at R) */
  private disc(b: FxBuf, x: number, y: number, z: number, R: number, c: RGB, a: number) {
    if (R <= 0.005 || a <= 0.01) return;
    const [cc, p0, p1] = this.p; cc[0] = x; cc[1] = y; cc[2] = z;
    const ci = this.col(this.c0, c, a), ce = this.col(this.c1, c, 0);
    for (let i = 0; i < 8; i++) {
      const t0 = (i / 8) * TAU, t1 = ((i + 1) / 8) * TAU;
      this.pt(p0, x, y, z, Math.cos(t0) * R, Math.sin(t0) * R); this.pt(p1, x, y, z, Math.cos(t1) * R, Math.sin(t1) * R);
      b.tri(cc, p0, p1, ci, ce, ce);
    }
  }
  /** camera-facing n-ray star: thin diamonds (bright centre -> clear tips) + a small hexagonal core */
  private star(b: FxBuf, x: number, y: number, z: number, R: number, rays: number, spin: number, core: RGB, tip: RGB, a: number) {
    if (R <= 0.005 || a <= 0.01) return;
    const [cc, l, e, r, p0, p1] = this.p; cc[0] = x; cc[1] = y; cc[2] = z;
    const ck = this.col(this.c0, core, a), tk = this.col(this.c1, tip, a), t0 = this.col(this.c2, tip, 0), w = R * 0.11;
    for (let i = 0; i < rays; i++) {
      const ang = spin + (i / rays) * TAU, len = R * (rays > 4 && i % 2 ? 0.6 : 1), dx = Math.cos(ang), dy = Math.sin(ang);
      this.pt(e, x, y, z, dx * len, dy * len); this.pt(l, x, y, z, -dy * w, dx * w); this.pt(r, x, y, z, dy * w, -dx * w);
      b.tri(l, e, r, tk, t0, tk); b.tri(l, r, cc, tk, tk, ck);
    }
    const cr = R * 0.22, ce = this.col(this.c2, core, 0);
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * TAU, a1 = ((i + 1) / 6) * TAU;
      this.pt(p0, x, y, z, Math.cos(a0) * cr, Math.sin(a0) * cr); this.pt(p1, x, y, z, Math.cos(a1) * cr, Math.sin(a1) * cr);
      b.tri(cc, p0, p1, ck, ce, ce);
    }
  }
  /** a small glowing mote: soft disc + a faint 4-ray cross */
  private mote(x: number, y: number, z: number, R: number, c: RGB, a: number) {
    if (a <= 0.01) return;
    // depth-tested (ground batch): a mote behind a tree trunk or the boss is hidden by it instead of lighting it (round 2: motes drawn over
    // dark-brown trunks lifted three trunk pixels into the reserved band at Low)
    this.disc(this.ground, x, y, z, R * 2.2, c, a * 0.45);
    this.star(this.ground, x, y, z, R * 2.6, 4, 0.785, C.white, c, a * 0.8);
  }
  /** faceted gem facing the camera (light / mid / dark facets read as cut crystal without lighting) */
  private gem(b: FxBuf, x: number, y: number, z: number, s: number, spin: number, light: RGB, dark: RGB, a: number) {
    if (s <= 0.004 || a <= 0.01) return;
    const cs = Math.cos(spin), sn = Math.sin(spin), h = s * 1.6, [top, bot, l, r, m] = this.p;
    this.pt(top, x, y, z, -h * sn, h * cs); this.pt(bot, x, y, z, h * sn, -h * cs);
    this.pt(l, x, y, z, -s * cs, -s * sn); this.pt(r, x, y, z, s * cs, s * sn);
    const mx = s * 0.15, my = h * 0.1; this.pt(m, x, y, z, mx * cs - my * sn, mx * sn + my * cs);
    const L = this.c0, M = this.c1, D = this.c2;
    b.tri(top, l, m, this.shade(L, light, dark, 0, a), this.shade(M, light, dark, 0, a), this.shade(D, light, dark, 0.3, a));
    b.tri(top, m, r, this.shade(L, light, dark, 0.45, a), this.shade(M, light, dark, 0.3, a), this.shade(D, light, dark, 0.6, a));
    b.tri(l, bot, m, this.shade(L, light, dark, 0.35, a), this.shade(M, light, dark, 0.7, a), this.shade(D, light, dark, 0.3, a));
    b.tri(m, bot, r, this.shade(L, light, dark, 0.6, a), this.shade(M, light, dark, 1, a), this.shade(D, light, dark, 1, a));
  }
  private shade(o: C4, light: RGB, dark: RGB, k: number, a: number): C4 { o[0] = light[0] + (dark[0] - light[0]) * k; o[1] = light[1] + (dark[1] - light[1]) * k; o[2] = light[2] + (dark[2] - light[2]) * k; o[3] = a; return o; }
  /** vertical light column turned toward the camera about the up axis; bright core, clear edges and top */
  private column(b: FxBuf, x: number, z: number, y0: number, y1: number, w: number, c: RGB, a: number, a0 = 0.8) {
    const F = this.F; let rx = F.r.x, rz = F.r.z; const l = Math.hypot(rx, rz) || 1; rx = (rx / l) * w * 0.5; rz = (rz / l) * w * 0.5;
    const ym = y0 + (y1 - y0) * 0.35, [L0, C0, R0, L1, C1, R1] = this.p;
    const ce = this.col(this.c0, c, 0), cb = this.col(this.c1, c, a * a0), cm = this.col(this.c2, c, a);
    const at = (o: Float32Array, k: number, y: number) => { o[0] = x + rx * k; o[1] = y; o[2] = z + rz * k; };
    at(L0, -1, y0); at(C0, 0, y0); at(R0, 1, y0); at(L1, -1, ym); at(C1, 0, ym); at(R1, 1, ym);
    b.quad(L0, C0, C1, L1, ce, cb, cm, ce); b.quad(C0, R0, R1, C1, cb, ce, ce, cm);
    at(L0, -1, y1); at(C0, 0, y1); at(R0, 1, y1);
    b.quad(L1, C1, C0, L0, ce, cm, ce, ce); b.quad(C1, R1, R0, C0, cm, ce, ce, ce);
  }
}
