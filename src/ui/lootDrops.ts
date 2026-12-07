// DES-048 §5 "the honest version": the closed "?" pouches at monster falls, a DOM layer inside #hud (so it goes with the HUD when the
// result card opens). Four pooled elements, moved with transform / opacity only; nothing per frame while none is alive. No WebGL:
// +0 draw calls and +0 texture memory on every tier (DES-048 §7). The rules are in dropCore.ts.
// Each frame it reads the areas the damage-number layer has just gathered (Floaters.keepClear: warnings with their edge + 8 px, the
// player's body, enemy HP bars, the visible HUD) and the live numbers' boxes, adds the bodies of the monsters still ALIVE (+6; the
// fallen monster's own fading body is where its pouch belongs, so it is not one of them), and hides a pouch for that frame when its
// box + 8 px touches any of them: a warning ring is never covered (0 px), and the pouch never slides away to make room.
import type { World } from '../../shared/sim/world.ts';
import { DropBook, blocker, grow, pouchOpacity, pouchRect, type Rect } from './dropCore.ts';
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
  /** QA: how many frames hid a pouch because something had to stay clear */
  readonly qa = { spawned: 0, hiddenFrames: 0, shownFrames: 0, why: {} as Record<string, number> };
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
  /** sim events of the step that just ran: a pouch for each common monster that fell (never the boss) */
  onDeath(w: World, id: number) {
    if (!this.on || id === w.boss?.id) return;
    const a = w.actors.find((x) => x.id === id);
    if (!a || a.kind === 'player') return;
    if (this.book.fall(a.x, a.z, w.tick, `${String(id).padStart(4, '0')}#${this.book.falls}`)) this.qa.spawned++;
  }
  /** the run is over (result card) or left: nothing stays and nothing comes back later */
  stop() { this.on = false; this.book.reset(); this.hideAll(); }

  /** every frame, after the HUD (so keepClear holds this frame's areas). alpha: 0..1 between ticks while playing, 1 when held. */
  update(w: World | null, alpha: number) {
    const list = this.book.list;
    if (!w || !list.length) { if (this.live) this.hideAll(); return; }
    const clock = ((w.tick - 1 + alpha) * 1000) / 30;
    this.book.prune(clock);
    let clear: Tagged[] | null = null;
    for (let i = 0; i < this.els.length; i++) {
      const el = this.els[i], d = this.book.list[i];
      if (!d) { el.hidden = true; continue; }
      const op = pouchOpacity(Math.max(0, clock - d.born));
      this.project(d.x, POUCH_LOOK.liftM, d.z, this.pt);
      if (!this.pt.vis || op <= 0) { el.hidden = true; continue; }
      const box = pouchRect(this.pt.x, this.pt.y);
      if (box.r < 0 || box.l > innerWidth || box.b < 0 || box.t > innerHeight) { el.hidden = true; continue; }
      clear ??= this.gather(w);
      const hit = blocker(box, clear);
      if (hit) { el.hidden = true; this.qa.hiddenFrames++; this.qa.why[hit.k ?? '?'] = (this.qa.why[hit.k ?? '?'] ?? 0) + 1; continue; }
      el.hidden = false; this.qa.shownFrames++;
      el.style.transform = `translate(${(box.l).toFixed(1)}px, ${(box.t).toFixed(1)}px)`;
      el.style.opacity = op >= 1 ? '' : op.toFixed(3);
    }
    this.live = this.book.list.length;
  }
  /** this frame's keep-clear areas: the damage-number layer's, minus its bodies, plus the bodies of the monsters still alive */
  private gather(w: World): Tagged[] {
    const out = this.keepClear(this.clear).filter((r) => r.k !== 'body');
    for (const a of w.actors) if (a.alive && a.id !== w.player.id && this.actorRect(a.id, this.body) === 0) out.push({ ...grow(this.body, 6), k: 'body' });
    return out;
  }
  private hideAll() { for (const el of this.els) el.hidden = true; this.live = 0; }
}
