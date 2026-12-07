// T1 TRIAL (owner 2026-12-07 "อนุมัติ", docs/ASSETS.md row "มอนด่าน 2 ของเจ้าของ"): the owner's own stage-2 monsters (ADR-024),
// rigged on KayKit Rig_Large with retargeted KayKit CC0 clips + a stomp made through Blender MCP (ADR-029), drawn as the look of the
// frost lake's common enemies behind `?s2mons=1` (ruleset `ninja-stage2-2` only; off = the library pictures of monlib.ts as before).
// Render only: the sim (hit radius, HP, timings, damage, rings) is unchanged; the clips are timed from the actor's own countdowns.
// Real use needs the owner's approval again after he sees them in game. Team B picks below (mapping, size, timing rules, walk rate
// cap) are placeholders for team A to check (CLAUDE.md §0), listed in docs/HANDOFF.md.
//   puffcap (×13: cap bash + hop with a ring) -> golem `52ca`: both attacks are ground hits, drawn with its stomp
//   thornling (×3: thorn swipe + rush with a line ring) -> yeti `eade`: both drawn with its swipe
import { AnimationAction, AnimationClip, AnimationMixer, Box3, Group, LoopOnce, LoopRepeat, Vector3, type Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { NINJA, TICK } from '../../shared/data/tuning.ts';
import { NINJA_ENEMIES } from '../../shared/data/ninjaStage.ts';
import type { LibPuppet } from './monlib.ts';

export type S2Kind = 'puffcap' | 'thornling';
type Loco = 'idle' | 'walk';
export interface S2Look {
  /** species name the puppet reports (QA) */ name: string; file: string;
  /** the clip that draws both of the kind's attacks, and its impact frame at 30 fps (stomp: the foot lands, R6.RESULT.md; swipe:
   *  the fastest hand of the slash, the same rule as src/exp/kaykit.ts `at`) */ attack: string; impactFrame: number;
  /** planted-foot speed of the walk clip at scale 1 (m/s, R5/R6.RESULT.md): the walk plays at ground speed / (this × scale) */ footSpeed: number;
}
export const S2_LOOKS: Record<S2Kind, S2Look> = {
  puffcap: { name: 'S2_Golem_52ca', file: 'mon_s2_golem_52ca_game_v05.glb', attack: 'stomp', impactFrame: 28, footSpeed: 0.23 },
  thornling: { name: 'S2_Yeti_eade', file: 'mon_s2_yeti_eade_game_v03.glb', attack: 'swipe', impactFrame: 21, footSpeed: 0.427 },
};
/** model height as a multiple of the enemy's hit radius: the same rule as the library 'Big' monsters they replace (monlib.ts SIZE) */
export const S2_HEIGHT_PER_R = 3.2;
/** the walk never plays faster than this (team B): at the sims' 2.2 / 3.0 m/s a slide-free walk would need ×5.5 / ×4.5 */
export const WALK_RATE_MAX = 2.5;
/** below this ground speed (m/s) a walking actor stands (idle) */
const STAND = 0.25;
const FADE = 0.12, CLIP_FPS = 30;
/** sim constants the timing reads (read only) */
const HOP_S = 0.3; // World.puffcap(): the hop lasts 0.3 s after the tell (world.ts)
const RUSH = NINJA_ENEMIES.thornling.attacks.rush as { r: number; windup: number };
const RUSH_SPEED = (NINJA_ENEMIES.thornling as { rushSpeed: number }).rushSpeed;
/** rush: ticks from the dash's first tick until it reaches a player standing at the round's start range (startR -> body contact) */
export const RUSH_CONTACT_TICKS = Math.ceil((NINJA.mob.thornling.startR - NINJA_ENEMIES.thornling.radius - NINJA.radius) / (RUSH_SPEED * TICK));

/** ticks a sim countdown `st` takes to reach <= 0 when it loses one TICK per tick before the check (the sim's own float steps) */
export function ticksLeft(st: number): number {
  let n = 0;
  while (st > 0 && n < 600) { st -= TICK; n++; }
  return n;
}

/** Whole sim ticks from the actor's current state (as of its latest tick) to the attack's impact, or null when it is not in a timed
 *  attack. Impact = basic: its hit tick · hop: the landing (the end of the hop; its ring's damage comes 3 ticks before, so the visual
 *  is never early) · rush: the dash reaching a player who stood at the start range (RUSH_CONTACT_TICKS into the dash). */
export function impactTicks(a: { state: string; st: number; atk: string }): number | null {
  switch (a.state) {
    case 'windup':
      if (a.atk === 'basic') return Math.max(0, Math.round(a.st / TICK)); // NinjaWorld.common(): st = (hit - k) × TICK each tick
      if (a.atk === 'hop') return ticksLeft(a.st) + ticksLeft(HOP_S);
      if (a.atk === 'rush') return ticksLeft(a.st) + RUSH_CONTACT_TICKS;
      return null;
    case 'hop': return ticksLeft(a.st);
    case 'rush': return Math.max(0, RUSH_CONTACT_TICKS - Math.round((RUSH.r / RUSH_SPEED - a.st) / TICK));
    default: return null;
  }
}
/** the whole lead (tell start -> impact, ticks) of an attack, as impactTicks gives it on the tell's first tick */
export function leadTicks(kind: S2Kind, atk: string): number {
  if (atk === 'basic') return NINJA.mob[kind].basic.hit;
  if (atk === 'hop') return ticksLeft(NINJA_ENEMIES.puffcap.attacks.hop!.windup - HOP_S) + ticksLeft(HOP_S);
  return ticksLeft(RUSH.windup) + RUSH_CONTACT_TICKS;
}
/** clip time scale that puts the impact frame on the impact tick */
export const attackScale = (look: S2Look, lead: number) => (look.impactFrame / CLIP_FPS) / Math.max(TICK, lead * TICK);

interface S2Model { look: S2Look; scene: Object3D; clips: Map<string, AnimationClip>; height: number; extentPerUnit: number }
const models = new Map<S2Kind, S2Model>();
let loading: Promise<number> | null = null;

/** loads the two files once (never throws); returns how many kinds have a model */
export function loadS2Mons(base = './assets/models/stage2/'): Promise<number> {
  return (loading ??= (async () => {
    const loader = new GLTFLoader();
    await Promise.all((Object.keys(S2_LOOKS) as S2Kind[]).map(async (k) => {
      try {
        const gltf = await loader.loadAsync(base + S2_LOOKS[k].file);
        const clips = new Map(gltf.animations.map((c) => [c.name, c] as const));
        if (!clips.get('idle') || !clips.get(S2_LOOKS[k].attack)) return;
        gltf.scene.updateMatrixWorld(true);
        const size = new Box3().setFromObject(gltf.scene).getSize(new Vector3());
        if (!(size.y > 0)) return;
        gltf.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; } });
        models.set(k, { look: S2_LOOKS[k], scene: gltf.scene, clips, height: size.y, extentPerUnit: Math.max(size.x, size.y, size.z) / size.y });
      } catch { /* file missing: that kind keeps its library picture */ }
    }));
    if (!models.size) loading = null;
    return models.size;
  })());
}
export const s2Loaded = (k: string) => models.has(k as S2Kind);

/** what the actor looks like to the puppet: the view's own live sim actor (read only) */
export interface S2Actor { kind: string; state: string; st: number; atk: string; alive: boolean }

/** one animated copy of a stage-2 model for one enemy; the same interface as MonlibPuppet (view.ts, puppetCull.ts) */
export class S2Puppet implements LibPuppet {
  readonly model = new Group();
  readonly species: string;
  readonly extent: number;
  /** model scale (QA / handoff) */ readonly scale: number;
  private mixer: AnimationMixer;
  private loco: Record<Loco, AnimationAction | null>;
  private atkAct: AnimationAction;
  private cur: AnimationAction | null = null;
  private wait = 0;
  private speed = 0; private lastPos: Vector3 | null = null; private pos = new Vector3();
  /** attack: lead = ticks tell -> impact, ts = clip time scale, left = last impactTicks seen, since = render time since it changed */
  private atk: { lead: number; ts: number; left: number; since: number; follow: boolean } | null = null;
  private readonly impactT: number;

  private m: S2Model; private a: S2Actor;
  constructor(m: S2Model, radius: number, a: S2Actor) {
    this.m = m; this.a = a;
    const body = cloneSkinned(m.scene); // own skeleton per copy; geometry and material are shared
    this.scale = (S2_HEIGHT_PER_R * radius) / m.height;
    body.scale.setScalar(this.scale);
    this.species = m.look.name; this.model.name = 'monlib'; this.model.add(body);
    this.extent = S2_HEIGHT_PER_R * radius * m.extentPerUnit;
    this.mixer = new AnimationMixer(body);
    const act = (name: string, once: boolean) => {
      const c = m.clips.get(name); if (!c) return null;
      const x = this.mixer.clipAction(c); x.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity); x.clampWhenFinished = once; return x;
    };
    this.loco = { idle: act('idle', false), walk: act('walk', false) };
    this.atkAct = act(m.look.attack, true)!;
    this.impactT = m.look.impactFrame / CLIP_FPS;
    this.to(this.loco.idle, 0);
  }

  private to(next: AnimationAction | null, fade = FADE) {
    if (!next || next === this.cur) return;
    this.catchUp();
    if (next !== this.atkAct) next.reset();
    next.play();
    const prev = this.cur;
    if (prev) { if (fade > 0) prev.crossFadeTo(next, fade, false); else prev.stop(); }
    this.cur = next;
  }
  catchUp() { if (this.wait > 0) { this.mixer.update(this.wait); this.wait = 0; } }

  /** same call as MonlibPuppet.update; the attack timing reads the live actor given at construction */
  update(alive: boolean, st: string, _flash: number, dt: number, animate = true) {
    const a = this.a;
    // ground speed from the drawn position (the view moved the actor's root before this call)
    const root = this.model.parent;
    if (root && dt > 0) {
      this.pos.copy(root.position);
      const inst = this.lastPos ? Math.hypot(this.pos.x - this.lastPos.x, this.pos.z - this.lastPos.z) / dt : 0;
      (this.lastPos ??= new Vector3()).copy(this.pos);
      this.speed += (Math.min(inst, 20) - this.speed) * (1 - Math.exp(-dt * 10));
    }
    if (!alive) { this.atk = null; this.to(this.loco.idle, 0.2); } // no death clip: the idle pose, the view shrinks the model (trial)
    else {
      const left = impactTicks(a);
      const fresh = left !== null && a.state === 'windup' && (!this.atk || this.atk.follow);
      if (fresh) this.startAttack(a.atk, left); // a new tell (seen from its first tick: update runs every frame, culled or not)
      if (this.atk && !this.atk.follow) {
        const k = this.atk;
        if (left === null) { // the chain ended: on time = play the rest, early (an interrupt) = back to standing
          if (k.since + TICK >= k.left * TICK) this.follow(); else { this.atk = null; this.to(this.loco.idle, FADE); }
        } else {
          if (left !== k.left) { k.left = left; k.since = 0; } else if (!fresh) k.since += dt; // (the tell's own frame starts at its tick)
          if (left <= 0) this.follow();
          else { // never ahead of the sim: the clip time of the latest tick, plus at most one tick of render time
            const t = this.impactT - (left * TICK - Math.min(k.since, TICK * 0.999)) * k.ts;
            this.atkAct.time = Math.max(0, Math.min(this.impactT, t));
          }
        }
      }
      if (this.atk?.follow) { // after the impact the clip plays out at the same rate; walking again (or its end) hands back
        const done = !this.atkAct.isRunning() || this.atkAct.time >= this.atkAct.getClip().duration - 1e-3;
        if (done || (st === 'approach' && this.speed > STAND && this.atkAct.time > this.impactT + 0.25)) this.atk = null;
      }
      if (!this.atk) {
        const walking = (st === 'approach' || st === 'idle') && this.speed > STAND && this.loco.walk;
        this.to(walking ? this.loco.walk : this.loco.idle);
        if (walking) this.loco.walk!.timeScale = Math.min(WALK_RATE_MAX, Math.max(0.6, this.speed / (this.m.look.footSpeed * this.scale)));
      }
    }
    if (animate) { this.mixer.update(dt + this.wait); this.wait = 0; } else this.wait += dt;
  }

  private startAttack(atk: string, left: number) {
    const kind = this.a.kind as S2Kind, lead = Math.max(left, leadTicks(kind, atk));
    const ts = attackScale(this.m.look, lead);
    this.atk = { lead, ts, left, since: 0, follow: false };
    const x = this.atkAct;
    x.reset(); x.timeScale = 0; x.time = Math.max(0, this.impactT - left * TICK * ts);
    if (this.cur === x) this.cur = null; // restart from its own pose
    this.to(x, FADE);
  }
  private follow() {
    if (!this.atk) return;
    this.atk.follow = true;
    this.atkAct.time = Math.max(this.atkAct.time, this.impactT);
    this.atkAct.timeScale = this.atk.ts;
  }
  /** QA: the attack clip's time and whether it is past the impact */
  qa() { return { clip: this.cur?.getClip().name ?? null, curTime: this.cur?.time ?? 0, time: this.atkAct.time, impactT: this.impactT, ts: this.atk?.ts ?? null, follow: this.atk?.follow ?? false, walkRate: this.loco.walk?.timeScale ?? 0, speed: this.speed }; }
}

/** a stage-2 model for this enemy, or null (kind not mapped / file missing: the caller keeps its own picture) */
export function makeS2Puppet(kind: string, radius: number, a: S2Actor): S2Puppet | null {
  const m = models.get(kind as S2Kind);
  return m ? new S2Puppet(m, radius, a) : null;
}
