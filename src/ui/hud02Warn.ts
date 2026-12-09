// HUD-02 portrait pilot, team A review 2026-12-09 item 1: a warning's outline must never be hidden by a HUD-02 piece. The 3D line is
// drawn under the DOM HUD, so where it passes under the left rail, the collapsed ring, ULT, the dodge, the potion, the stick, the quest,
// the header or the bag, the same outline is drawn again on a canvas above the HUD at full strength, clipped to those pieces' boxes
// (everywhere else the 3D line already shows). Its colour is the 3D material's own colour at that moment (#FF7A1A / #FF3355: the
// warning itself, never a HUD colour). Picture only: no hit box, no input, nothing of the sim changes. The pieces' own plates and
// frames go fully transparent over a warning (hud02.css .seethru), their tap targets stay.
import type { World, Telegraph } from '../../shared/sim/world.ts';
import { CONE_INNER_R } from '../../shared/data/tuning.ts';

type Out = { x: number; y: number; vis: boolean };
export type Project = (x: number, y: number, z: number, out: Out) => unknown;

/** the HUD pieces the outline is drawn over (ids; hidden ones have an empty box and drop out) */
export const WARN_PIECES = ['h2-rail', 'btn-skill3', 'btn-skill2', 'btn-skill', 'btn-attack', 'btn-h2-ring', 'btn-ult', 'btn-dodge', 'btn-potion',
  'stick-base', 'objective', 'btn-h2-quest', 'btn-h2-face', 'top-left', 'top-right', 'btn-bag', 'boss'] as const;
const SEG = 64; // points on a full circle

/** The outline of a warning on the ground, as world-space polylines [x0, z0, x1, z1, ...] (the same shapes the 3D shader draws:
 *  circle, cone = sector + its all-round inner disc, line = the rectangle ahead of its origin, ring = outer + inner circle with its
 *  safe gap left open, arena = its edge + the safe discs). */
export function warnOutline(t: Telegraph): number[][] {
  const out: number[][] = [];
  const circle = (cx: number, cz: number, r: number, skip?: (ux: number, uz: number) => boolean) => {
    let cur: number[] = [];
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
      if (skip?.(ux, uz)) { if (cur.length >= 4) out.push(cur); cur = []; continue; }
      cur.push(cx + ux * r, cz + uz * r);
    }
    if (cur.length >= 4) out.push(cur);
  };
  if (t.shape === 'circle') circle(t.x, t.z, t.r);
  else if (t.shape === 'ring') {
    const g = t.gap, skip = g ? (ux: number, uz: number) => ux * g.dx + uz * g.dz > g.cos : undefined;
    circle(t.x, t.z, t.r, skip);
    if ((t.ri ?? 0) > 0) circle(t.x, t.z, t.ri!, skip);
  } else if (t.shape === 'arena') {
    circle(t.x, t.z, t.r);
    for (const s of t.safe ?? []) circle(s.x, s.z, s.r);
  } else if (t.shape === 'line') {
    const hw = t.w / 2, sx = -t.dz * hw, sz = t.dx * hw, fx = t.dx * t.r, fz = t.dz * t.r;
    out.push([t.x + sx, t.z + sz, t.x + fx + sx, t.z + fz + sz, t.x + fx - sx, t.z + fz - sz, t.x - sx, t.z - sz, t.x + sx, t.z + sz]);
  } else { // cone: the sector from its origin + the all-round disc at its foot
    const half = Math.acos(Math.max(-1, Math.min(1, t.cos))), base = Math.atan2(t.dz, t.dx), n = Math.max(8, Math.ceil((SEG * half) / Math.PI));
    const arc: number[] = [t.x, t.z];
    for (let i = 0; i <= n; i++) { const a = base - half + (2 * half * i) / n; arc.push(t.x + Math.cos(a) * t.r, t.z + Math.sin(a) * t.r); }
    arc.push(t.x, t.z); out.push(arc);
    const ci = t.ci ?? CONE_INNER_R;
    if (ci > 0) circle(t.x, t.z, ci);
  }
  return out;
}

export class WarnOverlay {
  readonly el: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private o: Out = { x: 0, y: 0, vis: false };
  private dirty = false; private boxes: DOMRect[] = []; private boxAge = 99; private dpr = 1;
  private portrait = matchMedia('(orientation: portrait)');
  private project: Project; private color: (t: Telegraph) => number | undefined;
  constructor(project: Project, color: (t: Telegraph) => number | undefined) {
    this.project = project; this.color = color;
    this.el = document.createElement('canvas'); this.el.className = 'h2-warn'; this.el.setAttribute('aria-hidden', 'true');
    document.body.append(this.el);
    this.ctx = this.el.getContext('2d')!;
    this.size(); addEventListener('resize', () => this.size());
  }
  private size() {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.el.width = Math.max(1, Math.round(innerWidth * this.dpr)); this.el.height = Math.max(1, Math.round(innerHeight * this.dpr));
    this.dirty = true; this.boxAge = 99;
  }
  private clear() { if (!this.dirty) return; this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.el.width, this.el.height); this.dirty = false; }
  /** once a frame while playing (after the 3D frame, so the warning materials exist) */
  draw(w: World) {
    if (!w.tele.length || !this.portrait.matches) { this.clear(); this.boxAge = 99; return; }
    if (++this.boxAge > 6) { // the pieces move rarely: their boxes are read every 6th frame
      this.boxAge = 0; this.boxes = [];
      for (const id of WARN_PIECES) { const e = document.getElementById(id); if (!e || e.hidden) continue; const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) this.boxes.push(r); }
    }
    this.dirty = true;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.el.width, this.el.height);
    if (!this.boxes.length) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.save(); c.beginPath();
    for (const r of this.boxes) c.rect(r.left - 3, r.top - 3, r.width + 6, r.height + 6);
    c.clip();
    c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
    for (const t of w.tele) {
      const hex = this.color(t); if (hex === undefined) continue;
      c.strokeStyle = `#${hex.toString(16).padStart(6, '0')}`;
      c.beginPath();
      for (const line of warnOutline(t)) {
        let pen = false;
        for (let i = 0; i < line.length; i += 2) {
          this.project(line[i], 0.06, line[i + 1], this.o);
          if (!this.o.vis) { pen = false; continue; }
          if (pen) c.lineTo(this.o.x, this.o.y); else c.moveTo(this.o.x, this.o.y);
          pen = true;
        }
      }
      c.stroke();
    }
    c.restore();
  }
}
