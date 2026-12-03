// Portrait play (owner 2026-12-04 "ทำรองรับจอแนวตั้ง" + his portrait mockup, which counts as team A's design): the boss bar of the
// mockup carries a round picture and the HP numbers. DOM extras only, created for the HUD looks (body.hud3): the portrait CSS shows
// them, landscape hides them (its boss bar is unchanged). The numbers are the sim's own boss HP; no level ("Lv.") until a level
// system exists. The picture is one small render of the boss on the field (like the hero's portrait in hudSkin3.ts), taken once per
// run while the portrait bar shows; until then (or if the render fails) a CSS crystal holds the place. No painted art is made here.
import { PerspectiveCamera, WebGLRenderTarget, type Scene, type WebGLRenderer } from 'three';
import type { World } from '../../shared/sim/world.ts';

/** "1248000" -> "1,248,000" (the mockup's grouping) */
export const groupNum = (n: number): string => String(Math.max(0, Math.ceil(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const bossHpText = (hp: number, max: number): string => `${groupNum(hp)} / ${groupNum(max)}`;

interface Stage { renderer: WebGLRenderer; scene: Scene; /** off-screen things back for this shot (view.ts, perf set A) */ uncull?(): void }
const S = 96; // picture size in device px (drawn at 40 CSS px)
/** ticks after the boss fight starts before the picture is taken (the boss has stepped out of its entrance) */
const SHOT_AFTER = 20;

export class HudPortrait {
  private hp: HTMLElement | null = null; private icon: HTMLElement | null = null; private cv: HTMLCanvasElement | null = null; private last = '';
  private shotOf: World | null = null; private seen: World | null = null; private seenTick = 0;
  constructor() {
    const boss = document.querySelector('#boss');
    if (!boss) return;
    this.icon = document.createElement('span'); this.icon.className = 'bicon'; this.icon.setAttribute('aria-hidden', 'true');
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = S;
    this.icon.append(document.createElement('i'), this.cv);
    this.hp = document.createElement('span'); this.hp.id = 'boss-hp';
    boss.prepend(this.icon); boss.append(this.hp);
  }
  update(w: World, stage?: Stage) {
    if (!this.hp || !w.bossStarted) return;
    const t = bossHpText(w.boss.hp, w.boss.maxHp);
    if (t !== this.last) { this.last = t; this.hp.textContent = t; }
    if (this.seen !== w) { this.seen = w; this.seenTick = w.tick; this.icon?.classList.remove('shot'); }
    // once per run, only while the portrait bar shows the picture (landscape never pays for it)
    if (stage && this.shotOf !== w && w.boss.alive && w.tick - this.seenTick >= SHOT_AFTER && (this.icon?.offsetWidth ?? 0) > 0) {
      this.shotOf = w;
      try { this.shoot(w, stage); } catch { /* keeps the crystal */ }
    }
  }
  /** the boss from the front, from its sim position, size and facing (works for every boss picture: crab, Prismback, Hymar) */
  private shoot(w: World, stage: Stage) {
    const g = this.cv?.getContext('2d'); if (!g) return;
    const { renderer, scene } = stage, b = w.boss, r = Math.max(1, b.r);
    stage.uncull?.();
    const n = Math.hypot(b.fx, b.fz), fx = n ? b.fx / n : 0, fz = n ? b.fz / n : 1, cam = new PerspectiveCamera(34, 1, 0.1, 60);
    cam.position.set(b.x + fx * r * 3.1, r * 1.45, b.z + fz * r * 3.1); cam.lookAt(b.x, r * 0.85, b.z);
    const rt = new WebGLRenderTarget(S, S), buf = new Uint8Array(S * S * 4), prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf); renderer.setRenderTarget(prev); rt.dispose();
    const img = g.createImageData(S, S), lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, 1 / 2.2)); // the target holds linear colour
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const s = ((S - 1 - y) * S + x) * 4, d = (y * S + x) * 4;
      img.data[d] = lut[buf[s]]; img.data[d + 1] = lut[buf[s + 1]]; img.data[d + 2] = lut[buf[s + 2]]; img.data[d + 3] = 255;
    }
    g.putImageData(img, 0, 0); this.icon?.classList.add('shot');
  }
}
