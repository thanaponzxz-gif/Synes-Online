// REBORN S01 device probe page. Canvas2D baseline only, so the probe can be tried on real phones
// before the PixiJS / Three.js spike exists. Presentation-only test code: no game rules, no shared/ imports.
import { FrameProbe, type ProbeReport } from './perf/probe';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const out = document.getElementById('out')!;
let probe = new FrameProbe('canvas2d-200');
let n = 200;
let last: ProbeReport | null = null;

// Deterministic placeholder sprites (presentation only): a seeded LCG, not shared/ sim code.
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
type S = { x: number; y: number; vx: number; vy: number; r: number; hue: number };
let sprites: S[] = [];
const make = (count: number) => { seed = 12345; sprites = Array.from({ length: count }, () => ({ x: rnd(), y: rnd(), vx: (rnd() - 0.5) * 0.2, vy: (rnd() - 0.5) * 0.2, r: 6 + rnd() * 10, hue: 160 + rnd() * 120 })); };

function resize() {
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize(); make(n);

let prev = 0;
function loop(now: number) {
  probe.frame(now);
  const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0; prev = now;
  ctx.fillStyle = '#16263a'; ctx.fillRect(0, 0, innerWidth, innerHeight);
  for (const s of sprites) {
    s.x = (s.x + s.vx * dt + 1) % 1; s.y = (s.y + s.vy * dt + 1) % 1;
    ctx.globalAlpha = 0.85; ctx.fillStyle = `hsl(${s.hue} 70% 60%)`;
    ctx.beginPath(); ctx.arc(s.x * innerWidth, s.y * innerHeight, s.r, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const target = () => (document.getElementById('target') as HTMLSelectElement).value as 'pc' | 'mobile';
function show() {
  last = probe.report(target());
  const o = last.overall;
  out.textContent = `${last.label} · ${last.seconds.toFixed(0)} s · ${last.device.viewport} @${last.device.dpr}x\n`
    + `FPS ${o.meanFps.toFixed(1)} · p50 ${o.p50.toFixed(1)} · p95 ${o.p95.toFixed(1)} · p99 ${o.p99.toFixed(1)} ms · >50ms ${o.over50} · >100ms ${o.over100}\n`
    + `windows(60s): ${last.windows.length} · heap ${last.heapMB?.toFixed(1) ?? 'n/a'} MB · gate(${last.gate.target}) ${last.gate.pass ? 'PASS' : 'not yet'}\n${last.gate.note}`;
}
document.querySelectorAll<HTMLButtonElement>('button[data-n]').forEach((b) => b.addEventListener('click', () => {
  n = Number(b.dataset.n); make(n); probe = new FrameProbe(`canvas2d-${n}`); out.textContent = `เริ่มวัด ${n} sprites ใหม่`;
}));
document.getElementById('report')!.addEventListener('click', show);
document.getElementById('copy')!.addEventListener('click', async () => { if (!last) show(); await navigator.clipboard?.writeText(JSON.stringify(last, null, 1)); out.textContent += '\n(คัดลอกแล้ว)'; });
