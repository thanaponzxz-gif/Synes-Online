// usage: node --experimental-strip-types reborn/tools/manifest/cli.ts file.json  (exit 1 on invalid)
import { readFileSync } from 'node:fs';
import { validateManifest } from './validate.ts';

const file = process.argv[2];
if (!file) { console.error('usage: cli.ts <manifest.json>'); process.exit(2); }
let data: unknown;
try { data = JSON.parse(readFileSync(file, 'utf8')); }
catch (e) { console.error(`cannot read/parse ${file}: ${(e as Error).message}`); process.exit(1); }
const r = validateManifest(data);
if (r.ok) console.log(`OK ${file}`);
else {
  console.log(`INVALID ${file} (${r.errors.length} error${r.errors.length === 1 ? '' : 's'})`);
  for (const e of r.errors) console.log(`  ${e.path} [${e.code}] ${e.message} | ${e.th}`);
}
process.exit(r.ok ? 0 : 1);
