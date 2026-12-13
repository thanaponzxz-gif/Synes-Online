// usage:
//   node --experimental-strip-types reborn/tools/frames/cli.ts check --guides <dir> --painted <dir> --palette <json> --out <dir OUTSIDE repo> [--correct] [--no-outline]
//   node --experimental-strip-types reborn/tools/frames/cli.ts palette <master.png> <out.json> [k]
// <guides dir> holds guides.json + <id>.png. Painted file = <id>.png, else the last (sorted) <id>_*.png (e.g. a retry).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng, type Image } from '../atlas/png.ts';
import { parseGuideSet, clipsOf } from './guides.ts';
import { derivePalette, parsePalette } from './palette.ts';
import { runFrameCheck } from './pipeline.ts';
import { contactSheet } from './contact.ts';
import { rowSheet, TIER_OF } from './atlasAdapter.ts';
import type { Tier } from '../manifest/schema.ts';

const load = (p: string): Image => decodePng(new Uint8Array(readFileSync(p)));
function fail(msg: string): never { console.error(msg); process.exit(1); }

function repoRoot(start: string): string | null {
  let d = start;
  for (;;) { if (existsSync(join(d, '.git'))) return d; const p = dirname(d); if (p === d) return null; d = p; }
}
const inside = (child: string, parent: string) => { const r = relative(parent, child); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };

function args(list: string[]) {
  const o: Record<string, string | true> = {}, pos: string[] = [];
  for (let i = 0; i < list.length; i++) { const a = list[i]; if (a.startsWith('--')) { const nx = list[i + 1]; if (nx !== undefined && !nx.startsWith('--')) { o[a.slice(2)] = nx; i++; } else o[a.slice(2)] = true; } else pos.push(a); }
  return { o, pos };
}

const [cmd, ...rest] = process.argv.slice(2);
try {
  if (cmd === 'palette') {
    const [src, out, k] = rest;
    if (!src || !out) fail('usage: cli.ts palette <master.png> <out.json> [k]');
    const p = derivePalette(load(src), k ? +k : 16);
    writeFileSync(out, JSON.stringify(p, null, 2) + '\n');
    console.log(`เขียนชุดสีเริ่มต้น ${p.materials.length} วัสดุ -> ${out} (ต้องให้คนตั้งชื่อวัสดุ และระบุ kind fire/glow/line เอง)`);
  } else if (cmd === 'check') {
    const { o } = args(rest);
    const need = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : fail(`missing --${k}`));
    const gdir = resolve(need('guides')), pdir = resolve(need('painted')), outDir = resolve(need('out'));
    const root = repoRoot(dirname(fileURLToPath(import.meta.url)));
    if (root && inside(outDir, root)) fail(`--out must be OUTSIDE the repo (${outDir} is inside ${root}); pictures never go into the repo`);
    const guides = parseGuideSet(JSON.parse(readFileSync(join(gdir, 'guides.json'), 'utf8')));
    const palette = parsePalette(JSON.parse(readFileSync(resolve(need('palette')), 'utf8')));
    const pfiles = readdirSync(pdir).filter(f => f.toLowerCase().endsWith('.png')).sort();
    const guideImages = new Map<string, Image>(), painted = new Map<string, Image>(), source: Record<string, string> = {};
    for (const f of guides.frames) {
      const gp = join(gdir, `${f.id}.png`);
      if (existsSync(gp)) guideImages.set(f.id, load(gp));
      const exact = `${f.id}.png`, alt = pfiles.filter(n => n.startsWith(`${f.id}_`));
      const pick = pfiles.includes(exact) ? exact : alt[alt.length - 1];
      if (pick) { painted.set(f.id, load(join(pdir, pick))); source[f.id] = pick; }
    }
    const t0 = Date.now();
    const res = runFrameCheck({ guides, guideImages, painted, palette }, { correct: !!o.correct, skipOutline: !!o['no-outline'] });
    mkdirSync(join(outDir, 'corrected'), { recursive: true });
    for (const [id, out] of res.outputs) {
      writeFileSync(join(outDir, 'corrected', `${id}.png`), encodePng(out.corrected));
      for (const [T, im] of Object.entries(out.tiers)) { mkdirSync(join(outDir, `T${T}`), { recursive: true }); writeFileSync(join(outDir, `T${T}`, `${id}.png`), encodePng(im!)); }
    }
    // atlas hand-over: one-row sheet per clip and tier + a pack-config skeleton (meta must be filled by a person)
    if (!o['no-outline']) {
      mkdirSync(join(outDir, 'atlas-input'), { recursive: true });
      const cfg: unknown[] = [];
      for (const { clip, ids } of clipsOf(guides)) {
        const outs = ids.map(id => res.outputs.get(id));
        if (outs.some(x => !x)) continue;
        const tiers: Record<string, unknown> = {};
        for (const t of Object.keys(TIER_OF) as Tier[]) {
          const T = TIER_OF[t], file = `${clip}_T${T}.png`;
          writeFileSync(join(outDir, 'atlas-input', file), encodePng(rowSheet(outs.map(x => x!.tiers[T]!))));
          tiers[t] = { sheet: file, cols: ids.length, rows: 1, pivot: outs[0]!.tierPivot[T] };
        }
        cfg.push({ meta: null, group: null, clip, tiers });
      }
      writeFileSync(join(outDir, 'atlas-input', 'pack-config.draft.json'), JSON.stringify({ note: 'fill meta+group per asset (manifest schema is VFX-only today) then run tools/atlas/cli.ts pack', assets: cfg }, null, 2) + '\n');
    }
    writeFileSync(join(outDir, 'contact.png'), encodePng(contactSheet(res, guides)));
    writeFileSync(join(outDir, 'report.json'), JSON.stringify({ ...res.report, paintedFiles: source }, null, 2) + '\n');
    const s = res.report.summary;
    console.log(`ตรวจ ${s.total} เฟรม: ผ่าน ${s.pass} · ผ่านแต่มีข้อสังเกต ${s.warn} · ไม่ผ่าน ${s.fail} (${((Date.now() - t0) / 1000).toFixed(1)} วินาที)`);
    for (const f of res.report.frames) if (f.status === 'fail') console.log(`  ✗ ${f.id}: ${f.reasonsTh.join(' | ')}`);
    for (const c of res.report.clips) if (c.reasonsTh.length) console.log(`  ⚠ ${c.clip}: ${c.reasonsTh.join(' | ')}`);
    console.log(`ผลอยู่ที่ ${outDir} (report.json, contact.png, corrected/, T64|T128|T256/, atlas-input/)`);
  } else fail('usage: cli.ts check --guides <dir> --painted <dir> --palette <json> --out <dir> [--correct] [--no-outline] | palette <master.png> <out.json> [k]');
} catch (e) { fail(`ERROR: ${(e as Error).message}`); }
