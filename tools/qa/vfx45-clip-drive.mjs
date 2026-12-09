// DES-045 real-GPU clips (lane/vfx-mobile, the GPU_TODO lists of r3 / r4): a drive script for tools/qa/av-record.mjs (--script), which
// records the game canvas only (no HUD, so no class name or skill icon in the clip). The game runs in real time (no ?qafreeze).
//   CLIP_MODE  slots (basic x3, skill 1, skill 2, skill 3 field) | feel (basic, skill 1, skill 2: the Low hit-stop / shake) |
//              heavy (the knight at the boss: skill 3 field, a rock burst, the boss warning, the ult)
//   CLIP_TRACE where to write the per-frame trace + summary (JSON); CLIP_RATIO a pixel ratio (e.g. 0.6)
// Per animation frame: the time, the sim tick, the fire ult's quads, the bloom strength used, the warnings on screen, the picture clock and
// shake (feel); per sim step seen: the player's action / pulse / hit events (a step two of which fall in one frame can be missed).
// QA state edits only (HP kept full, the resting monsters kept resting, the knight kept in front of the boss): no input timing is faked.
import fs from 'node:fs';

const MODE = process.env.CLIP_MODE || 'slots';
const wait = (page, ms) => page.waitForTimeout(ms);

export default async function drive(page) {
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world && window.__ninjaFx, null, { timeout: 120000 });
  if (process.env.CLIP_RATIO) await page.evaluate((r) => window.__synes.view.setPixelRatio(r), +process.env.CLIP_RATIO);
  await page.evaluate((mode) => {
    const W = () => window.__synes.world, log = (window.__clip = { frames: [], events: [], mode });
    let last = -1;
    if (mode !== 'heavy') { // three resting monsters ahead of the player (as tools/qa/vfx45-shots.mjs stage())
      const w = W(), p = w.player; p.fx = 0; p.fz = -1;
      const spots = [[0, -2.2], [1.9, -3.2], [-2.1, -3.0]], mobs = w.actors.filter((a) => a.kind !== 'player' && a.kind !== 'prismback' && a.alive !== undefined && a !== w.boss);
      mobs.forEach((a, i) => { if (i < spots.length) Object.assign(a, { alive: true, hp: 99999, maxHp: 99999, x: p.x + spots[i][0], z: p.z + spots[i][1], state: 'recover', st: 1e9, active: true, flinch: 0, atk: '' }); else Object.assign(a, { active: false, state: 'idle' }); });
      w.tele = [];
    }
    const f = (now) => {
      const w = W(), p = w.player, v = window.__synes.view;
      p.hp = p.maxHp;
      if (mode === 'heavy' && w.boss) { const b = w.boss; p.x = b.x; p.z = b.z + b.r + 3; }
      else for (const a of w.actors) if (a.kind !== 'player' && a.alive && a.st > 1e8) { a.state = 'recover'; a.hp = Math.max(a.hp, 50000); }
      const fe = mode === 'feel' ? window.__ninjaFx.feelAt?.(w.tick) : null;
      log.frames.push([+now.toFixed(1), w.tick, window.__fireUlt?.count?.() ?? 0, v.post?.bloom ? +v.post.bloom.strength.toFixed(3) : null, w.tele.length, fe ? +fe.held.toFixed(2) : null, fe ? +Math.hypot(fe.x, fe.y).toFixed(2) : null]);
      if (w.tick !== last) {
        last = w.tick;
        for (const e of w.events ?? []) if (['action-start', 'attack-pulse', 'hit', 'field-spawn', 'field-end', 'action-cancel'].includes(e.t) && (e.t !== 'hit' || e.byPlayer)) log.events.push([w.tick, e.t, e.kind ?? e.sourceActionKind ?? null, e.pulseIndex ?? e.step ?? null]);
      }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }, MODE);
  if (MODE === 'slots') {
    await wait(page, 1000);
    for (let i = 0; i < 3; i++) { await page.keyboard.press('j'); await wait(page, 300); }
    await wait(page, 1500); await page.keyboard.press('1'); await wait(page, 1500); await page.keyboard.press('2'); await wait(page, 1500); await page.keyboard.press('3'); await wait(page, 4200);
  } else if (MODE === 'feel') {
    await wait(page, 1000); await page.keyboard.press('j'); await wait(page, 1300); await page.keyboard.press('1'); await wait(page, 1500); await page.keyboard.press('2'); await wait(page, 1800);
  } else {
    await page.waitForFunction(() => window.__synes.world.bossStarted, null, { timeout: 60000 }).catch(() => {});
    await page.keyboard.press('3'); await wait(page, 600);
    await page.waitForFunction(() => { const w = window.__synes.world; return w.tele.some((t) => t.owner === w.boss?.id); }, null, { timeout: 40000, polling: 'raf' }).catch(() => {});
    await page.evaluate(() => { const w = window.__synes.world, b = w.boss; window.__rockBurst?.test({ x: b.x, z: b.z + b.r + 0.6, r: 1.6, crystal: 0.3 }); });
    await page.keyboard.press('4'); await wait(page, 5500);
  }
  const tr = await page.evaluate(() => window.__clip);
  const dts = tr.frames.slice(1).map((f, i) => f[0] - tr.frames[i][0]).sort((a, b) => a - b), q = (k) => +(dts[Math.min(dts.length - 1, Math.floor(k * dts.length))] ?? 0).toFixed(1);
  const span = tr.frames.length > 1 ? (tr.frames.at(-1)[0] - tr.frames[0][0]) / 1000 : 0, ticks = tr.frames.length > 1 ? tr.frames.at(-1)[1] - tr.frames[0][1] : 0;
  // every action start and the player's pulses / hits after it (ticks from the start): the sim's own timing, the same with fx45 on or off
  const starts = tr.events.filter((e) => e[1] === 'action-start'), timing = starts.map((s, i) => {
    const next = starts[i + 1]?.[0] ?? Infinity;
    return { kind: s[2], at: s[0], pulses: tr.events.filter((e) => e[1] === 'attack-pulse' && e[2] === s[2] && e[0] >= s[0] && e[0] < next).map((e) => e[0] - s[0]), hits: [...new Set(tr.events.filter((e) => e[1] === 'hit' && e[2] === s[2] && e[0] >= s[0] && e[0] < next).map((e) => e[0] - s[0]))] };
  });
  const fireFrames = tr.frames.filter((f) => f[2] > 0), heldFrames = tr.frames.filter((f) => f[5] !== null && f[5] < f[1] - 1e-6);
  const summary = {
    mode: tr.mode, frames: tr.frames.length, seconds: +span.toFixed(2), fps: +(tr.frames.length / Math.max(1e-3, span)).toFixed(1), frameMs: { p50: q(0.5), p95: q(0.95), max: q(1), over50: dts.filter((d) => d > 50).length },
    simTicksPerSecond: +(ticks / Math.max(1e-3, span)).toFixed(2), timing,
    ult: { framesWithFire: fireFrames.length, bloomOnWhileFire: fireFrames.filter((f) => f[3] !== null && f[3] > 0).length, bloomValues: [...new Set(tr.frames.map((f) => f[3]))].slice(0, 8) },
    feel: tr.mode === 'feel' ? { heldFrames: heldFrames.length, ticksAdvanceWhileHeld: heldFrames.every((f, i) => i === 0 || f[1] >= heldFrames[i - 1][1]), maxShakePx: Math.max(0, ...tr.frames.map((f) => f[6] ?? 0)) } : null,
    warnings: { framesWithWarning: tr.frames.filter((f) => f[4] > 0).length },
  };
  if (process.env.CLIP_TRACE) fs.writeFileSync(process.env.CLIP_TRACE, JSON.stringify({ summary, frames: tr.frames, events: tr.events }, null, 0));
  console.log('clip', JSON.stringify(summary));
}
