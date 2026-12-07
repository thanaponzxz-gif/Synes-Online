// DES-046 §6: the ambience loops on top of the public CC0 set, in a COPY of it (the sound lane owns real-v03-cc0; never written here).
//   node tools/sfx/build-amb.mjs <assetLibraryDir> <baseSetDir> <outDir>
//   e.g. node tools/sfx/build-amb.mjs C:/SYNES_ASSETS/ASSET_LIBRARY/Audio C:/SYNES_ASSETS/sfx/real-v03-cc0 C:/SYNES_ASSETS/sfx/real-v03-cc0-amb
// 1. copies the base set's files into <outDir> (the base folder is only read)
// 2. runs build-real-sfx.mjs unchanged on tools/sfx/real-sfx-spec-amb.json (from a temporary copy next to it, so the builder the sound
//    lane is editing stays untouched) into <outDir>/_amb
// 3. merges the loops into <outDir>/manifest.json (music section + the pack line) and appends them to PROVENANCE.md with sha256
// No audio ever goes into git (ADR-028): every path here is outside the repo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [lib, baseDir, outArg] = process.argv.slice(2);
if (!lib || !baseDir || !outArg) { console.error('usage: node tools/sfx/build-amb.mjs <assetLibraryDir> <baseSetDir> <outDir>'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.resolve(outArg), tmpOut = path.join(out, '_amb');
if (path.resolve(baseDir) === out) throw new Error('the output must be a new folder, not the base set');
fs.mkdirSync(tmpOut, { recursive: true });
for (const f of fs.readdirSync(baseDir)) if (fs.statSync(path.join(baseDir, f)).isFile()) fs.copyFileSync(path.join(baseDir, f), path.join(out, f));
// the builder reads ./real-sfx-spec.json next to itself and imports ../qa/pw.mjs: run a copy from tools/.amb-tmp/
const tmp = path.join(here, '..', '.amb-tmp'); fs.mkdirSync(tmp, { recursive: true });
try {
  fs.copyFileSync(path.join(here, 'build-real-sfx.mjs'), path.join(tmp, 'build-real-sfx.mjs'));
  fs.copyFileSync(path.join(here, 'real-sfx-spec-amb.json'), path.join(tmp, 'real-sfx-spec.json'));
  execFileSync(process.execPath, [path.join(tmp, 'build-real-sfx.mjs'), lib, tmpOut], { stdio: 'inherit' });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const amb = JSON.parse(fs.readFileSync(path.join(tmpOut, 'manifest.json'), 'utf8')), spec = JSON.parse(fs.readFileSync(path.join(here, 'real-sfx-spec-amb.json'), 'utf8'));
const man = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
man.version = spec.version; man.packs = { ...man.packs, ...amb.packs }; man.music = { ...man.music };
const rows = [];
for (const [id, e] of Object.entries(amb.music)) {
  fs.copyFileSync(path.join(tmpOut, e.file), path.join(out, e.file));
  const buf = fs.readFileSync(path.join(out, e.file)), src = spec.music.find((m) => m.id === id);
  man.music[id] = e;
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  rows.push(`| ${e.file} | ${id} | ${e.pack} | ${src.src} (sha256 ${sha(fs.readFileSync(path.join(lib, src.src)))}) | loop ${e.loopS} s + ${e.xfadeS} s | ${buf.length} | ${sha(buf)} |`);
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(man, null, 1));
fs.appendFileSync(path.join(out, 'PROVENANCE.md'), ['', `## DES-046 ambience loops (${new Date().toISOString()}, tools/sfx/build-amb.mjs from tools/sfx/real-sfx-spec-amb.json)`, '',
  '400 Sounds Pack: CC0 (ci.itch.io; the zip\'s Windows download record ReferrerUrl=https://ci.itch.io/400-sounds-pack?download, checked 2026-12-07). sha256 of each source wav and of each built file below.', '',
  '| file | id | pack | source | loop | bytes | sha256 (built) |', '|---|---|---|---|---|---|---|', ...rows, ''].join('\n'));
fs.rmSync(tmpOut, { recursive: true, force: true });
console.log('amb set ->', out, Object.keys(amb.music).join(', '));
