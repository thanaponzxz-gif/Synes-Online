// Real combat sounds (owner 2026-12-05) live OUTSIDE this public repo (license check 2026-12-05: a licensed pack's raw / edited files
// stay out of the repo; builds only). SYNES_SFX_DIR = the folder tools/sfx/build-real-sfx.mjs wrote (manifest.json + <id>.m4a).
// Build: with SYNES_SFX_DIR set, the manifest and every file it lists are written next to the page as sfx/…; without it a build
// carries no sound file and the game keeps its synthesized sounds. Dev server: the same files at /sfx/… for a browser on this
// machine (or a private home-network address with SYNES_SEYRIN_LAN=1), never a public one.
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { inboxAllowed } from '../../src/seyrin/gate.ts';
import { seyrinLan } from './seyrinInbox.ts';

const sfxDir = () => (process.env.SYNES_SFX_DIR ? path.resolve(process.env.SYNES_SFX_DIR) : null);
/** the files the manifest lists (names only, no path parts: sounds with `file` or `files`, music), plus the manifest itself */
export function listed(dir: string): string[] {
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as { sounds?: Record<string, { file?: string; files?: string[] }>; music?: Record<string, { file?: string }> };
  const names = [...Object.values(m.sounds ?? {}).flatMap((s) => s.files ?? (s.file ? [s.file] : [])), ...Object.values(m.music ?? {}).flatMap((s) => (s.file ? [s.file] : []))];
  return ['manifest.json', ...names.map((f) => path.basename(f)).filter((f) => /^[\w-]+\.m4a$/.test(f))];
}

export function realSfx(): Plugin {
  return {
    name: 'synes-real-sfx',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0], dir = sfxDir();
        if (!url.startsWith('/sfx/') || !dir) return next();
        const name = path.basename(url);
        if (!inboxAllowed(req.socket.remoteAddress, seyrinLan())) { res.statusCode = 403; return res.end('this machine only'); }
        if (!fs.existsSync(path.join(dir, 'manifest.json')) || !listed(dir).includes(name)) { res.statusCode = 404; return res.end('not found'); }
        res.setHeader('cache-control', 'no-store'); res.setHeader('content-type', name.endsWith('.json') ? 'application/json' : 'audio/mp4');
        fs.createReadStream(path.join(dir, name)).pipe(res);
      });
    },
    generateBundle() {
      const dir = sfxDir(); if (!dir) return;
      for (const f of listed(dir)) this.emitFile({ type: 'asset', fileName: `sfx/${f}`, source: fs.readFileSync(path.join(dir, f)) });
    },
  };
}
