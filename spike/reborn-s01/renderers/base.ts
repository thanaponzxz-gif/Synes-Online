import { groundAt, project } from '../view/projection';
import type { CameraFrame, CssPoint, CssRect, Ground, RendererAdapter, RenderStats, SceneManifest, Tier, ViewEvent, WorldView } from '../view/types';
import { buildScene, type RenderOptions, type SceneFrame } from './scene';
export abstract class BaseAdapter implements RendererAdapter {
  protected manifest?: SceneManifest;
  protected prev?: WorldView; protected curr?: WorldView;
  protected tier: Tier = 'low';
  protected width = 1; protected height = 1; protected dpr = 1;
  protected camera: CameraFrame = { center: { x: 0, z: 0 }, origin: { x: 0, y: 0 }, k: 40, safe: { left: 0, top: 0, width: 1, height: 1 } };
  protected lastFrame: SceneFrame = { items: [], rects: new Map(), quads: 0, triangles: 0 };
  protected disposed = false;
  private generation = 0; private ready?: Promise<void>;
  private runId = ''; private watermark = -1;
  private bolts = new Map<number, Ground>();
  private meteors: { foot: Ground; tick: number; pulse: number }[] = [];
  protected readonly canvas: HTMLCanvasElement;
  protected readonly options: RenderOptions;
  constructor(canvas: HTMLCanvasElement, options: RenderOptions) { this.canvas = canvas; this.options = options; }
  protected abstract initGPU(): Promise<void>;
  protected abstract renderFrame(frame: SceneFrame): void;
  protected abstract resizeGPU(): void;
  protected abstract disposeGPU(): void;
  abstract stats(): RenderStats;
  async loadZone(manifest: SceneManifest, signal: AbortSignal): Promise<void> {
    const generation = ++this.generation;
    if (this.disposed || signal.aborted) throw new DOMException('Zone load aborted', 'AbortError');
    if (manifest.schemaVersion !== 1 || !manifest.mapId) throw new Error('Unsupported spike manifest');
    await (this.ready ??= this.initGPU());
    if (this.disposed) { this.disposeGPU(); throw new DOMException('Adapter disposed', 'AbortError'); }
    if (signal.aborted || generation !== this.generation) throw new DOMException('Stale zone load', 'AbortError');
    this.manifest = manifest; this.prev = this.curr = undefined; this.resetEvents();
  }
  private resetEvents(): void { this.runId = ''; this.watermark = -1; this.bolts.clear(); this.meteors = []; this.lastFrame = { items: [], rects: new Map(), quads: 0, triangles: 0 }; }
  applyTick(prev: WorldView, curr: WorldView, events: readonly ViewEvent[]): void {
    if (this.disposed) return;
    if (curr.runId !== this.runId) { this.resetEvents(); this.runId = curr.runId; }
    if (curr.tick <= this.watermark) return;
    this.prev = prev; this.curr = curr;
    const consumed = new Set<number>();
    for (const e of events) {
      if (e.runId !== curr.runId || e.tick !== curr.tick || consumed.has(e.ordinal)) continue;
      consumed.add(e.ordinal);
      const p = e.payload;
      if (p.type === 'bolt') {
        if (p.phase === 'end') this.bolts.delete(p.id);
        else if (p.foot && (p.phase === 'spawn' || this.bolts.has(p.id))) this.bolts.set(p.id, p.foot);
      } else this.meteors.push({ foot: p.foot, tick: curr.tick, pulse: p.pulse });
    }
    this.meteors = this.meteors.filter(m => curr.tick - m.tick < 18);
    this.watermark = curr.tick;
  }
  draw(alpha: number, _dtSeconds: number, camera: CameraFrame): void {
    if (this.disposed || !this.manifest || !this.prev || !this.curr) return;
    this.camera = camera;
    this.lastFrame = buildScene(this.manifest, this.prev, this.curr, alpha, camera, this.tier, this.options, { bolts: this.bolts, meteors: this.meteors });
    this.renderFrame(this.lastFrame);
  }
  project(p: Ground, heightM = 0): CssPoint { return project(p, this.camera, heightM); }
  groundAt(p: CssPoint): Ground { return groundAt(p, this.camera); }
  actorRect(id: number): CssRect | null { return this.lastFrame.rects.get(id) ?? null; }
  resize(width: number, height: number, dpr: number): void {
    this.width = Math.max(1, width); this.height = Math.max(1, height); this.dpr = Math.max(0.5, dpr);
    this.resizeGPU();
  }
  setQuality(tier: Tier): void { this.tier = tier; this.resizeGPU(); }
  protected get resolution(): number { return Math.min(this.dpr, { low: 1, medium: 1.5, high: 2 }[this.tier]); }
  protected commonStats(): Omit<RenderStats, 'draws' | 'backend'> {
    return { quads: this.lastFrame.quads, triangles: this.lastFrame.triangles, textures: this.disposed ? 0 : 1, targets: 0,
      textureBytesEstimate: this.disposed ? 0 : 256 * 256 * 4,
      targetBytesEstimate: this.disposed ? 0 : Math.ceil(this.width * this.resolution) * Math.ceil(this.height * this.resolution) * 4 };
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.generation++; this.manifest = undefined; this.prev = this.curr = undefined; this.resetEvents(); this.disposeGPU();
  }
}
