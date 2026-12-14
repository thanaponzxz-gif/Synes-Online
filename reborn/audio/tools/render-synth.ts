// Renders every synth cue to <outDir>/<cueId>.wav. Usage: node reborn/audio/tools/render-synth.ts <outDir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodeWav } from '../synth/dsp.ts';
import { SYNTH_CUES } from '../synth/recipes.ts';

const out = process.argv[2];
if (!out) { console.error('usage: render-synth.ts <outDir>'); process.exit(2); }
mkdirSync(out, { recursive: true });
for (const [id, make] of Object.entries(SYNTH_CUES)) {
  writeFileSync(join(out, `${id}.wav`), encodeWav(make()));
  console.log('wrote', id);
}
