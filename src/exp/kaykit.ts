// KayKit characters in the Seyrin build (owner order 2026-12-01: "ไฟล์ตัวละครฟรีจาก KayKit ที่มีกระดูกและอนิเมชั่นที่โหลดมา เอามาใช้";
// picked: skeletons as monsters, adventurers as the player and as companions, the animations for them). Kay Lousberg's KayKit
// Adventurers 2.0 / Skeletons 1.1 / Character Animations 1.1, CC0 per each pack's License.txt (public/assets/models/kaykit/).
// Presentation only: the sim, hit radii, timings and rewards are unchanged; nothing here goes back to the sim.
// Team B chose the clip mapping, sizes and companion count in team A's place (ADR-016 scope: a direct owner order); team A
// reviews it afterwards and the owner approves each asset before it counts as final (CLAUDE.md 5.2).
//   ?player=knight|barbarian|mage|ranger|rogue|rogue_hooded  the player is drawn with that adventurer (default: Seyrin)
//   ?party=2  two adventurers follow the player (default since 2026-12-03: none, owner order)   ?kkmon=0  no skeleton monsters
import { AdditiveAnimationBlendMode, AnimationAction, AnimationClip, AnimationMixer, AnimationUtils, Box3, Group, LoopRepeat, Object3D, Vector3, type BufferGeometry, type Material, type Mesh, type SkinnedMesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { World } from '../../shared/sim/world.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import type { View } from '../render/view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { HeroAnimator, heroTick, type ClipPose } from '../seyrin/animPlan.ts';
import { FULL_CLIPS, FPS } from '../seyrin/spec.ts';
import { heroClock } from '../seyrin/hitStop.ts';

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

/** Seyrin's 20 clip names (spec.ts) -> the KayKit clip drawn for it: the companions' and the fallback moves */
const HERO_MAP: Record<string, string> = {
  idle: 'Idle_A', ready: 'Idle_B', walk: 'Walking_A', run: 'Running_A',
  attack_01: 'Melee_1H_Attack_Slice_Diagonal', attack_02: 'Melee_1H_Attack_Slice_Horizontal', attack_03: 'Melee_1H_Attack_Jump_Chop',
  dodge_f: 'Dodge_Forward', dodge_b: 'Dodge_Backward', dodge_l: 'Dodge_Left', dodge_r: 'Dodge_Right',
  skill_shadow_thread: 'Melee_1H_Attack_Stab', skill_echo_needle: 'Throw', skill_chime_storm: 'Throw', skill_resonant_knot: 'Melee_2H_Attack_Spin', skill_spin_slash: 'Melee_2H_Attack_Spinning',
  ult_lumen_loom: 'Melee_2H_Attack_Spinning', potion: 'Interact', hit_add: 'Hit_A', down: 'Death_A', respawn: 'Spawn_Ground', victory: 'Cheering',
};

/** DES-021 option A (owner 2026-12-01 "แบบ A ก่อน"; team B in team A's place, ADR-016): every adventurer draws its own moves; the sim,
 *  hit areas, timings and numbers stay Seyrin's. A move is one or more parts; a part maps the clip tick k of Seyrin's clip (0 = the
 *  action's start tick) to a time in a KayKit clip:
 *   - `hit` + `at`: the impact pose `at` (s; measured as the fastest hand of the clip) is on screen on Seyrin's hit / release tick
 *     `hit` and held one tick (as Seyrin's poseHolds); before it the clip runs from `from` (default: at most MAX_SPEED x real time),
 *     after it at `speed` (default POST_SPEED) until the clip ends
 *   - otherwise the clip runs from `from` at `speed` (x real time)
 *  `k0` = the clip tick a part starts on (a later part takes over with a one-tick blend). */
export interface Part { clip: string; k0?: number; hit?: number; at?: number; from?: number; speed?: number; loop?: boolean }
export type Move = Part | readonly Part[];
const MAX_SPEED = 2.4, POST_SPEED = 1.4;
/** the hit / release ticks the moves lead up to are Seyrin's (tuning.ts NINJA, spec.ts markers): combo 5 / 5 / 9, needle 5, storm
 *  field 10, knot 14, ult 9 / 15 / 21. The chime storm has no clip of its own in the plan (it plays skill_echo_needle): the pose's
 *  `act` tells them apart (slot skill_chime_storm). Moves every adventurer shares: */
const SHARED: Record<string, Move> = {
  potion: { clip: 'Use_Item', speed: 2.4 }, hit_add: { clip: 'Hit_A', speed: 1.5 },
  respawn: { clip: 'Spawn_Air', from: 0.85, speed: 1.5 },
  // DES-025 slot 1 (spin_slash, 18 ticks, hits on 6 and 12): everyone turns on the spot; the plan plays it on skill_echo_needle's 18 ticks
  skill_spin_slash: { clip: 'Melee_2H_Attack_Spinning', speed: 1.7, loop: true },
};
export const KIT: Record<string, Record<string, Move>> = {
  Knight: { // sword and shield: straight cuts, a shield bash, a slam for the field
    attack_01: { clip: 'Melee_1H_Attack_Slice_Diagonal', hit: 5, at: 0.42 }, attack_02: { clip: 'Melee_1H_Attack_Slice_Horizontal', hit: 5, at: 0.27 },
    attack_03: { clip: 'Melee_1H_Attack_Chop', hit: 9, at: 0.58 },
    skill_echo_needle: { clip: 'Melee_Block_Attack', hit: 5, at: 0.37 }, skill_chime_storm: { clip: 'Melee_1H_Attack_Jump_Chop', hit: 10, at: 0.73 },
    skill_resonant_knot: { clip: 'Melee_2H_Attack_Slice', hit: 14, at: 0.38 },
    ult_lumen_loom: [{ clip: 'Melee_1H_Attack_Slice_Diagonal', hit: 6, at: 0.42 }, { clip: 'Melee_1H_Attack_Slice_Horizontal', k0: 9, hit: 12, at: 0.27 }, { clip: 'Melee_1H_Attack_Jump_Chop', k0: 14, hit: 18, at: 0.73 }],
  },
  Barbarian: { // axe and round shield: heavy chops, a thrown axe, a spin for the field
    attack_01: { clip: 'Melee_1H_Attack_Chop', hit: 6, at: 0.58 }, attack_02: { clip: 'Melee_1H_Attack_Slice_Horizontal', hit: 6, at: 0.27 }, // DES-035: heavier, slower swings
    attack_03: { clip: 'Melee_1H_Attack_Jump_Chop', hit: 11, at: 0.73 },
    skill_echo_needle: { clip: 'Throw', hit: 5, at: 0.62 }, skill_chime_storm: { clip: 'Melee_2H_Attack_Spin', hit: 10, at: 1.17 },
    skill_resonant_knot: { clip: 'Melee_2H_Attack_Chop', hit: 14, at: 0.82 },
    ult_lumen_loom: [{ clip: 'Melee_2H_Attack_Spin', hit: 6, at: 1.17 }, { clip: 'Melee_2H_Attack_Spinning', k0: 9, speed: 1.6, loop: true }],
  },
  Mage: { // staff: swipes up close, a bolt, the staff struck down for the field, a raised charge then a blast
    attack_01: { clip: 'Melee_2H_Attack_Slice', hit: 5, at: 0.38 }, attack_02: { clip: 'Melee_2H_Attack_Stab', hit: 5, at: 0.38 },
    attack_03: { clip: 'Melee_2H_Attack_Chop', hit: 9, at: 0.82 },
    skill_echo_needle: { clip: 'Ranged_Magic_Shoot', hit: 5, at: 0.08 }, skill_chime_storm: { clip: 'Ranged_Magic_Summon', hit: 10, at: 2.92 },
    skill_resonant_knot: [{ clip: 'Ranged_Magic_Raise', speed: 1.5 }, { clip: 'Ranged_Magic_Shoot', k0: 12, hit: 14, at: 0.08 }],
    ult_lumen_loom: { clip: 'Ranged_Magic_Spellcasting_Long', speed: 2.2 },
  },
  Ranger: { // dagger up close, the bow for the skills
    run: { clip: 'Running_HoldingBow', loop: true },
    attack_01: { clip: 'Ranged_Bow_Release', hit: 4, at: 0.07 }, attack_02: { clip: 'Ranged_Bow_Release', hit: 4, at: 0.07 }, // DES-035: the ranger shoots every step
    attack_03: { clip: 'Ranged_Bow_Release', hit: 7, at: 0.07 },
    skill_echo_needle: { clip: 'Ranged_Bow_Release', hit: 5, at: 0.07 }, skill_chime_storm: { clip: 'Ranged_Bow_Release_Up', hit: 10, at: 0.07 },
    skill_resonant_knot: [{ clip: 'Ranged_Bow_Draw', speed: 2.4 }, { clip: 'Ranged_Bow_Release', k0: 12, hit: 14, at: 0.07 }],
    ult_lumen_loom: [{ clip: 'Ranged_Bow_Release', hit: 6, at: 0.07 }, { clip: 'Ranged_Bow_Release', k0: 10, hit: 12, at: 0.07 }, { clip: 'Ranged_Bow_Release', k0: 16, hit: 18, at: 0.07 }],
  },
  Rogue: { // two daggers: quick stabs, a thrown blade, a spin
    attack_01: { clip: 'Melee_1H_Attack_Stab', hit: 4, at: 0.40 }, attack_02: { clip: 'Melee_Dualwield_Attack_Slice', hit: 4, at: 0.55 }, // DES-035: quicker stabs
    attack_03: { clip: 'Melee_Dualwield_Attack_Stab', hit: 7, at: 0.38 },
    skill_echo_needle: { clip: 'Throw', hit: 5, at: 0.62 }, skill_chime_storm: { clip: 'Melee_Dualwield_Attack_Chop', hit: 10, at: 0.55 },
    skill_resonant_knot: { clip: 'Melee_2H_Attack_Spin', hit: 10, at: 1.17 }, // DES-035: the rogue's knot lands on 10
    ult_lumen_loom: [{ clip: 'Melee_Dualwield_Attack_Slice', hit: 6, at: 0.55 }, { clip: 'Melee_Dualwield_Attack_Chop', k0: 9, hit: 12, at: 0.55 }, { clip: 'Melee_Dualwield_Attack_Stab', k0: 15, hit: 18, at: 0.38 }],
  },
  Rogue_Hooded: { // dagger and crossbow (aimed with the bow clips: they hold the left hand forward, where the crossbow is), a trap set
    attack_01: { clip: 'Melee_1H_Attack_Slice_Diagonal', hit: 5, at: 0.42 }, attack_02: { clip: 'Melee_1H_Attack_Slice_Horizontal', hit: 5, at: 0.27 },
    attack_03: { clip: 'Melee_Unarmed_Attack_Kick', hit: 9, at: 0.33 },
    skill_echo_needle: { clip: 'Ranged_Bow_Release', hit: 5, at: 0.07 }, skill_chime_storm: { clip: 'PickUp', hit: 6, at: 0.57 }, // DES-035: the hooded rogue sets the circle on 6
    skill_resonant_knot: { clip: 'Ranged_Bow_Release', hit: 14, at: 0.07 },
    ult_lumen_loom: [{ clip: 'Throw', hit: 6, at: 0.62 }, { clip: 'Throw', k0: 8, hit: 12, at: 0.62 }, { clip: 'Throw', k0: 14, hit: 18, at: 0.62 }],
  },
};
/** adventurers whose moves need the bow / crossbow / magic clips */
const RANGED = new Set(['Mage', 'Ranger', 'Rogue_Hooded']);

/** clip time (s) of one part at Seyrin clip tick k */
export function partTime(pt: Part, k: number, dur: number): number {
  const k0 = pt.k0 ?? 0, end = Math.max(0, dur - 1e-3);
  if (pt.hit !== undefined && pt.at !== undefined) {
    const from = pt.from ?? Math.max(0, pt.at - (MAX_SPEED * (pt.hit - k0)) / FPS);
    if (k <= pt.hit) return pt.hit > k0 ? from + ((pt.at - from) * Math.max(0, k - k0)) / (pt.hit - k0) : pt.at;
    if (k <= pt.hit + 1) return pt.at;
    return Math.min(end, pt.at + ((k - pt.hit - 1) / FPS) * (pt.speed ?? POST_SPEED));
  }
  const t = (pt.from ?? 0) + (Math.max(0, k - k0) / FPS) * (pt.speed ?? 1);
  return pt.loop ? t : Math.min(end, t);
}
/** the part(s) a move shows at clip tick k, with weights; a later part takes over within one tick */
export function movePartsAt(m: Move, k: number): [Part, number][] {
  const parts: readonly Part[] = Array.isArray(m) ? m : [m as Part];
  let i = 0;
  while (i + 1 < parts.length && (parts[i + 1].k0 ?? 0) <= k) i++;
  const u = k - (parts[i].k0 ?? 0);
  return i > 0 && u < 1 ? [[parts[i - 1], 1 - u], [parts[i], u]] : [[parts[i], 1]];
}

/** clips that play once and hold their last pose */
const HOLD = new Set(['Death_A', 'Death_B', 'Skeletons_Death']);
const SPEC_S: Record<string, number> = Object.fromEntries(FULL_CLIPS.map((c) => [c.name, c.ticks / FPS]));
/** world height of a drawn adventurer (Seyrin is judged at 1.5 m) and of a companion */
const HERO_H = 1.5, MATE_H = 1.35;
/** the actor root is drawn at 1.22 (view.ts) */
const ACTOR_SCALE = 1.22;

const loader = new GLTFLoader();
const RANGED_FILE = 'Rig_Medium_CombatRanged';
let clipsP: Promise<Map<string, AnimationClip>> | null = null, rangedP: Promise<Map<string, AnimationClip>> | null = null;
/** the sim moves the body in a dodge: the dodge clips keep their hips over the feet (their own sideways / forward travel is cut) */
function prepClips(clips: Map<string, AnimationClip>) {
  for (const n of ['Dodge_Forward', 'Dodge_Backward', 'Dodge_Left', 'Dodge_Right']) {
    const c = clips.get(n); if (!c) continue;
    for (const t of c.tracks) {
      if (!/^hips\.position$/i.test(t.name)) continue;
      const v = t.values, x0 = v[0], z0 = v[2];
      for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
    }
  }
}
const charP = new Map<string, Promise<KKModel | null>>();
const gearP = new Map<string, Promise<Object3D | null>>();
/** one weapon file, loaded once; null = missing (the character is then drawn without it) */
function gearModel(name: string): Promise<Object3D | null> {
  if (!gearP.has(name)) gearP.set(name, loader.loadAsync(`${BASE}gear/${name}.glb`).then((g) => {
    g.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; } });
    return g.scene;
  }).catch(() => { gearP.delete(name); return null; })); // start-flow 1b: a failed load is asked again next time, not remembered as missing
  return gearP.get(name)!;
}
/** the weapons in the hands (before the copies are made, so every copy carries them); each gets two empty markers at its grip and
 *  its far end, for the combo trail (the left-hand pair only for a look with two trails, DES-021 §4.2) */
async function attachGear(scene: Object3D, name: string) {
  const list = GEAR[name]; if (!list) return;
  const slots = ['r', 'l'].map((s) => { let b: Object3D | undefined; scene.traverse((o) => { if (!b && /^handslot\.?/i.test(o.name) && o.name.toLowerCase().endsWith(s)) b = o; }); return b; });
  const ws = await Promise.all(list.map(gearModel));
  ws.forEach((w, i) => {
    const bone = slots[i]; if (!w || !bone) return;
    const c = w.clone(true); c.name = `kk_gear_${i ? 'l' : 'r'}`; bone.add(c);
    const box = new Box3().setFromObject(w), size = box.getSize(new Vector3()), ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    const far = Math.abs(box.max[ax]) >= Math.abs(box.min[ax]) ? box.max[ax] : box.min[ax];
    const base = new Object3D(), tip = new Object3D(), k = i ? '2' : ''; base.name = `kk_blade${k}_base`; tip.name = `kk_blade${k}_tip`;
    tip.position[ax] = far; c.add(base, tip);
  });
}
interface KKModel { name: string; scene: Object3D; height: number }

/** every clip of the six animation files, by name; loaded once (a missing file is skipped). `ranged` adds the bow / crossbow / magic
 *  clips of the same pack (1 MB), loaded only when a character that uses them is picked (DES-021 option A, owner 2026-12-01) */
export function kayKitClips(ranged = false): Promise<Map<string, AnimationClip>> {
  clipsP ??= (async () => {
    const out = new Map<string, AnimationClip>();
    await Promise.all(ANIM_FILES.map(async (f) => {
      try { for (const c of (await loader.loadAsync(`${BASE}anim/${f}.glb`)).animations) if (!out.has(c.name)) out.set(c.name, c); }
      catch { /* not on this machine */ }
    }));
    prepClips(out);
    if (!out.size) clipsP = null; // start-flow 1b: nothing arrived (offline?): asked again next time
    return out;
  })();
  if (!ranged) return clipsP;
  rangedP ??= clipsP.then(async (base) => {
    const out = new Map(base);
    try { for (const c of (await loader.loadAsync(`${BASE}anim/${RANGED_FILE}.glb`)).animations) if (!out.has(c.name)) out.set(c.name, c); }
    catch { /* not on this machine: the moves fall back to the melee clips */ }
    return out;
  });
  return rangedP;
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
    } catch { charP.delete(key); return null; } // start-flow 1b: a failed load is asked again next time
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

/** the legs (and hips) of the KayKit rig; the rest is the upper body. The flinch is added on spine, chest and head only. */
const LOWER_TRACK = /^(root|hips|upperleg[lr]|lowerleg[lr]|foot[lr]|toes[lr])\./;
const ADD_TRACK = /^(spine|chest|head)\./;
type Grp = 'F' | 'U' | 'L' | 'A';
const groupClips = new WeakMap<AnimationClip, Partial<Record<Grp, AnimationClip>>>();
/** a clip cut to one body group: U = upper body, L = legs, A = the upper chain as an additive layer (relative to its first frame) */
function groupClip(c: AnimationClip, g: Grp): AnimationClip {
  if (g === 'F') return c;
  const cache = groupClips.get(c) ?? (groupClips.set(c, {}), groupClips.get(c)!);
  if (!cache[g]) {
    const keep = (n: string) => g === 'L' ? LOWER_TRACK.test(n) : g === 'U' ? !LOWER_TRACK.test(n) : ADD_TRACK.test(n);
    const sub = new AnimationClip(`${c.name}#${g}`, c.duration, c.tracks.filter((t) => keep(t.name)).map((t) => t.clone()));
    cache[g] = g === 'A' ? AnimationUtils.makeClipAdditive(sub) : sub;
  }
  return cache[g]!;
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
  private act(name: string, g: Grp = 'F'): AnimationAction | null {
    const key = g === 'F' ? name : `${name}#${g}`;
    let a = this.acts.get(key);
    if (a) return a;
    const clip = this.clips.get(name);
    if (!clip) return null;
    a = this.mixer.clipAction(groupClip(clip, g));
    if (g === 'A') a.blendMode = AdditiveAnimationBlendMode;
    a.setLoop(LoopRepeat, Infinity); a.play(); a.paused = true; a.setEffectiveWeight(0);
    this.acts.set(key, a);
    return a;
  }
  duration(name: string) { return this.clips.get(name)?.duration ?? 0; }
  /** grip and far end of the right-hand weapon (combo trail), then those of the left-hand one when there is one; null = no weapon */
  blade(): readonly [Object3D, Object3D] | readonly [Object3D, Object3D, Object3D, Object3D] | null {
    const b = this.body.getObjectByName('kk_blade_base'), t = this.body.getObjectByName('kk_blade_tip');
    const b2 = this.body.getObjectByName('kk_blade2_base'), t2 = this.body.getObjectByName('kk_blade2_tip');
    return b && t ? (b2 && t2 ? [b, t, b2, t2] : [b, t]) : null;
  }
  /** draw this blend on the whole body: clip name -> [fraction 0..1 of the clip, weight]; every other clip gets weight 0 */
  pose(blend: ReadonlyMap<string, readonly [number, number]>) { this.poseGroups([['F', blend]]); }
  /** draw one blend per body group (U upper body, L legs, A additive flinch; F whole body) */
  poseGroups(groups: readonly (readonly [Grp, ReadonlyMap<string, readonly [number, number]>])[]) {
    const used = new Set<string>();
    for (const [g, blend] of groups) {
      for (const [n, [f, w]] of blend) {
        const a = this.act(n, g);
        if (!a) continue;
        used.add(g === 'F' ? n : `${n}#${g}`);
        const d = a.getClip().duration, q = HOLD.has(n) ? Math.min(1, f) : f - Math.floor(f);
        a.time = Math.min(d - 1e-4, Math.max(0, q * d)); a.setEffectiveWeight(w);
      }
    }
    for (const [n, a] of this.acts) if (!used.has(n)) a.setEffectiveWeight(0);
    this.mixer.update(0);
  }
}

/** the clip a monster plays, and whether it loops (used by monlib.ts) */
export const SKELETON_CLIPS = { idle: 'Skeletons_Idle', walk: 'Skeletons_Walking', attack: 'Melee_1H_Attack_Chop', hit: 'Hit_A', death: 'Skeletons_Death' } as const;

/** a plan group (poses summing to 1) as KayKit clips of character `who` (null = the shared map): clip -> [fraction, weight];
 *  same-clip poses merge and the heaviest one sets the time. A clip this machine lacks falls back to the shared map. */
export function toBlend(poses: readonly ClipPose[], who: string | null = null, clips: ReadonlyMap<string, AnimationClip> | null = null): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>(), best = new Map<string, number>();
  const put = (clip: string, f: number, w: number) => {
    if (w <= 0) return;
    const cur = out.get(clip);
    if (!cur) { out.set(clip, [f, w]); best.set(clip, w); return; }
    cur[1] += w;
    if (w > best.get(clip)!) { cur[0] = f; best.set(clip, w); }
  };
  for (const p of poses) {
    const slot = p.act === 'chime_storm' ? 'skill_chime_storm' : p.act === 'spin_slash' ? 'skill_spin_slash' : p.clip;
    const move = (who && KIT[who]?.[slot]) || SHARED[slot];
    const parts = move ? movePartsAt(move, p.time * FPS) : null;
    if (parts && (!clips || parts.every(([pt]) => clips.has(pt.clip)))) {
      for (const [pt, w] of parts) { const d = clips?.get(pt.clip)?.duration ?? 1; put(pt.clip, partTime(pt, p.time * FPS, d) / d, p.weight * w); }
      continue;
    }
    const k = HERO_MAP[slot] ?? HERO_MAP[p.clip]; if (!k) continue;
    put(k, SPEC_S[p.clip] ? p.time / SPEC_S[p.clip] : 0, p.weight); // loops and the moves with no part: the clip stretched to Seyrin's
  }
  return out;
}

export function playerChoice(q: URLSearchParams | string | null): (typeof ADVENTURERS)[number] | null {
  const v = ((typeof q === 'string' || q === null ? q : q.get('player')) ?? '').toLowerCase();
  return ADVENTURERS.find((a) => a.toLowerCase() === v) ?? null;
}

/** the title-screen picker (owner 2026-12-01 "เพิ่มตอนแรกให้เลือกตัวละครได้หลายตัว"): Seyrin first, then the six adventurers.
 *  DES-021 option A: each draws its own moves and names them its own way, but plays with the same sim, areas and numbers, so a
 *  skill slot does the same thing for everyone (1 = a straight shot with 3 charges, 2 = a field at the feet, 3 = a heavy hit in
 *  front, ult = 3 hits when the meter is full). Names: team B in team A's place (ADR-016), for team A's review. */
export interface PlayerPick { id: string; th: string; weapon: string; skills: readonly [string, string, string, string] }
export const PLAYER_PICKS: readonly PlayerPick[] = [
  { id: 'knight', th: 'อัศวิน', weapon: 'ดาบ + โล่', skills: ['หมุนฟันรอบตัว', 'ฟันตัดสิน', 'วงปฏิญาณ', 'ระฆังปราการ'] },
  { id: 'barbarian', th: 'นักรบเถื่อน', weapon: 'ขวาน + โล่กลม', skills: ['ขวานหมุนรอบตัว', 'ผ่าผลึก', 'พายุขวาน', 'คำรามป่าลูเมน'] },
  { id: 'mage', th: 'นักเวท', weapon: 'ไม้เท้า', skills: ['หมุนไม้เท้า', 'เสาแสง', 'ม่านปริซึม', 'คณะประสานดาว'] },
  { id: 'ranger', th: 'นักธนู', weapon: 'มีดสั้น + ธนู', skills: ['หมุนมีดรอบตัว', 'ศรกระจาย', 'ห่าศรปักพื้น', 'สายศรดาวหาง'] },
  { id: 'rogue', th: 'นักย่อง', weapon: 'มีดสั้นสองเล่ม', skills: ['คมหมุนรอบตัว', 'คมคู่', 'วงคมราตรี', 'ระฆังราตรีรัว'] },
  { id: 'rogue_hooded', th: 'นักย่องฮู้ด', weapon: 'มีดสั้น + หน้าไม้', skills: ['หมุนมีดรอบตัว', 'ยิงจ่อ', 'กับดักกระดิ่ง', 'ห่ามีดเงียบ'] },
];
/** what each skill slot does (the same for every character in option A; Seyrin's numbers in tuning.ts NINJA) */
export const SLOT_TEXT: readonly string[] = [
  'หมุนฟันรอบตัว โดนทุกตัวที่อยู่ใกล้ 2 ครั้ง (ออโต้ใช้ได้)',
  'ท่าหนักด้านหน้า แรงขึ้นเมื่อศัตรูมึน ✦ (ออโต้ใช้ได้)',
  'วางวงพลังที่จุดที่ยืน ศัตรูในวงโดนต่อเนื่อง (กดเองเท่านั้น)',
  'ใช้เมื่อเกจเต็ม 4 ช่อง โจมตีด้านหน้า 3 ครั้ง',
];

/** the player drawn as a KayKit adventurer, driven by the same animation plan as Seyrin; null = files missing */
export async function loadKayKitPlayer(view: View, who: (typeof ADVENTURERS)[number], say: (t: string, fallback?: boolean) => void): Promise<SeyrinHero | null> {
  const [m, clips] = await Promise.all([kayKitModel('adv', who), kayKitClips(RANGED.has(who))]);
  const th = PLAYER_PICKS.find((p) => p.id === who.toLowerCase())?.th ?? who;
  if (!m || !clips.size) { say(`ไม่พบไฟล์ตัวละคร${th} · ใช้ตัวสำรอง`, true); return null; }
  say(`ตัวผู้เล่น: ${th} (KayKit, CC0) · REVIEW ยังไม่อนุมัติ`);
  const animator = new HeroAnimator();
  let pup: KKPuppet | null = null, holder: Group | null = null;
  const api: SeyrinHero = {
    blade: () => pup?.blade() ?? null,
    look: () => who.toLowerCase(),
    onRun(world) {
      holder?.removeFromParent();
      pup = new KKPuppet(m, clips, HERO_H);
      holder = new Group(); holder.name = 'kaykit-hero'; holder.add(pup.body);
      animator.reset();
      animator.observe(heroTick(world as unknown as NinjaWorld, []));
    },
    afterStep(world, events) { animator.observe(heroTick(world as unknown as NinjaWorld, events)); },
    beforeRender(world, alpha, dt) {
      if (!pup || !holder) api.onRun(world);
      const model = view.playerModel(world), root = model?.parent;
      if (!pup || !holder || !model || !root) return;
      if (holder.parent !== root) root.add(holder);
      model.visible = false;
      const plan = animator.sample(heroClock.at(world.tick - 2 + alpha)); // DES-045 §5: a Low hit-stop holds the player's own clock. The fall is the plan's `down` clip (sim ticks, held at its end)
      pup.poseGroups([['U', toBlend(plan.upper, who, clips)], ['L', toBlend(plan.lower, who, clips)], ['A', toBlend(plan.additive, who, clips)]]);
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
    look: () => inner?.look?.() ?? null,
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
