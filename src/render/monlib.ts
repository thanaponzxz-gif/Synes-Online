// EXPERIMENT (ADR-015, REQ-015; owner 2026-11-29 "ทำไมไม่เอามอนที่โหลดมา สุ่มๆ เยอะๆ หลายๆแบบ"): with ?dense, small enemies are DRAWN with
// models from the downloaded Quaternius "Ultimate Monsters" pack (CC0 per its License.txt), a different one per enemy.
// Render only: the sim still runs puffcap / thornling (hit radius, HP, attacks, telegraphs unchanged). Off by default: without ?dense
// nothing here is loaded. The model files are NOT in the repo (.gitignore); a missing file just leaves that species out, and with no
// file at all the current models stay. Models are used as shipped: which species, colours, sizes and VFX are team A's design work.
import { AnimationAction, AnimationClip, AnimationMixer, Box3, Group, LoopOnce, LoopRepeat, Vector3, type Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { SKELETONS, SKELETON_CLIPS, kayKitClips, kayKitModel } from '../exp/kaykit.ts';

type Slot = 'idle' | 'walk' | 'attack' | 'hit' | 'death';
const SLOTS: Slot[] = ['idle', 'walk', 'attack', 'hit', 'death'];
const CLIPS: Record<'Blob' | 'Big' | 'Flying' | 'Skel', Record<Slot, string>> = {
  Skel: SKELETON_CLIPS, // KayKit Skeletons 1.1 + Character Animations 1.1 (CC0; owner 2026-12-01, src/exp/kaykit.ts)
  Blob: { idle: 'Idle', walk: 'Walk', attack: 'Bite_Front', hit: 'HitRecieve', death: 'Death' },
  Big: { idle: 'Idle', walk: 'Walk', attack: 'Punch', hit: 'HitReact', death: 'Death' },
  Flying: { idle: 'Flying_Idle', walk: 'Fast_Flying', attack: 'Headbutt', hit: 'HitReact', death: 'Death' },
};
/** the 13 picked in docs/qa/monster-asset-audit-2026-11-29.md §7 (team B shortlist, not a design) */
const FILES = ['Blob_Mushnub', 'Blob_Mushnub_Evolved', 'Blob_GreenSpikyBlob', 'Big_MushroomKing', 'Blob_Alien', 'Blob_GreenBlob', 'Flying_Hywirl', 'Big_Alien',
  'Flying_Armabee_Evolved', 'Flying_Armabee', 'Flying_Goleling', 'Blob_PinkBlob', 'Flying_Ghost'];
/** placeholder sizes: model extent (largest of w/h/d; height for Big) as a multiple of the enemy's hit radius */
const SIZE = { Blob: 2.2, Big: 3.2, Flying: 2.4, Skel: 3.4 } as const;
const FADE = 0.12;

export interface Species { name: string; cat: keyof typeof CLIPS; scene: Object3D; clips: Record<Slot, AnimationClip | null>; unit: number; lift: number }
const species: Species[] = [];
/** stage-only species (FROST_FILES): never in the shared pool, so the other stages keep their exact picks */
const extra: Species[] = [];
/** start-flow 1b (2026-12-05): the shared load as one promise, so a second call (the title card's early load, then the run) waits for
 *  the same result instead of returning early with what had arrived so far; a load that found nothing at all is asked again next time */
let baseLoad: Promise<void> | null = null;
const extraLoad = new Map<string, Promise<void>>();
/** start screen v2 loading %: files finished / files asked for by the shared loads, and one listener (told the state at once) */
const prog = { done: 0, total: 0 };
let progFn: ((done: number, total: number) => void) | null = null;
export function onMonlibProgress(fn: (done: number, total: number) => void) { progFn = fn; fn(prog.done, prog.total); }
const asked = (n: number) => { prog.total += n; progFn?.(prog.done, prog.total); };
const finished = <T,>(v: T) => { prog.done++; progFn?.(prog.done, prog.total); return v; };

/** Loads whatever files are present, once. Never throws. Returns how many species are usable. `more` = stage-only files
 *  (FROST_FILES) loaded into their own list: only a makeMonlib() call whose `only` names them draws them. */
export async function loadMonlib(base = './assets/models/monlib/', skeletons = true, more: readonly string[] = []): Promise<number> {
  const loader = new GLTFLoader();
  const add = more.filter((f) => !extraLoad.has(f));
  if (add.length) {
    const p = (async () => {
      const got: Species[] = [];
      asked(add.length);
      await Promise.all(add.map(async (f) => { const s = finished(await loadOne(loader, base, f)); if (s) got.push(s); }));
      got.sort((a, b) => more.indexOf(a.name) - more.indexOf(b.name));
      extra.push(...got);
    })();
    for (const f of add) extraLoad.set(f, p);
    await p;
  }
  await Promise.all(more.map((f) => extraLoad.get(f)));
  baseLoad ??= loadBase(loader, base, skeletons).then(() => { if (!species.length) baseLoad = null; });
  await baseLoad;
  return species.length + extra.length;
}
async function loadBase(loader: GLTFLoader, base: string, skeletons: boolean) {
  asked(FILES.length + (skeletons ? SKELETONS.length : 0));
  await Promise.all(FILES.map(async (f) => { const s = finished(await loadOne(loader, base, f)); if (s) species.push(s); }));
  if (skeletons) { // owner 2026-12-01: the KayKit skeletons join the pool (?kkmon=0 = without them)
    const clips = await kayKitClips();
    await Promise.all(SKELETONS.map(async (f) => {
      const m = finished(await kayKitModel('skel', f));
      if (!m || !clips.size) return;
      const c = {} as Record<Slot, AnimationClip | null>;
      for (const s of SLOTS) c[s] = clips.get(CLIPS.Skel[s]) ?? null;
      if (c.idle) species.push({ name: f, cat: 'Skel', scene: m.scene, clips: c, unit: SIZE.Skel / m.height, lift: 0 });
    }));
  }
  const order = [...FILES, ...SKELETONS] as string[];
  species.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name)); // same pick for the same enemy id on every run
}
/** one Quaternius file as a species, or null (not on this machine, no idle clip, empty) */
async function loadOne(loader: GLTFLoader, base: string, f: string): Promise<Species | null> {
  try {
    const gltf = await loader.loadAsync(base + f + '.gltf');
    const cat = f.slice(0, f.indexOf('_')) as keyof typeof CLIPS;
    const clips = {} as Record<Slot, AnimationClip | null>;
    for (const s of SLOTS) clips[s] = AnimationClip.findByName(gltf.animations, CLIPS[cat][s]) ?? null;
    if (!clips.idle) throw new Error('no idle clip');
    gltf.scene.updateMatrixWorld(true);
    const size = new Box3().setFromObject(gltf.scene).getSize(new Vector3());
    const ext = cat === 'Big' ? size.y : Math.max(size.x, size.y, size.z);
    if (!(ext > 0)) throw new Error('empty model');
    gltf.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; } });
    return { name: f, cat, scene: gltf.scene, clips, unit: SIZE[cat] / ext, lift: cat === 'Flying' ? 0.55 : 0 };
  } catch { return null; } // file not on this machine: that species is skipped
}
export const monlibSpecies = () => species.map((s) => s.name);

/** what view.ts / puppetCull.ts drive: a library picture (MonlibPuppet) or a stage-2 trial model (s2mons.ts S2Puppet) */
export interface LibPuppet {
  readonly model: Group; readonly species: string; readonly extent: number;
  update(alive: boolean, st: string, flash: number, dt: number, animate?: boolean): void;
  catchUp(): void;
}

/** One animated copy, driven by the enemy states the view already reads. */
export class MonlibPuppet implements LibPuppet {
  readonly model = new Group();
  readonly species: string;
  /** the model's largest size in metres (its feet at the actor's position): puppetCull.ts tests this much around it against the view */
  readonly extent: number;
  private mixer: AnimationMixer;
  private actions = {} as Record<Slot, AnimationAction | null>;
  private cur: Slot | null = null;
  private prevState = ''; private prevFlash = 0; private prevAlive = true;
  private shot: Slot | null = null; private shotT = 0;
  /** clip time not yet given to the mixer while the puppet was off screen (puppetCull.ts) */
  private wait = 0;

  constructor(s: Species, radius: number) {
    const body = cloneSkinned(s.scene); // own skeleton per copy; geometry and material are shared
    body.scale.multiplyScalar(s.unit * radius); body.position.y = s.lift;
    this.species = s.name; this.model.name = 'monlib'; this.model.add(body);
    this.extent = SIZE[s.cat] * radius + s.lift;
    this.mixer = new AnimationMixer(body);
    for (const k of SLOTS) {
      const clip = s.clips[k];
      if (!clip) { this.actions[k] = null; continue; }
      const act = this.mixer.clipAction(clip), once = k !== 'idle' && k !== 'walk';
      act.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity); act.clampWhenFinished = once;
      this.actions[k] = act;
    }
    this.play('idle', 0);
  }
  private play(k: Slot, fade = FADE) {
    const name: Slot = this.actions[k] ? k : 'idle';
    if (this.cur === name && (name === 'idle' || name === 'walk')) return;
    this.catchUp(); // off screen: bring the clock up to now first, so the fade starts when it would have
    const next = this.actions[name]!, prev = this.cur ? this.actions[this.cur] : null;
    next.reset().play();
    if (prev && prev !== next) { if (fade > 0) prev.crossFadeTo(next, fade, false); else prev.stop(); }
    this.cur = name;
  }
  /** give the mixer the clip time it waited while off screen (a one-off shot from another camera) */
  catchUp() { if (this.wait > 0) { this.mixer.update(this.wait); this.wait = 0; } }
  private oneShot(k: Slot) { this.shot = k; this.shotT = this.actions[k]?.getClip().duration ?? 0; this.play(k); }
  /** `flash` = the view's hit-flash timer (set when the actor is hit). `animate` false = off screen: the clip choices still follow
   *  the states every frame, but the mixer (the pose) waits and catches up with the whole time when the puppet is drawn again */
  update(alive: boolean, st: string, flash: number, dt: number, animate = true) {
    if (!alive) { if (this.prevAlive) { this.shot = null; this.play('death'); } }
    else {
      const strike = st === 'hop' || st === 'rush';
      if (strike && this.prevState !== st) this.oneShot('attack');
      else if (flash > this.prevFlash && !strike && st !== 'windup' && this.shot !== 'attack') this.oneShot('hit');
      if (this.shot) { this.shotT -= dt; if (this.shotT <= 0) this.shot = null; }
      if (!this.shot) this.play(st === 'approach' ? 'walk' : 'idle');
    }
    this.prevAlive = alive; this.prevState = st; this.prevFlash = flash;
    if (animate) { this.mixer.update(dt + this.wait); this.wait = 0; } else this.wait += dt;
  }
}

/** which species draws an enemy: owner 2026-12-01 "ต้องการกรุ้ปตัวที่เหมือนกัน 3 ตัวต่อกลุ่ม" — every enemy of one sim group and one kind
 *  looks the same (a group the level mixes keeps one look per kind); with no group, one per enemy id as before. Picture only */
export function speciesIndex(n: number, id: number, group?: string, kind?: string): number {
  if (n <= 0) return -1;
  if (!group) return ((Math.imul(id ^ 0x9e3779b1, 0x85ebca6b) >>> 0) >>> 8) % n;
  let h = 0x811c9dc5; // FNV-1a of "group/kind"
  for (const ch of `${group}/${kind ?? ''}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return (Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0) % n;
}

/** one species per group + kind, and no two groups the same while an unused species is left (a hash alone gave two groups of six
 *  the same look). Kept across rounds, so a group keeps its look; the enemies are added in the sim's order, so the picks are the same
 *  on every run */
export class GroupLooks {
  private picks = new Map<string, number>();
  pick(n: number, id: number, group?: string, kind?: string): number {
    if (n <= 0 || !group) return speciesIndex(n, id, group, kind);
    const key = `${group}/${kind ?? ''}`, had = this.picks.get(key);
    if (had !== undefined && had < n) return had;
    const used = new Set(this.picks.values()), start = speciesIndex(n, id, group, kind);
    let i = start;
    for (let k = 0; k < n && used.has(i); k++) i = (start + k + 1) % n;
    if (used.has(i)) i = start; // every species is in use: share
    this.picks.set(key, i);
    return i;
  }
}
const looks = new GroupLooks(), onlyLooks = new Map<string, GroupLooks>();

/** DES-023 §2 (team B pick, placeholder for team A): the library monsters drawn on the stage 2 frost lake: the violet and the dark
 *  violet flyers (one draw call each, dark shapes read well on snow); no red, no green. The white KayKit skeletons were tried and
 *  dropped for draw calls: 3-6 meshes each (+14 to +40 calls on this stage, docs/qa/stage2-frost).
 *  2026-12-04 (owner ADR-022 "มอนเพิ่มได้"): + the two Yetis (white fur, ice-blue face) and the dark-navy round flyer Glub of the
 *  same Quaternius pack (one mesh, one material each, used as shipped): 5 species for the stage's 5 group + kind looks, so no two
 *  groups share one. They are stage-only files (FROST_FILES), loaded on this stage only. */
export const FROST_FILES: readonly string[] = ['Blob_Yeti', 'Big_Yeti', 'Flying_Glub'];
export const FROST_SPECIES: readonly string[] = ['Flying_Hywirl', 'Flying_Ghost', ...FROST_FILES];

/** a library picture for this enemy, or null when no file is available (the current model is used). `only` = draw only these
 *  species (falls back to the whole pool when none of them is on this machine) */
export function makeMonlib(id: number, radius: number, group?: string, kind?: string, only?: readonly string[]): MonlibPuppet | null {
  if (!species.length && !extra.length) return null;
  const pool = only ? [...species, ...extra].filter((s) => only.includes(s.name)) : species;
  if (!pool.length || pool === species) return species.length ? new MonlibPuppet(species[looks.pick(species.length, id, group, kind)], radius) : null;
  const key = only!.join(','), gl = onlyLooks.get(key) ?? onlyLooks.set(key, new GroupLooks()).get(key)!;
  return new MonlibPuppet(pool[gl.pick(pool.length, id, group, kind)], radius);
}
