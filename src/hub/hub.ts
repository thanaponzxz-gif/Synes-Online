// DES-050 (team A, owner approved 2026-12-07): the town scene. Today's town is the stage 1 camp "แคมป์ลูเมน" (CAMP_LUMEN in route.ts):
// its level is drawn as it is (the same camp, props and colliders) with no monster, no boss and no sim step; the hero walks with the
// stick inside the town's walk area; its warp frames are the only exits; its supply point opens the vault page. Everything that says
// where and what the town is comes from one TownDef, so a city scene (DES-051) takes over by naming its own TownDef (PM 2026-12-08).
// main.ts owns the page's state and the trips (loading screen, new run, back to town); this class owns what happens inside the town.
// Nothing here is logged or sent, nothing here decides a result or a reward (ADR-002).
import type { World } from '../../shared/sim/world.ts';
import type { TickInput } from '../../shared/sim/input.ts';
import type { Camera } from 'three';
import { STAGE_KEYS, stage, type StageKey, type TownDef } from './route.ts';
import { townColliders, walkStep, GateTrigger, nearShop, type Circle } from './walk.ts';
import { HubGates } from './hubGates.ts';
import { HubUi } from './hubUi.ts';
import type { HubProgress } from './progress.ts';

export interface HubHost {
  /** the scene the frames go into, and its camera (the frames fade in front of the hero) */
  scene: import('three').Object3D; camera: () => Camera;
  project: (x: number, y: number, z: number, out: { x: number; y: number; vis: boolean }) => unknown;
  /** the hero's drawn screen rect (CSS px), or null */
  heroRect: (out: { l: number; t: number; r: number; b: number }) => boolean;
  /** a short line on the HUD banner */
  banner: (text: string, s: number) => void;
  /** the picked class's Thai name (the confirm card) */
  classTh: () => string;
  /** the last run is still being closed by the server / the trial vault: a trip waits for it (DES-050 §3) */
  closing: () => boolean;
  /** a page / menu covers the town (the vault, the pause menu): the hero stands */
  busy: () => boolean;
  travel: (key: StageKey) => void;
  openShop: () => void;
  tap: () => void;
}

export class Hub {
  world: World | null = null;
  town: TownDef;
  private gates: HubGates | null = null;
  readonly ui: HubUi;
  private cols: Circle[] = [];
  private trig: GateTrigger;
  private edgeT = -Infinity; private clock = 0;
  private rect = { l: 0, t: 0, r: 0, b: 0 };
  private host: HubHost;
  readonly progress: HubProgress;
  constructor(host: HubHost, progress: HubProgress, uiHost: HTMLElement, town: TownDef) {
    this.host = host; this.progress = progress;
    this.town = town;
    this.trig = new GateTrigger(town.warps, town.enterR, town.rearmR);
    this.ui = new HubUi(uiHost);
    this.ui.setTown(town);
    this.ui.show(false);
    this.ui.onGo = (key) => { host.tap(); host.travel(key); };
    this.ui.onCancel = () => host.tap();
    this.ui.onShop = () => { host.tap(); host.openShop(); };
  }
  /** another town takes over (DES-051 later): its warps / tags / colliders on the next enter() */
  setTown(town: TownDef) {
    if (town === this.town) return;
    this.town = town; this.trig = new GateTrigger(town.warps, town.enterR, town.rearmR); this.ui.setTown(town);
  }
  /** a fresh world of the town's level for the picture only: no monster or boss is drawn, the hero stands at the town's spawn.
   *  Call BEFORE the level build. */
  static prepare(w: World, town: TownDef): World {
    const keep = w.actors.filter((a) => a.kind === 'player');
    (w as unknown as { actors: typeof keep }).actors = keep;
    w.player.x = town.spawn.x; w.player.z = town.spawn.z; w.player.fx = 0; w.player.fz = -1; // facing away from the camera, to the warps
    return w;
  }
  /** the level is built: frames, tags, colliders; the hero is at the spawn */
  enter(w: World) {
    this.world = w;
    this.cols = townColliders(w.level.obstacles, this.town.area);
    this.gates?.dispose(); this.gates = new HubGates(this.host.scene, this.town);
    this.trig.reset(w.player.x, w.player.z);
    this.refreshMarks();
    document.body.classList.add('hub-on'); // (first: the HUD's town layout is what the tags measure)
    this.ui.show(true);
    const note = this.progress.takeNotice(); if (note) this.host.banner(note, 3.2);
  }
  /** the "ผ่านแล้ว" badges and the last stage's highlight, from the progress record */
  refreshMarks() { this.ui.marks((k) => this.progress.cleared(k), this.progress.last); }
  leave() {
    this.gates?.dispose(); this.gates = null; this.world = null;
    this.ui.show(false);
    document.body.classList.remove('hub-on');
  }
  get inside() { return !!this.world; }
  /** one 30 Hz walk step (picture only: the world's tick counts for the hero's animation, nothing else moves) */
  step(inp: TickInput, dt: number) {
    const w = this.world; if (!w) return;
    const still = this.ui.cardOpen || this.host.busy();
    const p = w.player, o = walkStep(p.x, p.z, p.fx, p.fz, still ? 0 : inp.mx, still ? 0 : inp.mz, dt, this.cols, p.r, this.town.area, this.town.speed);
    p.x = o.x; p.z = o.z; p.fx = o.fx; p.fz = o.fz;
    w.tick++; this.clock += dt;
    if (o.edge && this.clock - this.edgeT > 4) { this.edgeT = this.clock; this.host.banner('เลือกวาปเพื่อออกเดินทาง', 2); }
    if (still) return;
    const g = this.trig.check(p.x, p.z);
    if (g >= 0) this.open(this.town.warps[g].key);
  }
  /** the confirm card of a warp (also the QA hook) */
  open(key: StageKey) {
    const s = stage(key); if (!s || !this.world || !this.town.warps.some((wp) => wp.key === key)) return;
    this.host.tap();
    this.ui.openCard(s, this.host.classTh(), { cleared: this.progress.cleared(key), offlineLabel: this.progress.label(), closing: this.host.closing() });
  }
  /** every drawn frame: frame fades, tags, the shop button; the card's "เดินทาง" opens once the last run is closed */
  frame(dt: number) {
    const w = this.world; if (!w) return;
    this.gates?.update(this.host.camera(), w.player.x, w.player.z);
    const r = this.host.heroRect(this.rect) ? this.rect : null;
    this.ui.update(this.host.project, r, nearShop(this.town, w.player.x, w.player.z) && !this.host.busy(), dt, w.player.x, w.player.z);
    if (!this.host.closing()) this.ui.closingDone();
  }
  /** QA: where things are */
  qa() {
    const w = this.world;
    return { town: this.town.id, inside: !!w, x: w?.player.x ?? 0, z: w?.player.z ?? 0, card: this.ui.openKey, fades: this.gates?.alphas() ?? [], gateTris: this.gates?.triangles ?? 0,
      cleared: STAGE_KEYS.filter((k) => this.progress.cleared(k)), last: this.progress.last, mode: this.progress.mode };
  }
  /** QA: show / hide everything the hub adds to the picture (frames, tags) to tell its pixels from the stage's own */
  qaAdds(on: boolean) { if (this.gates) this.gates.root.visible = on; this.ui.qaVisible(on); }
  /** QA: put the hero somewhere in the town (shots); the frame there does not open by itself */
  qaPlace(x: number, z: number, fx = 0, fz = -1) {
    const w = this.world; if (!w) return;
    w.player.x = x; w.player.z = z; w.player.fx = fx; w.player.fz = fz; this.trig.reset(x, z);
  }
}
