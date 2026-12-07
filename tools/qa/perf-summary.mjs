// Run under heavylock. Usage: node tools/qa/perf-summary.mjs BASE [MINUTES=3] [--max-heap-mb 32] [--output FILE]
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
const base = process.argv[2] || 'http://localhost:8131', minutes = Number(process.argv[3] || 3);
const opt = key => { const i = process.argv.indexOf(key); return i < 0 ? undefined : process.argv[i + 1]; };
const maxHeapMb = Number(opt('--max-heap-mb') || 32);
if (!(minutes > 0 && maxHeapMb >= 0)) throw new Error('Invalid duration/heap budget');
const browser = await chromium.launch({ headless: true, channel: 'msedge', args: LAUNCH_ARGS });
let result;
try {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const url = new URL(base); url.search = 'offline&autostart&bot=1&debug&qa&q=low&fps=30&seed=4';
  await page.goto(url.href);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__perfSummary?.frames > 30, null, { timeout: 90000 });
  const cdp = await ctx.newCDPSession(page);
  // Retained-heap comparison uses explicit GC at both endpoints; the phone block itself shows raw heap.
  await cdp.send('HeapProfiler.collectGarbage');
  const baseline = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const start = Date.now(); let restarts = 0, minFrames = Infinity, previousFrames = 0;
  const sessions = [];
  while (Date.now() - start < minutes * 60000) {
    await page.waitForTimeout(Math.min(5000, Math.max(1, minutes * 60000 - (Date.now() - start))));
    const sample = await page.evaluate(() => ({ state: window.__synes?.state, summary: window.__perfSummary }));
    if (!sample.summary) throw new Error('Missing debug summary');
    minFrames = Math.min(minFrames, sample.summary.frames - previousFrames); previousFrames = sample.summary.frames;
    if (sample.state === 'done') {
      sessions.push(sample.summary);
      // Restart in the same document: session collector and retained-heap measurement remain continuous.
      const button = page.locator('#victory .replay');
      if (await button.isVisible()) { await button.click(); await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 90000 }); restarts++; }
      else throw new Error('Run ended without a visible restart button');
    }
  }
  await cdp.send('HeapProfiler.collectGarbage');
  const retainedNow = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const summary = await page.evaluate(() => window.__perfSummary);
  await page.click('#btn-pause');
  const pauseText = await page.locator('#perf-summary').textContent();
  result = { summary, pauseText, requestedMinutes: minutes, measuredMinutes: (Date.now() - start) / 60000, restarts, sessions, coarsePointer: await page.evaluate(() => matchMedia('(pointer: coarse)').matches), retainedHeap: { start: baseline, now: retainedNow, growthMb: (retainedNow - baseline) / 1048576, maxGrowthMb: maxHeapMb }, errors, stalled: minFrames === 0 };
  result.pass = result.coarsePointer && summary.tier === 'low' && summary.cap30 && summary.frames > 30 && !result.stalled && !errors.length && result.retainedHeap.growthMb <= maxHeapMb;
  console.log(JSON.stringify(result, null, 2));
  const output = opt('--output'); if (output) { await fs.mkdir(path.dirname(path.resolve(output)), { recursive: true }); await fs.writeFile(output, JSON.stringify(result, null, 2)); }
} finally { await browser.close(); }
process.exitCode = result?.pass ? 0 : 1;
