// Light verification only: single Vitest worker, no benchmark, install or browser launch.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, '../..');
const checks = [
  ['typecheck', ['node_modules/typescript/bin/tsc', '-p', 'spike/reborn-s01/tsconfig.json']],
  ['unit-tests', ['node_modules/vitest/vitest.mjs', 'run', '--config', 'spike/reborn-s01/vitest.config.ts', '--configLoader', 'runner']],
  ['build', ['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.reborn-s01.config.ts', '--configLoader', 'runner', '--manifest']],
  ['bundle-report', ['spike/reborn-s01/bundle-report.mjs']],
];
const results = [], logs = [];
for (const [name, args] of checks) {
  const child = spawnSync(process.execPath, args, { cwd: repo, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  const output = (child.stdout ?? '') + (child.stderr ?? '');
  results.push({ name, args, exitCode: child.status, ...(child.error ? { error: child.error.message } : {}) });
  logs.push(`${name}\n${output}`); console.log(`${name}: ${child.status === 0 ? 'PASS' : 'FAIL'}`);
  if (name === 'unit-tests' || child.status !== 0) console.log(output);
  if (child.status !== 0) { process.exitCode = 1; break; }
}
fs.mkdirSync(path.join(here, 'evidence'), { recursive: true });
fs.writeFileSync(path.join(here, 'evidence/checks.json'), JSON.stringify(results, null, 2) + '\n');
fs.writeFileSync(path.join(here, 'evidence/checks.log'), logs.join('\n'));
