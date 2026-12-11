// Local LAN preview, no install and no writes to the root node_modules junction.
// Build first with vite.reborn-s01.config.ts --configLoader runner --manifest.
// POST /probe (the page's "Probe JSON" button) saves the FrameProbe report under evidence/device/,
// named <iphone|android|pc>-<label>-<seconds>s-<time>.json, so phones never need copy and paste.
import { preview } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const evidence = path.join(here, 'evidence', 'device');
const MAX_BYTES = 4 << 20;

const deviceOf = (ua) => (/iPhone|iPad|iPod/.test(ua) ? 'iphone' : /Android/.test(ua) ? 'android' : 'pc');

const probeSink = {
  name: 'reborn-s01-probe-sink',
  configurePreviewServer(server) {
    server.middlewares.use('/probe', (req, res, next) => {
      if (req.method !== 'POST') return next();
      const chunks = []; let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BYTES) { res.statusCode = 413; res.end('too large'); req.destroy(); } else chunks.push(c);
      });
      req.on('end', () => {
        if (res.writableEnded) return;
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { res.statusCode = 400; res.end('bad json'); return; }
        const device = deviceOf(String(body?.device?.ua ?? req.headers['user-agent'] ?? ''));
        const label = String(body?.label ?? 'run').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'run';
        const secs = Math.round(Number(body?.seconds) || 0);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const name = `${device}-${label}-${secs}s-${stamp}.json`;
        fs.mkdirSync(evidence, { recursive: true });
        fs.writeFileSync(path.join(evidence, name), JSON.stringify(body, null, 1));
        console.log(`[probe] saved evidence/device/${name}`);
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        res.end(name);
      });
    });
  },
};

const server = await preview({ configFile: path.resolve(here, '../../vite.reborn-s01.config.ts'), configLoader: 'runner',
  root: here, cacheDir: path.join(here, '.cache/vite'), plugins: [probeSink],
  preview: { host: '0.0.0.0', port: 8095, strictPort: true } });
server.printUrls();
