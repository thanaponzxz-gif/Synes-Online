import { FrameProbe } from './perf/probe';
import { FixedDriver, makeInputLog } from './view/driver';
import { extractManifest } from './view/extract';
import { cameraBounds, dangerFit, recoverZoom, ZOOM } from './view/projection';
import type { CameraFrame, RendererAdapter, Tier } from './view/types';
import type { RenderOptions } from './renderers/scene';

const params = new URLSearchParams(location.search);
const engine = params.get('engine') === 'three' ? 'three' : 'pixi';
const tier: Tier = params.get('tier') === 'high' ? 'high' : params.get('tier') === 'medium' ? 'medium' : 'low';
const zoom = params.get('zoom') === 'close' ? 'close' : 'wide';
const requested = Number(params.get('n') ?? 200);
const options: RenderOptions = { extra: Number.isFinite(requested) ? Math.min(5000, Math.max(0, Math.floor(requested))) : 200, footprints: false };
const canvas = document.querySelector<HTMLCanvasElement>('#c')!;
const ui = document.querySelector<HTMLElement>('#ui')!;
const live = document.querySelector<HTMLElement>('#live')!;
const out = document.querySelector<HTMLElement>('#out')!;
const touch = document.querySelector<HTMLElement>('#touch')!;
const target = document.querySelector<HTMLSelectElement>('#target')!;
const controls = new AbortController();
let adapter: RendererAdapter;
let displayedCamera: CameraFrame | undefined;
let raf = 0, previous = 0, lastStats = 0, paused = false, disposed = false, restoring = false;
const probe = new FrameProbe(`${engine}-${tier}-${zoom}-n${options.extra}`);
const driver = new FixedDriver(makeInputLog());
const manifest = extractManifest(driver.world);

// Conditional imports keep the unselected engine out of the requested dependency closure.
async function createAdapter(): Promise<RendererAdapter> {
  if (engine === 'pixi') { const { PixiAdapter } = await import('./renderers/pixi'); return new PixiAdapter(canvas, options); }
  const { ThreeAdapter } = await import('./renderers/three'); return new ThreeAdapter(canvas, options);
}
function resize(): void { adapter.resize(innerWidth, innerHeight, devicePixelRatio); }
function showStats(): void {
  const s = adapter.stats();
  live.textContent = `${s.backend} · ${tier}/${zoom} · tick ${driver.curr.tick} · loop ${driver.run}\n`
    + `draws ${s.draws ?? 'n/a'} · quads ${s.quads} · triangles ${s.triangles} · owned textures ${s.textures}\n`
    + `texture estimate ${(s.textureBytesEstimate / 1048576).toFixed(2)} MiB · color buffer estimate ${(s.targetBytesEstimate / 1048576).toFixed(2)} MiB`;
}
function report(): void {
  const r = probe.report(target.value as 'pc' | 'mobile');
  out.textContent = JSON.stringify({ ...r, renderer: adapter.stats(), runId: driver.curr.runId, tick: driver.curr.tick,
    note: 'Exploratory only. Device/performance gates NOT TESTED by this implementation task.' }, null, 1);
}
function fitCamera(): CameraFrame {
  // The HUD rect already includes CSS env(safe-area-inset-*); the footer includes the bottom inset.
  const box = ui.getBoundingClientRect(), footer = touch.getBoundingClientRect();
  const top = box.bottom + 12, bottom = Math.min(innerHeight - 12, footer.top - 8);
  return dangerFit(ZOOM[zoom], cameraBounds(driver.curr), {
    left: box.left + 4, top, width: Math.max(1, box.width - 8), height: Math.max(1, bottom - top),
  });
}
function loop(now: number): void {
  if (disposed) return;
  raf = requestAnimationFrame(loop);
  if (paused || document.hidden) { previous = 0; return; }
  probe.frame(previous ? now : 0);
  const dt = previous ? (now - previous) / 1000 : 0; previous = now;
  const alpha = driver.advance(dt, adapter);
  displayedCamera = recoverZoom(displayedCamera, fitCamera(), dt);
  adapter.draw(alpha, dt, displayedCamera);
  if (now - lastStats > 500) { showStats(); lastStats = now; }
}
function listen(target: EventTarget, name: string, handler: EventListener): void {
  target.addEventListener(name, handler, { signal: controls.signal });
}
async function boot(): Promise<void> {
  for (const [id, value] of [['engine', engine], ['tier', tier], ['zoom', zoom], ['n', String(options.extra)]])
    (document.getElementById(id) as HTMLInputElement).value = value;
  adapter = await createAdapter(); adapter.setQuality(tier);
  await adapter.loadZone(manifest, controls.signal); resize(); adapter.applyTick(driver.curr, driver.curr, []);
  listen(window, 'resize', resize);
  listen(document.querySelector('#footprints')!, 'click', () => {
    options.footprints = !options.footprints;
    document.querySelector('#footprints')!.setAttribute('aria-pressed', String(options.footprints));
  });
  listen(document.querySelector('#report')!, 'click', report);
  listen(canvas, 'pointerdown', e => {
    const ev = e as PointerEvent, rect = canvas.getBoundingClientRect();
    const p = adapter.groundAt({ x: ev.clientX - rect.left, y: ev.clientY - rect.top });
    touch.textContent = `Touch ground: x ${p.x.toFixed(2)}, z ${p.z.toFixed(2)} m (read-only bot demo)`;
  });
  listen(canvas, 'webglcontextlost', e => { e.preventDefault(); paused = true; previous = 0; live.textContent = 'GPU context lost · simulation paused'; });
  listen(canvas, 'webglcontextrestored', () => { void restore(); });
  listen(window, 'pagehide', () => {
    disposed = true; cancelAnimationFrame(raf); controls.abort(); adapter.dispose();
  });
  raf = requestAnimationFrame(loop);
}
async function restore(): Promise<void> {
  if (disposed || restoring) return;
  restoring = true;
  try {
    adapter.dispose(); adapter = await createAdapter(); adapter.setQuality(tier);
    await adapter.loadZone(manifest, controls.signal); resize();
    // Suppress historical one-shots; first recovered frame contains the current warnings.
    adapter.applyTick(driver.curr, driver.curr, []);
    displayedCamera = fitCamera(); adapter.draw(1, 0, displayedCamera);
    paused = false; previous = 0;
  } catch (e) { live.textContent = `Restore failed · simulation paused: ${String(e)}`; }
  finally { restoring = false; }
}
void boot().catch(e => { paused = true; live.textContent = `Startup failed: ${String(e)}`; adapter?.dispose(); });
