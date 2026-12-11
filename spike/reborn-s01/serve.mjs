// Local LAN preview, no install and no writes to the root node_modules junction.
// Build first with vite.reborn-s01.config.ts --configLoader runner --manifest.
import { preview } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const server = await preview({ configFile: path.resolve(here, '../../vite.reborn-s01.config.ts'), configLoader: 'runner',
  root: here, cacheDir: path.join(here, '.cache/vite'), preview: { host: '0.0.0.0', port: 8095, strictPort: true } });
server.printUrls();
