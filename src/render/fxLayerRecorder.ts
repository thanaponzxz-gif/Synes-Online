// DES-045 B9 / B18 (team A review 2026-12-09): the player-VFX batch's triangles of one frame, recorded with their layer (a sprite, one line
// of a stroke) and its tier, then let through the frame's layer budget (fxLayers in fxBusy.ts): the main shapes and cores first (they
// always draw), then lines, glow, trace and smoke, each only where the pixels under it are still under 4 layers. The kept triangles go to
// the batch in their own order, so the picture's draw order does not change. No engine import: `project` is the view's.
import { fxLayers, TIER } from './fxBusy.ts';

type V3 = [number, number, number];
type C4 = [number, number, number, number];
type UV = readonly [number, number] | undefined;
export interface TriOut { tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4, ua?: UV, ub?: UV, uc?: UV): void }
export type Project = (x: number, y: number, z: number, out: { x: number; y: number; vis: boolean }) => unknown;

export class LayerRecorder {
  n = 0;
  readonly cap: number;
  private P: Float32Array; private C: Float32Array; private U: Float32Array; private uv: Uint8Array;
  private grp: Int32Array; private tier: Int8Array; private keep: Uint8Array;
  private g = 0; private t: number = TIER.shape; private open = false; private groups = 0;
  /** loose triangles (drawn outside a sprite / stroke, the older shapes): how many the open loose group holds */
  private loose = 0;
  private pt = { x: 0, y: 0, vis: false };
  private ta: V3 = [0, 0, 0]; private tb: V3 = [0, 0, 0]; private tc: V3 = [0, 0, 0];
  private ca: C4 = [0, 0, 0, 0]; private cb: C4 = [0, 0, 0, 0]; private cc: C4 = [0, 0, 0, 0];
  private ua: [number, number] = [0, 0]; private ub: [number, number] = [0, 0]; private uc: [number, number] = [0, 0];
  /** QA: triangles dropped by the budget in the last flush */
  dropped = 0;
  constructor(cap: number) {
    this.cap = cap;
    this.P = new Float32Array(cap * 9); this.C = new Float32Array(cap * 12); this.U = new Float32Array(cap * 6); this.uv = new Uint8Array(cap);
    this.grp = new Int32Array(cap); this.tier = new Int8Array(cap); this.keep = new Uint8Array(cap);
  }
  begin() { this.n = 0; this.groups = 0; this.open = false; this.loose = 0; }
  /** the triangles that follow are one layer of this tier; -1 = the layer ended (what follows is loose: a must, a group per quad) */
  piece(tier: number) {
    if (tier < 0) { this.open = false; this.loose = 0; return; }
    this.g = ++this.groups; this.t = tier; this.open = true;
  }
  tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4, ua?: UV, ub?: UV, uc?: UV) {
    if (this.n >= this.cap) return;
    const i = this.n;
    if (!this.open) { // a loose quad: two triangles sharing a corner make one group; anything else starts a new one
      const P = this.P, o = (i - 1) * 9;
      let shares = false;
      if (this.loose === 1 && i > 0) for (let k = 0; k < 3 && !shares; k++) for (const v of [a, b, c]) if (P[o + k * 3] === v[0] && P[o + k * 3 + 1] === v[1] && P[o + k * 3 + 2] === v[2]) { shares = true; break; }
      if (shares) this.loose = 2;
      else { this.g = ++this.groups; this.t = TIER.shape; this.loose = 1; }
    }
    const p = i * 9, q = i * 12, u = i * 6;
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? a : k === 1 ? b : c, col = k === 0 ? ca : k === 1 ? cb : cc, w = k === 0 ? ua : k === 1 ? ub : uc;
      this.P[p + k * 3] = v[0]; this.P[p + k * 3 + 1] = v[1]; this.P[p + k * 3 + 2] = v[2];
      this.C[q + k * 4] = col[0]; this.C[q + k * 4 + 1] = col[1]; this.C[q + k * 4 + 2] = col[2]; this.C[q + k * 4 + 3] = col[3];
      this.U[u + k * 2] = w ? w[0] : 0; this.U[u + k * 2 + 1] = w ? w[1] : 0;
    }
    this.uv[i] = ua ? 1 : 0; this.grp[i] = this.g; this.tier[i] = this.t;
    this.n++;
  }
  /** the budget, then the kept triangles to `out` in their own order */
  flush(out: TriOut, project: Project) {
    const n = this.n, base = fxLayers.gid, keep = this.keep, pt = this.pt, P = this.P;
    keep.fill(1, 0, n); this.dropped = 0;
    for (let T = 0; T <= TIER.smoke; T++) {
      for (let i = 0; i < n;) {
        const g = this.grp[i], j = i + 1 < n && this.grp[i + 1] === g ? i + 2 : i + 1; // a quad: this triangle and the next of its layer
        if (this.tier[i] === T) {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (let k = i * 9; k < j * 9; k += 3) {
            project(P[k], P[k + 1], P[k + 2], pt);
            if (!pt.vis) continue;
            if (pt.x < x0) x0 = pt.x; if (pt.x > x1) x1 = pt.x; if (pt.y < y0) y0 = pt.y; if (pt.y > y1) y1 = pt.y;
          }
          if (x0 <= x1 && !fxLayers.take(x0, y0, x1, y1, T, base + g)) { for (let k = i; k < j; k++) keep[k] = 0; this.dropped += j - i; }
        }
        i = j;
      }
    }
    fxLayers.gid = base + this.groups + 1;
    const { ta, tb, tc, ca, cb, cc, ua, ub, uc } = this;
    for (let i = 0; i < n; i++) {
      if (!keep[i]) continue;
      const p = i * 9, q = i * 12, u = i * 6;
      ta[0] = P[p]; ta[1] = P[p + 1]; ta[2] = P[p + 2]; tb[0] = P[p + 3]; tb[1] = P[p + 4]; tb[2] = P[p + 5]; tc[0] = P[p + 6]; tc[1] = P[p + 7]; tc[2] = P[p + 8];
      for (let k = 0; k < 4; k++) { ca[k] = this.C[q + k]; cb[k] = this.C[q + 4 + k]; cc[k] = this.C[q + 8 + k]; }
      if (this.uv[i]) { ua[0] = this.U[u]; ua[1] = this.U[u + 1]; ub[0] = this.U[u + 2]; ub[1] = this.U[u + 3]; uc[0] = this.U[u + 4]; uc[1] = this.U[u + 5]; out.tri(ta, tb, tc, ca, cb, cc, ua, ub, uc); }
      else out.tri(ta, tb, tc, ca, cb, cc);
    }
  }
}
