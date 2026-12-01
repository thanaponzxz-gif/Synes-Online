// P-AB `?vfxlab=1`: a VFX v2 preview scene. No combat and no run: a World that is never stepped (nothing calls /run/start or
// /run/finish, no input log, no reward), the game's own level, camera, light and tone mapping, the placeholder hero and a target
// dummy. Each effect loops on its own clock and can be paused / stepped / sought for QA. Working names, NOT approved (ADR-007).
// In-game effects are driven the way the game drives them: synthetic sim events (built from NINJA in tuning.ts, read-only) fed to a
// fresh FxV2Core, replayed from tick 0 every frame so any moment can be sought exactly. Concepts are drawn by drawConcept.
// A reference enemy warning (orange ring, the game's telegraph material, renderOrder 10, no depth test) stays on screen so team A can
// check that nothing v2 draws covers it. Loaded only by a dynamic import under NINJA_OK (dev server / the Seyrin test build).
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, type ShaderMaterial } from 'three';
import { World, type SimEvent } from '../../shared/sim/world.ts';
import { DEFAULT_VARIANT } from '../../shared/sim/variant.ts';
import { NINJA } from '../../shared/data/tuning.ts';
import type { View } from '../render/view.ts';
import { TIERS } from '../render/quality.ts';
import { Facing } from '../render/vfxskill.ts';
import { telegraphMaterial } from '../render/fx.ts';
import { FxV2Batch, loadAtlas } from './fxV2.ts';
import { FxV2Core } from './fxV2Core.ts';
import { V2_TIERS, CONCEPTS, CONCEPT_LOOP, AOE_NAMES, drawConcept, type V2TierId, type AoeVariant, type ConceptId } from './fxV2Concepts.ts';
import type { V2Cam } from './fxV2Prims.ts';

const LEVEL_SEED = 7;
const TARGET = 9001;
/** the target dummy, in lab space (the player stands at 0,0 facing +z; lab space is turned so +z points away from the camera) */
const TX = 0, TZ = 1.6;
type GameFx = 'combo' | 'finisher' | 'dodge' | 'skill1' | 'skill2' | 'skill3' | 'ult';
const GAME: readonly GameFx[] = ['combo', 'finisher', 'dodge', 'skill1', 'skill2', 'skill3', 'ult'];
const GAME_TH: Record<GameFx, string> = {
  combo: 'ตีปกติ 1-2-3', finisher: 'ตีที่ 3 + คริ', dodge: 'หลบ + หลบเพอร์เฟกต์', skill1: 'สกิล 1 Echo Needle', skill2: 'สกิล 2 Chime Storm', skill3: 'สกิล 3 Resonant Knot', ult: 'อัลติ Lumen Loom',
};
const CONCEPT_TH: Record<ConceptId, string> = {
  'prismatic-slash': 'Prismatic Slash', 'crystal-burst': 'Crystal Burst', 'arcane-storm': 'Arcane Storm (C)', 'meteor-rain': 'Prismatic Meteor Rain (A)',
  'crystal-starfall': 'Crystal Starfall (B)', 'lumen-vortex': 'Lumen Vortex', 'signature-burst': 'Ultimate Signature Burst',
};
export type LabFx = GameFx | ConceptId;
export const LAB_EFFECTS: readonly LabFx[] = [...GAME, ...CONCEPTS];

/** the sim events of one in-game effect, by tick (lab space). Ticks / pulses / ranges are NINJA's; positions are the lab's. */
function script(fx: GameFx): { len: number; at: Map<number, SimEvent[]>; dodge: [number, number] | null } {
  const at = new Map<number, SimEvent[]>(), put = (k: number, e: SimEvent) => { (at.get(k) ?? at.set(k, []).get(k)!).push(e); };
  const start = (k: number, id: number, kind: 'attack' | 'dodge' | 'echo_needle' | 'chime_storm' | 'resonant_knot' | 'lumen_loom', step = 0) =>
    put(k, { t: 'action-start', id, kind, step, startTick: k, x: 0, z: 0, fx: 0, fz: 1 });
  const hit = (k: number, kind: 'attack' | 'echo_needle' | 'chime_storm' | 'resonant_knot' | 'lumen_loom', id: number, crit = false, pulseIndex = 0) =>
    put(k, { t: 'hit', target: TARGET, amount: 1, x: TX, z: TZ, crit, byPlayer: true, sourceActionId: id, sourceActionKind: kind, pulseIndex, counterApplied: false, targetStunnedAtHit: false, markConsumed: false });
  const C = NINJA.combo.steps;
  switch (fx) {
    case 'combo': { let k = 0; for (let i = 0; i < 3; i++) { start(k, 10 + i, 'attack', i); hit(k + C[i].hit, 'attack', 10 + i, false); k += C[i].end; } return { len: k + 22, at, dodge: null }; }
    case 'finisher': start(0, 20, 'attack', 2); hit(C[2].hit, 'attack', 20, true); return { len: 36, at, dodge: null };
    case 'dodge': start(2, 30, 'dodge'); put(2 + NINJA.dodge.lastPerfectTick, { t: 'perfect', x: 0, z: 0, dodgeId: 30 }); return { len: 40, at, dodge: [2, 2 + NINJA.dodge.lastMoveTick] };
    case 'skill1': {
      start(0, 40, 'echo_needle'); const rel = NINJA.needle.releaseTick;
      put(rel, { t: 'needle-spawn', id: 41, actionId: 40, tick: rel, x: 0, z: 0.5, dx: 0, dz: 1 });
      let z = 0.5, k = rel + 1; while (z < TZ - 0.3) { z += NINJA.needle.stepM; put(k, { t: 'needle-move', id: 41, x: 0, z: Math.min(z, TZ) }); k++; }
      hit(k, 'echo_needle', 40); put(k, { t: 'needle-despawn', id: 41, reason: 'hit' }); return { len: k + 26, at, dodge: null };
    }
    case 'skill2': {
      const S = NINJA.storm; start(0, 50, 'chime_storm'); put(S.spawnTick, { t: 'field-spawn', id: 51, actionId: 50, tick: S.spawnTick, x: 0, z: 0, r: S.radius });
      for (let j = 0; j < S.pulses; j++) { const k = S.spawnTick + S.firstPulse + S.every * j; put(k, { t: 'attack-pulse', actionId: 50, kind: 'chime_storm', pulseIndex: j, tick: k, x: 0, z: 0, fx: 0, fz: 0 }); hit(k, 'chime_storm', 50, false, j); }
      put(S.spawnTick + S.life, { t: 'field-end', id: 51, tick: S.spawnTick + S.life, reason: 'time' }); return { len: S.spawnTick + S.life + 16, at, dodge: null };
    }
    case 'skill3': { const K = NINJA.knot; start(0, 60, 'resonant_knot'); put(K.hit, { t: 'attack-pulse', actionId: 60, kind: 'resonant_knot', pulseIndex: 0, tick: K.hit, x: 0, z: 0, fx: 0, fz: 1 }); hit(K.hit, 'resonant_knot', 60, true); return { len: K.end + 30, at, dodge: null }; }
    case 'ult': {
      const L = NINJA.loom; start(0, 70, 'lumen_loom');
      L.hits.forEach((k, j) => { put(k, { t: 'attack-pulse', actionId: 70, kind: 'lumen_loom', pulseIndex: j, tick: k, x: 0, z: 0, fx: 0, fz: 1 }); hit(k, 'lumen_loom', 70, j === L.hits.length - 1, j); });
      return { len: L.hits[L.hits.length - 1] + 44, at, dodge: null };
    }
  }
}

const CSS = `
#vl-root{position:fixed;inset:0;pointer-events:none;z-index:60;font:12px/1.35 system-ui,"Segoe UI","Noto Sans Thai",sans-serif;color:#fff}
#vl-banner{position:absolute;top:6px;left:50%;transform:translateX(-50%);background:rgba(24,28,58,.86);border:1px solid rgba(255,255,255,.3);border-radius:99px;padding:4px 14px;font-size:13px;font-weight:700;white-space:nowrap}
#vl-name{position:absolute;top:36px;left:50%;transform:translateX(-50%);background:rgba(24,28,58,.72);border-radius:6px;padding:2px 10px;white-space:nowrap}
#vl-panel{position:absolute;top:6px;left:6px;bottom:6px;width:200px;overflow:auto;pointer-events:auto;background:rgba(24,28,58,.9);border:1px solid rgba(255,255,255,.28);border-radius:8px;padding:8px;touch-action:pan-y}
#vl-panel h4{margin:8px 0 4px;font-size:11px;color:#a9b4e6;font-weight:600}
#vl-panel h4:first-child{margin-top:0}
#vl-panel button{background:#39427a;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:5px;padding:4px 7px;margin:0 3px 3px 0;font-size:11px;min-height:26px}
#vl-panel button[aria-pressed="true"]{background:#5cf2e6;color:#10142e;font-weight:700}
#vl-panel .fx{display:block;width:100%;text-align:left}
#vl-stats{font-family:ui-monospace,Consolas,monospace;white-space:pre-wrap;font-size:11px}
body.vl-hide #vl-root{display:none}`;

export async function startVfxLab(view: View, Q: URLSearchParams): Promise<void> {
  document.querySelector('#start')?.classList.add('hidden');
  const world = new World(1, { ...DEFAULT_VARIANT }, 'roam-1'), HX = world.player.x, HZ = world.player.z;
  let tier: V2TierId = (['low', 'medium', 'high'] as const).find((t) => t === Q.get('q')) ?? 'medium';
  let style: 1 | 3 = Q.get('fxstyle') === '1' ? 1 : 3, aoe: AoeVariant = 'A';
  let fx: LabFx = (LAB_EFFECTS as readonly string[]).includes(Q.get('fx') ?? '') ? (Q.get('fx') as LabFx) : 'combo';
  const atlas = await loadAtlas();
  const buf = new FxV2Batch(null, V2_TIERS.high.cap, 4, atlas);
  const mat = buf.mesh.material as MeshBasicMaterial;
  const core = new FxV2Core(V2_TIERS[tier]);
  // lab space -> world: the player's start point, turned half a turn (lab +z = away from the camera, the way the game's camera looks)
  const lab = new Group(); lab.name = 'vfx-lab'; lab.rotation.y = Math.PI; lab.add(buf.mesh);
  const dummy = new Group(); dummy.name = 'vfx-lab-dummy';
  { // a crystal training post: base, pole, a slate crystal (not a monster design: a stand-in to hit)
    const m = new MeshStandardMaterial({ color: 0x59607e, roughness: 0.7 }), c = new MeshStandardMaterial({ color: 0x8a92b8, roughness: 0.35, metalness: 0.1 });
    const base = new Mesh(new CylinderGeometry(0.42, 0.5, 0.18, 12), m); base.position.y = 0.09;
    const pole = new Mesh(new CylinderGeometry(0.08, 0.1, 1.1, 8), m); pole.position.y = 0.7;
    const gem = new Mesh(new OctahedronGeometry(0.34, 0), c); gem.position.y = 1.35; gem.scale.set(1, 1.4, 1);
    const arm = new Mesh(new BoxGeometry(0.9, 0.08, 0.08), m); arm.position.y = 0.95;
    const cap = new Mesh(new ConeGeometry(0.12, 0.2, 6), c); cap.position.y = 2.0;
    dummy.add(base, pole, gem, arm, cap); dummy.position.set(TX, 0, TZ); lab.add(dummy);
  }
  // reference enemy warning: the game's own ring material, as an enemy would show it (renderOrder 10, no depth test)
  const warn = new Mesh(new PlaneGeometry(2.4, 2.4), telegraphMaterial(0xff7a1a, 0)); warn.rotation.x = -Math.PI / 2; warn.position.set(-2.1, 0.02, 2.6); warn.renderOrder = 10; warn.name = 'vfx-lab-warning'; lab.add(warn);
  const warnMat = warn.material as ShaderMaterial;

  const build = () => {
    view.setQuality(TIERS[tier]); view.buildLevel(world, LEVEL_SEED);
    world.player.fx = 0; world.player.fz = -1;
    lab.position.set(HX, 0, HZ); view.scene.add(lab);
  };
  build();

  // ---- UI
  const style_ = document.createElement('style'); style_.textContent = CSS; document.head.append(style_);
  const ui = document.createElement('div'); ui.id = 'vl-root';
  ui.innerHTML = `<div id="vl-banner">ห้องทดลอง VFX v2 · ต้นแบบ ยังไม่อนุมัติ · ไม่ใช่รอบเล่น</div><div id="vl-name"></div><div id="vl-panel">
    <h4>เอฟเฟกต์ในเกม</h4>${GAME.map((g) => `<button class="fx" data-fx="${g}">${GAME_TH[g]}</button>`).join('')}
    <h4>ต้นแบบแนวคิด (ชื่อชั่วคราว)</h4>${CONCEPTS.map((c) => `<button class="fx" data-fx="${c}">${CONCEPT_TH[c]}</button>`).join('')}
    <h4>ระดับภาพ</h4>${(['low', 'medium', 'high'] as const).map((t) => `<button data-tier="${t}">${t[0].toUpperCase()}</button>`).join('')}
    <h4>สกิล 2 (A/B/C)</h4>${(['A', 'B', 'C'] as const).map((v) => `<button data-aoe="${v}" title="${AOE_NAMES[v]}">${v}</button>`).join('')}
    <h4>สไตล์ REQ-016</h4><button data-style="3">3 mesh+texture</button><button data-style="1">1 mesh</button>
    <h4>เวลา</h4><button data-act="pause">หยุด/เล่น</button><button data-act="step">+1 tick</button><button data-act="slow">ช้า ×0.25</button>
    <h4>ตัวเลข</h4><div id="vl-stats"></div></div>`;
  document.body.append(ui);
  const $ = (s: string) => ui.querySelector(s) as HTMLElement;
  let paused = false, speed = 1, age = 0;
  const sync = () => {
    ui.querySelectorAll<HTMLButtonElement>('button[data-fx]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fx === fx)));
    ui.querySelectorAll<HTMLButtonElement>('button[data-tier]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tier === tier)));
    ui.querySelectorAll<HTMLButtonElement>('button[data-aoe]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aoe === aoe)));
    ui.querySelectorAll<HTMLButtonElement>('button[data-style]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.style! === style)));
    $('#vl-name').textContent = (fx in GAME_TH ? GAME_TH[fx as GameFx] : CONCEPT_TH[fx as ConceptId]) + (fx === 'skill2' ? ` · ${AOE_NAMES[aoe]}` : '') + ` · ${tier} · สไตล์ ${style}`;
  };
  const setStyle = (s: 1 | 3) => { style = atlas ? s : 1; mat.map = style === 3 ? atlas : null; mat.alphaMap = style === 3 ? atlas : null; mat.needsUpdate = true; };
  const select = (f: LabFx) => { fx = f; age = 0; scr = fx in GAME_TH ? script(fx as GameFx) : null; sync(); };
  const setTier = (t: V2TierId) => { tier = t; core.tier = V2_TIERS[t]; build(); sync(); };
  ui.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    if (b.dataset.fx) select(b.dataset.fx as LabFx);
    else if (b.dataset.tier) setTier(b.dataset.tier as V2TierId);
    else if (b.dataset.aoe) { aoe = b.dataset.aoe as AoeVariant; age = 0; sync(); }
    else if (b.dataset.style) { setStyle(+b.dataset.style as 1 | 3); sync(); }
    else if (b.dataset.act === 'pause') paused = !paused;
    else if (b.dataset.act === 'step') { paused = true; age += 1; }
    else if (b.dataset.act === 'slow') speed = speed === 1 ? 0.25 : 1;
  });
  let scr: ReturnType<typeof script> | null = null;
  setStyle(style); select(fx);

  // ---- drawing
  const F = new Facing(), cam: V2Cam = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: -1 };
  const at = { x: 0, z: 0, top: 1.4, r: 0.45 }, tat = { x: TX, z: TZ, top: 2.0, r: 0.45 };
  const actorAt = (id: number) => (id === world.player.id ? at : id === TARGET ? tat : null);
  const loopLen = () => (scr ? scr.len : CONCEPT_LOOP[fx as ConceptId]);
  let fxOn = true;
  const draw = (t: number) => {
    buf.begin(); buf.capTris = V2_TIERS[tier].cap; buf.tex = style === 3 && !!atlas; core.tier = V2_TIERS[tier]; core.aoe = aoe;
    // the camera's vectors in lab space (lab = world turned by PI about y: x and z change sign)
    F.from(view.camera);
    cam.rx = -F.r.x; cam.ry = F.r.y; cam.rz = -F.r.z; cam.ux = -F.u.x; cam.uy = F.u.y; cam.uz = -F.u.z; cam.fx = -F.f.x; cam.fy = F.f.y; cam.fz = -F.f.z;
    if (fxOn) {
      if (scr) {
        // replay the effect's events from tick 0 (deterministic: any moment can be sought)
        core.reset();
        let px = 0;
        for (let k = 0; k <= Math.floor(t + 1); k++) {
          const dodging = !!scr.dodge && k >= scr.dodge[0] && k < scr.dodge[1];
          if (scr.dodge && k >= scr.dodge[0]) px = 2.2 * Math.min(1, (k - scr.dodge[0]) / (scr.dodge[1] - scr.dodge[0])); // a sideways dash (lab only)
          core.tick(k); const ev = scr.at.get(k); if (ev) core.observe(ev, at.x, at.z); core.player(k, px, 0, dodging);
        }
        at.x = px; at.z = 0;
        core.draw(buf, t, cam, actorAt, world.player);
      } else drawConcept(buf, cam, V2_TIERS[tier], fx as ConceptId, t);
    }
    buf.end();
    // the dummy's player position follows the dash; the dummy flinches on a hit (lab only)
    world.player.x = lab.position.x - at.x; world.player.z = lab.position.z - at.z; // lab -> world (turned by PI)
  };
  let last = performance.now(), info = { calls: 0, tris: 0, programs: 0, textures: 0, geometries: 0 }, maxTris = 0, nextText = 0;
  const render = (dt: number) => {
    draw(age);
    warnMat.uniforms.uTime.value += dt; warnMat.uniforms.uProg.value = (age % 40) / 40;
    view.render(world, 1, dt);
    const r = view.renderer.info;
    info = { calls: r.render.calls, tris: r.render.triangles, programs: r.programs?.length ?? 0, textures: r.memory.textures, geometries: r.memory.geometries };
    maxTris = Math.max(maxTris, buf.tris);
  };
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.25, (now - last) / 1000)); last = now;
    if (!frozen) {
      if (!paused) { age += dt * 30 * speed; if (age >= loopLen()) { age = 0; maxTris = 0; } }
      render(paused ? 0 : dt);
    }
    if (now < nextText) return; nextText = now + 150;
    $('#vl-stats').textContent = `tick ${age.toFixed(1)} / ${loopLen()}\ncalls ${info.calls}  tris ${info.tris}\nfx-v2 tris ${buf.tris} (max ${maxTris}) / cap ${buf.capTris}${buf.refused ? `\nrefused ${buf.refused}` : ''}\nprograms ${info.programs}  textures ${info.textures}\natlas ${atlas ? 'ok' : 'ไม่มี (สไตล์ 1)'}`;
  };
  let frozen = Q.has('qafreeze');
  requestAnimationFrame(frame);

  // ---- read-only QA hooks (tools/qa/fx-v2.mjs)
  (window as unknown as Record<string, unknown>).__vfxLab = {
    effects: () => [...LAB_EFFECTS],
    select: (f: LabFx) => { select(f); },
    tier: (t: V2TierId) => { setTier(t); },
    aoe: (v: AoeVariant) => { aoe = v; sync(); },
    style: (s: 1 | 3) => { setStyle(s); sync(); },
    loopLen: () => loopLen(),
    ui: (show: boolean) => document.body.classList.toggle('vl-hide', !show),
    /** freeze the clock and draw exactly loop tick `t` */
    seek: (t: number) => { frozen = true; age = t; render(0); return snapshot(); },
    /** the same frame with and without the v2 batch */
    calls: () => { fxOn = true; render(0); const withFx = { ...info }; fxOn = false; render(0); const without = { ...info }; fxOn = true; render(0); return { withFx, without }; },
    /** the busiest frame of the loop (most fx-v2 triangles), sampled every tick */
    busiest: () => { frozen = true; let best = 0, bt = 0; for (let k = 0; k < loopLen(); k++) { age = k; render(0); if (buf.tris > best) { best = buf.tris; bt = k; } } age = bt; render(0); return { tick: bt, ...snapshot() }; },
    snapshot: () => snapshot(),
    resume: () => { frozen = false; },
  };
  const snapshot = () => ({ fx, tier, aoe, style, age, fxTris: buf.tris, cap: buf.capTris, refused: buf.refused, atlas: !!atlas, ...info, last: { ...core.last } });
}
