// usage:
//   node --experimental-strip-types reborn/tools/atlas/cli.ts slice <sheet.png> <cols> <rows> <outDir> [count]
//   node --experimental-strip-types reborn/tools/atlas/cli.ts report <frame-or-sheet.png> [cols rows]
//   node --experimental-strip-types reborn/tools/atlas/cli.ts pack <config.json> <outDir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { decodePng, encodePng } from './png.ts';
import { sliceSheet } from './slice.ts';
import { alphaReport } from './alpha.ts';
import { computePivot, type PivotMode, type Point } from './pivot.ts';
import { buildAtlas, type AssetInput, type AssetMeta } from './build.ts';
import { TIERS, type AtlasGroup, type Tier } from '../manifest/schema.ts';

const load = (p: string) => decodePng(new Uint8Array(readFileSync(p)));
const [cmd, ...a] = process.argv.slice(2);

function fail(msg: string): never { console.error(msg); process.exit(1); }

interface TierCfg { sheet: string; cols: number; rows: number; count?: number; pivot: Point | PivotMode }
interface AssetCfg { meta: AssetMeta; group: AtlasGroup; tiers: Record<Tier, TierCfg> }
interface Config { maxPage?: number; padding?: number; extrude?: number; assets: AssetCfg[] }

try {
  if (cmd === 'slice' && a.length >= 4) {
    const frames = sliceSheet(load(a[0]), { cols: +a[1], rows: +a[2], count: a[4] ? +a[4] : undefined });
    mkdirSync(a[3], { recursive: true });
    frames.forEach((f, i) => writeFileSync(join(a[3], `frame_${String(i).padStart(2, '0')}.png`), encodePng(f)));
    console.log(`sliced ${frames.length} frames (${frames[0].width}x${frames[0].height}) into ${a[3]}`);
  } else if (cmd === 'report' && a.length >= 1) {
    const img = load(a[0]);
    const frames = a[1] ? sliceSheet(img, { cols: +a[1], rows: +a[2] }) : [img];
    console.log(JSON.stringify(alphaReport(frames), null, 2));
  } else if (cmd === 'pack' && a.length === 2) {
    const cfgPath = resolve(a[0]);
    const cfg = JSON.parse(readFileSync(cfgPath, 'utf8')) as Config;
    const inputs: AssetInput[] = cfg.assets.map(ac => {
      const tiers = {} as AssetInput['tiers'];
      for (const t of TIERS) {
        const tc = ac.tiers[t];
        if (!tc) throw new Error(`${ac.meta.assetId}: missing tier ${t}`);
        const frames = sliceSheet(decodePng(new Uint8Array(readFileSync(resolve(dirname(cfgPath), tc.sheet)))), { cols: tc.cols, rows: tc.rows, count: tc.count });
        const pivotPx = typeof tc.pivot === 'string' ? computePivot(frames[0].width, frames[0].height, tc.pivot, frames) : tc.pivot;
        tiers[t] = { frames, pivotPx };
      }
      return { meta: ac.meta, group: ac.group, tiers };
    });
    const res = buildAtlas(inputs, cfg);
    mkdirSync(a[1], { recursive: true });
    for (const p of res.pages) writeFileSync(join(a[1], p.file), p.png);
    writeFileSync(join(a[1], 'manifest.json'), JSON.stringify(res.manifest, null, 2) + '\n');
    writeFileSync(join(a[1], 'atlas.json'), JSON.stringify(res.atlas, null, 2) + '\n');
    console.log(`OK ${res.pages.length} page(s), ${res.atlas.frames.length} frame(s), manifest valid -> ${a[1]}`);
  } else fail('usage: cli.ts slice <sheet> <cols> <rows> <outDir> [count] | report <png> [cols rows] | pack <config.json> <outDir>');
} catch (e) { fail(`ERROR: ${(e as Error).message}`); }
