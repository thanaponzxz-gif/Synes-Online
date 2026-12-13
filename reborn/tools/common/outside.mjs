// One shared "is this folder outside the repo?" rule for every REBORN tool (sheets, frames, hero export, field headless).
// Both sides are resolved with realpathSync.native of the nearest existing parent, so symlinks / junctions / \?\ and UNC forms cannot hide a path.
import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Strip Windows extended prefixes: (backslash x2)?(backslash)C:... -> C:..., and the UNC form -> (backslash x2)host(backslash)share */
export function stripExtended(p) {
  if (p.startsWith('\\\\?\\UNC\\')) return '\\\\' + p.slice(8);
  if (p.startsWith('\\\\?\\')) return p.slice(4);
  return p;
}

/** Real absolute path of p even when p does not exist yet (nearest existing parent is resolved, the rest is appended). */
export function realPathLoose(p) {
  let cur = resolve(stripExtended(p));
  const tail = [];
  while (!existsSync(cur)) {
    const parent = dirname(cur);
    if (parent === cur) break;
    tail.unshift(basename(cur));
    cur = parent;
  }
  let real = cur;
  try { real = realpathSync.native(cur); } catch { /* keep resolved path */ }
  return join(stripExtended(real), ...tail);
}

/** True when child lies inside (or equals) parent. A name such as `..pics` is a normal child, not a parent escape. */
export function isInside(child, parent) {
  const r = relative(realPathLoose(parent), realPathLoose(child));
  const outside = r === '..' || r.startsWith('..' + sep) || isAbsolute(r);
  return !outside;
}

export function findRepoRoot(start = dirname(fileURLToPath(import.meta.url))) {
  let d = start;
  for (;;) { if (existsSync(join(d, '.git'))) return d; const p = dirname(d); if (p === d) return null; d = p; }
}

/** Returns the absolute out dir or throws when it lies inside the repo. `root` is injectable for tests. */
export function assertOutsideRepo(out, root = findRepoRoot()) {
  const abs = resolve(out);
  if (root && isInside(abs, root)) throw new Error(`--out must be OUTSIDE the repo (${abs} is inside ${root}); pictures never go into the repo`);
  return abs;
}
