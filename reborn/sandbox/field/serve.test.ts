import { resolve, join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module
import { route, startServer } from './serve.mjs';

const DATA = resolve('C:/some/data-root');

describe('field server route()', () => {
  it('serves only page files and files inside the data folder', () => {
    expect(route('/', DATA)).toMatch(/index\.html$/);
    expect(route('/data/sets.json', DATA)).toBe(join(DATA, 'sets.json'));
    expect(route('/vfxbridge.js', DATA)).toBe('bundle');
  });
  it('rejects path traversal, encoded traversal, NUL and unknown files', () => {
    for (const p of ['/data/../secret.json', '/data/..%2Fsecret.json', '/data/%2e%2e/%2e%2e/x.json', '/data/a/../../x.json', '/data/..%5Cx.json', '/data/x.json%00.png', '/etc/passwd', '/data/', '/data/x.exe', '/%E0%A4%A']) {
      expect(route(p, DATA), p).toBeNull();
    }
  });
  it('binds 127.0.0.1 only', async () => {
    const { server, port } = await startServer({ data: DATA, port: 0 });
    try {
      const a = server.address();
      expect(a.address).toBe('127.0.0.1');
      expect(port).toBeGreaterThan(0);
    } finally { await new Promise((r) => server.close(r)); }
  });
});

describe('headless.mjs out folder', () => {
  it('refuses --out inside the repo (exit 2, nothing created)', async () => {
    const { spawnSync } = await import('node:child_process');
    const { existsSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const here = fileURLToPath(new URL('.', import.meta.url));
    const bad = join(here, '..', '..', 'headless-out-must-not-exist');
    const r = spawnSync(process.execPath, [join(here, 'headless.mjs'), '--out', bad], { encoding: 'utf8', timeout: 20000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/OUTSIDE the repo/);
    expect(existsSync(bad)).toBe(false);
  });
});
