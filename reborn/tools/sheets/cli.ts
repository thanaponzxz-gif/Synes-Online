// usage:
//   node --experimental-strip-types reborn/tools/sheets/cli.ts build <config.json> --out <dir OUTSIDE repo>
//   node --experimental-strip-types reborn/tools/sheets/cli.ts guide <config.json> --out <dir OUTSIDE repo>
import { resolve } from 'node:path';
import { buildGuides, buildSheets } from './build.ts';

function fail(msg: string): never { console.error(msg); process.exit(1); }
const [cmd, cfg, ...rest] = process.argv.slice(2);
const oi = rest.indexOf('--out'), out = oi >= 0 ? rest[oi + 1] : undefined;
try {
  if ((cmd !== 'build' && cmd !== 'guide') || !cfg || !out) fail('usage: cli.ts build|guide <config.json> --out <dir outside the repo>');
  if (cmd === 'guide') {
    const g = buildGuides(resolve(cfg), out);
    console.log(`สร้างชีทไกด์ ${g.length} ชีท -> ${resolve(out)}/guide-sheets`);
  } else {
    const t0 = Date.now(), s = buildSheets(resolve(cfg), out);
    console.log(`เฟรม ${s.totals.frames}: ผ่าน ${s.totals.pass} · ข้อสังเกต ${s.totals.warn} · ไม่ผ่าน ${s.totals.fail} · ไม่มีภาพ ${s.totals.missing} (${((Date.now() - t0) / 1000).toFixed(1)} วินาที)`);
    for (const r of s.sheets) console.log(`  ${r.id}: IoU เฉลี่ย ${r.joint ? r.joint.meanIoU.toFixed(3) : '-'} · ไม่ผ่าน ${r.check?.report.summary.fail ?? '-'}`);
    console.log(`ผลอยู่ที่ ${s.outDir} (report.th.md, report.json, frames/, sandbox/, atlas-input/)`);
  }
} catch (e) { fail(`ERROR: ${(e as Error).message}`); }
