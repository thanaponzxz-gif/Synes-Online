// Multi-step heavylock payload: the server and all browser children stay inside ONE lock lifetime.
// Usage: heavylock ... -- node tools/qa/job5-checks.mjs OUTPUT [--only rings|perf|lifecycle] [--quick]
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const output = path.resolve(process.argv[2] || 'qa-output/job5');
await fs.mkdir(output, { recursive: true });
const quick = process.argv.includes('--quick'), port = 8131, base = `http://localhost:${port}`;
const onlyAt = process.argv.indexOf('--only'), only = onlyAt < 0 ? 'all' : process.argv[onlyAt + 1];
if (!['all', 'rings', 'perf', 'lifecycle'].includes(only)) throw new Error('Unknown --only mode');
const results = [];
async function run(name, command, args, env = {}) {
  const chunks = [];
  const p = spawn(command, args, { env: { ...process.env, ...env }, shell: process.platform === 'win32' && command !== process.execPath, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [p.stdout, p.stderr]) stream.on('data', b => { chunks.push(b); process.stdout.write(b); });
  const code = await new Promise((resolve, reject) => { p.on('error', reject); p.on('exit', resolve); });
  await fs.writeFile(path.join(output, `${name}.log`), Buffer.concat(chunks));
  results.push({ name, code }); return code;
}
if (only === 'all') {
  await run('typecheck', 'npm', ['run', 'typecheck']);
  await run('vitest', 'npx', ['vitest', 'run']);
  // These two tests are sensitive to load on this shared PC. Preserve both outcomes.
  await run('timing-isolated', 'npx', ['vitest', 'run', 'tests/seyrinCloth.test.ts', 'tests/ninja.test.ts']);
  await run('ninjaGolden', 'npx', ['vitest', 'run', 'tests/ninjaGolden.test.ts']);
}
// the ninja stages exist only in the Seyrin public build (like /seyrin/); the normal build carries no ninja code (src/main.ts NINJA_OK)
const built = await run('build', 'npx', ['vite', 'build'], { SYNES_SEYRIN_PUBLIC: '1', SYNES_SEYRIN_DIR: process.env.SYNES_SEYRIN_DIR || 'C:/SYNES_ASSETS/seyrin/public-build-source' });
if (!built) {
  // Direct Node child: only this owned PID is stopped, never a process found by port.
  const server = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', 'server/index.ts'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  const serverLog = []; for (const s of [server.stdout, server.stderr]) s.on('data', b => serverLog.push(b));
  try {
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      if (server.exitCode !== null) throw new Error('Owned server exited (possibly port already in use)');
      try { ready = (await fetch(base)).ok; } catch {}
      if (!ready) await new Promise(r => setTimeout(r, 100));
    }
    if (!ready) throw new Error('Server not ready');
    if (only === 'all' || only === 'rings') await run('ring-visibility', process.execPath, ['tools/qa/ring-visibility.mjs', base, path.join(output, 'rings'), '--seconds', quick ? '8' : '120']);
    if (only === 'all' || only === 'perf') await run('perf-summary', process.execPath, ['tools/qa/perf-summary.mjs', base, quick ? '.1' : '3', '--output', path.join(output, 'perf-summary.json')]);
    if (only === 'all' || only === 'lifecycle') await run('lifecycle', process.execPath, ['tools/qa/lifecycle.mjs', base]);
  } finally {
    if (server.exitCode === null) { const stopped = new Promise(resolve => server.once('exit', resolve)); server.kill(); await stopped; }
    await fs.writeFile(path.join(output, 'server.log'), Buffer.concat(serverLog));
  }
}
await fs.writeFile(path.join(output, 'checks.json'), JSON.stringify(results, null, 2));
process.exitCode = results.some(r => r.code !== 0) ? 1 : 0;
