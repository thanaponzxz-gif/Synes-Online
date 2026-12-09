// Three.js render layer. Reads sim state (never writes it). Interpolates between fixed ticks.
import { SceneFire } from './sceneFire.ts';
import { checkVisibility } from '../qa/visibility.ts';
import { NINJA_LEVEL } from '../../shared/data/ninjaStage.ts';
import { TargetRing, ringFor } from './targetRing.ts';
import { NINJA_WINDLEAF_LEVEL } from '../../shared/data/ninjaWindleaf.ts';
import { NINJA_STAGE3_LEVEL } from '../../shared/data/ninjaStage3.ts';
import { NINJA_STAGE4_LEVEL } from '../../shared/data/ninjaStage4.ts';
import { NINJA_STAGE5_LEVEL } from '../../shared/data/ninjaStage5.ts';
import { NINJA_STAGE2_FROST_LEVEL } from '../../shared/data/ninjaStage2.ts';
import { FROST_ARENA_ATMOS, RIVER, paintFrostGround, snowCover, frostTint, makeIceSheet, makeAurora, makeSnowfall, makeSteam, makeHalos, iceArenaFloor, FROST } from './frost.ts';
import { makeCityBackdrop } from './cityBackdrop.ts';
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, HemisphereLight, DirectionalLight, Mesh, PlaneGeometry, CanvasTexture,
  Group, Object3D, Vector3, Box3, Fog, InstancedMesh, InstancedBufferAttribute, Matrix4, Quaternion, Euler, SRGBColorSpace, MeshLambertMaterial,
  MeshBasicMaterial, LinearMipmapLinearFilter, TextureLoader, type Texture, type Material, PCFShadowMap, NeutralToneMapping, Shape as TShape, ShapeGeometry, RingGeometry, ShaderMaterial,
  BufferGeometry,
} from 'three';
import { Frustum as FrFrustum, Sphere as FrSphere, Matrix4 as FrMat4 } from 'three';
import type { World, Actor, Telegraph, SimEvent } from '../../shared/sim/world.ts';
import { LEVEL, type LevelDef, type Shape } from '../../shared/data/level.ts';
import { makeRoamWater, roamScatter, frostScatter, type RoamWater } from './roam.ts';
import { PLAYER, CONE_INNER_R, HYMAR, TICK } from '../../shared/data/tuning.ts';
import { leaderScale } from './leaderLook.ts';
import { makeHero, makePuffcap, makeThornling, makePrismback, makeProp, flattenPropMerged, PAL } from './models.ts';
import { makeHealingPool, type HealingPool } from './healingPool.ts';
import { isNinja } from '../../shared/sim/ruleset.ts';
import { disposeSkeletons } from './disposeSkins.ts';
import { Particles, Rings, telegraphMaterial, blobShadow } from './fx.ts';
import { TIERS, type QualitySettings } from './quality.ts';
import { SkillFx, castPose } from './skillfx.ts';
import { SkillFxV } from './vfxskill.ts';
import { StageVfx, makeHeroRing } from './vfx.ts';
import { vfxVariant, VFX_STYLES, FXC } from './vfxstyle.ts';
import { DEFAULT_TONE, type Tone } from './tones.ts';
import { makeArenaFloor, makeArenaRuins, type ArenaFloor } from './arena.ts';
import { makeArenaDeco, glowPillars, type ArenaDeco } from './arenaDeco.ts';
import { ARENA_ATMOS, BASE_SUN_OFFSET, arenaWeight, makeGlowHalos, makeLightShafts } from './atmosphere.ts';
import { openingFromQuery, openingTone, openingPathFill, nearGuide, patchGate, patchHeroRim, addOpeningProps } from './opening.ts';
import { patchGroundDark } from './groundDark.ts';
import { envArtFromQuery, envTone, paintGround, bakeContactShadows, paintUnderTrees, patchGroundDetail, buildGrass, instanceTint, propDims, prng, paintProf, type Caster, type GroundCtx, type GrassField } from './envArt.ts';
import { lookFromQuery, highCamFromQuery, LOOK, LOOK_TIERS, PORTRAIT_CAM, DEFAULT_CAM, WIDE, WIDE_CAM } from './look.ts';
import { PostChain } from './post.ts';
import { forestRefFromQuery, forestRefOverrides, forestRefTone, FR_SCENE, FR_RINGS, mPerCssPx, WarnGate, VigOverlay, type ForestRefLive } from './forestRef.ts';
import { PuppetCuller } from './puppetCull.ts';
import { InstanceCuller } from './instanceCull.ts';
import { bakeCards, buildCards, FarFade, CARD_KINDS, CARD_PX, type CardAtlas, type BakeLight } from './impostor.ts';
import { farRule } from './farLod.ts';
import { FOREST_GRASS_H, forestFromQuery, forestSouthFromQuery, forestPaths, forestCovers, buildForest, paintForestGround, paintForestSouthTrail, patchForestWater, type ForestSet, type ForestBuild } from './forest.ts';
import { WINDLEAF, WINDLEAF_GRASS, windleafPaths, buildWindleaf, paintWindleafGround, paintCrystalGlow, type WindleafBuild } from './windleaf.ts';
import { frostDressFromQuery, frostTakes, buildFrostDress, type FrostDressBuild, type KitSlot } from './frostDress.ts';
import { lookV2Tone, isV2Tone, V2, V2_TIERS, makeBackdrop, makeFieldShafts, patchFoliage, foliageUniforms, foliageFade, patchCrystal, crystalUniforms, crystalFade, patchRim, rimUniforms, rimmable, patchWater, paintGroundV2, type Backdrop, type Shafts } from './lookV2.ts';

const TELE_NORMAL = 0xff7a1a, TELE_HEAVY = 0xff3355;
const LOOK_SUN = new Vector3(...LOOK.sun);
const FR_SUN = new Vector3(...FR_SCENE.sunOffset); // forest-ref-A1: the one source of the field sun's offset
const HEAVY = new Set(['slam', 'charge']);
const BOUNDS = { x0: -34, x1: 34, z0: -100, z1: 16 };

/** Signed distance (negative inside) from a point to the union of walkable shapes (all gates treated open). */
export function walkSDF(x: number, z: number, shapes: Shape[] = LEVEL.walkable): number {
  let best = 1e9;
  for (const s of shapes) best = Math.min(best, shapeSDF(s, x, z));
  return best;
}
function shapeSDF(s: Shape, x: number, z: number) {
  if (s.type === 'circle') return Math.hypot(x - s.x, z - s.z) - s.r;
  const abx = s.bx - s.ax, abz = s.bz - s.az;
  const k = Math.max(0, Math.min(1, ((x - s.ax) * abx + (z - s.az) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(x - (s.ax + abx * k), z - (s.az + abz * k)) - s.r;
}

/** Big props that may stand between the camera and the player: faded so they never hide the player or a telegraph. */
interface Occluder { obj: Object3D; r: number; h: number; mats: Material[]; f: number; actor?: Actor; twins: Mesh[]; parts: Mesh[]; }
let STAR_GEO: ShapeGeometry | null = null;
function starGeo() {
  if (STAR_GEO) return STAR_GEO;
  const s = new TShape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.07 : 0.17; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return (STAR_GEO = new ShapeGeometry(s));
}
interface ActorView { a: Actor; root: Group; model: Group; parts: Record<string, Object3D>; px: number; pz: number; cx: number; cz: number; shadow: Mesh; stars: Group; flash: number; deathT: number; hopH: number;
  /** DES-008: every drawn mesh of the body (model + ✦ stars, not the ground shadow): its screen rect is the union of their
   *  posed boxes, so it follows swings, hops, the hit pop and the stars exactly */
  bodyMeshes: Mesh[]; lib?: import('./monlib.ts').LibPuppet; }

export class View {
  renderer: WebGLRenderer; scene = new Scene(); camera: PerspectiveCamera;
  hemi: HemisphereLight; sun: DirectionalLight;
  q: QualitySettings = TIERS.medium; tone: Tone = DEFAULT_TONE;
  particles!: Particles; rings!: Rings;
  /** DES-001 player skill VFX; `?vfx=0` turns them off (A/B draw-call measurement only) */
  skillFx: SkillFx | SkillFxV | null = null;
  readonly vfx = new URLSearchParams(location.search).get('vfx') !== '0';
  /** exp/stage1-vfx: `?vfx=A|B` = DES-004 step 5 / Q26 effect options (vfxstyle.ts); no parameter = current look */
  readonly vfxVar = vfxVariant(); private stageVfx: StageVfx | null = null;
  private actors = new Map<number, ActorView>();
  private teles = new Map<number, { t: Telegraph; m: Mesh; mat: any }>();
  private gates = new Map<string, { g: Object3D; open: boolean; y: number }>();
  private pillars: Object3D[] = [];
  private occluders: Occluder[] = [];
  private playerMark: Mesh | null = null;
  private springGem: Object3D | null = null;
  /** the spring as a pool of water (owner 2026-12-07 "Keep, new look": the kit prop read as a warp); ninja stages, ?spring=old = the kit prop */
  private pool: HealingPool | null = null;
  private flames: Object3D[] = [];
  /** DES-028 §3: the campfire's crossed flames, lantern flames, ground glows, sparks and its one light */
  private fire: SceneFire | null = null;
  private arenaFloor: ArenaFloor | null = null;
  private arenaRuins: Group | null = null;
  /** DES-004 step 2 prototype deco (`?arena=A|B`, null by default) */
  private arenaDeco: ArenaDeco | null = null;
  /** DES-004 step 1 (arena light + atmosphere); `?atmos=0`, `?glow=0`, `?rays=0` switch parts off for A/B shots */
  private readonly flags = new URLSearchParams(location.search);
  atmosOn = this.flags.get('atmos') !== '0';
  /** ?opening=A|B: opening-scene look prototypes (opening.ts, docs/qa/opening-v01). null = the current look; every hook below is skipped */
  readonly opening = openingFromQuery(this.flags);
  private openingFx: ReturnType<typeof addOpeningProps> | null = null;
  /** exp/env-sample-a environment art (envArt.ts); `?env=0` = null = the previous look, every hook below is skipped */
  readonly envArt = envArtFromQuery(this.flags);
  /** QA: `?envfade=0` keeps the old 2x2 near-fade pattern inside the env look (finding 5 before/after) */
  private readonly envFade = this.flags.get('envfade') !== '0';
  /** P-D · DES-022 §2 L1: `?look=v2` prototype (lookV2.ts), stage-1 meadow tone only. false = the current look; every v2 hook is skipped */
  readonly lookV2 = lookFromQuery(this.flags); // proof week (ADR-020): the v2 look is the default, `?look=0` = the old look
  /** proof week (look.ts): real sun shadows at Medium/High, bloom + grade, high 3/4 camera. `?look=0` = all off */
  readonly look = lookFromQuery(this.flags);
  private post: PostChain | null = null;
  /** forest-ref-A (forestRef.ts): `?forestref=1..4`, 0 = off (the default; also off with `?look=0` and with the evening preset) */
  readonly forestRef = this.look ? forestRefFromQuery(this.flags) : 0;
  /** the live values the VFX modules read (the palette's line widths follow the camera: metres per CSS px) */
  readonly fr: ForestRefLive = { level: this.forestRef, mPerPx: 0.0256, trim: false };
  private readonly frOv = forestRefOverrides(this.flags); // QA tuning sweep (?frhemid=, ?frsun=)
  private frTR = { opacity: FR_RINGS.target.a, width: 0.05 };
  private frGate = new WarnGate(); private frOverlay: VigOverlay | null = null; private frTone: Tone | null = null; private frTier = '';
  private get v2() { return this.lookV2 && isV2Tone(this.tone); }
  private v2Sky: Backdrop | null = null;
  private v2Shafts: Shafts | null = null;
  private v2Water: { update(time: number): void } | null = null;
  /** character rim: one uniform set for every patched material (kept across level builds: character assets outlive a level) */
  private v2Rim: ReturnType<typeof rimUniforms> | null = null;
  private v2RimOn = false;
  private v2Patched: WeakSet<Material> | null = null;
  private v2Cr: ReturnType<typeof crystalUniforms> | null = null;
  private v2Fol: ReturnType<typeof foliageUniforms> | null = null;
  private grass: GrassField | null = null;
  /** env art r2 (E11): per prop type, a per-instance 'may stay solid at the screen side' flag (aSolid) + bounding spheres (x, y, z, r) */
  private fadeSets: { attr: InstancedBufferAttribute; pts: Float32Array }[] = [];
  /** env art r2 (E12): batches that got extra env-art instances (count back to the old number in the boss fight) */
  private extraBatches: { im: InstancedMesh; base: number }[] = [];
  /** lane stage1-forest: kit batches the forest replaced past the clearing, drawn during the boss fight only (the forest hides then) */
  private fightKit: InstancedMesh[] = [];
  private bossHidden = false;
  private envGen = 0;
  /** env art r3 (load time): the painted ground is independent of the kit, so it is painted while the kit downloads (boot only) and
   *  each buildLevel copies it; key = everything paintGround reads */
  private groundCache: { key: string; canvas: HTMLCanvasElement } | null = null;
  private prepaintQueued = false;
  private firstRenderT0 = 0;
  private glow: { mesh: Mesh; mat: ShaderMaterial } | null = null;
  private shafts: { mesh: Mesh; mat: ShaderMaterial } | null = null;
  /** 0 meadow … 1 arena; exposed for QA */
  atmosW = 0;
  private sunOffset = new Vector3().copy(this.fieldSun());
  /** look: a lower warm sun from the front right, so every caster drops a visible shadow up-left */
  private fieldSun() { return this.forestRef >= 1 ? FR_SUN : this.look ? LOOK_SUN : this.envArt?.sun ?? BASE_SUN_OFFSET; }
  env = new Group();
  /** level being drawn (set by buildLevel from world.level; the path-only level until then) */
  private L: LevelDef = LEVEL;
  /** distance to the walkable area (where actors stand) / to the painted dirt trail. Same shapes in the path-only level. */
  private fieldSDF = (x: number, z: number) => walkSDF(x, z, this.L.walkable);
  private pathSDF = (x: number, z: number) => walkSDF(x, z, this.paths);
  /** painted trails (render only): the level's paths, or the proof-week forest trail on stage 1 (forest.ts) */
  private paths: Shape[] = LEVEL.paths;
  /** proof week day 2-5: forest_v1 set (main.ts loads it), `?forest=0` = the old stage-1 picture */
  forest: ForestSet | null = null;
  readonly forestOn = forestFromQuery(this.flags);
  /** lane stage1-forest: the forest also past the clearing to the arena's edge; `?forest=north` = only camp -> clearing (before) */
  readonly forestSouth = forestSouthFromQuery(this.flags);
  /** A/B: `?forestfight=1` keeps the forest drawn during the boss fight (default: hidden, the arena as before) */
  private readonly forestInFight = this.flags.get('forestfight') === '1';
  private forestB: ForestBuild | null = null;
  /** perf set A (docs/qa/perf-stage1): monster puppets and forest instances off screen are not drawn; the picture is the same */
  private puppetCull = new PuppetCuller(); private forestCull: InstanceCuller | null = null;
  /** `?cull=0`: draw everything as before (QA before / after comparison) */
  private readonly cullOn = this.flags.get('cull') !== '0';
  private forestWater: { update(time: number): void } | null = null;
  private get forestHere() { return this.forestOn && this.L.id === NINJA_LEVEL.id; }
  /** windleaf forest asset pass (DES-017 step 3, windleaf.ts; `?stage=windleaf`, the owner's stage 3): its own woods from the same forest_v1
   *  set, gated by the level id (the frost lake shares the layout, not the id); `?forest=0` = the graybox picture */
  private windB: WindleafBuild | null = null;
  private get windleafHere() { return this.forestOn && this.L.id === NINJA_WINDLEAF_LEVEL.id; }
  /** lane stage2-dressing (frostDress.ts): the frost lake's kit trees / rocks / bushes become forest_v1 models with snow, plus its own
   *  edge plants, logs, ice shards and camp props; frost level only; `?frostdress=0` (or `?forest=0`) = the kit picture before */
  private frostB: FrostDressBuild | null = null;
  private readonly frostDressOn = frostDressFromQuery(this.flags);
  private get frostDressHere() { return this.forestOn && this.frostDressOn && this.L === NINJA_STAGE2_FROST_LEVEL; }
  /** Kenney star_06 for the forest's crystal glints (ADR-022: the stage's designer picks the particles), loaded once on first use */
  private windGlint: Texture | null = null;
  private windGlintTex() { return (this.windGlint ??= new TextureLoader().load(WINDLEAF.glintSprite)); }
  /** z of the level's arena centre (stage 1's arena = -76, the value arenaWeight was tuned on) */
  private arenaZ() { const a = this.L.walkable.find((s) => s.id === 'arena'); return a?.type === 'circle' ? a.z : -76; }
  private water: RoamWater | null = null;
  /** DES-023 stage 2 frost lake (render only, frost.ts): ice surfaces, sky with aurora, snowfall, hot-spring steam, cave glow */
  private frostFx: { ice: ReturnType<typeof makeIceSheet>; sky: ReturnType<typeof makeAurora>; snow: ReturnType<typeof makeSnowfall>; steam: ReturnType<typeof makeSteam>; halos: ReturnType<typeof makeHalos> | null } | null = null;
  /** 0..1: the boss's phase 2 storm (darker sky, brighter aurora, heavier snow; picture only) */
  private frostStorm = 0;
  private camTarget = new Vector3(); private camPos = new Vector3(); private shake = 0;
  /** DES-006 §1 pull-back: smoothed base pose (camBase), current pull amount (0 = low angle), hold timer, scratch camera for the visibility test */
  /** owner 2026-11-30: the player turns (camYaw, radians, about the player) and zooms (camZoom, 1 = the designed framing) the camera
   *  by dragging / pinching empty screen (ui/camGesture.ts). Both 0 / 1 by default, so the designed framing is unchanged until touched. */
  camYaw = 0; camZoom = 1; private viewTarget = new Vector3();
  /** eye distance of the camera set in use over the default set's, in the same moment (1 = the default set; `?cam=wide` sets it) */
  private fogRatio = 1;
  /** DES-040 §5 (src/seyrin/ultFeel.ts): the ult's push-in, a share of the eye's distance (0..0.04); it gives way to the warning pull-back */
  camPush = 0;
  private camBase = new Vector3(); private camPull = 0; private camPullHold = 0; private noPull = /[?&]nopull\b/.test(location.search); /* QA only: ?nopull = the pre-pull-back camera, for before/after */
  /** ?cam=high (owner 2026-12-01 "ทำกล้องสูงไว้เทียบ", team B in team A's place, ADR-016): a high 3/4 view in landscape for a
   *  side-by-side look against the low over-the-shoulder camera the owner chose on 2026-11-21. Comparison only: the default is
   *  unchanged, render only (the sim and the controls never see it). */
  readonly camHigh = /[?&]cam=high\b/.test(location.search) || highCamFromQuery(this.flags); private pullCam = new PerspectiveCamera(48, 16 / 9, 0.5, 90); private pullPts: number[] = [];
  time = 0;
  pixelRatio = 1;
  /** shared uniform: decoration closer than this (m) to the camera dithers out so it never hides the action */
  nearFadeU = { value: 9 };
  /** env art only: tan of the horizontal half field of view (near fade spares the screen sides) */
  nearEdgeU = { value: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NeutralToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.camera = new PerspectiveCamera(48, 16 / 9, 0.5, 90);
    this.hemi = new HemisphereLight(0xcfeaff, 0x7fae6a, 1.6);
    this.sun = new DirectionalLight(0xfff1d6, 2.2);
    this.sun.shadow.mapSize.set(1024, 1024);
    { const e = this.look && this.camHigh ? LOOK.shadowExtent : this.camHigh ? 20 : 14; Object.assign(this.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 50 }); } // ?cam=high sees more ground
    this.sun.shadow.bias = -0.0015;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.env);
    this.resize();
  }

  setQuality(q: QualitySettings, ratio?: number) {
    this.q = q;
    this.pixelRatio = Math.min(ratio ?? q.maxPixelRatio, q.maxPixelRatio, window.devicePixelRatio || 1);
    this.renderer.setPixelRatio(this.pixelRatio);
    const lt = LOOK_TIERS[q.tier], shadows = q.shadows || (this.look && lt.shadows);
    this.renderer.shadowMap.enabled = shadows;
    this.sun.castShadow = shadows;
    if (this.look) {
      const ms = lt.shadowMap;
      if (this.sun.shadow.mapSize.x !== ms) { this.sun.shadow.mapSize.set(ms, ms); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
      this.sun.shadow.radius = lt.shadowRadius; this.sun.shadow.blurSamples = 8; this.sun.shadow.normalBias = 0.02;
      this.post?.dispose(); this.post = lt.post && this.flags.get('post') !== '0' ? new PostChain(this.renderer, this.scene, this.camera, lt.msaa, this.q.tier === 'high') : null;
    }
    if (this.forestRef && this.frTone && this.frTier !== q.tier) this.applyTone(this.frTone); // forest-ref-A1: the hemi intensity is per tier
    this.resize();
  }
  setPixelRatio(r: number) { this.pixelRatio = Math.min(r, this.q.maxPixelRatio); this.renderer.setPixelRatio(this.pixelRatio); this.resize(); }
  /** real sun shadows on (Medium/High in the proof-week look, High before) */
  /** perf set A: everything drawn for one render from another camera (hudSkin3's portrait shot); the next frame culls again */
  uncull() { this.forestCull?.showAll(); this.puppetCull.showAll(this.actors.values()); }
  get realShadows() { return this.renderer.shadowMap.enabled; }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.post?.setSize(w, h, this.pixelRatio);
    this.camera.aspect = w / h;
    this.camera.fov = w / h >= 1 ? 48 : this.look && this.camHigh ? PORTRAIT_CAM.fov : 62; // portrait (owner 2026-12-04): PORTRAIT_CAM; ?look=0 / ?cam=old keep the old portrait fallback
    this.camera.updateProjectionMatrix();
    this.nearEdgeU.value = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect;
  }

  applyTone(t: Tone) {
    this.frTone = t; this.frTier = this.q.tier;
    if (this.opening) t = openingTone(t, this.opening);
    if (this.envArt) t = envTone(t);
    if (this.lookV2) t = lookV2Tone(t);
    if (this.forestRef) t = forestRefTone(t, this.forestRef, this.q.tier, this.frOv); // forest-ref-A1 / A3 (dewlight only; the last writer, exposure untouched)
    this.tone = t;
    this.scene.background = new Color(t.fog);
    this.scene.fog = new Fog(t.fog, t.fogNear, t.fogFar);
    this.hemi.color.set(t.hemiSky); this.hemi.groundColor.set(t.hemiGround); this.hemi.intensity = t.hemiI;
    this.sun.color.set(t.sun); this.sun.intensity = t.sunI;
    this.renderer.toneMappingExposure = (t.exposure ?? 1.05) * 0.95 * (this.look ? LOOK.exposure : 1);
    this.atmosW = -1; // force the next applyAtmosphere() to rewrite every value
    this.queuePrepaint();
  }

  /** env art r3: paint the ground once the boot settings (quality + tone) are in, during the kit download; main.ts builds every
   *  level with seed 7. Boot only: a later quality/tone change rebuilds at once and paints in buildLevel as before. */
  private queuePrepaint() {
    if (!this.envArt || this.envGen > 0 || this.prepaintQueued || this.flags.get('envpre') === '0') return;
    this.prepaintQueued = true;
    setTimeout(() => { this.prepaintQueued = false; if (this.envGen === 0) this.paintedGround(7); }, 0);
  }
  /** REQ-017 (owner 2026-11-30): stage 1 (ninja-roam-1) only: worn-earth trails + rock ledges outside the meadow; `?worn=0` = before */
  /** DES-018 stage 3 canyon look (owner 2026-11-30 "ด่านใหม่ทำไมรู้สึกเหมือนเดิม"): dry ground paint, rock walls, warm rock tint */
  private get canyon() { return this.L === NINJA_STAGE3_LEVEL; }
  /** DES-023 stage 2 frost lake (ruleset ninja-stage2-2) */
  private get frost() { return this.L === NINJA_STAGE2_FROST_LEVEL; }
  private get worn() { return this.L.id === NINJA_LEVEL.id && !!this.envArt && this.flags.get('worn') !== '0'; }
  /** ground canvas height (px). The forest stage paints at twice the tier's size on Medium/High: at the 47 degree camera the old 9 px/m read as blur. */
  private get groundPx() { return (this.forestHere || this.windleafHere) && this.q.tier !== 'low' ? this.q.groundRes * 2 : this.q.groundRes; }
  private groundKey(seed: number) { return `${seed}|${this.groundPx}|${JSON.stringify(this.tone)}|${this.opening ? 1 : 0}|${this.L.paths === LEVEL.walkable ? 'trail' : this.L.id}|${this.worn ? 'w' : ''}|${this.forestHere ? 'forest' : ''}${this.windleafHere ? 'windleaf' : ''}`; }
  /** The painted ground canvas (cached; the caller must not draw on it). */
  private paintedGround(seed: number): HTMLCanvasElement {
    const key = this.groundKey(seed);
    if (this.groundCache?.key === key) { this.envProf.paintInBuild = 0; return this.groundCache.canvas; }
    const t0 = performance.now(), W = this.groundPx / 2, H = this.groundPx;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const gc = this.groundCtx(c.getContext('2d')!, W, H, seed);
    paintGround(gc);
    if (this.v2 && !this.frost) paintGroundV2(gc); // P-D: large soft colour patches, the paths left as painted (the tone is in the cache key)
    if (this.frost) paintFrostGround(gc, this.L);
    this.groundCache = { key, canvas: c };
    this.envProf.paint = performance.now() - t0; Object.assign(this.envProf, paintProf);
    this.envProf.paintInBuild = this.envGen > 0 || this.building ? this.envProf.paint : 0;
    return c;
  }
  private building = false;
  private groundCtx(g: CanvasRenderingContext2D, W: number, H: number, seed: number): GroundCtx {
    const sx = W / (BOUNDS.x1 - BOUNDS.x0), sz = H / (BOUNDS.z1 - BOUNDS.z0), t = this.tone;
    const V = (z: number) => (z - BOUNDS.z0) * sz, arena = this.L.walkable.find((shape) => shape.id === 'arena' && shape.type === 'circle');
    return {
      g, W, H, sx, sz, U: (x: number) => (x - BOUNDS.x0) * sx, V, bounds: BOUNDS, tone: t, walkable: this.paths, sdf: this.pathSDF, seed,
      pathFill: this.opening && !this.frost ? openingPathFill(g, this.opening, V) : hex(t.path), arena: arena?.type === 'circle' ? arena : null, worn: this.worn, arid: this.canyon, frost: this.frost, // (frost: packed snow, not the opening's warm trail)
    };
  }

  /** Wide camera plan step 2 (the latent bug): three.js fog is measured from the eye, so a camera that backs off (the player's pinch
   *  zoom, `?cam=wide`) fogged the hero and everything around them. The fog now moves back by the eye's extra distance over the
   *  designed framing (`fogShift`, worked out in updateCamera: 0 at zoom 1 on the default camera, so that picture is as before).
   *  `?fogfix=0` = the fog as before (QA). */
  private fogNear0 = 22; private fogFar0 = 60; private fogShift = 0;
  private readonly fogFix = this.flags.get('fogfix') !== '0';
  private applyFog() {
    const fog = this.scene.fog as Fog | null; if (!fog) return;
    const s = this.fogFix ? this.fogShift : 0, near = this.fogNear0 + s, far = this.fogFar0 + s;
    if (Math.abs(fog.near - near) > 0.005 || Math.abs(fog.far - far) > 0.005) { fog.near = near; fog.far = far; }
    // Perf only, no visible change: anything deeper than fog.far is drawn in pure fog colour (= background), so cull it.
    // +2 m keeps fog-free halos of crystals that sit right at the fog edge. Whole metres (rounded up): the far plane, and so the
    // projection the instance culler watches, changes only in steps while the fog drifts with the camera.
    const camFar = Math.ceil(fog.far + 2);
    if (this.camera.far !== camFar) { this.camera.far = camFar; this.camera.updateProjectionMatrix(); }
  }

  /** Blend the tone (meadow) toward the arena atmosphere by w (0..1). Only writes when w moves. */
  private applyAtmosphere(w: number) {
    if (!this.atmosOn) w = 0;
    if (Math.abs(w - this.atmosW) < 0.002) return;
    this.atmosW = w;
    const t = this.tone, A = this.frost ? FROST_ARENA_ATMOS : ARENA_ATMOS, fog = this.scene.fog as Fog;
    fog.color.set(t.fog).lerp(TMP_C.set(A.fog), w);
    (this.scene.background as Color).copy(fog.color);
    this.v2Sky?.setFog(fog.color, 1 - w); // P-D: the backdrop ends at the fog colour below the horizon and fades to it in the arena
    this.fogNear0 = t.fogNear + (A.fogNear - t.fogNear) * w; this.fogFar0 = t.fogFar + (A.fogFar - t.fogFar) * w;
    this.applyFog();
    this.hemi.color.set(t.hemiSky).lerp(TMP_C.set(A.hemiSky), w);
    this.hemi.groundColor.set(t.hemiGround).lerp(TMP_C.set(A.hemiGround), w);
    this.hemi.intensity = t.hemiI + (A.hemiI - t.hemiI) * w;
    this.sun.color.set(t.sun).lerp(TMP_C.set(A.sun), w);
    this.sun.intensity = t.sunI + (A.sunI - t.sunI) * w;
    this.sunOffset.copy(this.fieldSun()).lerp(A.sunOffset, w);
  }

  // ------------------------------------------------------------------ environment
  /** QA: duration of the last buildLevel (ms), to compare the env-art ground painting cost */
  buildMs = 0;
  /** QA: cumulative ms at env-art build stages (paint, scatter, bake, grass) */
  envProf: Record<string, number> = {};
  /** every geometry, material and texture under the level group (`env`) */
  private envResources() {
    const out = new Set<{ dispose(): void }>();
    this.env.traverse((o) => {
      const m = o as Mesh;
      if (m.geometry) out.add(m.geometry);
      for (const mat of ([] as Material[]).concat(m.material ?? [])) {
        out.add(mat);
        for (const v of Object.values(mat)) if (v && (v as { isTexture?: boolean }).isTexture) out.add(v as { dispose(): void });
      }
    });
    return out;
  }

  /** wide camera plan steps 2-3 (farLod.ts): distance rules on the forest's instanced meshes; `?far=0` = view culling only (before) */
  private readonly farOn = this.flags.get('far') !== '0';
  /** step 3 (impostor.ts): far trees as cards baked from the forest's own models at load; `?cards=0` = models at every distance */
  private readonly cardsOn = this.flags.get('cards') !== '0' && this.flags.get('far') !== '0';
  private cardAtlas: CardAtlas | null = null; private farFade: FarFade | null = null; private cardsBuilt = false;
  private forestCuller(group: Group) {
    const ims = group.children.filter((o): o is InstancedMesh => (o as InstancedMesh).isInstancedMesh), cards = this.cardsBuilt;
    return new InstanceCuller(ims, 2, this.farOn ? (im) => farRule(im, cards) : () => null);
  }
  /** bake the card atlas from the forest's tree models (their own patched materials) and add one card per tree to `group` */
  private addFarCards(set: ForestSet, group: Group, prefix: string) {
    this.cardsBuilt = false;
    if (!this.cardsOn || !this.cullOn) return;
    const ff = (this.farFade ??= new FarFade()), byKind = (k: string) => group.children.filter((o) => o.name === prefix + k) as InstancedMesh[];
    for (const k of CARD_KINDS) for (const im of byKind(k)) ff.patch(im.material as Material);
    const light: BakeLight = { hemiSky: this.hemi.color.clone(), hemiGround: this.hemi.groundColor.clone(), hemiI: this.hemi.intensity, sun: this.sun.color.clone(), sunI: this.sun.intensity, sunDir: this.fieldSun().clone().normalize() };
    this.cardAtlas = ff.bake(() => bakeCards(this.renderer, set, (k, i) => byKind(k)[i]?.material as Material | undefined, light, CARD_PX[this.q.tier]));
    const cards = buildCards(this.cardAtlas, set, group, prefix);
    if (cards) { group.add(cards); this.cardsBuilt = true; }
  }

  buildLevel(world: World, seed = 1) {
    const buildT0 = performance.now();
    const stale = this.envResources(); // D3-B: what the old level drew; whatever the new one does not reuse is disposed at the end
    this.L = world.level;
    this.paths = this.forestHere ? forestPaths(this.L) : this.windleafHere ? windleafPaths(this.L) : this.L.paths;
    this.forestB?.dispose(); this.forestB = null; this.forestWater = null; this.forestCull = null;
    this.cardAtlas?.dispose(); this.cardAtlas = null;
    this.windB?.dispose(); this.windB = null;
    this.frostB?.dispose(); this.frostB = null;
    this.fire?.dispose(); this.fire = null;
    const L = this.L, roam = L.roam;
    this.water?.dispose(); this.water = null;
    this.frostFx = null; // its meshes live in `env`: the stale-resource pass at the end of this build disposes them
    this.arenaFloor?.material.map?.dispose();
    this.arenaFloor?.material.dispose();
    this.arenaFloor?.geometry.dispose();
    this.arenaRuins?.traverse((object) => {
      if (object instanceof InstancedMesh) {
        object.dispose();
        object.geometry.dispose();
        (object.material as Material).dispose();
      }
    });
    for (const fx of [this.glow, this.shafts]) { fx?.mesh.geometry.dispose(); fx?.mat.dispose(); }
    this.glow = this.shafts = null;
    if (this.lookV2) { this.v2Sky?.dispose(); this.v2Shafts?.dispose(); this.v2Sky = null; this.v2Shafts = null; this.v2Water = null; }
    this.arenaDeco?.dispose(); this.arenaDeco = null;
    this.openingFx?.dispose(); this.openingFx = null;
    this.grass?.dispose(); this.grass = null; this.fadeSets = []; this.extraBatches = []; this.fightKit = []; this.bossHidden = false;
    this.env.clear();
    this.flames = []; this.pillars = []; this.gates.clear(); this.occluders = [];
    // ground canvas texture (paths drawn from the same LEVEL data the sim uses)
    const W = this.groundPx / 2, H = this.groundPx;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    const sx = W / (BOUNDS.x1 - BOUNDS.x0), sz = H / (BOUNDS.z1 - BOUNDS.z0);
    const U = (x: number) => (x - BOUNDS.x0) * sx, V = (z: number) => (z - BOUNDS.z0) * sz;
    const t = this.tone;
    const arena = L.walkable.find((shape) => shape.id === 'arena' && shape.type === 'circle');
    let rs = seed * 9301 + 49297; const rnd = () => ((rs = (rs * 9301 + 49297) % 233280) / 233280);
    const env = this.envArt;
    const gctx: GroundCtx | null = env ? this.groundCtx(g, W, H, seed) : null;
    if (gctx) {
      this.building = true; g.drawImage(this.paintedGround(seed), 0, 0); this.building = false; // shadows/leaves go on this copy
      if (this.forestHere && this.forest && this.forestSouth) paintForestSouthTrail(gctx, L); // the narrow forest trail past the clearing (forest.ts)
      // advance the shared scatter stream exactly as the old ground specks did, so every tree/rock keeps its old spot
      for (let i = 0; i < W * H / 60; i++) { rnd(); rnd(); rnd(); rnd(); rnd(); }
      for (let i = 0; i < W * H / 90; i++) { rnd(); rnd(); }
    } else {
    const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, hex(t.grassB)); grad.addColorStop(1, hex(t.grassA));
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    if (arena?.type === 'circle') {
      const x = U(arena.x), z = V(arena.z);
      const grove = g.createRadialGradient(x, z, 6 * sx, x, z, 31 * sx);
      grove.addColorStop(0, '#526f65');
      grove.addColorStop(0.44, '#526f65e6');
      grove.addColorStop(1, '#526f6500');
      g.fillStyle = grove;
      g.fillRect(0, 0, W, H);
    }
    for (let i = 0; i < W * H / 60; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,40,0,0.06)'; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 3); }
    const drawShapes = (pad: number, style: string | CanvasGradient) => {
      g.fillStyle = style;
      for (const s of this.paths) {
        g.beginPath();
        if (s.type === 'circle') { g.arc(U(s.x), V(s.z), (s.r + pad) * sx, 0, Math.PI * 2); g.fill(); }
        else { g.lineCap = 'round'; g.strokeStyle = style; g.lineWidth = (s.r + pad) * 2 * sx; g.moveTo(U(s.ax), V(s.az)); g.lineTo(U(s.bx), V(s.bz)); g.stroke(); }
      }
    };
    drawShapes(0.9, hex(t.pathEdge, 0.55));
    drawShapes(0.15, hex(t.pathEdge));
    drawShapes(-0.25, this.opening ? openingPathFill(g, this.opening, V) : hex(t.path));
    for (let i = 0; i < W * H / 90; i++) { const x = rnd() * W, y = rnd() * H; g.fillStyle = 'rgba(120,90,60,0.07)'; g.fillRect(x, y, 3, 2); }
    }
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4; tex.minFilter = LinearMipmapLinearFilter;
    const groundMat = new MeshLambertMaterial({ map: tex });
    if (env && this.q.tier !== 'low' && this.flags.get('envdetail') !== '0') patchGroundDetail(groundMat, [BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0]);
    if (this.q.tier !== 'low' && this.flags.get('gdark') !== '0') patchGroundDark(groundMat); // DES-029 par.2
    const ground = new Mesh(new PlaneGeometry(BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, 0, (BOUNDS.z0 + BOUNDS.z1) / 2);
    ground.receiveShadow = true; this.env.add(ground);
    if (arena?.type === 'circle') {
      this.arenaFloor = makeArenaFloor(arena, this.q.groundRes, seed);
      this.arenaRuins = makeArenaRuins(arena, seed);
      this.env.add(this.arenaFloor, this.arenaRuins);
      this.arenaDeco = makeArenaDeco(arena, this.q, seed); if (this.arenaDeco) this.env.add(this.arenaDeco.group);
      if (this.atmosOn && this.q.glow && this.flags.get('glow') !== '0') { this.glow = makeGlowHalos(arena); this.env.add(this.glow.mesh); }
      if (this.atmosOn && this.q.rays && this.flags.get('rays') !== '0' && !this.frost) { this.shafts = makeLightShafts(arena); this.env.add(this.shafts.mesh); } // (frost: no warm shafts)
      if (this.frost) { iceArenaFloor(this.arenaFloor.material.map!, arena.r, seed); this.iceRuins(this.arenaRuins); }
    }
    const outer = new Mesh(new PlaneGeometry(400, 400), new MeshLambertMaterial({ color: t.grassA }));
    if (this.windleafHere) (outer.material as MeshLambertMaterial).color.multiply(TMP_C.setRGB(...WINDLEAF.floor, SRGBColorSpace)); // the woods' floor tint past the map edge
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; this.env.add(outer);
    if (this.v2) { // P-D: far backdrop (+1 call), field shafts (Medium/High, +1 call in the meadow), character rim (not Low)
      const vt = V2_TIERS[this.q.tier];
      this.v2Sky = makeBackdrop({ seed }); this.env.add(this.v2Sky.mesh);
      this.v2Sky.setFog((this.scene.fog as Fog).color, 1 - Math.max(0, this.atmosW));
      if (vt.shafts && this.flags.get('rays') !== '0' && L.id === NINJA_LEVEL.id) { this.v2Shafts = makeFieldShafts(); this.env.add(this.v2Shafts.mesh); }
      this.v2Rim ??= rimUniforms(); this.v2Patched ??= new WeakSet(); this.v2RimOn = vt.rim; this.v2Cr ??= crystalUniforms(); this.v2Fol ??= foliageUniforms();
    } else if (this.lookV2 && this.windleafHere) { // stage 2 has its own (non-v2) tone; the hero keeps the v2 character rim it had there
      this.v2Rim ??= rimUniforms(); this.v2Patched ??= new WeakSet(); this.v2RimOn = V2_TIERS[this.q.tier].rim;
    }

    // decoration scatter (client-only)
    const place: Record<string, Matrix4[]> = {};
    const add = (name: string, x: number, z: number, s: number, rot: number) => {
      if (this.opening && name === 'crystal_cluster' && nearGuide(this.opening, x, z)) return; // the opening guide crystal takes this spot
      (place[name] ??= []).push(new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().setFromEuler(new Euler(0, rot, 0)), new Vector3(s, s, s)));
    };
    const dens = this.q.decoDensity;
    const tries = Math.round(2600 * dens);
    // free roam: obstacle models at the sim's collision circles + forest/cliff edge + walk-through small props (roam.ts)
    // DES-019 stage 4: nothing scattered on the city side (east of x 8.5, behind the arena), where the bell city backdrop stands
    const city = this.L === NINJA_STAGE4_LEVEL;
    if (roam) roamScatter({ L, bounds: BOUNDS, dens, rnd, add: city ? (nm: string, x: number, z: number, sc: number, r: number) => { if (x < 8.5 && z > -91.5) add(nm, x, z, sc, r); } : add, field: this.fieldSDF, path: this.pathSDF, treeMix: t.treeMix, canyon: this.canyon, lush: this.L === NINJA_STAGE5_LEVEL, frost: this.frost ? { river: RIVER } : undefined });
    const caveIce: [number, number][] = [], hollow = L.walkable.find((w) => w.id === 'hollow');
    if (this.frost) frostScatter({ L, rnd: prng(seed * 733 + 1), field: this.fieldSDF, river: RIVER, add: (nm, x, z, sc, r) => {
      if (nm === 'crystal_cluster' && sc > 1.1 && hollow?.type === 'circle' && Math.hypot(x - hollow.x, z - hollow.z) < hollow.r + 3.5) caveIce.push([x, z]); // the cave's glow sits on these
      add(nm, x, z, sc, r);
    } });
    if (city) this.env.add(makeCityBackdrop((m) => nearFade(m, this.nearFadeU, this.envArt && this.envFade ? this.nearEdgeU : null)));
    for (let i = 0; i < (roam ? 0 : tries); i++) {
      const x = BOUNDS.x0 + rnd() * (BOUNDS.x1 - BOUNDS.x0), z = BOUNDS.z0 + rnd() * (BOUNDS.z1 - BOUNDS.z0);
      const d = walkSDF(x, z, L.walkable), r = rnd(), rot = rnd() * 6.28;
      if (d > 2.2 && d < 16) { if (r < 0.06 + 0.25 / (1 + d * 0.3)) add(t.treeMix[Math.floor(rnd() * t.treeMix.length)], x, z, 0.8 + rnd() * 0.6, rot); }
      else if (d > 0.4 && d <= 2.2) {
        if (r < 0.05) add('rock_a', x, z, 0.6 + rnd() * 0.7, rot);
        else if (r < 0.09) add('bush', x, z, 0.7 + rnd() * 0.6, rot);
        else if (r < 0.2) add('flower_patch', x, z, 0.8 + rnd() * 0.6, rot);
        else if (r < 0.225) add('crystal_cluster', x, z, 0.6 + rnd() * 0.8, rot);
        else if (r < 0.245) add('mushroom_glow', x, z, 0.8 + rnd() * 0.6, rot);
      } else if (d >= 16 && r < 0.05) add('tree_pine', x, z, 1 + rnd() * 0.5, rot);
    }
    // Keep the entry open and let small rocks and flowers mark the arena rim.
    if (arena?.type === 'circle') {
      for (let i = 0; i < 26; i++) {
        const angle = i * Math.PI / 13, radius = arena.r + 0.7 + rnd() * 0.7;
        const x = arena.x + Math.cos(angle) * radius, z = arena.z + Math.sin(angle) * radius;
        if (Math.abs(x - arena.x) < 3.6 && z > arena.z) continue;
        add(i % 3 === 0 ? 'rock_a' : 'flower_patch', x, z, 0.85 + rnd() * 0.4, rnd() * Math.PI * 2);
      }
    }
    // env art: a few more rocks/bushes in the mid-ground and small stones along the path edge (own random stream)
    const avoid = [...(this.opening?.guides.map((gd) => ({ x: gd.x, z: gd.z, r: 1.4 })) ?? [])];
    if (arena?.type === 'circle') avoid.push({ x: arena.x, z: arena.z, r: arena.r + 3 });
    // free roam: no grass or added props inside water, rocks or ruins (trees: grass may grow under them)
    for (const o of L.obstacles) if (o.kind === 'water' || o.kind === 'rock' || o.kind === 'ruin') avoid.push({ x: o.x, z: o.z, r: o.r + (o.kind === 'water' ? 0.5 : 0.1) });
    this.envProf.hudDrop = 0;
    const baseN = new Map(Object.entries(place).map(([n, m]) => [n, m.length]));
    if (env) {
      const er = prng(seed * 977 + 5), free = (x: number, z: number) => !avoid.some((a) => Math.hypot(x - a.x, z - a.z) < a.r);
      const put3 = (name: string, x: number, z: number, s: Vector3, rot: number) => (place[name] ??= []).push(new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().setFromEuler(new Euler(0, rot, 0)), s));
      for (let i = 0, n = Math.round(520 * dens); i < n; i++) {
        const x = BOUNDS.x0 + er() * (BOUNDS.x1 - BOUNDS.x0), z = BOUNDS.z0 + er() * (BOUNDS.z1 - BOUNDS.z0), d = this.pathSDF(x, z), r = er(), rot = er() * 6.28;
        if (!free(x, z)) continue;
        // free roam: these rocks/bushes have no collision, so only pebbles (the last branch) may lie inside the meadow
        if (roam && d > 1.0 && this.fieldSDF(x, z) < 1.2) continue;
        if (d > 1.2 && d < 9) {
          if (r < 0.12) { const s = 0.4 + er() * 0.5; put3('rock_a', x, z, new Vector3(s * (0.85 + er() * 0.35), s * (0.7 + er() * 0.45), s * (0.85 + er() * 0.35)), rot); }
          else if (r < 0.34) { const s = 0.55 + er() * 0.6; put3('bush', x, z, new Vector3(s, s * (0.8 + er() * 0.3), s), rot); }
        } else if (d > 0.15 && d < 1.0 && r < 0.3) { const s = 0.2 + er() * 0.22; put3('rock_a', x, z, new Vector3(s * 1.2, s * 0.7, s), rot); }
      }
      // REQ-017 (owner 2026-11-30, stage 1): rock ledges just outside the meadow where a trail runs near its edge, so the trail reads
      // as running between rocks. No collision, so every rock stays wholly outside the walkable field; own random stream; the HUD
      // filter below still drops any that would sit behind the buttons
      if (this.worn) {
        const cr = prng(seed * 613 + 17), rr = propDims('rock_a', flattenPropMerged('rock_a')).r, ledges: [number, number][] = [];
        for (let z = BOUNDS.z0 + 1; z < BOUNDS.z1 - 1; z += 0.7) for (let x = BOUNDS.x0 + 1; x < BOUNDS.x1 - 1; x += 0.7) {
          const d = this.fieldSDF(x, z); if (d < 0.9 || d > 3 || this.pathSDF(x, z) > 6.5 || !free(x, z)) continue;
          if (ledges.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 2.2)) continue;
          const s = 1.1 + cr() * 0.7, sx = s * (1 + cr() * 0.45), sz = s * (1 + cr() * 0.45);
          if (d < rr * Math.max(sx, sz) + 0.25) continue;
          ledges.push([x, z]); put3('rock_a', x, z, new Vector3(sx, s * (0.9 + cr() * 0.9), sz), cr() * 6.28);
        }
        this.envProf.ledges = ledges.length;
      }
      // r3 (R3, E17): an added prop must never sit behind the HUD where the near fade does not reach it (beyond ~1.5 m past the fade
      // distance it is drawn solid). Test it from the field camera at player spots across the walkable field (1.5 m grid, the arena
      // hides added props anyway) and drop it if any view puts its bounding sphere into a HUD zone while it is that far away.
      const hudT0 = performance.now(), spots: number[] = [];
      for (let z = BOUNDS.z0; z < BOUNDS.z1; z += 1.5) for (let x = BOUNDS.x0; x < BOUNDS.x1; x += 1.5) {
        if (this.fieldSDF(x, z) > -0.3 || (arena?.type === 'circle' && Math.hypot(x - arena.x, z - arena.z) < arena.r + 1.5)) continue;
        spots.push(x, z);
      }
      for (const name of ['rock_a', 'bush']) {
        const list = place[name], base = baseN.get(name) ?? 0; if (!list || list.length <= base) continue;
        const dm = propDims(name, flattenPropMerged(name));
        place[name] = list.filter((m, i) => {
          if (i < base) return true;
          const e = m.elements, sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]));
          const hid = hudHidden(spots, e[12], dm.h * sc * 0.5, e[14], Math.hypot(dm.r, dm.h * 0.5) * sc); if (hid) this.envProf.hudDrop = (this.envProf.hudDrop || 0) + 1; return !hid;
        });
      }
      this.envProf.hudMs = performance.now() - hudT0;
    }
    // proof week forest (forest.ts): the old trees / bushes / rocks / flower patches inside the forest area give way to the forest_v1
    // set (the obstacle ones are redrawn on their collision circles); crystals and glow mushrooms stay
    const fset = this.forestHere ? this.forest : null;
    // stage 2 (windleaf.ts): the whole stage is its own woods; the kit's trees / bushes / rocks / flower patches / crystal clusters give
    // way to it (the obstacle ones are redrawn on their collision circles); glow mushrooms and the hollow's ruin columns stay
    const wset = this.windleafHere ? this.forest : null;
    if (wset) for (const name of Object.keys(place)) if (name.startsWith('tree') || name === 'bush' || name === 'rock_a' || name === 'rock_b' || name === 'flower_patch' || name === 'crystal_cluster') { delete place[name]; baseN.delete(name); }
    // stage 2 frost lake (frostDress.ts): the kit trees / rocks / bushes / flower patches the frost scatter placed are drawn as set models
    // on the same spots (footprint and height kept); the kit's ice crystals stay
    const dset = this.frostDressHere ? this.forest : null, frostKit: KitSlot[] = [];
    if (dset) for (const name of Object.keys(place)) if (frostTakes(name)) {
      const dm = propDims(name, flattenPropMerged(name));
      for (const m of place[name]) frostKit.push({ name, m, r: dm.r, h: dm.h });
      delete place[name]; baseN.delete(name);
    }
    if (fset) for (const name of Object.keys(place)) {
      if (!(name.startsWith('tree') || name === 'bush' || name === 'rock_a' || name === 'rock_b' || name === 'flower_patch')) continue;
      const base = baseN.get(name) ?? 0; let cut = 0;
      place[name] = place[name].filter((m, i) => { const keep = !forestCovers(L, m.elements[12], m.elements[14], false); if (!keep && i < base) cut++; return keep; });
      baseN.set(name, base - cut);
    }
    // the grass keeps the kit list it had with the camp -> clearing forest: its one random stream runs over the whole map, so the same
    // casters keep every tuft and flower where it was (past the clearing it rings a few old trunk spots, under the forest)
    const grassPlace = { ...place };
    // the kit that stays (round the arena) keeps the tint it had: instanceTint is picked by list index, so remember the old index
    // the boss fight hides the forest; its pulled-back camera then sees the approach, so the kit it showed there before comes back
    // for the fight only (`fightKit`: the base items the forest replaced, with their old index for the tint)
    const tintIdx = new Map<string, number[]>(), fightKit = new Map<string, { mats: Matrix4[]; idx: number[] }>();
    if (fset && this.forestSouth) for (const name of Object.keys(place)) { // ... and past the clearing to the arena's edge (lane stage1-forest)
      if (!(name.startsWith('tree') || name === 'bush' || name === 'rock_a' || name === 'rock_b' || name === 'flower_patch')) continue;
      const base = baseN.get(name) ?? 0, keepIdx: number[] = [], fk = { mats: [] as Matrix4[], idx: [] as number[] }; let cut = 0;
      place[name] = place[name].filter((m, i) => {
        const keep = !forestCovers(L, m.elements[12], m.elements[14], true);
        if (keep) keepIdx.push(i); else if (i < base) { cut++; fk.mats.push(m); fk.idx.push(i); }
        return keep;
      });
      baseN.set(name, base - cut); tintIdx.set(name, keepIdx); if (fk.mats.length && !this.forestInFight) fightKit.set(name, fk);
    }
    // Opaque batches are drawn in material.id order, which decides the winner where two surfaces tie in depth. Before batching,
    // each source material had one near-fade clone, created in order of first use; keep that order: one clone per batch, created
    // in the order of the first source material the batch contains.
    this.envProf.scatter = performance.now() - buildT0;
    const rank = new Map<Material, number>();
    const batches: { name: string; mats: Matrix4[]; part: ReturnType<typeof flattenPropMerged>[number] }[] = [];
    for (const [name, mats] of Object.entries(place)) for (const part of flattenPropMerged(name, rank)) batches.push({ name, mats, part });
    batches.sort((x, y) => x.part.rank - y.part.rank);
    const tintKind = (n: string) => n.startsWith('tree') ? 'tree' as const : n === 'rock_a' ? 'rock' as const : n === 'bush' ? 'bush' as const : null;
    // per prop type: size from its own batch parts (no second flattenPropMerged), shared aSolid attribute for all its parts
    const dimsOf = new Map<string, { r: number; h: number }>(), solidOf = new Map<string, InstancedBufferAttribute>();
    if (env) for (const [name, mats] of Object.entries(place)) {
      const dm = propDims(name, batches.filter((bt) => bt.name === name).map((bt) => bt.part)); dimsOf.set(name, dm);
      if (!this.envFade) continue;
      const attr = new InstancedBufferAttribute(new Float32Array(mats.length), 1), pts = new Float32Array(mats.length * 4);
      mats.forEach((m, i) => { const e = m.elements, sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6])); pts.set([e[12], dm.h * sc * 0.5, e[14], Math.hypot(dm.r, dm.h * 0.5) * sc], i * 4); });
      solidOf.set(name, attr); this.fadeSets.push({ attr, pts });
    }
    for (const { name, mats, part } of batches) {
      const mat = nearFade(part.material, this.nearFadeU, env && this.envFade ? this.nearEdgeU : null);
      if (this.v2) { // P-D: gradient shading on trees/bushes, glow + rim on crystals (each batch owns its near-fade clone)
        if (name.startsWith('tree')) patchFoliage(mat, 0.2, 3.3, this.v2Fol!); else if (name === 'bush') patchFoliage(mat, -0.1, 1.0, this.v2Fol!);
        else if (name === 'crystal_cluster' || name === 'mushroom_glow') patchCrystal(mat, this.v2Cr!);
      }
      const im = new InstancedMesh(part.geometry, mat, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, new Matrix4().multiplyMatrices(m, part.matrix)));
      if (env) { // every batch gets an instance colour (white = unchanged) so all of them share one shader program
        const tk = tintKind(name), ti = tintIdx.get(name); mats.forEach((_, i) => { const c = tk ? instanceTint(tk, ti ? ti[i] : i, TMP_C) : TMP_C.setRGB(1, 1, 1); if (tk === 'rock' && this.canyon) c.multiply(CANYON_ROCK); if (this.frost) frostTint(name, c); im.setColorAt(i, c); });
        const sa = solidOf.get(name); if (sa) part.geometry.setAttribute('aSolid', sa);
        const base = baseN.get(name) ?? 0; if (base < mats.length) this.extraBatches.push({ im, base });
      }
      if (this.frost) snowCover(mat, name.startsWith('tree') ? 0.85 : name === 'rock_a' || name === 'rock_b' ? 0.9 : name === 'bush' ? 0.8 : name.startsWith('crystal') ? 0.3 : 0.7);
      im.castShadow = name.startsWith('tree') || (this.look && (name.startsWith('rock') || name === 'bush' || name.startsWith('crystal'))); im.computeBoundingSphere();
      this.env.add(im);
      const fk = fightKit.get(name);
      if (fk) { // same geometry buffers and material; no aSolid (reads 0: the plain near fade), hidden until the fight starts
        const g2 = new BufferGeometry(); for (const [k, a] of Object.entries(part.geometry.attributes)) if (k !== 'aSolid') g2.setAttribute(k, a);
        g2.setIndex(part.geometry.index);
        const imF = new InstancedMesh(g2, mat, fk.mats.length); imF.name = 'kit_fight';
        fk.mats.forEach((m, j) => imF.setMatrixAt(j, new Matrix4().multiplyMatrices(m, part.matrix)));
        if (env) { const tk = tintKind(name); fk.idx.forEach((oi, j) => imF.setColorAt(j, tk ? instanceTint(tk, oi, TMP_C) : TMP_C.setRGB(1, 1, 1))); }
        imF.castShadow = im.castShadow; imF.computeBoundingSphere(); imF.visible = false;
        this.env.add(imF); this.fightKit.push(imF);
      }
    }
    if (fset) {
      this.forestB = buildForest({ set: fset, L, field: this.fieldSDF, path: this.pathSDF, seed, dens, low: this.q.tier === 'low', south: this.forestSouth, gdark: this.q.tier !== 'low' && this.flags.get('gdark') !== '0', fade: (m) => nearFade(m, this.nearFadeU, env && this.envFade ? this.nearEdgeU : null) });
      this.env.add(this.forestB.group); this.envProf.forestItems = this.forestB.items;
      this.forestB.group.updateMatrixWorld(true);
      this.addFarCards(fset, this.forestB.group, 'forest_');
      if (this.cullOn) this.forestCull = this.forestCuller(this.forestB.group);
    }
    if (wset) {
      this.windB = buildWindleaf({ set: wset, L, field: this.fieldSDF, path: this.pathSDF, seed, low: this.q.tier === 'low', tier: this.q.tier, glintTex: this.q.tier === 'low' ? null : this.windGlintTex(), gdark: this.q.tier !== 'low' && this.flags.get('gdark') !== '0', fade: (m) => nearFade(m, this.nearFadeU, env && this.envFade ? this.nearEdgeU : null) });
      this.env.add(this.windB.group); this.envProf.forestItems = this.windB.items;
      this.windB.group.updateMatrixWorld(true);
      this.addFarCards(wset, this.windB.group, 'windleaf_');
      if (this.cullOn) this.forestCull = this.forestCuller(this.windB.group);
    }
    if (dset) {
      this.frostB = buildFrostDress({ set: dset, L, field: this.fieldSDF, path: this.pathSDF, seed, low: this.q.tier === 'low', kit: frostKit, fade: (m) => nearFade(m, this.nearFadeU, env && this.envFade ? this.nearEdgeU : null) });
      this.env.add(this.frostB.group); this.envProf.forestItems = this.frostB.items;
      this.frostB.group.updateMatrixWorld(true);
      if (this.cullOn) this.forestCull = new InstanceCuller(this.frostB.group.children.filter((o): o is InstancedMesh => (o as InstancedMesh).isInstancedMesh));
    }
    if (env && gctx) {
      const kitCasters = (pl: Record<string, Matrix4[]>) => {
        const out: Caster[] = [];
        for (const [name, mats] of Object.entries(pl)) {
          const kind = name.startsWith('tree') ? 'tree' : name === 'rock_a' ? 'rock' : name === 'bush' ? 'bush' : name === 'crystal_cluster' || name === 'mushroom_glow' ? 'small' : null;
          if (!kind) continue;
          const dm = dimsOf.get(name)!;
          for (const m of mats) { const e = m.elements; out.push({ x: e[12], z: e[14], s: Math.hypot(e[0], e[1], e[2]), r: dm.r, h: dm.h, kind }); }
        }
        return out;
      };
      const casters: Caster[] = [...(this.forestB?.casters ?? []), ...(this.windB?.casters ?? []), ...(this.frostB?.casters ?? []), ...kitCasters(place)];
      // grass: the camp -> clearing forest casters and the kit it had then (grassPlace), so its random stream is the one it had
      const grassCasters = this.forestB && this.forestSouth ? [...this.forestB.casters.slice(0, this.forestB.northCasters ?? this.forestB.casters.length), ...kitCasters(grassPlace)] : casters;
      // r3 (R4, no pop-in): contact shadows + grass are built here again, before the first frame, onto the canvas before its one upload
      const t0 = performance.now();
      if (!this.realShadows) bakeContactShadows(gctx, casters, env.sun);
      if (!this.frost) paintUnderTrees(gctx, casters); // (frost: no fallen leaves on the snow)
      this.envProf.bake = performance.now() - t0;
      if (this.flags.get('envgrass') !== '0' && !this.frost) { this.grass = buildGrass({ q: this.q, art: env, tone: t, seed, bounds: BOUNDS, sdf: this.pathSDF, casters: grassCasters, avoid, mult: this.forestHere ? 3 : this.windB ? WINDLEAF_GRASS[this.q.tier] : 1, tall: this.forestHere || this.windB ? FOREST_GRASS_H : 1 }); this.env.add(this.grass.mesh); }
      this.envProf.grass = performance.now() - t0 - this.envProf.bake; this.envProf.tufts = this.grass?.tufts ?? 0; this.envProf.flowers = this.grass?.flowers ?? 0;
    }
    this.envGen++;
    // landmarks
    const put = (name: string, x: number, z: number, rot = 0, s = 1) => { const o = makeProp(name); o.position.set(x, 0, z); o.rotation.y = rot; o.scale.setScalar(s); this.env.add(o); return o; };
    const camp2 = !!this.forestB || !!this.windB || !!this.frostB; // forest stages: forest.ts / windleaf.ts / frostDress.ts draw the tent, fences and signpost (same spots)
    if (!camp2) put('tent', -3.6, -1.2, 0.4);
    const fire = put('campfire', 1.6, 1.2);
    // DES-028 §3: the old cone flames give way to the crossed flame planes of SceneFire (same spot)
    for (const n of ['flame', 'flame2', 'campfire_flame']) { const f = fire.getObjectByName(n); if (f) f.visible = false; }
    this.flames = [];
    this.fire = new SceneFire(this.scene, this.q.tier === 'low'); this.fire.addCamp(1.6, 1.2);
    const lantern = (x: number, z: number) => this.fire!.addLantern(put('lantern_post', x, z));
    if (!camp2) put('signpost', 2.6, -4.2, -0.5);
    const wl = this.windleafHere; // stage 2: the stage-1 lantern spots stand inside stage 2's paths; its own spots (windleaf.ts)
    if (wl) for (const [x, z] of WINDLEAF.lanterns) lantern(x, z);
    else { lantern(-2.4, -6); lantern(2.8, -10); }
    if (!camp2) { put('fence', -4.5, 3.5, 0.3); put('fence', 4.8, 3.2, -0.4); }
    if (!wl) { lantern(6.5, -44); lantern(-0.4, -46); }
    this.pool = isNinja(world.ruleset) && this.flags.get('spring') !== 'old' ? makeHealingPool() : null;
    if (this.pool) { this.pool.group.position.set(L.spring.x, 0, L.spring.z); this.env.add(this.pool.group); this.springGem = null; }
    else { const spring = put('lumen_spring', L.spring.x, L.spring.z); this.springGem = spring.getObjectByName('gem') ?? null; }
    if (roam && !this.frost) { this.water = makeRoamWater(L, gctx ?? { g, U, V, sx }); if (this.water) this.env.add(this.water.mesh); }
    if (this.v2 && this.water && V2_TIERS[this.q.tier].water && !this.forestHere && !this.windleafHere) this.v2Water = patchWater(this.water.mesh.material as Material); // P-D
    if (this.windleafHere) { // stage 2: cool forest floor, creek + pond beds, crystal glow; the ponds get the clear forest water
      paintWindleafGround(gctx ?? { g, U, V, sx }, this.windB?.casters ?? [], L, this.fieldSDF, seed);
      if (this.windB) paintCrystalGlow(gctx ?? { g, U, V, sx }, this.windB.glows);
      if (this.water) this.forestWater = patchForestWater(this.water.mesh, L);
    }
    if (this.forestHere) { // proof week: clear blue pond, sun flecks under the canopy edge (after the old pond paint)
      paintForestGround(gctx ?? { g, U, V, sx }, this.forestB?.casters ?? [], L, this.fieldSDF, seed, !!this.forestB && this.forestSouth);
      if (this.water) this.forestWater = patchForestWater(this.water.mesh, L);
    }
    if (this.frost) { // DES-023: ice instead of water, the sky with the aurora, snowfall, the hot spring's steam, the crystal cave's glow
      const cave = L.walkable.find((w) => w.id === 'hollow');
      const halos = cave?.type === 'circle' && caveIce.length ? makeHalos(caveIce.slice(0, 10).map(([x, z], i) => ({ x, y: 1.1, z, w: 2.4, h: 3.2, color: i % 3 === 2 ? FROST.violet : FROST.lumen }))) : null;
      this.frostFx = { ice: makeIceSheet(L), sky: makeAurora(), snow: makeSnowfall(this.q), steam: makeSteam(L.spring.x, L.spring.z, L.spring.r, this.q), halos };
      this.env.add(this.frostFx.ice.mesh, this.frostFx.sky.mesh, this.frostFx.steam.mesh);
      if (this.frostFx.snow) this.env.add(this.frostFx.snow.mesh);
      if (halos) this.env.add(halos.mesh);
      this.frostStorm = 0;
    }
    for (const pl of L.pillars) { const o = put('crystal_pillar', pl.x, pl.z, pl.x * 0.3); this.pillars.push(o); this.addOccluder(o, pl.r + 0.2, 4.5); if (this.frost) this.icify(this.occluders[this.occluders.length - 1].mats, ICE_PILLAR, 0.45); }
    glowPillars(this.pillars); // DES-006 §3, ?arena=B only
    for (const gd of L.gates) {
      const gate = put('crystal_gate', gd.x, gd.z, Math.atan2(-gd.dirz, gd.dirx));
      const open = world.gates[gd.id];
      gate.position.y = open ? -4 : 0; gate.visible = !open;
      this.gates.set(gd.id, { g: gate, open, y: gate.position.y });
      this.addOccluder(gate, 3.2, 3.0);
      if (this.opening) patchGate(this.occluders[this.occluders.length - 1].mats, this.opening);
      if (this.frost) this.icify(this.occluders[this.occluders.length - 1].mats, ICE_PILLAR, 0.5);
      else if (this.v2) for (const m of this.occluders[this.occluders.length - 1].mats) patchCrystal(m, this.v2Cr!); // P-D: gate crystals glow like the field crystals
    }
    if (!wl) { lantern(-6, -63.5); lantern(2, -63.5); }
    if (this.opening) this.openingFx = addOpeningProps(this.env, wl ? { ...this.opening, guides: WINDLEAF.guides } : this.opening, (m) => nearFade(m, this.nearFadeU, this.envArt && this.envFade ? this.nearEdgeU : null), this.nearFadeU);
    // actors
    // D3-B: each actor owns its ground-shadow disc (the blob texture is shared and stays)
    for (const v of this.actors.values()) { this.scene.remove(v.root); disposeSkeletons(v.root); v.shadow.geometry.dispose(); (v.shadow.material as Material).dispose(); }
    this.actors.clear();
    // DES-043: a pack leader is drawn as its minion's model, scaled from a minion of the same kind (leaderLook.ts)
    this.minionR.clear();
    for (const a of world.actors) if ((a.kind === 'puffcap' || a.kind === 'thornling') && !a.lead && !this.minionR.has(a.kind)) this.minionR.set(a.kind, a.r);
    for (const a of world.actors) this.addActor(a);
    // always-visible player marker (drawn over everything, so the player is findable behind any prop)
    if (!this.playerMark) {
      if (this.vfxVar !== 'cur') this.playerMark = makeHeroRing(VFX_STYLES[this.vfxVar]); // DES-004 step 5: thinner lumen ring
      else this.playerMark = new Mesh(new RingGeometry(0.55, 0.7, 32), new MeshBasicMaterial({ color: PAL.lumen, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false }));
      this.playerMark.rotation.x = -Math.PI / 2; this.playerMark.renderOrder = 12; this.scene.add(this.playerMark);
    }
    if (!this.particles) { this.particles = new Particles(this.scene, this.q.particles); this.rings = new Rings(this.scene); }
    // pooled skill VFX: allocated here (level build), never per cast
    this.skillFx?.dispose(); this.stageVfx?.dispose(); this.stageVfx = null;
    if (this.vfxVar === 'cur') this.skillFx = new SkillFx(this.scene, this.q.tier, this.vfx);
    else {
      const fx = new SkillFxV(this.scene, this.q.tier, this.vfx, VFX_STYLES[this.vfxVar]);
      fx.attach(this.camera, this.actors.get(world.player.id)?.parts.hero_sword ?? null); // Q26 blade light
      this.skillFx = fx; this.stageVfx = new StageVfx(this.scene, this.q, VFX_STYLES[this.vfxVar]);
    }
    { // D3-B: env.clear() only unlinked the old level. Its own ground texture, shadow blobs, patches and ruin pieces stayed on the GPU
      // (about 21 geometries + 1 ground texture per restart). Kit geometry / materials the new level uses again are kept.
      const keep = this.envResources();
      for (const r of stale) if (!keep.has(r)) r.dispose();
    }
    this.buildMs = performance.now() - buildT0; this.firstRenderT0 = -1;
  }

  /** EXPERIMENT ?dense (monlib.ts): a library picture for a small enemy, or null = the current model. Set by main.ts; null by default. */
  monlibPick: ((id: number, r: number, group?: string, kind?: string, a?: Actor) => import('./monlib.ts').LibPuppet | null) | null = null; // `a`: the live actor (read only; ?s2mons stage-2 trial times its clips from it)

  /** DES-043: the hit radius of a minion of each small kind on this level (for the leader's picture scale) */
  private minionR = new Map<string, number>();
  private addActor(a: Actor) {
    const lib = (a.kind === 'puffcap' || a.kind === 'thornling') && this.monlibPick ? this.monlibPick(a.id, a.r, a.group, a.kind, a) ?? undefined : undefined; // one look per group + kind
    const model = lib ? lib.model : a.kind === 'player' ? makeHero() : a.kind === 'puffcap' ? makePuffcap() : a.kind === 'thornling' ? makeThornling() : makePrismback();
    const root = new Group(); root.add(model);
    root.scale.setScalar((lib ? 1 : a.kind === 'prismback' ? 1.05 : 1.22) * leaderScale(a, this.minionR.get(a.kind), !!lib)); // render-only: chibi read on small screens (hitbox unchanged); DES-043 leaders 1.5x their minion
    const parts: Record<string, Object3D> = {};
    model.traverse((o) => { if (o.name) parts[o.name] = o; });
    if (a.kind === 'prismback') { // private materials so stun glow doesn't leak to scenery
      const shell = new Set<Object3D>();
      parts.prismback_shell?.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.material = (m.material as Material).clone(); shell.add(m); } });
      // DES-023 stage 2: the stand-in boss (until the owner's Hymar model) is the stage 1 boss turned icy blue; shared ice copies of
      // the kit materials (cached), the shell's private copies are tinted in place
      if (this.frost) model.traverse((o) => {
        const m = o as Mesh; if (!m.isMesh) return;
        if (shell.has(m)) { iceBossMat(m.material as MeshLambertMaterial, false); return; }
        const src = m.material as Material; let ice = ICE_MATS.get(src);
        if (!ice) ICE_MATS.set(src, (ice = iceBossMat(src.clone() as MeshLambertMaterial, true)));
        m.material = ice;
      });
    }
    if (a.kind === 'prismback') this.addOccluder(root, a.r, 3.6, a);
    if (a.kind === 'player') { // transparent pass after telegraphs (opacity 1): the player is never tinted/hidden by a warning area
      model.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const own = (m.material as Material).clone(); own.transparent = true; own.depthWrite = true; m.material = own; m.renderOrder = 13; });
      if (this.opening) patchHeroRim(parts.hero_head, this.opening);
    }
    const shadow = blobShadow(a.r); root.add(shadow);
    if (this.look && this.realShadows) (shadow.material as MeshBasicMaterial).opacity = LOOK.blobWithShadows; // the sun shadow does the rest
    const stars = new Group();
    for (let i = 0; i < 3; i++) { const s = new Mesh(starGeo(), new MeshBasicMaterial({ color: PAL.gold, transparent: true, depthWrite: false, depthTest: false })); s.renderOrder = 11; stars.add(s); }
    stars.visible = false; root.add(stars);
    const bodyMeshes: Mesh[] = [];
    for (const g of [model, stars]) g.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.geometry) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bodyMeshes.push(m); } });
    this.scene.add(root);
    this.actors.set(a.id, { a, root, model, parts, px: a.x, pz: a.z, cx: a.x, cz: a.z, shadow, stars, flash: 0, deathT: 0, hopH: a.kind === 'prismback' ? 4.2 : a.kind === 'puffcap' ? 1.2 : 1.2, bodyMeshes, lib });
  }

  /** DES-009 P1 pose viewer: the player's model group (it can show its own mesh there). null before buildLevel. */
  playerModel(world: World): Object3D | null { return this.actors.get(world.player.id)?.model ?? null; }

  /** On-demand QA oracle; never called by the render loop or exposed without ?qa / ?debug. */
  qaVisibility(world: World) {
    if (!this.flags.has('qa') && !this.flags.has('debug')) throw new Error('QA flag required');
    const pv = this.actors.get(world.player.id), player = pv?.root;
    if (!player || !pv) throw new Error('Player model unavailable');
    this.occluders.forEach((o, i) => { if (!o.obj.name) o.obj.name = o.actor ? `${o.actor.kind}-${o.actor.id}` : `pillar-gate-${i}`; });
    if (this.playerMark) this.playerMark.name = 'player-marker';
    const rings = [...this.teles.values()].map(v => { v.m.name = `warning-${v.t.id}-${v.t.atk.id}`; return v.m; });
    return checkVisibility(this.scene, this.camera, player, rings, innerWidth, innerHeight, (mesh, point, instance) => {
      // Read the actual near-fade shader's current inputs; per-instance aSolid can spare screen-side props.
      const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
      if (!mat.customProgramCacheKey().includes('nearfade')) return false;
      const p = point.clone().applyMatrix4(this.camera.matrixWorldInverse), d = p.length();
      const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      let solid = smooth(this.nearFadeU.value, this.nearFadeU.value + 3, d);
      if (mat.customProgramCacheKey().includes('nearfadeEnv')) {
        const a = mesh.geometry.getAttribute('aSolid');
        const keep = instance === undefined || !a ? 0 : a.getX(instance);
        solid = Math.max(solid, smooth(.74, .92, Math.abs(p.x) / Math.max(-p.z, .05) / this.nearEdgeU.value) * (d >= 2.5 ? 1 : 0) * keep);
      }
      return solid <= .4;
    }, [pv.shadow, pv.stars]);
  }

  /** DES-007 §3.4 (ninja-roam-1 player VFX that sit on an actor): the model group of an actor that is drawn now, else null. Read-only. */
  /** an actor's model node whatever its state (its parent is the actor's root); null = no such actor in this level */
  actorNode(id: number): Object3D | null { return this.actors.get(id)?.model ?? null; }
  actorModel(id: number): Object3D | null { const v = this.actors.get(id); return v && v.root.visible && v.a.alive ? v.model : null; }

  /** DES-010 §4.1 (crab boss picture): how far the view has faded an actor that hides the player, 1 = solid .. 0.28. Read-only. */
  occluderFade(id: number): number { for (const o of this.occluders) if (o.actor?.id === id) return o.f; return 1; }
  /** DES-010 §4.2: where the ✦ stars of a stunned actor circle (height and radius in the actor root's units); null = the default */
  starsAt = new Map<number, readonly [number, number]>();
  /** `ninja-roam-1` (DES-007 §8.4.4 / answers F8): one owner draws the hit / perfect / dodge feedback and moves the camera, so the
   *  old sparks, rings, puffs and the random shake are off while it is set. null = every other ruleset, unchanged */
  fxOwner: 'ninja' | null = null;
  /** the owner's camera impulse this frame, CSS px, horizontal; applied to the projection so numbers and warnings use the same camera */
  impulsePx = 0;
  /** DES-032 stage 1: a small tilt (rad, world x / z of the push) of a common monster that was just hit; picture only */
  flinchOf: ((id: number, state: string) => { x: number; z: number } | null) | null = null;
  /** the same, vertical (DES-030: the shake has a direction in the screen plane; + = picture moves down) */
  impulsePy = 0;
  private impulseShown = 0; private impulseShownY = 0;
  /** the height (m) of the top of an actor that another module draws, as shown */
  actorTopM = new Map<number, number>();
  /** CSS px added on every side of a rect that comes from `actorBox` (anti-aliasing: 2 S, DES-010 §11.2 item 3) */
  actorBoxPadPx = 0;
  /** the world-space box of an actor that another module draws (its shown pose); used for its screen rect instead of the hidden model */
  actorBox = new Map<number, (out: Box3) => boolean>();
  /** seconds an actor has been shown dead (the view's own 0.45 s clock); 0 while alive */
  /** owner 2026-12-04: gold ring under the enemy the next basic attack lands on, chevron toward the player (?ring=0 = off) */
  private targetRing = this.flags.get('ring') === '0' ? null : new TargetRing();
  private lastHitId = 0; private lastHitT = -1e9;
  actorDeathT(id: number): number { const v = this.actors.get(id); return v && !v.a.alive ? v.deathT : 0; }
  /** W2-G (exp/bossFxV2.ts, `?bossfx=v2` only): called once per frame after the camera, the effects and the fades are updated,
   *  right before the scene is drawn. Render-only. null (the default) = nothing runs */
  preDraw: ((world: World, alpha: number, dt: number) => void) | null = null;
  /** the proxy that decides when an actor hides the player (picture only): radius and height in metres */
  setOccluder(id: number, r: number, h: number) { for (const o of this.occluders) if (o.actor?.id === id) { o.r = r; o.h = h; } }

  /** Call right before each sim step to keep previous positions for interpolation. */
  beforeTick() { for (const v of this.actors.values()) { v.px = v.a.x; v.pz = v.a.z; } }

  onEvents(evts: SimEvent[], world: World) {
    for (const e of evts) {
      switch (e.t) {
        case 'hit': {
          const v = [...this.actors.values()].find((x) => x.a.id === e.target);
          if (v) v.flash = 0.18;
          if (e.byPlayer) { this.lastHitId = e.target; this.lastHitT = this.time; } // target ring: lingers on the last enemy hit
          if (this.fxOwner) { /* the owner's damage spark (DES-007 §8.4.5); no burst when the player is hit either (answers round 2, item 7) */ }
          else if (this.stageVfx && e.byPlayer) { // DES-004 step 5: readable cool hit spark; faceted shards when the sword hits crystal
            const H = this.stageVfx.style.hit, crystal = v?.a.kind === 'prismback';
            const y = this.stageVfx.onHit(world.tick, e.x, e.z, world.player, crystal ? 2 : e.crit ? 1 : 0, v?.a.r ?? 1, this.camera.position);
            if (!crystal) this.particles.burst(e.x, y - 0.15, e.z, e.crit ? FXC.violet : FXC.lumenHi, e.crit ? H.parts + 4 : H.parts, 3.4, H.partUp, 0.5, H.partSize * (e.crit ? 1.25 : 1));
          } else this.particles.burst(e.x, 0.9, e.z, e.byPlayer ? (e.crit ? PAL.gold : 0xffffff) : 0xff5a6a, e.crit ? 14 : 8, 3.2, 2.5, 0.45, e.crit ? 1.4 : 1);
          if (!e.byPlayer) this.shake = Math.max(this.shake, 0.35);
          else if (e.crit) this.shake = Math.max(this.shake, 0.15);
          break;
        }
        case 'swing': {
          const p = world.player;
          this.rings.arc(p.x, p.z, Math.atan2(-p.fx, -p.fz), PLAYER.combo[e.step].range + 0.3, e.step === 2 ? (this.stageVfx ? FXC.violet : PAL.gold) : PAL.lumen, e.step); // options: no gold
          break;
        }
        case 'skill': break; // legacy Chime event: its visuals are now the skill-hit ring (DES-001 §2)
        case 'skill-hit': this.skillFx?.onSkillHit(e.slot, world.tick, e.x, e.z, e.dx, e.dz); break;
        case 'perfect': {
          if (this.fxOwner) break; // the owner's diamond (answers F8)
          this.rings.ring(e.x, e.z, 0.4, 2.6, 0xffffff, 0.35, 1);
          const P = this.stageVfx?.style.perfect;
          if (P?.echo) { this.rings.ring(e.x, e.z, 0.3, 1.9, FXC.violet, 0.5, 0.9, 0.08, true); this.particles.burst(e.x, 1.1, e.z, FXC.violet, P.parts - 16, 4.5, 3.4, 0.7, 1.2); }
          this.particles.burst(e.x, 1, e.z, PAL.lumen, 16, 4, 3, 0.6); break;
        }
        case 'dodge': { if (this.fxOwner) break; const p = world.player; this.particles.burst(p.x, 0.15, p.z, 0xe9dcc4, 6, 1.5, 0.6, 0.4, 1.2, 2); break; }
        case 'death': { const v = this.actors.get(e.id); if (v && !this.starsAt.has(e.id) && !(this.fxOwner && v.a.kind !== 'prismback')) { /* (no small-enemy death burst in the owner's profile: answers round 2, item 7) */ /* the crab profile has its own death picture (DES-010 §10.4 G8) */ this.particles.burst(v.a.x, 0.8, v.a.z, v.a.kind === 'prismback' ? PAL.lumen : PAL.blossom, v.a.kind === 'prismback' ? 60 : 18, 4, 4, 0.9); } break; }
        case 'pillar-break': { const pl = this.L.pillars[e.i]; this.pillars[e.i].visible = false; if (!this.starsAt.has(world.boss.id)) this.particles.burst(pl.x, 2, pl.z, PAL.violet, 36, 5, 5, 1.0, 1.6); this.shake = 0.6; break; }
        case 'stun': this.shake = Math.max(this.shake, e.long ? 0.5 : 0.25); break;
        case 'gate': { const gv = this.gates.get(e.id); if (gv) { gv.open = e.open; gv.g.visible = true; } break; }
        case 'heal': { const p = world.player; this.particles.burst(p.x, 1, p.z, 0x8dffb0, 12, 1.2, 2, 0.8, 1, -1); break; }
        case 'boss-phase': case 'boss-roar': { const b = world.boss; if (!this.starsAt.has(b.id) && !this.frost) this.rings.ring(b.x, b.z, 1, 9, TELE_HEAVY, 0.6, 0.6); this.shake = 0.5; break; } // (frost: Hymar's own ice burst, hymarFx.ts)
        case 'respawn': case 'pillars-regrow': for (let i = 0; i < this.pillars.length; i++) this.pillars[i].visible = world.pillars[i].alive; break;
      }
    }
  }

  /** forest-ref-A per frame (the live metres per CSS px, the hero / target ring look, the Medium grade + vignette or the Low overlay).
   *  Render only; reads the world's warnings and writes nothing back. */
  private updateForestRef(world: World, dt: number) {
    const f = this.fr, L = f.level;
    f.mPerPx = mPerCssPx(this.camera.position.distanceTo(this.viewTarget), this.camera.fov, window.innerHeight);
    if (L >= 2) { // A2: the hero's ring and the gold target ring take the palette (the warning rings are not touched)
      this.frGate.update(dt, this.frWarnOnScreen(world)); f.trim = this.frGate.trim; // the decor is thinned while a warning is on screen (+ .30 s)
      const hm = this.playerMark?.material as ShaderMaterial | undefined;
      if (hm?.uniforms?.uCore) { const c0 = (hm.userData.frCore ??= hm.uniforms.uCore.value as number); hm.uniforms.uA.value = FR_RINGS.player.a; hm.uniforms.uCore.value = Math.min(c0, (FR_RINGS.player.px / 2) * f.mPerPx); } // the line is 2 CSS px, never wider than the style's own
      this.frTR.width = FR_RINGS.target.px * f.mPerPx; this.targetRing?.setLook(this.frTR);
    }
    if (L < 4) return;
    const field = 1 - Math.max(0, this.atmosW); // 1 in the meadow, 0 in the boss arena (the arena keeps the old vignette and no new one)
    const vig = this.frGate.k;
    if (this.post) { this.frOverlay?.set(0); this.post.setForestRef(L, field, vig); } // Medium / High: inside the grade pass
    else (this.frOverlay ??= new VigOverlay(this.renderer.domElement)).set(field * vig); // Low: one CSS overlay, no WebGL pass
  }
  private frMat = new FrMat4(); private frFrustum = new FrFrustum(); private frSphere = new FrSphere();
  /** a warning ring is on screen: a pooled ring in a warning colour is still alive, or a live telegraph's area meets the view */
  private frWarnOnScreen(world: World): boolean {
    if (this.rings?.hasColour(TELE_NORMAL, TELE_HEAVY)) return true;
    if (!world.tele.length) return false;
    this.camera.updateMatrixWorld();
    this.frFrustum.setFromProjectionMatrix(this.frMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    for (const t of world.tele) { this.frSphere.center.set(t.x, 0, t.z); this.frSphere.radius = Math.max(t.r, t.w, 0.5); if (this.frFrustum.intersectsSphere(this.frSphere)) return true; }
    return false;
  }
  /** QA: the forest-ref state (level, metres per CSS px, the vignette gate, where the vignette is drawn) */
  frInfo() { return { level: this.forestRef, mPerPx: this.fr.mPerPx, gate: this.frGate.k, trim: this.fr.trim, where: this.post ? 'grade' : this.frOverlay ? 'css' : 'none', hemiI: this.hemi.intensity, sunI: this.sun.intensity, fog: [this.scene.fog ? (this.scene.fog as Fog).near : 0, this.scene.fog ? (this.scene.fog as Fog).far : 0] }; }

  // ------------------------------------------------------------------ per-frame
  render(world: World, alpha: number, dt: number) {
    this.time += dt;
    // telegraphs
    const alive = new Set<number>();
    const boss = world.tele.length ? this.actors.get(this.findBossId()) : undefined; // DES-006 §2: telegraph edge fades under the boss body
    for (const t of world.tele) {
      alive.add(t.id);
      let tv = this.teles.get(t.id);
      if (!tv) tv = this.makeTele(t);
      tv.mat.uniforms.uProg.value = 1 - Math.max(0, t.t) / t.total;
      if (t.red !== undefined) tv.mat.uniforms.uColor.value.setHex(t.t <= t.red * TICK + 1e-6 ? TELE_HEAVY : TELE_NORMAL); // DES-043: #FF3355 for its last ticks
      tv.mat.uniforms.uTime.value = this.time;
      if (boss?.a.alive) tv.mat.uniforms.uBoss.value.set(boss.root.position.x, boss.root.position.z, boss.a.r); else tv.mat.uniforms.uBoss.value.set(0, 0, 0);
    }
    for (const [id, tv] of this.teles) {
      if (alive.has(id)) continue;
      if (tv.t.area && !world.ps.down && !this.starsAt.has(tv.t.owner) && !this.frost) { // (frost / Hymar: its own ice impact VFX, no warning colour left behind) // (crab profile: its own after-warning effects, no warning colour left behind, DES-010 §10.3 F-3)
        const col = HEAVY.has(tv.t.atk.id) || tv.t.red !== undefined ? TELE_HEAVY : TELE_NORMAL; // (a DES-043 leader ring ends red)
        if (tv.t.shape === 'circle') this.rings.ring(tv.t.x, tv.t.z, tv.t.r * 0.5, tv.t.r * 1.05, col, 0.25, 0.9);
        this.particles.burst(tv.t.x, 0.3, tv.t.z, col, tv.t.r > 3 ? 18 : 8, tv.t.r * 1.5, 2, 0.4);
      }
      this.scene.remove(tv.m); tv.m.geometry.dispose(); tv.mat.dispose(); this.teles.delete(id);
    }
    // actors
    for (const v of this.actors.values()) this.animateActor(v, world, alpha, dt);
    if (this.targetRing) { // target ring (owner 2026-12-04, gold): reads the same aim the attack uses, never writes
      let id = world.ps.down ? 0 : ringFor(world as unknown as Parameters<typeof ringFor>[0], this.lastHitId, this.time - this.lastHitT); // DES-040 §3: the sim's skill lock where skills aim
      const tv = id ? this.actors.get(id) : undefined; if (!tv || !tv.a.alive || tv.a.kind === 'player') id = 0;
      const pv = this.actors.get(world.player.id);
      this.targetRing.update(id, tv && id ? { x: tv.root.position.x, z: tv.root.position.z, r: tv.a.r } : null, pv?.root.position.x ?? 0, pv?.root.position.z ?? 0, dt, this.scene);
    }
    // gates
    for (const gv of this.gates.values()) {
      const target = gv.open ? -4 : 0;
      gv.y += (target - gv.y) * Math.min(1, dt * 3);
      gv.g.position.y = gv.y; if (gv.open && gv.y < -3.9) gv.g.visible = false;
    }
    for (const f of this.flames) { f.scale.y = 0.85 + Math.sin(this.time * 17 + f.id) * 0.15; f.rotation.y += dt * 2; }
    this.fire?.update(this.time, this.camera, world.player.x, world.player.z);
    this.openingFx?.update(this.time);
    this.grass?.update(this.time);
    this.forestB?.update(this.time); this.forestWater?.update(this.time);
    { const pv = this.actors.get(world.player.id); if (this.windB && pv) this.windB.tick(this.time, pv.root.position.x, pv.root.position.z, Math.max(0, this.atmosW)); if (this.frostB && pv) this.frostB.tick(this.time, pv.root.position.x, pv.root.position.z); }
    if (this.springGem) { this.springGem.position.y = 1.3 + Math.sin(this.time * 2) * 0.12; this.springGem.rotation.y += dt; }
    this.pool?.update(this.time);
    this.particles.update(dt); this.rings.update(dt);
    this.skillFx?.update(world.tick, alpha, world.ps.cast);
    const pv = this.actors.get(world.player.id);
    this.applyAtmosphere(pv ? arenaWeight(pv.root.position.z, this.windleafHere ? this.arenaZ() : undefined) : 0);
    const w = this.atmosW;
    if (this.glow) { this.glow.mesh.visible = w > 0.01; this.glow.mat.uniforms.uI.value = 0.55 * w; this.glow.mat.uniforms.uTime.value = this.time; }
    if (this.shafts) { this.shafts.mesh.visible = w > 0.01; this.shafts.mat.uniforms.uI.value = 0.16 * w; }
    if (this.lookV2) this.updateV2(w);
    this.arenaDeco?.update(this.time);
    this.updateCamera(world, dt);
    // after the camera: what is off screen this frame is hidden (monster puppets: their clips wait; forest: left out of the instances)
    if (this.cullOn) this.puppetCull.update(this.actors.values(), this.camera, dt);
    else for (const v of this.actors.values()) if (v.lib && (v.a.alive || v.deathT < 0.9)) v.lib.update(v.a.alive, v.a.state, v.flash, dt);
    // lane stage1-forest: the forest now reaches the arena's edge; the boss fight still draws none of it but the old kit it replaced
    // (its pulled-back camera sees up the approach), so the fight looks as before (`?forestfight=1` = the forest stays instead)
    if (this.forestB && !this.forestInFight) {
      const fight = world.bossStarted && world.boss.alive;
      if (this.forestB.group.visible === fight) { this.forestB.group.visible = !fight; for (const im of this.fightKit) im.visible = fight; }
    }
    if (this.forestB?.group.visible !== false) this.forestCull?.update(this.camera, this.renderer.shadowMap.enabled && this.sun.castShadow ? this.sun.shadow.camera : null, this.nearFadeU.value);
    if (this.frostFx) { // DES-023: phase 2 = a storm (picture only): darker sky, stronger aurora, heavier snow
      const f = this.frostFx, target = world.bossStarted && world.boss.alive && world.phase >= 2 ? 1 : 0;
      this.frostStorm += (target - this.frostStorm) * Math.min(1, dt * 0.9);
      f.sky.update(this.time, this.camera.position, (this.scene.fog as Fog).color, 1 + this.frostStorm * 0.9, this.frostStorm * 0.6, this.camera.far);
      f.snow?.update(this.time, this.viewTarget, this.frostStorm);
      f.steam.update(this.time); f.halos?.update(this.time); f.ice.update(this.time, 1 + this.frostStorm * 0.9);
    }
    // after the camera: the stage VFX read this frame's camera and target (they were one frame behind while this ran before updateCamera)
    if (this.stageVfx) this.stageVfx.update(world.tick, alpha, this.time, this.camera, this.viewTarget, this.actors.get(world.player.id)?.root.position.z ?? 0, this.renderer);
    if (this.envArt) this.updateEnvArt(world);
    this.updateOccluders(world, dt);
    this.preDraw?.(world, alpha, dt); // W2-G `?bossfx=v2` only (exp/bossFxV2.ts); null otherwise
    if (this.forestRef) this.updateForestRef(world, dt);
    const fr0 = this.firstRenderT0 < 0 ? performance.now() : 0;
    if (this.post) { // info counts the whole chain for the frame (the scene pass + the post passes), as the single render did
      const info = this.renderer.info; info.autoReset = false; info.reset();
      this.post.setBloom(1 - 0.4 * Math.max(0, w)); this.post.render(dt);
      info.autoReset = true;
    } else this.renderer.render(this.scene, this.camera);
    if (fr0) { this.envProf.firstRender = performance.now() - fr0; this.firstRenderT0 = 0; } // QA: first frame after a build (shader compile + uploads)
  }

  /** P-D `?look=v2`: per frame, everything v2 fades out with the arena weight w (the arena keeps the DES-004 look); the character rim
   *  is put on every lit, fogged material drawn outside the level group (actors, the hero / companion / boss models that modules attach) */
  private updateV2(w: number) {
    if (this.v2Shafts) { this.v2Shafts.mesh.visible = w < 0.99; this.v2Shafts.mat.uniforms.uIField.value = V2.shaft.i * (1 - w); }
    this.v2Water?.update(this.time);
    if (this.v2Cr) crystalFade(this.v2Cr, w);
    if (this.v2Fol) foliageFade(this.v2Fol, w);
    if (!this.v2Rim) return;
    this.v2Rim.uV2RimK.value = this.v2RimOn ? V2.rim.k * (1 - w) : 0;
    if (!this.v2RimOn || !this.v2Patched) return;
    const done = this.v2Patched, u = this.v2Rim;
    for (const c of this.scene.children) {
      if (c === this.env || c === this.playerMark) continue;
      c.traverseVisible((o) => {
        const m = o as Mesh; if (!m.isMesh || (m as InstancedMesh).isInstancedMesh) return; // instanced = effect batches (VFX lanes)
        for (const mat of ([] as Material[]).concat(m.material)) if (!done.has(mat) && rimmable(mat) && (mat as { fog?: boolean }).fog !== false) { done.add(mat); patchRim(mat, u); }
      });
    }
  }

  /** env art r2: (E12) the boss fight draws exactly what the old look drew: no grass, extra rocks/bushes cut off by instance count;
   *  (E11) a prop may stay solid at the screen side only when its projected bounding sphere covers < 12% of the screen and misses
   *  the HUD zones (joystick + AUTO bottom-left, button column right, skill row bottom). Normalised zones from the 844x390 layout. */
  private updateEnvArt(world: World) {
    const ar = this.L.walkable.find((sh) => sh.id === 'arena');
    const pv = this.actors.get(world.player.id);
    const inArena = (world.bossStarted && world.boss.alive) || (!!pv && ar?.type === 'circle' && Math.hypot(pv.root.position.x - ar.x, pv.root.position.z - ar.z) < ar.r + 1.5);
    if (inArena !== this.bossHidden) {
      this.bossHidden = inArena;
      if (this.grass) this.grass.mesh.visible = !inArena;
      for (const { im, base } of this.extraBatches) { im.count = inArena ? base : im.instanceMatrix.count; im.visible = im.count > 0; im.computeBoundingSphere(); } // culling sphere of the drawn instances only
    }
    if (!this.fadeSets.length) return;
    const cam = this.camera; cam.updateMatrixWorld(); const inv = TMP_M.copy(cam.matrixWorld).invert().elements;
    const tV = Math.tan((cam.fov * Math.PI) / 360), tH = tV * cam.aspect, reach = this.nearFadeU.value + 3.2;
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    for (const { attr, pts } of this.fadeSets) {
      const arr = attr.array as Float32Array; let dirty = false;
      for (let i = 0, n = arr.length; i < n; i++) {
        const x = pts[i * 4], y = pts[i * 4 + 1], z = pts[i * 4 + 2], R = pts[i * 4 + 3];
        const dx = x - cx, dy = y - cy, dz = z - cz; if (dx * dx + dy * dy + dz * dz > (reach + R) * (reach + R)) continue; // not in the fade range
        const vx = inv[0] * x + inv[4] * y + inv[8] * z + inv[12], vy = inv[1] * x + inv[5] * y + inv[9] * z + inv[13], d = -(inv[2] * x + inv[6] * y + inv[10] * z + inv[14]);
        let ok = 0;
        if (d > 0.3) {
          const nx = vx / (d * tH), ny = vy / (d * tV), rx = R / (d * tH), ry = R / (d * tV);
          const x0 = Math.max(0, (nx - rx + 1) / 2), x1 = Math.min(1, (nx + rx + 1) / 2), y0 = Math.max(0, (1 - ny - ry) / 2), y1 = Math.min(1, (1 - ny + ry) / 2);
          const area = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
          const hit = (a0: number, a1: number, b0: number, b1: number) => x0 < a1 && x1 > a0 && y0 < b1 && y1 > b0;
          ok = area < 0.12 && !hit(0, 0.2, 0.5, 1) && !hit(0.86, 1, 0.36, 1) && !hit(0.57, 0.86, 0.82, 1) ? 1 : 0;
        }
        if (arr[i] !== ok) { arr[i] = ok; dirty = true; }
      }
      if (dirty) attr.needsUpdate = true;
    }
  }

  private makeTele(t: Telegraph) {
    const color = HEAVY.has(t.atk.id) || t.atk.heavy ? TELE_HEAVY : TELE_NORMAL;
    let geo: PlaneGeometry, shape = 0;
    if (t.shape === 'line') { geo = new PlaneGeometry(t.w, t.r); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -t.r / 2); shape = 2; }
    else { geo = new PlaneGeometry(t.r * 2, t.r * 2); geo.rotateX(-Math.PI / 2); shape = t.shape === 'cone' ? 1 : t.shape === 'ring' ? 3 : t.shape === 'arena' ? 4 : 0; }
    const mat = telegraphMaterial(color, shape, t.shape === 'ring' ? (t.gap ? t.gap.cos : 2) : t.cos, t.shape === 'ring' ? (t.ri ?? 0) / t.r : (t.ci ?? CONE_INNER_R) / t.r); // DES-043: a leader's cone has no all-round disc (ci 0)
    // DES-023: the plane's uv space is world x right, world -z up (rotateX(-90)), scaled by r
    if (t.gap) mat.uniforms.uGap.value.set(t.gap.dx, -t.gap.dz);
    if (t.safe) { t.safe.slice(0, 4).forEach((sp, i) => mat.uniforms.uSafe.value[i].set((sp.x - t.x) / t.r, -(sp.z - t.z) / t.r, sp.r / t.r)); mat.uniforms.uSafeN.value = Math.min(4, t.safe.length); }
    const m = new Mesh(geo, mat);
    m.position.set(t.x, 0.06 + this.teles.size * 0.004, t.z);
    if (t.shape !== 'circle' && t.shape !== 'ring' && t.shape !== 'arena') m.rotation.y = Math.atan2(-t.dx, -t.dz);
    m.renderOrder = 10; // drawn after (and on top of) every opaque object: a warning is never hidden by the boss or a pillar
    if (t.shape === 'line' && t.owner === this.findBossId()) {
      // charge line follows the boss start position (already set); clip visually to arena handled by fog/edge
    }
    this.scene.add(m);
    const tv = { t, m, mat }; this.teles.set(t.id, tv);
    return tv;
  }
  private findBossId() { for (const v of this.actors.values()) if (v.a.kind === 'prismback') return v.a.id; return -1; }

  private animateActor(v: ActorView, world: World, alpha: number, dt: number) {
    const a = v.a, T = this.time;
    // DES-038 (ninja-roam-2): a fallen enemy stood up again at its own spot: fresh death clock and shadow, and no slide from where it fell
    if (a.alive && v.deathT > 0) { v.deathT = 0; v.shadow.visible = true; v.px = a.x; v.pz = a.z; }
    const x = v.px + (a.x - v.px) * alpha, z = v.pz + (a.z - v.pz) * alpha;
    v.root.position.set(x, 0, z);
    const yaw = Math.atan2(a.fx, a.fz);
    let dy = yaw - v.model.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    v.model.rotation.y += dy * Math.min(1, dt * (a.kind === 'prismback' ? 6 : 16));
    v.flash = Math.max(0, v.flash - dt);
    const hit = v.flash > 0 && !this.fxOwner ? 1 + v.flash * 0.9 : 1; // (the owner's profile has no hit bounce: answers round 2, item 7)
    v.model.position.set(0, 0, 0); v.model.rotation.x = 0; v.model.rotation.z = 0; v.model.scale.set(hit, hit, hit);
    if (a.kind !== 'player' && a.kind !== 'prismback') { const fl = this.flinchOf?.(a.id, a.state) ?? null; v.root.rotation.x = fl ? fl.z : 0; v.root.rotation.z = fl ? -fl.x : 0; } // DES-032 stage 1: picture-only flinch
    v.stars.visible = false;
    // (the library puppet's clips run in puppetCull.update after the camera moved: only for puppets in view)
    if (!a.alive) {
      if (v.lib) { v.deathT += dt; const k = v.deathT < 0.6 ? 1 : Math.max(0, 1 - (v.deathT - 0.6) / 0.3); v.model.scale.setScalar(k); v.shadow.visible = k > 0; v.root.visible = k > 0; return; }
      v.deathT += dt; const k = Math.max(0, 1 - v.deathT / 0.45);
      v.model.scale.setScalar(k * 1.1); v.shadow.visible = k > 0; v.root.visible = k > 0;
      return;
    }
    v.root.visible = a.kind !== 'prismback' || world.bossStarted || dist2(world.player, a) < 900;
    const P = v.parts;
    if (v.lib) { // library picture: its clips move it; keep the hop arc and the stagger stars so the same states still read
      if (a.state === 'hop') { const k = 1 - Math.max(0, a.st) / 0.3; v.model.position.y = 4 * v.hopH * k * (1 - k); }
      else if (a.state === 'windup') v.model.position.x = Math.sin(T * 50) * 0.05;
      else if (a.state === 'recover') { v.stars.visible = true; this.spinStars(v, 1.25, 0.45); }
    } else if (a.kind === 'player') {
      const ps = world.ps;
      const sword = P.hero_sword, head = P.hero_head;
      if (ps.down) { v.model.rotation.z = Math.PI / 2 * 0.9; v.model.position.y = 0.2; return; }
      const moving = ps.moving && ps.dodgeT <= 0;
      if (moving) { v.model.position.y = Math.abs(Math.sin(T * 13)) * 0.07; v.model.rotation.x = 0.12; }
      if (head) head.rotation.z = moving ? Math.sin(T * 13) * 0.06 : Math.sin(T * 2) * 0.03;
      if (sword) {
        const cast = ps.cast, fa = this.skillFx ? this.skillFx.hitAge(1, world.tick, alpha) : null;
        let pose = null as ReturnType<typeof castPose> | null;
        if (cast) pose = castPose(cast.slot, Math.max(0, cast.tick - 1 + alpha));
        else if (fa !== null && fa < 6 && ps.dodgeT <= 0) pose = castPose(1, 10 + fa); // Chime follow-through after the hit tick
        if (pose) {
          sword.position.set(0.36, 0.5 + pose.dy, 0.12); sword.rotation.set(pose.rx, pose.ry, 0);
          v.model.rotation.x = pose.lean; v.model.position.y = pose.hop;
        } else if (ps.swingT > 0) {
          const k = 1 - ps.swingT / ps.swingDur, e = 1 - (1 - k) * (1 - k);
          const dir = ps.combo === 1 ? -1 : 1;
          sword.rotation.set(-1.2 + (ps.combo === 2 ? e * 2.6 : 0), dir * (1.4 - e * 2.8), 0);
        } else if (ps.castT > 0) { sword.rotation.set(-2.6, 0, 0); v.model.position.y = 0.15; }
        else sword.rotation.set(-0.35, 0, 0.2);
        if (!pose) sword.position.set(0.36, 0.5, 0.12);
      }
      if (ps.dodgeT > 0) { v.model.scale.set(0.9, 0.82, 1.25); v.model.rotation.x = 0.4; }
      if (ps.drinkT > 0 && head) head.rotation.x = -0.5;
      if (ps.empowered) { v.stars.visible = true; this.spinStars(v, 1.9, 0.5); }
    } else if (a.kind === 'puffcap') {
      const cap = P.puffcap_cap;
      if (a.state === 'windup') { v.model.position.x = Math.sin(T * 50) * 0.05; v.model.scale.y = 0.82 + Math.sin(T * 10) * 0.05; }
      else if (a.state === 'hop') { const k = 1 - Math.max(0, a.st) / 0.3; v.model.position.y = 4 * v.hopH * k * (1 - k); v.model.scale.y = 1.15; }
      else if (a.state === 'recover') { v.model.rotation.z = Math.sin(T * 6) * 0.25; v.stars.visible = true; this.spinStars(v, 1.25, 0.45); }
      else { v.model.position.y = Math.abs(Math.sin(T * 7 + a.id)) * 0.08; }
      if (cap) cap.rotation.y += dt * (a.state === 'windup' ? 8 : 0.5);
    } else if (a.kind === 'thornling') {
      const b = P.thornling_body;
      if (b) {
        if (a.state === 'windup') { b.rotation.y += dt * 25; v.model.rotation.x = -0.25; }
        else if (a.state === 'rush') { b.rotation.x += dt * 30; }
        else if (a.state === 'recover') { v.model.rotation.z = Math.sin(T * 6) * 0.3; v.stars.visible = true; this.spinStars(v, 1.15, 0.4); }
        else { b.rotation.x += dt * 4; v.model.position.y = Math.abs(Math.sin(T * 9)) * 0.06; }
      }
    } else {
      // DES-023 (Hymar, frost only): it rises during the ult and is smaller in phase 2 (its body follows the sim's radius); the crab
      // picture hangs under the same root, so both stand-ins do it
      if (this.frost) {
        const up = a.state === 'ult_rise' ? Math.min(1, Math.max(0, 1 - a.st / HYMAR.ult.rise)) : a.state === 'ult_cast' ? 1 : 0;
        const hop = a.state === 'prison_leap' ? Math.min(1, Math.max(0, 1 - a.st / HYMAR.prison.leap)) : 0; // S6: the leap back is a hop
        v.root.position.y = up * up * (3 - 2 * up) * 2.2 + (a.state === 'ult_cast' ? Math.sin(T * 2.2) * 0.12 : 0) + 4 * hop * (1 - hop) * 1.4;
        v.root.scale.setScalar(1.05 * a.r / HYMAR.radius);
      }
      // drawn by its own module (DES-010 crab profile): none of the old bob / lean / horn / dust / shell glow, only the stun stars
      const own = this.starsAt.get(a.id);
      if (own) { if (a.state === 'stunned') { v.stars.visible = true; this.spinStars(v, own[0], own[1]); } return; }
      const body = P.prismback_body, shell = P.prismback_shell, horn = P.prismback_horn, legs = P.prismback_legs;
      const tele = world.tele.find((t) => t.owner === a.id);
      const prog = tele ? 1 - Math.max(0, tele.t) / tele.total : 0;
      const atk = this.frost ? HYMAR_POSE[a.atk] ?? a.atk : a.atk; // DES-023: Hymar's moves on the stand-in's nearest poses
      if (legs) legs.position.y = a.state === 'approach' ? Math.abs(Math.sin(T * 8)) * 0.08 : 0;
      if (a.state === 'windup' && atk === 'slam') { v.model.position.y = prog * 0.9; v.model.rotation.x = -prog * 0.15; }
      if (a.state === 'windup' && atk === 'charge') { v.model.position.z = -prog * 0.4; v.model.rotation.x = 0.12; }
      if (a.state === 'windup' && atk === 'sweep' && horn) horn.rotation.y = -prog * 0.8;
      else if (horn) horn.rotation.y *= 0.8;
      if (a.state === 'charge') { v.model.rotation.x = 0.18; if (!this.frost && Math.random() < 0.5) this.particles.burst(a.x, 0.2, a.z, 0xd9c7a5, 2, 1.5, 1, 0.4, 1.4, 3); } // (frost: Hymar's frost trail)
      if (a.state === 'recover' && atk === 'slam') v.model.position.y = Math.max(0, 0.15 - a.st * 0.1);
      if (this.frost && ((a.state === 'cast' && a.atk !== 'ice_prison') || a.state === 'ult_cast')) { v.model.rotation.y += dt * (a.state === 'ult_cast' ? 2.5 : 1.2); } // the storm / the ult: it turns as the ice whirls
      if (this.frost && a.state === 'cast' && a.atk === 'ice_prison') { const k = Math.min(1, prog * 4); v.model.rotation.x = -0.2 * k; v.model.position.y = 0.35 * k; } // S6: rears up holding the prison
      const stunned = a.state === 'stunned';
      if (stunned) { v.model.rotation.z = Math.sin(T * 4) * 0.08; v.stars.visible = true; this.spinStars(v, 4.2, 1.2); }
      if (a.state === 'roar' || a.state === 'intro') { const s = 1 + Math.sin(T * 30) * 0.02; v.model.scale.set(s, s, s); if (body) body.rotation.x = -0.1; }
      if (shell) shell.traverse((o) => { const m = o as Mesh; if (m.isMesh) (m.material as MeshLambertMaterial).emissiveIntensity = stunned ? 1.4 + Math.sin(T * 10) * 0.4 : world.phase === 2 ? 0.9 : 0.55; });
    }
  }

  private spinStars(v: ActorView, h: number, r: number) {
    v.stars.children.forEach((s, i) => {
      const ang = this.time * 4 + (i * Math.PI * 2) / 3;
      s.position.set(Math.cos(ang) * r, h + Math.sin(this.time * 6 + i) * 0.05, Math.sin(ang) * r);
      s.quaternion.copy(this.camera.quaternion);
    });
  }

  private shakeX = 0; private shakeY = 0;
  private updateCamera(world: World, dt: number) {
    const pv = this.actors.get(world.player.id)!;
    const px = pv.root.position.x, pz = pv.root.position.z;
    const boss = world.bossStarted && world.boss.alive;
    // the boss as drawn (interpolated like the player), not its 30 Hz sim position: the raw value stepped the framing at high frame rates
    const bp = boss ? this.actors.get(world.boss.id)?.root.position : undefined;
    const bdx = boss ? (bp ? bp.x : world.boss.x) - px : 0, bdz = boss ? (bp ? bp.z : world.boss.z) - pz : 0;
    const bd = Math.hypot(bdx, bdz);
    const portrait = this.camera.aspect < 1;
    // Owner 2026-11-21: keep the low over-the-shoulder framing of the DES-003 reference at all times in landscape
    // (field and boss fight). Portrait keeps the older high framing unchanged.
    // When the boss is behind or level with the player, the camera backs off along the same angle so the boss
    // and its ground warnings stay in frame instead of lifting to a top-down view.
    const low = portrait ? 0 : 1;
    const dist = (boss ? 1.18 + Math.min(0.22, Math.max(0, bd - 5) * 0.03) : 0.86) * (portrait ? 1.35 : 1);
    const wide = boss ? Math.min(2, Math.max(0, -bdz - 10) * 0.2) : 0;
    const back = boss && !portrait ? Math.min(7, Math.max(0, bdz + 2.5) + Math.max(0, Math.abs(bdx) - 4) * 0.5) : 0;
    let tx = px + bdx * (0.18 + 0.16 * low);
    let ty = 0.6 - 0.45 * low;
    let tz = portrait
      ? pz - (boss ? 2.6 + 2.4 * low : 2.4) + Math.max(0, bdz) * 0.6
      : pz - 5 + back * 0.55;
    let oy = 10.5 * dist * (1 - low) + (4.5 + wide + back * 0.42) * low;
    let cz = (tz + 9 * dist) * (1 - low) + (pz + 5.5 + wide + back) * low;
    const tall = portrait && this.camHigh && this.look; // owner 2026-12-04: real portrait play (PORTRAIT_CAM); landscape below is unchanged
    let fogRatio = 1, pullCap = PULL_MAX; // (?cam=wide only: see LOOK.cam / WIDE in look.ts)
    if (tall) {
      // the landscape pitch and look direction (controls unchanged); the eye scales about the player, so the player stays at the same
      // height on the screen while the view backs off in the boss fight
      const C = PORTRAIT_CAM, pr = (C.pitch * Math.PI) / 180, a = Math.min(0.6, Math.max(0.38, this.camera.aspect));
      const k = (C.aspect / a) * (boss ? 1 + Math.min(C.bossMax, Math.max(0, bd - C.bossFrom) * C.bossPerM) : 1) * (WIDE_CAM ? WIDE.portraitK : 1); // ?cam=wide: x1.3
      fogRatio = WIDE_CAM ? WIDE.portraitK : 1;
      tx = px + (boss ? bdx * C.leanX : 0); ty = 0.4; tz = pz - C.ahead * k + (boss ? Math.max(0, bdz) * C.leanBack : 0);
      oy = ty + C.dist * k * Math.sin(pr); cz = tz + C.dist * k * Math.cos(pr);
    } else if (this.camHigh && !portrait && this.look) {
      // proof week (look.ts LOOK.cam): a fixed pitch, the eye LOOK.cam.dist m from a look point just ahead of the player; in the boss
      // fight the look point leans toward the boss and the eye backs off with the distance (the pull-back below still keeps every
      // warning edge on screen). Only the pitch/distance change: the camera still looks along -z, so the controls are unchanged.
      const C = LOOK.cam, pr = (C.pitch * Math.PI) / 180;
      const far = boss ? Math.min(5, Math.max(0, bd - 6) * 0.35) : 0, d = boss ? C.bossDist + far : C.dist;
      if (WIDE_CAM) { // ?cam=wide (set A): its eye against the default set's in the same moment (the fog, the back-off cap)
        const d0 = boss ? DEFAULT_CAM.bossDist + far : DEFAULT_CAM.dist;
        fogRatio = d / d0; pullCap = Math.max(0, (WIDE.backMax * d0) / d - 1);
      }
      tx = px + (boss ? bdx * C.bossLean : 0); ty = 0.4; tz = pz - C.ahead + (boss ? bdz * C.bossLean : 0);
      oy = ty + d * Math.sin(pr); cz = tz + d * Math.cos(pr);
    } else if (this.camHigh && !portrait) {
      // about 52 degrees down, about 14 m from a point just ahead of the player (the player stands a little below the middle of
      // the screen, about 7% of its height); in the boss fight the view leans toward the boss and backs off as it gets farther
      const far = boss ? 1 + Math.min(0.35, Math.max(0, bd - 6) * 0.03) : 1;
      tx = px + (boss ? bdx * 0.35 : 0); ty = 0.3; tz = pz - 1 + (boss ? bdz * 0.35 : 0);
      oy = ty + 11 * far; cz = tz + 8.6 * far;
    }
    this.fogRatio = fogRatio;
    const k = 1 - Math.exp(-dt * 6);
    if (this.camBase.lengthSq() === 0) { this.camTarget.set(tx, ty, tz); this.camBase.set(tx, oy, cz); }
    this.camTarget.lerp(TMP.set(tx, ty, tz), k);
    this.camBase.lerp(TMP.set(tx, oy, cz), k);
    // DES-006 §1: when a warning edge / threatening enemy would be off-screen, back off + rise along the SAME view angle
    // (no rotation, controls unchanged); fast attack, slow release. Portrait is untouched.
    const need = portrait || this.noPull ? 0 : Math.min(pullCap, this.pullNeeded(world, px, pz));
    if (need > this.camPull) { this.camPull += (need - this.camPull) * (1 - Math.exp(-dt * 10)); this.camPullHold = 0.7; }
    else if (need > 0.01) this.camPullHold = Math.max(this.camPullHold, 0.35);
    else if ((this.camPullHold -= dt) <= 0) this.camPull = Math.max(0, this.camPull - dt * 0.9);
    if (this.camPull < 0.002) this.camPull = 0;
    const push = this.camPush * Math.max(0, 1 - this.camPull * 25); // a warning that needs room always wins over the ult's push-in
    this.camPos.copy(this.camBase).sub(this.camTarget).multiplyScalar((1 + this.camPull) * (1 - push)).add(this.camTarget);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const s = this.fxOwner ? 0 : this.shake * this.shake * 0.6; // (the owner's impulse replaces the random shake)
    if (this.impulsePx !== this.impulseShown || this.impulsePy !== this.impulseShownY) {
      this.impulseShown = this.impulsePx; this.impulseShownY = this.impulsePy;
      if (this.impulsePx || this.impulsePy) this.camera.setViewOffset(window.innerWidth, window.innerHeight, -this.impulsePx, -this.impulsePy, window.innerWidth, window.innerHeight); else this.camera.clearViewOffset();
    }
    // a paused / frozen frame (dt 0) keeps the last shake offset: the shake does not decay then, and re-rolling it made the paused picture tremble
    if (dt > 0 || s === 0) { this.shakeX = (Math.random() - 0.5) * s; this.shakeY = (Math.random() - 0.5) * s; }
    this.place(this.camPos, this.camTarget, px, pz, CAM_P, this.viewTarget);
    this.camera.position.set(CAM_P.x + this.shakeX, CAM_P.y + this.shakeY, CAM_P.z);
    this.camera.lookAt(this.viewTarget);
    { // fog follows the eye's extra distance over the designed framing (applyFog): the zoom, and the wider camera set (fogRatio)
      const D = Math.hypot(CAM_P.x - px, CAM_P.y - 1, CAM_P.z - pz), k = this.camZoom * this.fogRatio;
      this.fogShift = k > 1 ? D * (1 - 1 / k) : 0;
      this.applyFog();
    }
    this.nearFadeU.value = Math.hypot(CAM_P.y, Math.hypot(CAM_P.x - this.viewTarget.x, CAM_P.z - this.viewTarget.z)) * (tall ? PORTRAIT_CAM.nearFade : this.look && this.camHigh ? LOOK.cam.nearFade : 0.72);
    const so = this.sunOffset;
    if (this.realShadows) { this.sun.position.set(this.viewTarget.x + so.x, so.y, this.viewTarget.z + so.z); this.sun.target.position.set(this.viewTarget.x, 0, this.viewTarget.z); }
    else { this.sun.position.copy(so); this.sun.target.position.set(0, 0, 0); }
  }

  /** Smallest extra pull-back (0..PULL_MAX, scale of the camera offset from its target) that keeps the player, nearby/attacking
   *  enemies and every active telegraph outline (circle ring, cone arc+edges, line rectangle) inside the viewport safe area. */
  private pullNeeded(world: World, px: number, pz: number): number {
    const pts = this.pullPts; pts.length = 0;
    const push = (x: number, y: number, z: number) => { pts.push(x, y, z); };
    push(px, 0, pz); push(px, 1.6, pz);
    for (const t of world.tele) {
      if (t.shape === 'circle' || t.shape === 'ring' || t.shape === 'arena') { for (let i = 0; i < 16; i++) { const a = i * (Math.PI / 8); push(t.x + Math.cos(a) * t.r, 0, t.z + Math.sin(a) * t.r); } }
      else if (t.shape === 'cone') {
        const base = Math.atan2(t.dz, t.dx), half = Math.acos(Math.min(1, Math.max(-1, t.cos)));
        push(t.x, 0, t.z);
        for (let i = 0; i <= 6; i++) { const a = base - half + (2 * half * i) / 6; push(t.x + Math.cos(a) * t.r, 0, t.z + Math.sin(a) * t.r); }
      } else {
        // charge/rush line: far end capped a few metres past the player (the rest of an 18 m line only matters to whoever stands in it)
        const along = (px - t.x) * t.dx + (pz - t.z) * t.dz, L = Math.min(t.r, Math.max(6, along + 4)), hw = t.w / 2, nx = -t.dz, nz = t.dx;
        for (const l of [0, L]) for (const s of [-hw, hw]) push(t.x + t.dx * l + nx * s, 0, t.z + t.dz * l + nz * s);
      }
    }
    for (const a of world.actors) {
      if (a.kind === 'player' || !a.alive) continue;
      const boss = a.kind === 'prismback';
      if (!boss) { const d = Math.hypot(a.x - px, a.z - pz); if (a.state === 'idle' || a.state === 'dead' || d > 10) continue; }
      else if (!world.bossStarted) continue;
      const h = boss ? 3.2 : 1.3, r = a.r;
      for (const [ox, oz] of [[-r, 0], [r, 0], [0, -r], [0, r]]) { push(a.x + ox, 0, a.z + oz); push(a.x + ox, h, a.z + oz); }
    }
    const cam = this.pullCam, P = this.camera.projectionMatrix.elements, off = TMP_C2.copy(this.camBase).sub(this.camTarget);
    cam.near = this.camera.near;
    for (let p = 0; p <= PULL_MAX + 1e-6; p += 0.1) {
      PULL_P.copy(this.camTarget).addScaledVector(off, 1 + p);
      this.place(PULL_P, this.camTarget, px, pz, cam.position, PULL_T); // the same turn and zoom as the real camera
      cam.lookAt(PULL_T); cam.updateMatrixWorld(true);
      const m = cam.matrixWorldInverse.elements;
      let ok = true;
      for (let i = 0; i < pts.length && ok; i += 3) {
        const x = pts[i], y = pts[i + 1], z = pts[i + 2];
        const vz = m[2] * x + m[6] * y + m[10] * z + m[14];
        if (vz > -cam.near) { ok = false; break; }
        const nx = (P[0] * (m[0] * x + m[4] * y + m[8] * z + m[12])) / -vz, ny = (P[5] * (m[1] * x + m[5] * y + m[9] * z + m[13])) / -vz;
        if (nx < -PULL_SAFE_X || nx > PULL_SAFE_X || ny < PULL_SAFE_BOTTOM || ny > PULL_SAFE_TOP) ok = false;
      }
      if (ok) return p;
    }
    return PULL_MAX;
  }

  /** DES-023 frost: a pillar / gate's own material copies turn to ice (colour multiplied, snow on top faces) */
  private icify(mats: Material[], tint: Color, snow: number) {
    for (const m of mats) { const c = (m as MeshLambertMaterial).color; if (c) c.multiply(tint); snowCover(m, snow); }
  }
  /** DES-023 frost: the arena ruins (stone cliffs, columns, crystals: instanced, coloured per instance) turn icy blue-grey with snow on top */
  private iceRuins(g: Group | null) {
    g?.traverse((o) => {
      const im = o as InstancedMesh; if (!im.isInstancedMesh) return;
      if (im.instanceColor) { for (let i = 0; i < im.count; i++) { im.getColorAt(i, TMP_C); im.setColorAt(i, TMP_C.multiply(ICE_STONE)); } im.instanceColor.needsUpdate = true; }
      snowCover(im.material as Material, 0.75);
    });
  }

  private addOccluder(obj: Object3D, r: number, h: number, actor?: Actor) {
    const mats: Material[] = [], twins: Mesh[] = [], parts: Mesh[] = [];
    obj.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh || o === this.playerMark) return;
      const own = (m.material as Material).clone(); m.material = own; mats.push(own);
      if (m.userData.twin) twins.push(m); else parts.push(m);
    });
    // Perf: while opaque, draw the merged twin (1 draw call); while faded, draw the separate meshes (see models.ts TWIN)
    if (twins.length) { for (const m of twins) m.visible = true; for (const m of parts) m.visible = false; } else parts.length = 0;
    this.occluders.push({ obj, r, h, mats, f: 1, actor, twins, parts });
  }

  /** Fade boss / pillars / gates that sit between the camera and the player. Camera looks along −z from +z, so "in front" = larger z. */
  private updateOccluders(world: World, dt: number) {
    const pv = this.actors.get(world.player.id); if (!pv) return;
    const px = pv.root.position.x, pz = pv.root.position.z;
    // On a shallower sightline, tall props can hide the player from farther away.
    const slope = Math.max(0.86, Math.min(1.8, (this.camPos.z - pz) / Math.max(1, this.camPos.y - 1)));
    if (this.playerMark) { this.playerMark.position.set(px, 0.05, pz); this.playerMark.visible = !world.ps.down; }
    const yc = Math.cos(this.camYaw), ys = Math.sin(this.camYaw);
    for (const o of this.occluders) {
      const rx = o.obj.position.x - px, rz = o.obj.position.z - pz, dz = rx * ys + rz * yc, dx = rx * yc - rz * ys; // in the turned camera's frame
      const reach = o.h * slope + o.r + 0.6;
      const hides = o.obj.visible && dz > -0.6 && dz < reach && Math.abs(dx) < o.r + 0.8;
      const target = hides ? 0.28 : 1;
      o.f += (target - o.f) * Math.min(1, dt * 10);
      if (Math.abs(o.f - target) < 0.01) o.f = target;
      const transparent = o.f < 0.99;
      if (o.twins.length && o.twins[0].visible === transparent) { for (const m of o.twins) m.visible = !transparent; for (const m of o.parts) m.visible = transparent; }
      for (const m of o.mats) {
        if (m.transparent !== transparent) { m.transparent = transparent; m.depthWrite = !transparent; m.needsUpdate = true; }
        m.opacity = o.f;
      }
    }
  }

  /** camera P and look target T as designed (looking along -z) -> turned by camYaw about the player and zoomed by camZoom about
   *  (player, target height): a uniform scale, so the player keeps its spot on screen at every zoom */
  private place(P: Vector3, T: Vector3, px: number, pz: number, outP: Vector3, outT: Vector3) {
    const z = this.camZoom, c = Math.cos(this.camYaw), s = Math.sin(this.camYaw);
    const tx = (T.x - px) * z, tz = (T.z - pz) * z, cx = (P.x - px) * z, cz = (P.z - pz) * z;
    outT.set(px + tx * c + tz * s, T.y, pz - tx * s + tz * c);
    outP.set(px + cx * c + cz * s, T.y + (P.y - T.y) * z, pz - cx * s + cz * c);
  }

  /** World → CSS pixel coordinates (for DOM overlays). */
  project(x: number, y: number, z: number, out: { x: number; y: number; vis: boolean }) {
    const v = TMP.set(x, y, z).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * window.innerWidth; out.y = (-v.y * 0.5 + 0.5) * window.innerHeight; out.vis = v.z >= -1 && v.z < 1;
    return out;
  }
  /** DES-008 §6.1: screen rect (CSS px) of an actor's drawn body: the union of every visible body mesh's posed bounding box
   *  (8 corners through its current world matrix), so swords, scarves, hops, the hit pop and the ✦ stars are all inside.
   *  0 = drawn and on screen, 1 = no longer drawn (dead / faded / hidden), 2 = off screen or partly behind the camera. */
  actorRect(id: number, out: { l: number; t: number; r: number; b: number }): 0 | 1 | 2 {
    const v = this.actors.get(id); if (!v || !v.root.visible) return 1;
    out.l = Infinity; out.t = Infinity; out.r = -Infinity; out.b = -Infinity;
    const o = ENV_PT, P = ENV_V;
    let any = false;
    const own = this.actorBox.get(id);
    if (own) {
      const bb = ENV_BOX;
      if (!own(bb)) return 1;
      for (let i = 0; i < 8; i++) {
        this.project(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z, o);
        if (!o.vis) return 2;
        if (o.x < out.l) out.l = o.x; if (o.x > out.r) out.r = o.x; if (o.y < out.t) out.t = o.y; if (o.y > out.b) out.b = o.y;
      }
      const pad = this.actorBoxPadPx; out.l -= pad; out.t -= pad; out.r += pad; out.b += pad;
      return out.r < 0 || out.l > window.innerWidth || out.b < 0 || out.t > window.innerHeight ? 2 : 0;
    }
    for (const m of v.bodyMeshes) {
      if (!m.visible) continue;
      let p: Object3D | null = m.parent, shown = true; // a hidden group (the ✦ stars, a swapped occluder twin) hides its meshes too
      while (p && p !== v.root) { if (!p.visible) { shown = false; break; } p = p.parent; }
      if (!shown) continue;
      const bb = m.geometry.boundingBox!; any = true;
      for (let i = 0; i < 8; i++) {
        P.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m.matrixWorld);
        this.project(P.x, P.y, P.z, o);
        if (!o.vis) return 2;
        if (o.x < out.l) out.l = o.x; if (o.x > out.r) out.r = o.x; if (o.y < out.t) out.t = o.y; if (o.y > out.b) out.b = o.y;
      }
    }
    if (!any) return 1;
    return out.r < 0 || out.l > window.innerWidth || out.b < 0 || out.t > window.innerHeight ? 2 : 0;
  }
  actorScreenPos(id: number, h: number, out: { x: number; y: number; vis: boolean }) {
    const v = this.actors.get(id); if (!v) { out.vis = false; return out; }
    return this.project(v.root.position.x, h + v.model.position.y, v.root.position.z, out);
  }
}
const TMP = new Vector3();
const ENV_PT = { x: 0, y: 0, vis: false };
const ENV_V = new Vector3();
const ENV_BOX = new Box3();
const TMP_C = new Color();
const TMP_M = new Matrix4();
const TMP_C2 = new Vector3();
const CANYON_ROCK = new Color(0xf2d6b2); // DES-018: warm sandstone over the grey-lilac rock
/** DES-023 frost (team B placeholders): ice pillars / gates, icy stone of the arena ruins, the icy-blue stand-in boss */
const ICE_MATS = new Map<Material, Material>();
/** DES-023: the stand-in boss shows Hymar's moves with the stage 1 boss's nearest poses */
const HYMAR_POSE: Record<string, string> = { glacier_slam: 'slam', glacier_slide: 'charge', ice_lances: 'sweep' };
function iceBossMat(m: MeshLambertMaterial, shared: boolean): MeshLambertMaterial {
  if (m.color) m.color.multiply(ICE_BOSS);
  if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.01) m.emissive.lerp(new Color(FROST.lumen), 0.65);
  if (shared) m.name = (m.name || 'mat') + '_ice';
  return m;
}
const ICE_PILLAR = new Color(0.82, 1.08, 1.25), ICE_STONE = new Color(0.86, 0.98, 1.16), ICE_BOSS = new Color(0.62, 0.9, 1.25);
const CAM_P = new Vector3(), PULL_P = new Vector3(), PULL_T = new Vector3();
/** DES-006 §1 camera pull-back: max extra scale of the camera offset, and the viewport safe area in NDC (bottom margin leaves room for the HUD buttons / joystick) */
const PULL_MAX = 1.2, PULL_SAFE_X = 0.94, PULL_SAFE_TOP = 0.94, PULL_SAFE_BOTTOM = -0.86;
function dist2(a: Actor, b: Actor) { return (a.x - b.x) ** 2 + (a.z - b.z) ** 2; }
/** Patch a Lambert material so fragments near the camera dither away (keeps foreground trees from hiding the player). */
function nearFade(src: Material, u: { value: number }, edge: { value: number } | null = null): Material {
  const m = src.clone(), prevCompile = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m); // keep the source's own shader patch (baked emissive)
  m.onBeforeCompile = (sh, rd) => {
    prevCompile(sh, rd);
    sh.uniforms.uNearFade = u;
    if (!edge) {
      sh.fragmentShader = 'uniform float uNearFade;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      float nfT = smoothstep(uNearFade, uNearFade + 3.0, length(vViewPosition));
      float nfB = mod(floor(gl_FragCoord.x), 2.0) * 0.5 + mod(floor(gl_FragCoord.y), 2.0) * 0.25 + 0.125;
      if (nfT < nfB) discard;`);
      return;
    }
    // env art (finding 5): props at the screen sides frame the shot and never cover the action in the centre, so they stay solid
    // (unless closer than 2.5 m); where a prop does fade, a fine interleaved-gradient-noise stipple replaces the coarse 2x2 grid.
    sh.uniforms.uNearEdge = edge;
    // aSolid (per instance, View.updateEnvArt): 1 = may stay solid at the screen side; missing attribute (non-instanced) reads 0
    sh.vertexShader = 'attribute float aSolid;\nvarying float vSolid;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvSolid = aSolid;');
    sh.fragmentShader = 'uniform float uNearFade; uniform float uNearEdge;\nvarying float vSolid;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      float nfD = length(vViewPosition);
      float nfT = smoothstep(uNearFade, uNearFade + 3.0, nfD);
      float nfX = abs(vViewPosition.x) / max(-vViewPosition.z, 0.05) / uNearEdge;
      nfT = max(nfT, smoothstep(0.74, 0.92, nfX) * step(2.5, nfD) * vSolid);
      float nfB = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (nfT < nfB * 0.98 + 0.01) discard;`);
  };
  m.customProgramCacheKey = () => prevKey() + (edge ? 'nearfadeEnv' : 'nearfade');
  return m;
}
/** Field camera of View.updateCamera in landscape (no boss, no pull): eye (px, 4.5, pz + 5.5) looking at (px, 0.15, pz - 5), fov 48,
 *  844x390. True when the sphere (x, y, z, R) lands in a HUD zone from any player spot while it is past the near fade. */
const FIELD_FWD = (() => { const fy = 0.15 - 4.5, fz = -10.5, L = Math.hypot(fy, fz); return [fy / L, fz / L]; })();
const FIELD_FADE = Math.hypot(4.5, 10.5) * 0.72 + 1.5, FIELD_TV = Math.tan((48 * Math.PI) / 360), FIELD_TH = FIELD_TV * (844 / 390);
function hudHidden(spots: number[], x: number, y: number, z: number, R: number) {
  const [fy, fz] = FIELD_FWD, uy = -fz, uz = fy;
  for (let i = 0; i < spots.length; i += 2) {
    const px = spots[i], pz = spots[i + 1], vx = x - px, dy = y - 4.5, dz = z - pz - 5.5;
    const d = dy * fy + dz * fz; if (d < 0.5 || Math.hypot(vx, dy, dz) < FIELD_FADE) continue; // behind the camera / near enough to dither out
    if (Math.abs(vx) > d * FIELD_TH + R) continue; // off screen to the side
    const vy = dy * uy + dz * uz, nx = vx / (d * FIELD_TH), ny = vy / (d * FIELD_TV), rx = R / (d * FIELD_TH), ry = R / (d * FIELD_TV);
    const x0 = (nx - rx + 1) / 2, x1 = (nx + rx + 1) / 2, y0 = (1 - ny - ry) / 2, y1 = (1 - ny + ry) / 2;
    const hit = (a0: number, a1: number, b0: number, b1: number) => x0 < a1 && x1 > a0 && y0 < b1 && y1 > b0;
    if (hit(0, 0.2, 0.5, 1) || hit(0.86, 1, 0.36, 1) || hit(0.57, 0.86, 0.82, 1)) return true;
  }
  return false;
}
function hex(c: number, a = 1) { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; return a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`; }
export { Color, Group };
