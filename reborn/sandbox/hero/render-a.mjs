// Child process of export.mjs: renders set A strips with the M2 prototype renderer.
// Must run with cwd = <src>/anim-v03/out/proto because the prototype reads its files by relative path.
// Message in (IPC): { outDir, height, size, pivot:[x,y], jobs:[{clip, dir, yaw, ticks:[...], file}] }
// Message out: { done: n, ms } or { error }
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import { encodePng } from '../../tools/atlas/png.ts';

try { os.setPriority(0, 19); } catch { /* not allowed: keep default */ }

// drawn yaw squeezed a little so side views keep one eye (same rule as the prototype's dir8.mjs)
const drawnYaw = (y) => { const a = Math.abs(y), s = Math.sign(y) || 1; return a === 90 ? 78 * s : a === 45 ? 40 * s : y; };

process.on('message', async (msg) => {
  const t0 = Date.now();
  try {
    const proto = process.cwd();
    const { draw, skin } = await import(pathToFileURL(join(proto, 'hero.mjs')).href);
    const P = await import(pathToFileURL(join(proto, 'poses.mjs')).href);
    const poseOf = { walk: P.newWalk, idle: P.newIdle, cast: P.newCast };
    const { outDir, height, size, pivot, jobs } = msg;
    const skinned = new Map();
    const get = (clip, t) => {
      const k = `${clip}:${t}`;
      if (!skinned.has(k)) skinned.set(k, skin(poseOf[clip](t)));
      return skinned.get(k);
    };
    for (const job of jobs) {
      const n = job.ticks.length;
      const W = size * n, strip = new Uint8Array(W * size * 4);
      job.ticks.forEach((t, i) => {
        const r = draw(get(job.clip, t), drawnYaw(job.yaw), 14, height, 2, size, pivot);
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const s = (y * size + x) * 4, d = (y * W + i * size + x) * 4, a = r[s + 3];
          if (!(a > 0)) continue;
          strip[d] = Math.round(Math.min(255, Math.max(0, r[s])));
          strip[d + 1] = Math.round(Math.min(255, Math.max(0, r[s + 1])));
          strip[d + 2] = Math.round(Math.min(255, Math.max(0, r[s + 2])));
          strip[d + 3] = Math.round(Math.min(1, a) * 255);
        }
      });
      writeFileSync(join(outDir, job.file), encodePng({ width: W, height: size, data: strip }));
    }
    process.send({ done: jobs.length, ms: Date.now() - t0 });
  } catch (e) {
    process.send({ error: String(e && e.stack || e) });
  }
});
