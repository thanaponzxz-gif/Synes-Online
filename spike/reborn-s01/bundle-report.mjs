// Run after the root S01 config's build --manifest. Read dist; write evidence only under the spike.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '../../dist-reborn-s01');
const manifest = JSON.parse(fs.readFileSync(path.join(dist, '.vite/manifest.json'), 'utf8'));
const entry = manifest['index.html'];
const threeKey = entry.dynamicImports.find(k => k.includes('renderers/three/'));
const pixiKey = entry.dynamicImports.find(k => k !== threeKey);
const glKey = Object.keys(manifest).find(k => k.includes('/gl/WebGLRenderer.'));
const browserKey = Object.keys(manifest).find(k => k.includes('/environment-browser/'));
function closure(roots) {
  const seen = new Set();
  function visit(key) { if (seen.has(key)) return; seen.add(key); for (const k of manifest[key].imports ?? []) visit(k); }
  roots.forEach(visit); return [...seen].map(k => manifest[k].file).sort();
}
function measure(files) {
  const sizes = files.map(file => { const bytes = fs.readFileSync(path.join(dist, file)); return { file, raw: bytes.length, gzip: gzipSync(bytes).length }; });
  return { raw: sizes.reduce((n, f) => n + f.raw, 0), gzip: sizes.reduce((n, f) => n + f.gzip, 0), files: sizes };
}
const all = Object.values(manifest).map(x => x.file);
const report = {
  method: 'Exact build bytes; gzip summed per file; excludes HTTP headers. Does not measure network/load time or runtime performance.',
  pixi: measure(closure(['index.html', pixiKey, glKey, browserKey])),
  three: measure(closure(['index.html', threeKey])),
  shell: measure(closure(['index.html'])),
  pixiAdapterChunk: measure([manifest[pixiKey].file]),
  threeAdapterChunk: measure([manifest[threeKey].file]),
  allEmittedJS: measure([...new Set(all)]),
  html: measure(['index.html']),
  caveat: 'Pixi browser/WebGL closure is selected by installed Pixi loader logic, not measured requests. Emitted WebGPU/Canvas alternatives are excluded from that closure.',
};
fs.mkdirSync(path.join(here, 'evidence'), { recursive: true });
fs.writeFileSync(path.join(here, 'evidence/bundle-sizes.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => [k, { raw: v.raw, gzip: v.gzip, files: v.files.length }])), null, 2));
