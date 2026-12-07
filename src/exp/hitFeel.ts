// DES-032 stage 1 (team A): feedback only for a hit that really took HP. A spark at the hit point and a 6 degree flinch of common
// monsters (picture only: the body's root and the AI are untouched; it stops the moment the monster starts a warning). Nothing on a miss.
// Kenney Particle Pack sprite (CC0, docs/ASSETS.md); lumen / white / gold only, never the reserved warning orange / red.
import { Vector3, AdditiveBlending, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from 'three';
import type { SimEvent, World } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { NINJA } from '../../shared/data/tuning.ts';

const lin = (hex: number) => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const HIT_FEEL = {
  spark: { y: 1.0, w: [0.45, 0.55, 0.8], ticks: [3, 3, 4], alpha: 0.6, hdr: 1.5 },
  flinch: { deg: 6, inTicks: 1, outTicks: 3 },
  // DES-034 par.B: the ring-less basic attack of a common monster: it leans back 12 deg while it winds up, forward on the hit tick and
  // back in 6 ticks; twin lumen ticks above it close in the last 6 ticks. (Team B: the ticks are drawn 1.5x the brief's 12x8 px.)
  tell: { deg: 12, inTicks: 3, backTicks: 6, y: 1.75, barW: 0.16, barH: 0.36, gap: 0.2, closeTicks: 6, pairs: 8 },
  // DES-036 par.B (DES-035 knight pull): a flat lumen streak on the ground from each pulled monster to the knight while the pull runs
  // (sim ticks [from, to) of the spin), fading out over the window. Team B detail (ADR-020), for team A's review.
  pull: { w: 0.22, y: 0.06, alpha: 0.9, max: 8 },
  max: 16,
} as const;
const WHITE = lin(0xc7faf6), GOLD = lin(0xffc857);
interface Spark { x: number; z: number; t0: number; life: number; w: number; col: number[] }

/** `spark: false` (DES-045): no additive hit star at all (its texture is not even loaded); the flinch, the tells and the pull stay */
export function withHitFeel(view: View, inner: SeyrinHero, opt: { spark?: boolean } = {}): SeyrinHero {
  const sparkOn = opt.spark !== false;
  const tex = sparkOn ? new TextureLoader().load(`${import.meta.env.BASE_URL}assets/fx/kenney/fx_kenney_star_06.png`) : null; if (tex) tex.colorSpace = SRGBColorSpace;
  const geo = new PlaneGeometry(1, 1), pool: Mesh[] = [];
  for (let i = 0; i < (sparkOn ? HIT_FEEL.max : 0); i++) {
    const m = new Mesh(geo, new MeshBasicMaterial({ map: tex, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 7; m.name = 'hit-spark'; view.scene.add(m); pool.push(m);
  }
  let sparks: Spark[] = [], t = 0;
  const steps = new Map<number, number>(), dirs = new Map<number, [number, number]>();
  const flinch = new Map<number, { t0: number; dx: number; dz: number }>();
  const F = HIT_FEEL.flinch, ANG = (F.deg * Math.PI) / 180, out = { x: 0, z: 0 };
  const TL = HIT_FEEL.tell, TANG = (TL.deg * Math.PI) / 180, tells = new Map<number, { t0: number; hit: number; dx: number; dz: number }>();
  const bars: Mesh[] = [], right = new Vector3(); let world: World | null = null;
  for (let i = 0; i < TL.pairs * 2; i++) {
    const m = new Mesh(geo, new MeshBasicMaterial({ color: 0x5cf2e6, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 9; m.name = 'mob-tell'; view.scene.add(m); bars.push(m);
  }
  const PL = HIT_FEEL.pull, KP = NINJA.knightPull, streaks: Mesh[] = []; let pulls: { t0: number; ids: number[] }[] = [];
  for (let i = 0; i < PL.max; i++) {
    const m = new Mesh(geo, new MeshBasicMaterial({ color: 0x5cf2e6, transparent: true, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false })); // plain blend: additive vanished on the sand
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6; m.name = 'knight-pull'; m.rotation.order = 'YXZ'; view.scene.add(m); streaks.push(m);
  }
  view.flinchOf = (id, state) => {
    const tl = tells.get(id);
    if (tl) {
      const k = t - tl.t0, after = k - tl.hit;
      if (state !== 'windup' && state !== 'recover') tells.delete(id);
      else if (after >= TL.backTicks) tells.delete(id);
      else { const a = after >= 0 ? TANG * (1 - after / TL.backTicks) : -TANG * Math.min(1, Math.max(0, k) / TL.inTicks); out.x = tl.dx * a; out.z = tl.dz * a; return out; }
    }
    const f = flinch.get(id); if (!f) return null;
    const age = t - f.t0;
    if (state === 'windup' || age >= F.inTicks + F.outTicks) { flinch.delete(id); return null; }
    const k = age < 0 ? 0 : age < F.inTicks ? age / F.inTicks : 1 - (age - F.inTicks) / F.outTicks;
    out.x = f.dx * ANG * k; out.z = f.dz * ANG * k; return out;
  };
  function observe(w: World, events: readonly SimEvent[]) {
    const now = w.tick - 1;
    for (const e of events) {
      if (e.t === 'action-start') { steps.set(e.id, e.step); dirs.set(e.id, [e.fx, e.fz]); if (steps.size > 16) { const k = steps.keys().next().value!; steps.delete(k); dirs.delete(k); } }
      else if (e.t === 'mob-tell') tells.set(e.id, { t0: now, hit: e.hit, dx: e.dx, dz: e.dz });
      else if (e.t === 'pull') { pulls.push({ t0: now, ids: e.ids.slice() }); if (pulls.length > 4) pulls.shift(); }
      else if (e.t === 'death' || e.t === 'interrupt') tells.delete(e.id);
      else if (e.t === 'hit' && e.byPlayer && e.amount > 0) {
        const step = e.sourceActionKind === 'attack' ? steps.get(e.sourceActionId ?? -1) ?? 0 : 2, S = HIT_FEEL.spark;
        if (sparks.length >= HIT_FEEL.max) sparks.shift();
        if (sparkOn) sparks.push({ x: e.x, z: e.z, t0: now, life: S.ticks[step], w: S.w[step], col: e.counterApplied ? GOLD : WHITE });
        const a = w.actors.find((x) => x.id === e.target);
        if (a && a.kind !== 'prismback' && a.state !== 'windup') {
          const d = dirs.get(e.sourceActionId ?? -1); let dx = a.x - w.player.x, dz = a.z - w.player.z; const l = Math.hypot(dx, dz);
          if (l > 1e-3) { dx /= l; dz /= l; } else if (d) { dx = d[0]; dz = d[1]; } else { dx = 0; dz = 1; }
          flinch.set(a.id, { t0: now, dx, dz });
        }
      } else if (e.t === 'respawn') { sparks = []; flinch.clear(); tells.clear(); pulls = []; }
    }
  }
  function draw() {
    const hdr = (view as unknown as { post?: unknown }).post ? HIT_FEEL.spark.hdr : 1;
    sparks = sparks.filter((s) => t - s.t0 <= s.life);
    let n = 0;
    for (const s of sparks) {
      const age = t - s.t0; if (age < 0 || n >= pool.length) continue;
      const k = age / s.life, m = pool[n++], mat = m.material as MeshBasicMaterial, size = s.w * (1 + 0.6 * k);
      mat.color.setRGB(s.col[0] * hdr, s.col[1] * hdr, s.col[2] * hdr); mat.opacity = HIT_FEEL.spark.alpha * (1 - k * k);
      m.position.set(s.x, HIT_FEEL.spark.y, s.z); m.quaternion.copy(view.camera.quaternion); m.scale.set(size, size, 1); m.visible = true;
    }
    for (let i = n; i < pool.length; i++) pool[i].visible = false;
    let b = 0; right.set(1, 0, 0).applyQuaternion(view.camera.quaternion);
    if (world) for (const [id, tl] of tells) {
      const k = t - tl.t0; if (k < 0 || k >= tl.hit || b + 1 >= bars.length) continue;
      const a = world.actors.find((x) => x.id === id); if (!a || !a.alive || a.state !== 'windup') continue;
      const left = tl.hit - k, off = TL.barW / 2 + (TL.gap / 2) * Math.min(1, left / TL.closeTicks);
      for (const s of [-1, 1]) { const m = bars[b++]; m.position.set(a.x + right.x * off * s, TL.y, a.z + right.z * off * s); m.quaternion.copy(view.camera.quaternion); m.scale.set(TL.barW, TL.barH, 1); m.visible = true; }
    }
    for (let i = b; i < bars.length; i++) bars[i].visible = false;
    pulls = pulls.filter((p) => t - p.t0 < KP.to);
    let s = 0;
    if (world) for (const p of pulls) {
      const k = t - p.t0; if (k < KP.from - 1) continue;
      const fade = 1 - Math.max(0, k - KP.from) / (KP.to - KP.from), px = world.player.x, pz = world.player.z;
      for (const id of p.ids) {
        const a = world.actors.find((x) => x.id === id); if (!a || !a.alive || s >= streaks.length) continue;
        const dx = px - a.x, dz = pz - a.z, len = Math.hypot(dx, dz); if (len < 0.2) continue;
        const m = streaks[s++]; (m.material as MeshBasicMaterial).opacity = PL.alpha * Math.max(0, Math.min(1, fade));
        m.position.set(a.x + dx / 2, PL.y, a.z + dz / 2); m.rotation.set(-Math.PI / 2, Math.atan2(-dx, -dz), 0); m.scale.set(PL.w, len, 1); m.visible = true;
      }
    }
    for (let i = s; i < streaks.length; i++) streaks[i].visible = false;
  }
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { tells.clear(); sparks = []; flinch.clear(); steps.clear(); dirs.clear(); pulls = []; inner.onRun(w); },
    afterStep(w: World, events: readonly SimEvent[]) { inner.afterStep(w, events); observe(w, events); },
    beforeRender(w: World, alpha: number, dt: number) { world = w; t = w.tick - 2 + alpha; inner.beforeRender(w, alpha, dt); draw(); },
  };
}
