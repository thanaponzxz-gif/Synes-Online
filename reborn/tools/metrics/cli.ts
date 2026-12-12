// Usage: node reborn/tools/metrics/cli.ts <log.json> [--window-ms 60000] [--gap-ms 1000] [--cell 2] [--cap 4] [--json]
// Input JSON (any subset):
//   { "frames": [16.7, 16.6, ...] }                       frame times in ms
//   { "samples": [{ "ms": 16.7, "paused": false, "allocBytes": 120, "gcEvents": 0, ... }] }
//   { "viewport": {"width": 430, "height": 775}, "items": [ {x,y,w,h,rotation?,alpha?,additive?} | {points:[...]} ] }
// Output: JSON on stdout, then short Thai summary lines starting with "สรุป" (omit with --json).
import { readFileSync } from 'node:fs';
import { analyzeFrames, fromFrameTimes, type Sample, type RunStats } from './windows.ts';
import { analyzeCoverage, type CoverageReport, type Item, type Viewport } from './coverage.ts';
import { analyzeLedger, type LedgerReport } from './ledger.ts';

export interface LogFile { frames?: number[]; samples?: Sample[]; viewport?: Viewport; items?: Item[] }
export interface Analysis { frames?: RunStats; ledger?: LedgerReport; coverage?: CoverageReport }

export function analyze(log: LogFile, o: { windowMs?: number; gapMs?: number; cell?: number; cap?: number } = {}): Analysis {
  const out: Analysis = {};
  const samples = log.samples ?? (log.frames ? fromFrameTimes(log.frames) : undefined);
  if (samples) {
    out.frames = analyzeFrames(samples, { windowMs: o.windowMs, gapMs: o.gapMs });
    out.ledger = analyzeLedger(samples, { windowMs: o.windowMs, gapMs: o.gapMs });
  }
  if (log.items && log.viewport) out.coverage = analyzeCoverage(log.items, log.viewport, { cell: o.cell, overlapCap: o.cap });
  return out;
}

const f1 = (n: number): string => n.toFixed(1);

export function summaryThai(a: Analysis): string[] {
  const l: string[] = [];
  if (a.frames) {
    const f = a.frames, o = f.overall, ex = f.excluded;
    l.push(`สรุป เฟรม: วัดได้ ${f1(f.seconds)} วิ (${o.frames} เฟรม) ${f.windows.length} หน้าต่าง | เฉลี่ย ${f1(o.meanFps)} fps | p50/p95/p99 = ${f1(o.p50)}/${f1(o.p95)}/${f1(o.p99)} ms | >50ms ${o.over50} · >100ms ${o.over100}`);
    l.push(`สรุป ตัดทิ้ง: หยุด ${ex.paused} · จอดับ ${ex.screenOff} · ช่องว่าง ${ex.gap} · ข้อมูลเสีย ${ex.invalid}`);
    for (const w of f.windows) l.push(`สรุป หน้าต่าง ${w.index + 1}${w.complete ? '' : ' (ไม่ครบ)'}: ${w.frames} เฟรม · ${f1(w.meanFps)} fps · p95 ${f1(w.p95)} ms · p99 ${f1(w.p99)} ms`);
    if (f.seconds < 1800) l.push('สรุป หมายเหตุ: ยังไม่ถึง 30 นาที ใช้เป็นแค่การสำรวจ ไม่ใช่ผ่าน/ไม่ผ่าน gate');
  }
  if (a.ledger) {
    const t = a.ledger.totals;
    const n = (v: number | null): string => (v === null ? 'ไม่ได้วัด' : String(v));
    l.push(`สรุป การจองหน่วยความจำ: ${n(t.allocBytes)} ไบต์ · ${n(t.allocCount)} ครั้ง · GC ${n(t.gcEvents)} ครั้ง (${n(t.gcMs)} ms) | แนวโน้มการจอง: ${a.ledger.allocTrend.label} · heap: ${a.ledger.heapTrend.label}`);
  }
  if (a.coverage) {
    const c = a.coverage;
    l.push(`สรุป ความครอบคลุมจอ: รวม ${f1(c.coverage * 100)}% (additive ${f1(c.additiveCoverage * 100)}%) · ซ้อนสูงสุด ${c.maxOverlap} ชั้น · เกิน ${c.overlapCap} ชั้น ${f1(c.overCapFraction * 100)}% ของจอ · alpha สะสมสูงสุด ${c.maxCumulativeAlpha.toFixed(2)}`);
  }
  if (l.length === 0) l.push('สรุป ไม่พบข้อมูล (ต้องมี frames/samples หรือ viewport+items)');
  return l;
}

function main(argv: string[]): number {
  const args = argv.slice(2);
  const valueFlags = new Set(['--window-ms', '--gap-ms', '--cell', '--cap']);
  const file = args.find((a, i) => !a.startsWith('--') && !valueFlags.has(args[i - 1] ?? ''));
  if (!file) { console.error('usage: cli.ts <log.json> [--window-ms N] [--gap-ms N] [--cell N] [--cap N] [--json]'); return 2; }
  const num = (k: string): number | undefined => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : undefined; };
  const log = JSON.parse(readFileSync(file, 'utf8')) as LogFile;
  const a = analyze(log, { windowMs: num('--window-ms'), gapMs: num('--gap-ms'), cell: num('--cell'), cap: num('--cap') });
  console.log(JSON.stringify(a, null, 2));
  if (!args.includes('--json')) for (const line of summaryThai(a)) console.log(line);
  return 0;
}

if (process.argv[1] && /cli\.ts$/.test(process.argv[1].replace(/\\/g, '/'))) process.exitCode = main(process.argv);
