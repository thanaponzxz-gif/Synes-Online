import { describe, expect, it, vi, afterEach } from 'vitest';
import { PerfSession, percentile, formatPerf } from '../src/qa/perfSummary.ts';
import { checkVisibility, overlaps, pointInside, seeThrough, shown, warningPoint } from '../src/qa/visibility.ts';
import { Group, Scene, PerspectiveCamera, Mesh, BoxGeometry, MeshBasicMaterial, PlaneGeometry } from 'three';

describe('debug perf session', () => {
  it('uses nearest rank, including empty and tail samples', () => {
    expect(percentile([], .95)).toBeNull();
    expect(percentile([40, 10, 20, 30], .5)).toBe(20);
    expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), .95)).toBe(95);
  });
  it('reports raw uncapped stalls, rolling quantiles and session draw counters', () => {
    const s = new PerfSession(2);
    s.sample(0, 10, 100, 1000); s.sample(20, 20, 200, 1100);
    s.sample(60, 30, 300, 1200); s.sample(1060, 40, 400, 1300);
    const r = s.summary(1200, 'low', 30);
    expect(r.frameMsP95).toBe(1000); expect(r.fpsP5).toBe(1);
    expect(r.windowFrames).toBe(2); expect(r.calls).toEqual({ average: 25, max: 40 });
    expect(r.triangles).toEqual({ average: 250, max: 400 }); expect(r.heap.growth).toBe(300);
    expect(r.cap30).toBe(true); expect(formatPerf(r)).toContain('cap30 ON');
  });
  it('excludes paused time from frame samples and handles unsupported heap', () => {
    const s = new PerfSession(); s.sample(0, 0, 0, null); s.idle();
    s.sample(10000, 0, 0, null); s.sample(10020, 0, 0, null);
    const r = s.summary(10020, 'medium', 0);
    expect(r.frameMsP95).toBe(20); expect(r.heap.growth).toBeNull(); expect(r.cap30).toBe(false);
    expect(r.activeMinutes).toBe(20 / 60000);
  });
});

describe('visibility oracle negative controls', () => {
  afterEach(() => vi.unstubAllGlobals());
  function fixture() {
    vi.stubGlobal('document', { querySelectorAll: () => [] });
    const scene = new Scene(), camera = new PerspectiveCamera(50, 2, .1, 100);
    camera.position.set(0, 4, 10); camera.lookAt(0, 0, 0);
    const player = new Mesh(new BoxGeometry(1, 2, 1), new MeshBasicMaterial()); player.name = 'hero'; scene.add(player);
    const ring = new Mesh(new PlaneGeometry(8, 8), new MeshBasicMaterial({ transparent: true, depthTest: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -1.1; ring.renderOrder = 10; scene.add(ring);
    return { scene, camera, player, ring, run: () => checkVisibility(scene, camera, player, [ring], 844, 390, () => false) };
  }
  it.each(['prop', 'boss', 'pillar'])('catches an unfaded %s in front of the hero, accepts its fade', name => {
    const f = fixture(); const mat = new MeshBasicMaterial();
    const blocker = new Mesh(new BoxGeometry(4, 6, 1), mat); blocker.name = name; blocker.position.z = 3; f.scene.add(blocker);
    expect(f.run().failures.some(e => e.target === 'player' && e.object === name)).toBe(true);
    mat.transparent = true; mat.opacity = .28;
    expect(f.run().failures.some(e => e.target === 'player' && e.object === name)).toBe(false);
  });
  it('fails an invalid ring depth/order contract', () => {
    const f = fixture(); f.ring.material.depthTest = true;
    expect(f.run().failures.some(e => e.reason === 'warning-layer-contract')).toBe(true);
  });
  it('catches a HUD rectangle over the warning, accepts a transparent control', () => {
    const f = fixture(); let opacity = '1';
    vi.stubGlobal('document', { querySelectorAll: () => [{ id: 'btn-test', classList: { contains: () => false }, getBoundingClientRect: () => ({ left: 0, top: 0, right: 844, bottom: 390, width: 844, height: 390 }) }] });
    vi.stubGlobal('getComputedStyle', () => ({ opacity, display: 'block', visibility: 'visible' }));
    expect(f.run().failures.some(e => e.object === 'HUD:btn-test' && e.target.startsWith('ring:'))).toBe(true);
    opacity = '.28'; expect(f.run().failures.some(e => e.object === 'HUD:btn-test')).toBe(false);
  });
});

describe('visibility geometry helpers', () => {
  it('counts intersection but not touching edges', () => {
    const a = { l: 0, t: 0, r: 10, b: 10 };
    expect(overlaps(a, { l: 9, t: 9, r: 12, b: 12 })).toBe(true);
    expect(overlaps(a, { l: 10, t: 0, r: 20, b: 10 })).toBe(false);
    expect(pointInside(a, 5, 5)).toBe(true); expect(pointInside(a, 11, 5)).toBe(false);
  });
  it('respects ancestor visibility and the 28% fade', () => {
    const parent = new Group(), child = new Group(); parent.add(child); parent.visible = false;
    expect(shown(child)).toBe(false); expect(seeThrough(.28)).toBe(true); expect(seeThrough(.9)).toBe(false);
  });
  it('rejects cone corners, ring holes and gaps, and arena safe islands', () => {
    const u = { uShape: { value: 1 }, uInner: { value: .2 }, uCos: { value: .7 }, uGap: { value: { x: 1, y: 0 } }, uSafeN: { value: 1 }, uSafe: { value: [{ x: 0, y: 0, z: .2 }] } };
    expect(warningPoint(u, .5, .9)).toBe(true); expect(warningPoint(u, .9, .5)).toBe(false);
    u.uShape.value = 3; expect(warningPoint(u, .5, .5)).toBe(false); expect(warningPoint(u, .9, .5)).toBe(false); expect(warningPoint(u, .1, .5)).toBe(true);
    u.uShape.value = 4; expect(warningPoint(u, .5, .5)).toBe(false); expect(warningPoint(u, .9, .5)).toBe(true);
    u.uShape.value = 2; expect(warningPoint(u, .99, .99)).toBe(true);
  });
});
