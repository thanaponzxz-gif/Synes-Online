// The output folder must be outside the repo (pictures never go into the repo). Same rule as tools/frames/cli.ts.
import { existsSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function repoRoot(start = dirname(fileURLToPath(import.meta.url))): string | null {
  let d = start;
  for (;;) { if (existsSync(join(d, '.git'))) return d; const p = dirname(d); if (p === d) return null; d = p; }
}
const inside = (child: string, parent: string) => { const r = relative(parent, child); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };

/** Returns the absolute out dir or throws when it lies inside the repo. */
export function assertOutsideRepo(out: string): string {
  const abs = resolve(out), root = repoRoot();
  if (root && inside(abs, root)) throw new Error('--out must be OUTSIDE the repo; pictures never go into the repo');
  return abs;
}
