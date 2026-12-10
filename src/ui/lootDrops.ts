// DES-048 §5 "the honest version": the closed "?" pouches at monster falls, a DOM layer inside #hud (so it goes with the HUD when the
// result card opens). Four pooled elements, moved with transform / opacity only; nothing per frame while none is alive. No WebGL:
// +0 draw calls and +0 texture memory on every tier (DES-048 §7). The rules are in dropCore.ts.
// Each frame it reads the areas the damage-number layer has just gathered, WITHOUT that layer's own margins (Floaters.keepClear: every
// warning's whole box with its edge, the player's body, enemy HP bars, the visible HUD, the live numbers' boxes), drops the bodies the
// damage-number layer still draws (a fallen monster's fading body is where its pouch belongs: team A review 2026-12-08 item 7, fading
// corpses do not count) and adds back the bodies of the monsters still ALIVE. Then one margin for every kind: the pouch is hidden for
// that frame when its box + 8 px (PAD) touches any of them, so a warning ring is never covered (0 px) and every other area keeps >= 8 px;
// the pouch never slides away to make room.
import type { World } from '../../shared/sim/world.ts';
import { DropBook, blocker, gap, pouchOpacity, pouchRect, type Rect } from './dropCore.ts';
import { POUCH_LOOK } from './rarityLook.ts';
import { POUCH_ICON } from './lootIcons.ts';

type Project = (x: number, y: number, z: number, out: { x: number; y: number; vis: boolean }) => unknown;
/** an actor's drawn body on screen (View.actorRect): 0 = drawn and on screen */
type ActorRect = (id: number, out: Rect) => 0 | 1 | 2;
type Tagged = Rect & { k?: string };

export class LootDrops {
  readonly book = new DropBook();
  private els: HTMLElement[] = [];
  private on = false;
  private pt = { x: 0, y: 0, vis: false };
  private clear: Tagged[] = []; private body: Rect = { l: 0, t: 0, r: 0, b: 0 };
  private live = 0;
  /** QA: frames a pouch was hidden (and why), frames drawn, and the smallest gap a drawn pouch kept to each kind (px) */
  readonly qa = { spawned: 0, hiddenFrames: 0, shownFrames: 0, why: {} as Record<string, number>, minGap: {} as Record<string, number> };
  private layer: HTMLElement; private project: Project; private keepClear: (out: Tagged[]) => Tagged[]; private actorRect: ActorRect;

  constructor(layer: HTMLElement, project: Project, keepClear: (out: Tagged[]) => Tagged[], actorRect: ActorRect) {
    this.layer = layer; this.project = project; this.keepClear = keepClear; this.actorRect = actorRect;
    for (let i = 0; i < POUCH_LOOK.cap; i++) {
      const el = document.createElement('i');
      el.className = 'ldrop'; el.innerHTML = POUCH_ICON; el.hidden = true;
      layer.appendChild(el); this.els.push(el);
    }
  }
  /** a new run: pouches only when it has a vault (a server farming run or the offline trial, ADR-027) */
  run(withVault: boolean) { this.on = withVault; this.book.reset(); this.hideAll(); }
  get running() { return this.on; }
  /** sim events of the step that just ran: a pouch for each common monster that fell (never the boss) */
  onDeath(w: World, id: number) {
    if (!this.on || id === w.boss?.id) return;
    const a = w.actors.find((x) => x.id === id);
    if (!a || a.kind === 'player') return;
    if (this.book.fall(a.x, a.z, w.tick, `${String(id).padStart(4, '0')}#${this.book.falls}`)) this.qa.spawned++;
  }
  /** the run is over (result card) or left: nothing stays and nothing comes back later */
  stop() { this.on = false; this.book.reset(); this.hideAll(); }

  /** QA (team A review §4.5, the on / off cost): set `on` to time every update (ms per frame, frames with a pouch drawn) */
  readonly cost = { on: false, frames: 0, ms: 0, max: 0, drawnFrames: 0, drawnMs: 0, samples: [] as number[] };
  /** QA (team A pre-merge 2026-12-10 §3.3): while `trace` is on, what happened to each live pouch in the last frame:
   *  'shown', or why it is not drawn (the kind of area it touched, 'off-screen', 'faded') */
  trace = false; last: string[] = [];
  /** every frame, after the HUD (so keepClear holds this frame's areas). alpha: 0..1 between ticks while playing, 1 when held. */
  update(w: World | null, alpha: number) {
    if (!this.cost.on) { this.step(w, alpha); return; }
    const t0 = performance.now(); this.step(w, alpha); const d = performance.now() - t0, c = this.cost;
    c.frames++; c.ms += d; c.max = Math.max(c.max, d); if (c.samples.length < 20000) c.samples.push(d);
    if (this.live && this.els.some((el) => !el.hidden)) { c.drawnFrames++; c.drawnMs += d; }
  }
  private step(w: World | null, alpha: number) {
    const list = this.book.list;
    if (this.trace) this.last = [];
    if (!w || !list.length) { if (this.live) this.hideAll(); return; }
    const clock = ((w.tick - 1 + alpha) * 1000) / 30;
    this.book.prune(clock);
    let clear: Tagged[] | null = null;
    for (let i = 0; i < this.els.length; i++) {
      const el = this.els[i], d = this.book.list[i];
      if (!d) { el.hidden = true; continue; }
      const op = pouchOpacity(Math.max(0, clock - d.born));
      this.project(d.x, POUCH_LOOK.liftM, d.z, this.pt);
      if (!this.pt.vis || op <= 0) { el.hidden = true; if (this.trace) this.last.push(op <= 0 ? 'faded' : 'off-screen'); continue; }
      const box = pouchRect(this.pt.x, this.pt.y);
      if (box.r < 0 || box.l > innerWidth || box.b < 0 || box.t > innerHeight) { el.hidden = true; if (this.trace) this.last.push('off-screen'); continue; }
      clear ??= this.gather(w);
      const hit = blocker(box, clear);
      if (hit) { el.hidden = true; this.qa.hiddenFrames++; this.qa.why[hit.k ?? '?'] = (this.qa.why[hit.k ?? '?'] ?? 0) + 1; if (this.trace) this.last.push(hit.k ?? '?'); continue; }
      el.hidden = false; this.qa.shownFrames++; if (this.trace) this.last.push('shown');
      for (const c of clear) { const k = c.k ?? '?', g = gap(box, c); if (!(this.qa.minGap[k] <= g)) this.qa.minGap[k] = Math.round(g * 10) / 10; }
      el.style.transform = `translate(${(box.l).toFixed(1)}px, ${(box.t).toFixed(1)}px)`;
      el.style.opacity = op >= 1 ? '' : op.toFixed(3);
    }
    this.live = this.book.list.length;
  }
  /** QA: the boxes of the pouches drawn now (screen px) */
  qaBoxes(): Rect[] {
    return this.els.filter((el) => !el.hidden).map((el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; });
  }
  /** this frame's keep-clear areas: the damage-number layer's (no margins), minus the bodies it draws, plus the living monsters' bodies */
  private gather(w: World): Tagged[] {
    const out = this.keepClear(this.clear).filter((r) => r.k !== 'body');
    for (const a of w.actors) if (a.alive && a.id !== w.player.id && this.actorRect(a.id, this.body) === 0) out.push({ l: this.body.l, t: this.body.t, r: this.body.r, b: this.body.b, k: 'body' });
    return out;
  }
  private hideAll() { for (const el of this.els) el.hidden = true; this.live = 0; }
}

