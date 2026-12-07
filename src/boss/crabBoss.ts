// The crab picture of the boss in `ninja-roam-1` (DES-010), dev server on this machine only: main.ts loads this module under
// import.meta.env.DEV and bossPictureFor() only, so a published build and every other ruleset keep Prismback untouched.
// Presentation only: the sim's boss is still kind `prismback` with its own numbers, hitbox and warnings; nothing goes back.
// The C1 pair (REVIEW) comes from the dev server's private inbox route; it is not in the bundle and not in dist/.
// A file that is missing or refused leaves the old boss on screen; the name row then says "สำรอง" and the pause menu says why.
import { stageRuleset } from '../../shared/sim/ruleset.ts';
import { Box3, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshLambertMaterial, OctahedronGeometry, Quaternion, Vector3, type Mesh, type Object3D, type SkinnedMesh } from 'three';
import type { World, SimEvent } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import { FxBuf } from '../render/vfxskill.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { BossClock } from './bossClock.ts';
import { CrabFxCore, type V3 } from './crabFxCore.ts';
import { loadBoss, BossRejected, type BossAsset, type BossInstance, type BossPose } from './loader.ts';
import { jointBoxes, shownBounds, type JointBox } from './skinBounds.ts';
import { liveScreenS } from '../seyrin/screenFactor.ts';
import { reviewHud } from '../seyrin/reviewLabel.ts';
import { snapBoss } from './snap.ts';

declare const __SEYRIN_PUBLIC__: boolean;
/** the dev server's private inbox, or the pair shipped next to the public Seyrin test page (SYNES_SEYRIN_PUBLIC=1) */
const FILES = __SEYRIN_PUBLIC__ ? './seyrin-boss/' : '/__seyrin/';
/** the boss's actor root is drawn at 1.05 (view.ts); the crab is authored at world scale (DES-010 §3.1: top 2.84 m) */
const ROOT_SCALE = 1.05;
/** DES-010 §4.2: the three ✦ circle 0.18 m above the crystal's top, radius 0.55 m */
const STARS = { aboveM: 0.18, radiusM: 0.55 };
/** DES-010 §10.4 G11: the proxy that decides when the crab hides the player (picture only; the sim's body stays r 1.90),
 *  and the height the damage numbers treat as the top of the boss */
const PROXY = { radiusM: 2.10, heightM: 3.60 };
/** the opacity the view fades an occluder to (its own rule, DES-010 §4.4) */
const OCCL_MIN = 0.28;
/** G8: the dead crab stays solid until 0.35 s of the view's own 0.45 s, then fades to nothing */
const DEATH_FADE = { from: 0.35, to: 0.45 };
const MAX_LINE_TRIS = 320, MAX_INST = 32;
const rgb = (hex: number): V3 => { const c = new Color(hex); return [c.r, c.g, c.b]; };
/** DES-010 §4.2 palette; #FF7A1A / #FF3355 belong to the warnings and are not here */
const PAL = { lumen: rgb(0x5cf2e6), violet: rgb(0xa78bfa), stone: rgb(0x526a70), dust: rgb(0x9aa79d) };
/** DES-023: the stand-in Hymar = the crab multiplied toward ice blue (team B placeholder) */
const ICE_TINT = new Color(0.62, 0.88, 1.25);


/** wraps the ninja hero hooks (or none) with the crab boss; returns the same hooks when the crab cannot be shown */
export async function withCrabBoss(view: View, inner: SeyrinHero | null): Promise<SeyrinHero | null> {
  const hud = reviewHud(), say = (text: string, fallback = false) => hud.boss(text, fallback); // §11.4: a line of the pause menu, not a label over the boss HP
  let asset: BossAsset;
  try {
    // start-flow 1c: the public build's file is fixed per deploy, so the browser cache may keep it (no-store re-downloaded 1.45 MB on every open); the dev
    // server's inbox file changes while working, so it stays no-store there
    const cache: RequestCache = __SEYRIN_PUBLIC__ ? 'default' : 'no-store';
    const [glb, manifest] = await Promise.all([fetch(FILES + 'boss.glb', { cache }), fetch(FILES + 'boss.manifest.json', { cache })]);
    if (!glb.ok || !manifest.ok) { say('บอส: ปริซึมแบ็กเดิม (สำรอง) · ไม่พบไฟล์ปู C1 ใน inbox', true); return inner; }
    asset = await loadBoss(await glb.arrayBuffer(), await manifest.text(), 'combat');
  } catch (err) {
    console.warn(err);
    const why = err instanceof BossRejected ? 'ไฟล์ปูไม่ผ่านการตรวจ: ' + err.report.items.filter((i) => i.level === 'block' && !i.ok).map((i) => i.id).join(', ') : 'โหลดไฟล์ปูไม่ได้';
    say(`บอส: ปริซึมแบ็กเดิม (สำรอง) · ${why}`, true);
    (window as unknown as Record<string, unknown>).__crabBoss = { snapshot: () => ({ loaded: false, why }) };
    return inner;
  }
  const S = asset.report.stats, failedChecks = asset.report.items.filter((i) => i.level === 'check' && !i.ok).map((i) => i.id);
  say(`บอส: ปูหิน C1 (${S.clips.length} คลิป · ${S.tris} tris · ไฟล์ ${S.sha256.slice(0, 8)}) · REVIEW ยังไม่อนุมัติ${failedChecks.length ? ' · ข้อที่ไม่ผ่าน: ' + failedChecks.join(', ') : ''}`);

  const clock = new BossClock(), fx = new CrabFxCore(PAL, view.q.tier === 'low');
  const lines = new FxBuf(view.scene, MAX_LINE_TRIS, 5, true); lines.mesh.name = 'crab-fx-lines';
  const shardGeo = new OctahedronGeometry(0.5, 0), shardMat = new MeshLambertMaterial({ flatShading: true, fog: false });
  const shards = new InstancedMesh(shardGeo, shardMat, MAX_INST);
  shards.name = 'crab-fx-shards'; shards.instanceMatrix.setUsage(DynamicDrawUsage); shards.frustumCulled = false; shards.castShadow = false; shards.renderOrder = 5;
  shards.count = 0; shards.visible = false; shards.setColorAt(0, new Color(1, 1, 1)); view.scene.add(shards);
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), Sc = new Vector3(), UP = new Vector3(0, 1, 0), C = new Color(), W = new Vector3();
  let nInst = 0;
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, color: V3) => {
    if (nInst >= MAX_INST) return;
    M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, yaw), Sc.set(sx, sy, sz)); shards.setMatrixAt(nInst, M);
    shards.setColorAt(nInst, C.setRGB(color[0], color[1], color[2])); nInst++;
  };

  let boss: BossInstance | null = null, holder: Group | null = null, bossId = -1, started = false, t = 0, world: World | null = null, fxOn = true;
  let poses: BossPose[] = [], opacity = 1, occl = 1, extraDraws = 0, qaHold: BossPose[] | null = null, bones: Object3D[] = [], standInHide = false;
  let skins: { mesh: SkinnedMesh; boxes: JointBox[] }[] = [], rigid: Mesh[] = [];
  const tmpBox = new Box3(), rectOut = { l: 0, t: 0, r: 0, b: 0 }, screenS = liveScreenS();
  const prj = { x: 0, y: 0, vis: false }, prj2 = { x: 0, y: 0, vis: false };
  /** CSS px that one metre along (dx, dz) covers on screen at a ground point, with this frame's camera (G13) */
  const pxPerM = (x: number, y: number, z: number, dx: number, dz: number) => {
    view.project(x - dx * 0.5, y, z - dz * 0.5, prj); view.project(x + dx * 0.5, y, z + dz * 0.5, prj2);
    return prj.vis && prj2.vis ? Math.hypot(prj2.x - prj.x, prj2.y - prj.y) : 0;
  };
  const cpu: number[] = []; // ms per frame spent in the boss controller + mixer (DES-010 §5.3 item 7)
  const free = () => { boss?.dispose(); boss = null; holder?.removeFromParent(); holder = null; bones = []; if (bossId >= 0) { view.starsAt.delete(bossId); view.actorBox.delete(bossId); view.actorTopM.delete(bossId); } };
  addEventListener('pagehide', (e) => { if (e.persisted) return; free(); asset.dispose(); lines.dispose(); shards.removeFromParent(); shardGeo.dispose(); shardMat.dispose(); });

  const before = view.scene.onBeforeRender;
  view.scene.onBeforeRender = (...args) => {
    before.apply(view.scene, args);
    const t0 = performance.now();
    lines.begin(); nInst = 0;
    if (world && boss && holder?.parent && fxOn) {
      fx.low = view.q.tier === 'low';
      const sock = boss.sockets.socket_fx_shell;
      const shell: V3 | null = sock ? (sock.getWorldPosition(W), [W.x, W.y, W.z]) : null;
      fx.draw(t, clock, fx.low ? null : lines, put, shell, pxPerM);
    }
    lines.end();
    shards.count = nInst; shards.visible = nInst > 0;
    if (nInst) { shards.instanceMatrix.needsUpdate = true; if (shards.instanceColor) shards.instanceColor.needsUpdate = true; }
    if (cpu.length) cpu[cpu.length - 1] += performance.now() - t0;
  };

  const api: SeyrinHero = {
    blade: () => inner?.blade?.() ?? null,
    look: () => inner?.look?.() ?? null,
    onRun(w) {
      inner?.onRun(w);
      free();
      world = w; bossId = w.boss.id; started = w.bossStarted;
      const sr = stageRuleset(w.ruleset), frost = sr === 'ninja-stage2-2' || sr === 'ninja-stage2-3'; // (ninja-stage2-3: the same lake with DES-043 pack leaders)
      fxOn = !frost; // DES-023: Hymar has its own ice effects (hymarFx.ts); the crab is only its stand-in body
      boss = asset.createInstance();
      // DES-023 stage 2 (ninja-stage2-2): the crab is the stand-in for Hymar until the owner's model exists: the same crab turned
      // icy blue (the instance owns its material copies, so the stage 1 crab is untouched)
      if (frost) boss.root.traverse((o) => { const m = (o as Mesh).material as { color?: Color } | undefined; if ((o as Mesh).isMesh && m?.color) m.color.multiply(ICE_TINT); });
      holder = new Group(); holder.name = 'crab-boss'; holder.add(boss.root); holder.scale.setScalar(1 / ROOT_SCALE);
      view.starsAt.set(bossId, [(S.maxYM + STARS.aboveM) / ROOT_SCALE, STARS.radiusM / ROOT_SCALE]);
      view.setOccluder(bossId, PROXY.radiusM, PROXY.heightM);
      view.actorTopM.set(bossId, S.maxYM);
      // §11.2 item 3: three separate things. The proxy that decides hiding stays r 2.10 / h 3.60; the numbers' anchor stays y 3.60;
      // the screen rect covers the skinned surface really shown: per-joint boxes ride the bones (no skinning on the CPU), any rigid
      // mesh adds its own world bounds, and the view adds 2 S px per side after projecting. (The bones + sockets list is QA only.)
      bones = []; skins = []; rigid = [];
      boss.root.traverse((o) => {
        if ((o as { isBone?: boolean }).isBone || o.name.startsWith('socket_')) bones.push(o);
        const m = o as SkinnedMesh;
        if (m.isSkinnedMesh) { if (m.name !== 'boss-depth') skins.push({ mesh: m, boxes: jointBoxes(m) }); }
        else if ((o as Mesh).isMesh) { const g = (o as Mesh).geometry; if (!g.boundingBox) g.computeBoundingBox(); rigid.push(o as Mesh); }
      });
      view.actorBox.set(bossId, (out: Box3) => {
        if (!holder?.parent || !skins.length) return false;
        out.makeEmpty();
        for (const s of skins) shownBounds(s.mesh, s.boxes, out, true);
        for (const m of rigid) out.union(tmpBox.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
        return !out.isEmpty();
      });
      clock.reset(); fx.reset();
      clock.observe(snapBoss(w));
    },
    afterStep(w, events: readonly SimEvent[]) {
      inner?.afterStep(w, events);
      // the fight was reset (the player came back at the spring): nothing that was pending may land afterwards
      const reset = started && !w.bossStarted && w.boss.alive;
      started = w.bossStarted;
      if (reset) fx.reset();
      clock.observe(snapBoss(w), reset);
      for (const e of events) if (e.t === 'pillar-break') { const p = w.level.pillars[e.i]; if (p) fx.pillarBreak(w.tick - 1, p.x, p.z); }
    },
    beforeRender(w, alpha, dt) {
      inner?.beforeRender(w, alpha, dt);
      if (!boss || !holder) api.onRun(w);
      if (!boss || !holder) return;
      const t0 = performance.now();
      world = w; t = w.tick - 2 + alpha;
      const model = view.actorNode(bossId), root = model?.parent;
      if (model && root) {
        if (holder.parent !== root) root.add(holder); // a rebuilt level (new round, quality change, restored context)
        model.visible = false;                         // the old boss is not drawn under the crab
        holder.rotation.y = model.rotation.y;          // the view's own smoothed facing
        poses = qaHold ?? clock.sample(t);
        boss.apply(poses);
        occl = view.occluderFade(bossId);              // 28% while it hides the player (the view's own rule)
        const dead = view.actorDeathT(bossId);         // G8: solid to 0.35 s of the view's own clock, then to 0 at 0.45 s
        opacity = occl * (dead <= DEATH_FADE.from ? 1 : Math.max(0, 1 - (dead - DEATH_FADE.from) / (DEATH_FADE.to - DEATH_FADE.from)));
        // G12: only the nearest surface is coloured while see-through (+1 depth-only draw). The depth it leaves would hide a
        // see-through player drawn later (the Wayfarer placeholder), so it is used only when the player is an opaque model
        const pm = view.playerModel(w), opaqueHero = !!pm && pm.visible === false;
        // §11.2 item 2, the see-through stand-in player (Wayfarer): the depth pass would hide it, and without the pass several layers of
        // the crab show at once. So only the crab's mesh goes all the way to 0 while its proxy hides the player, and comes back by the
        // same fade; warnings, ✦, effects and the sim are untouched. Not the path of the real hero file.
        standInHide = !opaqueHero && occl < 1;
        if (standInHide) opacity *= Math.max(0, (occl - OCCL_MIN) / (1 - OCCL_MIN)) / occl;
        extraDraws = boss.setOpacity(opacity, opaqueHero);
        view.actorBoxPadPx = 2 * screenS();
      }
      cpu.push(performance.now() - t0); if (cpu.length > 1200) cpu.shift();
    },
  };
  (window as unknown as Record<string, unknown>).__crabBoss = {
    snapshot: () => ({
      loaded: true, accepted: asset.report.accepted, failedChecks, stats: S, live: asset.liveInstances, attached: !!holder?.parent, visible: !!holder?.parent?.visible,
      tick: t, state: clock.stateAt(t), poses, opacity, occl, extraDraws, standInHide, rect: view.actorRect(bossId, rectOut) === 0 ? { ...rectOut } : null, sweepWidth: fx.lastSweepWidth, fx: fx.last, low: fx.low, lineTris: lines.n, instances: nInst,
      stars: view.starsAt.get(bossId) ?? null, tracks: [...clock.teleTracks()].map((k) => ({ id: k.id, atk: k.atk, impact: k.impact, impactTick: k.impactTick, x: k.x, z: k.z })),
      geometries: view.renderer.info.memory.geometries, textures: view.renderer.info.memory.textures,
    }),
    /** QA: draw calls of this very frame with and without the crab's effect batches */
    calls: () => {
      const r = view.renderer, was = fxOn, n = () => { r.render(view.scene, view.camera); return r.info.render.calls; };
      fxOn = true; const withFx = n(); fxOn = false; const without = n(); fxOn = was;
      return { withFx, without };
    },
    /** QA: ms per frame of the boss controller + mixer + effect fill over the last frames */
    cpu: () => { const s = cpu.slice(0, -1).sort((a, b) => a - b); return { frames: s.length, p50: s[Math.floor(s.length * 0.5)] ?? 0, p95: s[Math.floor(s.length * 0.95)] ?? 0, max: s[s.length - 1] ?? 0 }; },
    cpuReset: () => { cpu.length = 0; },
    /** QA: show one clip at one clip tick instead of what the clock says (null = back to the clock) */
    hold: (clip: string | null, tick = 0) => { qaHold = clip ? [{ clip, time: tick / 30, weight: 1 }] : null; },
    /** QA: where the pose on screen is, in CSS px: the two claw sockets, and the box of every bone */
    measure: () => {
      if (!boss || !holder?.parent) return null;
      const at = (o: Object3D | undefined) => { if (!o) return null; W.setFromMatrixPosition(o.matrixWorld); view.project(W.x, W.y, W.z, prj); return { x: prj.x, y: prj.y }; };
      let l = Infinity, r = -Infinity, top = Infinity, bottom = -Infinity;
      for (const b of bones) { W.setFromMatrixPosition(b.matrixWorld); view.project(W.x, W.y, W.z, prj); l = Math.min(l, prj.x); r = Math.max(r, prj.x); top = Math.min(top, prj.y); bottom = Math.max(bottom, prj.y); }
      // §11.2 item 4: what the eye follows is the mass of the main claw plate, not the socket at its tip: the centre of the box of
      // every vertex the claw joint moves, at the pose shown
      const plate = (name: string) => {
        for (const s of skins) {
          const j = s.mesh.skeleton.bones.findIndex((b: Object3D) => b.name === name), jb = s.boxes.find((b: JointBox) => b.joint === j);
          if (!jb) continue;
          jb.box.getCenter(W).applyMatrix4(s.mesh.skeleton.bones[j].matrixWorld); view.project(W.x, W.y, W.z, prj);
          return { x: prj.x, y: prj.y };
        }
        return null;
      };
      return { clawL: at(boss.sockets.socket_fx_claw_l), clawR: at(boss.sockets.socket_fx_claw_r), plateL: plate('claw_l'), plateR: plate('claw_r'), bones: { l, r, t: top, b: bottom, w: r - l } };
    },
  };
  return api;
}
