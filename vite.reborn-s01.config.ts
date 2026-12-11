import { defineConfig } from 'vite';
// REBORN R3-S01 spike only. Separate root and output: never touches the game build or /seyrin/.
// Phones on the same Wi-Fi: `npx vite --config vite.reborn-s01.config.ts` then open http://<PC LAN IP>:8095/
export default defineConfig({
  root: 'spike/reborn-s01',
  base: './',
  server: { host: true, port: 8095, strictPort: true },
  preview: { host: true, port: 8095, strictPort: true },
  build: { outDir: '../../dist-reborn-s01', emptyOutDir: true, target: 'es2020' },
});
