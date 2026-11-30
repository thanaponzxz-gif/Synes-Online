// KayKit characters in the Seyrin build (owner order 2026-12-01: "ไฟล์ตัวละครฟรีจาก KayKit ที่มีกระดูกและอนิเมชั่นที่โหลดมา เอามาใช้";
// picked: skeletons as monsters, adventurers as the player and as companions, the animations for them). Kay Lousberg's KayKit
// Adventurers 2.0 / Skeletons 1.1 / Character Animations 1.1, CC0 per each pack's License.txt (public/assets/models/kaykit/).
// Presentation only: the sim, hit radii, timings and rewards are unchanged; nothing here goes back to the sim.
// Team B chose the clip mapping, sizes and companion count in team A's place (ADR-016 scope: a direct owner order); team A
// reviews it afterwards and the owner approves each asset before it counts as final (CLAUDE.md 5.2).
//   ?player=knight|barbarian|mage|ranger|rogue|rogue_hooded  the player is drawn with that adventurer (default: Seyrin)
//   ?party=0  no companions (default: 2 adventurers follow the player)   ?kkmon=0  no skeleton monsters
import { AnimationAction, AnimationClip, AnimationMixer, Box3, Group, LoopRepeat, Object3D, Vector3, type BufferGeometry, type Material, type Mesh, type SkinnedMesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { World } from '../../shared/sim/world.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import type { View } from '../render/view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { HeroAnimator, heroTick, type ClipPose } from '../seyrin/animPlan.ts';
import { FULL_CLIPS, FPS } from '../seyrin/spec.ts';

const BASE = './assets/models/kaykit/';
const ANIM_FILES = ['Rig_Medium_General', 'Rig_Medium_MovementBasic', 'Rig_Medium_MovementAdvanced', 'Rig_Medium_CombatMelee', 'Rig_Medium_Special', 'Rig_Medium_Simulation'];
export const ADVENTURERS = ['Knight', 'Barbarian', 'Mage', 'Ranger', 'Rogue', 'Rogue_Hooded'] as const;
export const SKELETONS = ['Skeleton_Minion', 'Skeleton_Warrior', 'Skeleton_Rogue', 'Skeleton_Mage'] as const;
/** owner 2026-12-01 "ไม่มีอาวุธให้หรอ": the weapons of the same two packs (CC0), packed gltf -> glb without changes in gear/.
 *  [right hand, left hand] on the rig's handslot.r / handslot.l bones, as the packs are made to be used. Team B picked the loadouts
 *  in team A's place (ADR-016). Picture only: every character still plays Seyrin's moves and numbers. */
const GEAR: Record<string, readonly string[]> = {
  Knight: ['sword_1handed', 'shield_badge_color'], Barbarian: ['axe_1handed', 'shield_round_barbarian'], Mage: ['staff'],
  Ranger: ['dagger', 'bow_withString'], Rogue: ['dagger', 'dagger'], Rogue_Hooded: ['dagger', 'crossbow_1handed'],
  Skeleton_Warrior: ['Skeleton_Blade', 'Skeleton_Shield_Large_A'], Skeleton_Minion: ['Skeleton_Axe'],
  Skeleton_Rogue: ['Skeleton_Blade', 'Skeleton_Shield_Small_A'], Skeleton_Mage: ['Skeleton_Staff'],
};

/** Seyrin's 20 clip names (spec.ts) -> the KayKit clip drawn for it */
const HERO_MAP: Record<string, string> = {
  idle: 'Idle_A', ready: 'Idle_B', walk: 'Walking_A', run: 'Running_A',
  attack_01: 'Melee_1H_Attack_Slice_Diagonal', attack_02: 'Melee_1H_Attack_Slice_Horizontal', attack_03: 'Melee_1H_Attack_Jump_Chop',
  dodge_f: 'Dodge_Forward', dodge_b: 'Dodge_Backward', dodge_l: 'Dodge_Left', dodge_r: 'Dodge_Right',
  skill_shadow_thread: 'Melee_1H_Attack_Stab', skill_echo_needle: 'Throw', skill_resonant_knot: 'Melee_2H_Attack_Spin',
  ult_lumen_loom: 'Melee_2H_Attack_Spinning', potion: 'Interact', hit_add: 'Hit_A', down: 'Death_A', respawn: 'Spawn_Ground', victory: 'Cheering',
};
/** clips that play once and hold their last pose */
const HOLD = new Set(['Death_A', 'Death_B', 'Skeletons_Death']);
const SPEC_S: Record<string, number> = Object.fromEntries(FULL_CLIPS.map((c) => [c.name, c.ticks / FPS]));
/** world height of a drawn adventurer (Seyrin is judged at 1.5 m) and of a companion */
const HERO_H = 1.5, MATE_H = 1.35;
/** the actor root is drawn at 1.22 (view.ts) */
const ACTOR_SCALE = 1.22;

const loader = new GLTFLoader();
let clipsP: Promise<Map<string, AnimationClip>> | null = null;
const charP = new Map<string, Promise<KKModel | null>>();
const gearP = new Map<string, Promise<Object3D | null>>();
/** one weapon file, loaded once; null = missing (the character is then drawn without it) */
function gearModel(name: string): Promise<Object3D | null> {
  if (!gearP.has(name)) gearP.set(name, loader.loadAsync(`${BASE}gear/${name}.glb`).then((g) => {
    g.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; } });
    return g.scene;
  }).catch(() => null));
  return gearP.get(name)!;
}
/** the weapons in the hands (before the copies are made, so every copy carries them); the right-hand one gets two empty markers at
 *  its grip and its far end, for the combo trail */
async function attachGear(scene: Object3D, name: string) {
  const list = GEAR[name]; if (!list) return;
  const slots = ['r', 'l'].map((s) => { let b: Object3D | undefined; scene.traverse((o) => { if (!b && /^handslot\.?/i.test(o.name) && o.name.toLowerCase().endsWith(s)) b = o; }); return b; });
  const ws = await Promise.all(list.map(gearModel));
  ws.forEach((w, i) => {
    const bone = slots[i]; if (!w || !bone) return;
    const c = w.clone(true); c.name = `kk_gear_${i ? 'l' : 'r'}`; bone.add(c);
    if (i) return;
    const box = new Box3().setFromObject(w), size = box.getSize(new Vector3()), ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    const far = Math.abs(box.max[ax]) >= Math.abs(box.min[ax]) ? box.max[ax] : box.min[ax];
    const base = new Object3D(), tip = new Object3D(); base.name = 'kk_blade_base'; tip.name = 'kk_blade_tip';
    tip.position[ax] = far; c.add(base, tip);
  });
}
interface KKModel { name: string; scene: Object3D; height: number }

/** every clip of the six animation files, by name; loaded once (a missing file is skipped) */
export function kayKitClips(): Promise<Map<string, AnimationClip>> {
  clipsP ??= (async () => {
    const out = new Map<string, AnimationClip>();
    await Promise.all(ANIM_FILES.map(async (f) => {
      try { for (const c of (await loader.loadAsync(`${BASE}anim/${f}.glb`)).animations) if (!out.has(c.name)) out.set(c.name, c); }
      catch { /* not on this machine */ }
    }));
    return out;
  })();
  return clipsP;
}
/** one character file, loaded once; null = missing */
export function kayKitModel(dir: 'adv' | 'skel', name: string): Promise<KKModel | null> {
  const key = `${dir}/${name}`;
  if (!charP.has(key)) charP.set(key, (async () => {
    try {
      const g = await loader.loadAsync(`${BASE}${key}.glb`);
      g.scene.updateMatrixWorld(true);
      const height = new Box3().setFromObject(g.scene).getSize(new Vector3()).y;
      if (!(height > 0)) return null;
      g.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; } });
      mergeSkinned(g.scene);
      await attachGear(g.scene, name); // after the height is measured: a staff must not shrink its holder
      return { name, scene: g.scene, height };
    } catch { return null; }
  })());
  return charP.get(key)!;
}

/** Draw-call cut (perf only, the picture is the same): a KayKit character is 7-10 skinned meshes on one skeleton, mostly with one
 *  material. Meshes that share skeleton, material, bind matrix and transform are merged into one, so a copy costs one draw call
 *  per material instead of one per part. Meshes that do not match (or whose attributes differ) are left as they are. */
function mergeSkinned(root: Object3D) {
  root.updateMatrixWorld(true);
  const groups = new Map<string, SkinnedMesh[]>();
  root.traverse((o) => {
    const m = o as SkinnedMesh;
    if (!m.isSkinnedMesh || Array.isArray(m.material)) return;
    const key = `${m.skeleton.uuid}|${(m.material as Material).uuid}|${m.parent?.uuid}|${m.bindMatrix.elements.map((v) => v.toFixed(5)).join(',')}|${m.matrix.elements.map((v) => v.toFixed(5)).join(',')}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(m);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const names = Object.keys(list[0].geometry.attributes).sort().join();
    if (list.some((m) => Object.keys(m.geometry.attributes).sort().join() !== names || !!m.geometry.index !== !!list[0].geometry.index)) continue;
    const merged: BufferGeometry | null = mergeGeometries(list.map((m) => m.geometry), false);
    if (!merged) continue;
    const keep = list[0];
    for (const m of list.slice(1)) { m.removeFromParent(); m.geometry.dispose(); }
    keep.geometry.dispose(); keep.geometry = merged; keep.name = 'kaykit_body';
  }
}

/** one animated copy of a KayKit character; clips are set by weight and time each frame (no mixer clock of its own) */
export class KKPuppet {
  readonly body: Object3D;
  private mixer: AnimationMixer;
  private acts = new Map<string, AnimationAction>();
  private clips: Map<string, AnimationClip>;
  constructor(m: KKModel, clips: Map<string, AnimationClip>, height: number) {
    this.clips = clips;
    this.body = cloneSkinned(m.scene);
    this.body.scale.setScalar(height / m.height);
    this.mixer = new AnimationMixer(this.body);
  }
  private act(name: string): AnimationAction | null {
    let a = this.acts.get(name);
    if (a) return a;
    const clip = this.clips.get(name);
    if (!clip) return null;
    a = this.mixer.clipAction(clip);
    a.setLoop(LoopRepeat, Infinity); a.play(); a.paused = true; a.setEffectiveWeight(0);
    this.acts.set(name, a);
    return a;
  }
  duration(name: string) { return this.clips.get(name)?.duration ?? 0; }
  /** grip and far end of the right-hand weapon (combo trail); null = no weapon */
  blade(): readonly [Object3D, Object3D] | null {
    const b = this.body.getObjectByName('kk_blade_base'), t = this.body.getObjectByName('kk_blade_tip');
    return b && t ? [b, t] : null;
  }
  /** draw this blend: clip name -> [fraction 0..1 of the clip, weight]; every other clip gets weight 0 */
  pose(blend: ReadonlyMap<string, readonly [number, number]>) {
    for (const [n, a] of this.acts) if (!blend.has(n)) a.setEffectiveWeight(0);
    for (const [n, [f, w]] of blend) {
      const a = this.act(n);
      if (!a) continue;
      const d = a.getClip().duration, q = HOLD.has(n) ? Math.min(1, f) : f - Math.floor(f);
      a.time = Math.min(d - 1e-4, Math.max(0, q * d)); a.setEffectiveWeight(w);
    }
    this.mixer.update(0);
  }
}

/** the clip a monster plays, and whether it loops (used by monlib.ts) */
export const SKELETON_CLIPS = { idle: 'Skeletons_Idle', walk: 'Skeletons_Walking', attack: 'Melee_1H_Attack_Chop', hit: 'Hit_A', death: 'Skeletons_Death' } as const;

/** a plan group (poses summing to 1) as KayKit clips: same-clip poses merge; the heaviest pose sets the time */
function toBlend(poses: readonly ClipPose[]): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>(), best = new Map<string, number>();
  for (const p of poses) {
    const k = HERO_MAP[p.clip]; if (!k) continue;
    const f = SPEC_S[p.clip] ? p.time / SPEC_S[p.clip] : 0, cur = out.get(k);
    if (!cur) { out.set(k, [f, p.weight]); best.set(k, p.weight); continue; }
    cur[1] += p.weight;
    if (p.weight > best.get(k)!) { cur[0] = f; best.set(k, p.weight); }
  }
  return out;
}

export function playerChoice(q: URLSearchParams | string | null): (typeof ADVENTURERS)[number] | null {
  const v = ((typeof q === 'string' || q === null ? q : q.get('player')) ?? '').toLowerCase();
  return ADVENTURERS.find((a) => a.toLowerCase() === v) ?? null;
}

/** the title-screen picker (owner 2026-12-01 "เพิ่มตอนแรกให้เลือกตัวละครได้หลายตัว"): Seyrin first, then the six adventurers.
 *  Picture only: every character plays with the same sim, moves and numbers. */
export const PLAYER_PICKS: readonly { id: string; th: string }[] = [
  { id: 'seyrin', th: 'เซย์ริน' }, { id: 'knight', th: 'อัศวิน' }, { id: 'barbarian', th: 'นักรบเถื่อน' }, { id: 'mage', th: 'นักเวท' },
  { id: 'ranger', th: 'นักธนู' }, { id: 'rogue', th: 'นักย่อง' }, { id: 'rogue_hooded', th: 'นักย่องฮู้ด' },
];

/** the player drawn as a KayKit adventurer, driven by the same animation plan as Seyrin; null = files missing */
export async function loadKayKitPlayer(view: View, who: (typeof ADVENTURERS)[number], say: (t: string, fallback?: boolean) => void): Promise<SeyrinHero | null> {
  const [m, clips] = await Promise.all([kayKitModel('adv', who), kayKitClips()]);
  const th = PLAYER_PICKS.find((p) => p.id === who.toLowerCase())?.th ?? who;
  if (!m || !clips.size) { say(`ไม่พบไฟล์ตัวละคร${th} · ใช้ตัวสำรอง`, true); return null; }
  say(`ตัวผู้เล่น: ${th} (KayKit, CC0) · REVIEW ยังไม่อนุมัติ`);
  const animator = new HeroAnimator();
  let pup: KKPuppet | null = null, holder: Group | null = null, fall = 0;
  const api: SeyrinHero = {
    blade: () => pup?.blade() ?? null,
    onRun(world) {
      holder?.removeFromParent();
      pup = new KKPuppet(m, clips, HERO_H);
      holder = new Group(); holder.name = 'kaykit-hero'; holder.add(pup.body);
      animator.reset(); fall = 0;
      animator.observe(heroTick(world as unknown as NinjaWorld, []));
    },
    afterStep(world, events) { animator.observe(heroTick(world as unknown as NinjaWorld, events)); },
    beforeRender(world, alpha, dt) {
      if (!pup || !holder) api.onRun(world);
      const model = view.playerModel(world), root = model?.parent;
      if (!pup || !holder || !model || !root) return;
      if (holder.parent !== root) root.add(holder);
      model.visible = false;
      const plan = animator.sample(world.tick - 2 + alpha);
      const down = (world as unknown as NinjaWorld).ns?.down ?? false;
      const blend = toBlend(plan.upper);
      if (down) { fall = Math.min(1, fall + dt * 1.6); blend.clear(); blend.set('Death_A', [fall, 1]); } else fall = 0;
      pup.pose(blend);
      holder.rotation.set(0, model.rotation.y, 0);
      holder.position.y = plan.pelvisLift;
      holder.scale.setScalar(1 / ACTOR_SCALE);
    },
  };
  return api;
}

/** companions: adventurers that follow the player (picture only, not in the sim: they never hit, block or take damage) */
export function withKayKitParty(view: View, inner: SeyrinHero | null, exclude: string | null | (() => string | null), count = 2): SeyrinHero {
  // exclude as a function (title-screen picker): the player's character is known only when a round starts, so one spare is loaded and
  // the members are picked again at every round
  const live = typeof exclude === 'function', ex = live ? exclude : () => exclude;
  const names = ADVENTURERS.filter((a) => live || a !== exclude).slice(0, count + (live ? 1 : 0));
  interface Mate { name: string; pup: KKPuppet; g: Group; x: number; z: number; ry: number; phase: number; speed: number }
  let all: Mate[] = [], mates: Mate[] = [], ready = false;
  const pick = () => { const e = ex(); mates = all.filter((m) => m.name !== e).slice(0, count); for (const m of all) if (!mates.includes(m)) m.g.removeFromParent(); };
  void Promise.all([kayKitClips(), ...names.map((n) => kayKitModel('adv', n))]).then(([clips, ...ms]) => {
    if (!clips.size) return;
    all = ms.flatMap((m, k) => { if (!m) return []; const pup = new KKPuppet(m, clips, MATE_H), g = new Group(); g.name = 'kaykit-mate'; g.add(pup.body); return [{ name: names[k], pup, g, x: NaN, z: 0, ry: 0, phase: 0, speed: 0 }]; });
    pick();
    ready = true;
  });
  /** slots beside the player, in the player's facing frame (not behind: the camera looks from behind, a mate there would hide the player) */
  const SLOT: [number, number][] = [[-1.7, 0.6], [1.7, 0.6], [0, 2.0]];
  return {
    blade: () => inner?.blade?.() ?? null,
    onRun(world) { inner?.onRun(world); if (ready) pick(); for (const m of mates) m.x = NaN; },
    afterStep(world, events) { inner?.afterStep(world, events); },
    beforeRender(world: World, alpha, dt) {
      inner?.beforeRender(world, alpha, dt);
      if (!ready) return;
      const p = world.player, root = view.playerModel(world)?.parent;
      if (!root?.parent) return;
      // slots are in the camera's ground frame (forward = away from the camera), so a mate is never between the camera and the player
      const cam = view.camera.position, cx = p.x - cam.x, cz = p.z - cam.z, cl = Math.hypot(cx, cz) || 1, ux = cx / cl, uz = cz / cl;
      mates.forEach((m, i) => {
        if (m.g.parent !== root.parent) root.parent!.add(m.g);
        const [sx, sz] = SLOT[i % SLOT.length];
        // right = (uz, -ux); target = player + right*sx + forward*sz
        const tx = p.x + uz * sx + ux * sz, tz = p.z - ux * sx + uz * sz;
        if (Number.isNaN(m.x)) { m.x = tx; m.z = tz; }
        const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
        if (d > 12) { m.x = tx; m.z = tz; } // the player teleported: jump along
        const v = d < 0.15 ? 0 : Math.min(6.5, d * 3.2);
        if (d > 1e-6 && v > 0) { m.x += (dx / d) * Math.min(d, v * dt); m.z += (dz / d) * Math.min(d, v * dt); }
        m.speed += (v - m.speed) * Math.min(1, dt * 8);
        const face = m.speed > 0.4 ? Math.atan2(dx, dz) : Math.atan2(p.fx || 0, p.fz || 1);
        let dr = face - m.ry; dr -= Math.round(dr / (2 * Math.PI)) * 2 * Math.PI;
        m.ry += dr * Math.min(1, dt * 10);
        const run = Math.min(1, Math.max(0, (m.speed - 2.0) / 1.5)), walk = Math.min(1, m.speed / 0.8) * (1 - run);
        const rate = run > walk ? m.speed / 5.2 / Math.max(0.01, m.pup.duration('Running_A')) : m.speed / 1.5 / Math.max(0.01, m.pup.duration('Walking_A'));
        m.phase += rate * dt;
        const idleF = (performance.now() / 1000 / Math.max(0.01, m.pup.duration('Idle_B'))) + i * 0.37;
        m.pup.pose(new Map<string, [number, number]>([['Idle_B', [idleF, 1 - walk - run]], ['Walking_A', [m.phase, walk]], ['Running_A', [m.phase, run]]]));
        m.g.position.set(m.x, root.position.y, m.z); m.g.rotation.set(0, m.ry, 0);
      });
    },
  };
}
