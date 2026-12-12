// Generates analysis.js / review.js from the TS sources (type stripping only) and
// inlines them into index.html between marker comments, so the page stays one file.
// Usage: node reborn/tools/review/build.mjs        (use --check to only verify)
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Compare ignoring line endings: a CRLF checkout (core.autocrlf) must not read as out of date. */
export const lf = (t) => t.replace(/\r\n/g, '\n');

const dir = dirname(fileURLToPath(import.meta.url));
const NAMES = ['analysis', 'review'];

export function generate(name) {
  const ts = lf(readFileSync(join(dir, `${name}.ts`), 'utf8'));
  const js = stripTypeScriptTypes(ts, { mode: 'strip' });
  return js.replace(/[ \t]+$/gm, '');
}
/** Same code for a classic <script>: top-level `export ` removed. */
export const inlineForm = (js) => js.replace(/^export /gm, '');

export function buildHtml(html) {
  let out = lf(html);
  for (const n of NAMES) {
    const re = new RegExp(`(/\\*BEGIN ${n}\\*/)[\\s\\S]*?(/\\*END ${n}\\*/)`);
    if (!re.test(out)) throw new Error(`marker ${n} missing in index.html`);
    out = out.replace(re, (_, a, b) => `${a}\n${inlineForm(generate(n))}\n${b}`);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  let bad = false;
  for (const n of NAMES) {
    const js = generate(n);
    const file = join(dir, `${n}.js`);
    if (check) {
      if (lf(readFileSync(file, 'utf8')) !== js) bad = true;
    } else writeFileSync(file, js);
  }
  const htmlFile = join(dir, 'index.html');
  const html = readFileSync(htmlFile, 'utf8');
  const next = buildHtml(html);
  if (check) {
    if (next !== lf(html)) bad = true;
    if (bad) {
      console.error('generated files are out of date: run node reborn/tools/review/build.mjs');
      process.exit(1);
    }
    console.log('ok');
  } else writeFileSync(htmlFile, next);
}
