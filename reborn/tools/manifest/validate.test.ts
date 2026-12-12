import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateManifest } from './validate.ts';

const dir = fileURLToPath(new URL('.', import.meta.url));
const load = (f: string) => JSON.parse(readFileSync(`${dir}fixtures/${f}`, 'utf8'));
/* eslint-disable @typescript-eslint/no-explicit-any */
const minimal = (): any => load('good-minimal.json');
const multi = (): any => load('good-multi.json');
const codes = (m: unknown) => validateManifest(m).errors.map(e => e.code);
/** mutate the first asset of the minimal fixture */
const mut = (fn: (a: any) => void): unknown => { const m = minimal(); fn(m.assets[0]); return m; };

describe('good manifests', () => {
  it('minimal is ok', () => { expect(validateManifest(minimal())).toEqual({ ok: true, errors: [] }); });
  it('multi (trail, ground rune, additive spark, reuse) is ok', () => { expect(validateManifest(multi())).toEqual({ ok: true, errors: [] }); });
  it('empty assets array is ok', () => { expect(validateManifest({ schemaVersion: 1, assets: [] }).ok).toBe(true); });
  it('fps 7.5 with 4 frames = 16 ticks is ok', () => { expect(validateManifest(mut(a => { a.frames = 4; a.fps = 7.5; a.durationTicks = 16; })).ok).toBe(true); });
  it('every error has path, code, message and Thai reason', () => {
    const r = validateManifest(mut(a => { a.fps = 0; }));
    for (const e of r.errors) { expect(e.path).toMatch(/^\$/); expect(e.code).toBeTruthy(); expect(e.message).toBeTruthy(); expect(e.th).toMatch(/[฀-๿]/); }
  });
});

describe('bad manifests', () => {
  it('non-object root', () => { expect(codes(null)).toContain('NOT_OBJECT'); expect(codes([])).toContain('NOT_OBJECT'); });
  it('bad schemaVersion', () => { expect(codes({ schemaVersion: 2, assets: [] })).toContain('BAD_SCHEMA_VERSION'); });
  it('assets not array', () => { expect(codes({ schemaVersion: 1, assets: {} })).toContain('NOT_ARRAY'); });
  it('unknown top-level field', () => { expect(codes({ schemaVersion: 1, assets: [], extra: 1 })).toContain('UNKNOWN_FIELD'); });
  it('unknown asset field (path reported)', () => {
    const r = validateManifest(mut(a => { a.colour = 'red'; }));
    expect(r.errors).toContainEqual(expect.objectContaining({ code: 'UNKNOWN_FIELD', path: '$.assets[0].colour' }));
  });
  it('unknown nested field in sizes tier', () => { expect(codes(mut(a => { a.sizes.low.depth = 1; }))).toContain('UNKNOWN_FIELD'); });
  it.each(['assetId', 'category', 'provenance', 'frames', 'fps', 'loop', 'durationTicks', 'space', 'sizes', 'allowedLayers', 'allowedBlends', 'tintMode', 'atlas', 'role'])(
    'missing required field %s', (k) => {
      const r = validateManifest(mut(a => { delete a[k]; }));
      expect(r.ok).toBe(false);
      expect(r.errors).toContainEqual(expect.objectContaining({ code: 'MISSING_FIELD', path: `$.assets[0].${k}` }));
    });
  it('bad assetId pattern', () => { expect(codes(mut(a => { a.assetId = 'Meteor Head'; }))).toContain('BAD_ASSET_ID'); });
  it('duplicate assetIds', () => {
    const m = minimal(); m.assets.push(structuredClone(m.assets[0]));
    expect(validateManifest(m).errors).toContainEqual(expect.objectContaining({ code: 'DUPLICATE_ID', path: '$.assets[1].assetId' }));
  });
  it('unknown category', () => { expect(codes(mut(a => { a.category = 'lightning'; }))).toContain('BAD_CATEGORY'); });
  it('provenance missing license', () => { expect(codes(mut(a => { delete a.provenance.license; }))).toContain('MISSING_FIELD'); });
  it('provenance unknown field', () => { expect(codes(mut(a => { a.provenance.seed = 1; }))).toContain('UNKNOWN_FIELD'); });
  it('fps 0', () => { expect(codes(mut(a => { a.fps = 0; }))).toContain('FPS_NOT_POSITIVE'); });
  it('fps negative', () => { expect(codes(mut(a => { a.fps = -15; }))).toContain('FPS_NOT_POSITIVE'); });
  it('fps string', () => { expect(codes(mut(a => { a.fps = '15'; }))).toContain('FPS_NOT_POSITIVE'); });
  it('fps not on the allowed list (24)', () => { expect(codes(mut(a => { a.fps = 24; }))).toContain('FPS_NOT_ALLOWED'); });
  it('frames 0', () => { expect(codes(mut(a => { a.frames = 0; }))).toContain('BAD_FRAMES'); });
  it('frames fractional', () => { expect(codes(mut(a => { a.frames = 2.5; }))).toContain('BAD_FRAMES'); });
  it('frames 17 (more than 16)', () => { expect(codes(mut(a => { a.frames = 17; }))).toContain('TOO_MANY_FRAMES'); });
  it('frames/duration mismatch (8 frames @15fps must be 16 ticks)', () => { expect(codes(mut(a => { a.frames = 8; a.durationTicks = 8; }))).toContain('FRAME_DURATION_MISMATCH'); });
  it('durationTicks 0', () => { expect(codes(mut(a => { a.durationTicks = 0; }))).toContain('BAD_DURATION'); });
  it('loop not boolean', () => { expect(codes(mut(a => { a.loop = 'yes'; }))).toContain('BAD_TYPE'); });
  it('invalid space', () => { expect(codes(mut(a => { a.space = 'sky'; }))).toContain('BAD_SPACE'); });
  it('ground without sourceProjection', () => { expect(codes(mut(a => { a.space = 'ground'; }))).toContain('GROUND_NEEDS_FLAT'); });
  it('ground with baked ellipse projection', () => { expect(codes(mut(a => { a.space = 'ground'; a.sourceProjection = 'ellipse'; }))).toContain('GROUND_NEEDS_FLAT'); });
  it('missing tier size', () => { expect(codes(mut(a => { delete a.sizes.high; }))).toContain('MISSING_TIER'); });
  it('unknown tier', () => { expect(codes(mut(a => { a.sizes.ultra = a.sizes.low; }))).toContain('UNKNOWN_FIELD'); });
  it('non-integer size', () => { expect(codes(mut(a => { a.sizes.low.w = 63.5; }))).toContain('SIZE_NOT_INTEGER'); });
  it('zero / negative size', () => { expect(codes(mut(a => { a.sizes.medium.h = 0; }))).toContain('SIZE_NOT_INTEGER'); });
  it('string size', () => { expect(codes(mut(a => { a.sizes.high.w = '128'; }))).toContain('SIZE_NOT_INTEGER'); });
  it('oversized canvas', () => { expect(codes(mut(a => { a.sizes.high.w = 4096; }))).toContain('SIZE_TOO_LARGE'); });
  it('pivot x beyond width', () => { expect(codes(mut(a => { a.sizes.low.pivotPx.x = 65; }))).toContain('PIVOT_OUT_OF_RANGE'); });
  it('pivot negative y', () => { expect(codes(mut(a => { a.sizes.low.pivotPx.y = -1; }))).toContain('PIVOT_OUT_OF_RANGE'); });
  it('pivot as normalized array', () => { expect(codes(mut(a => { a.sizes.low.pivotPx = [0.5, 1]; }))).toContain('BAD_PIVOT'); });
  it('pivot missing', () => { expect(codes(mut(a => { delete a.sizes.low.pivotPx; }))).toContain('MISSING_FIELD'); });
  it('trimOffset negative', () => { expect(codes(mut(a => { a.sizes.low.trimOffset = { x: -1, y: 0 }; }))).toContain('BAD_TRIM_OFFSET'); });
  it('layer 5 rejected', () => {
    const r = validateManifest(mut(a => { a.allowedLayers = [2, 5]; }));
    expect(r.errors).toContainEqual(expect.objectContaining({ code: 'LAYER_FORBIDDEN', path: '$.assets[0].allowedLayers[1]' }));
  });
  it('layer 6 rejected (fixture file)', () => { expect(codes(load('bad-layer6.json'))).toEqual(['LAYER_FORBIDDEN']); });
  it('layer 3 / 0 not allowed', () => { expect(codes(mut(a => { a.allowedLayers = [3, 0]; }))).toEqual(['BAD_LAYER', 'BAD_LAYER']); });
  it('empty layers', () => { expect(codes(mut(a => { a.allowedLayers = []; }))).toContain('BAD_LAYERS'); });
  it('duplicate layers', () => { expect(codes(mut(a => { a.allowedLayers = [2, 2]; }))).toContain('DUPLICATE_VALUE'); });
  it('unknown blend', () => { expect(codes(mut(a => { a.allowedBlends = ['multiply']; }))).toContain('UNKNOWN_BLEND'); });
  it('empty blends', () => { expect(codes(mut(a => { a.allowedBlends = []; }))).toContain('BAD_BLENDS'); });
  it('additive on a non-glow category', () => { expect(codes(mut(a => { a.allowedBlends = ['additive']; }))).toContain('ADDITIVE_NOT_ALLOWED'); });
  it('additive allowed for role impactHighlight', () => { expect(validateManifest(mut(a => { a.allowedBlends = ['additive']; a.role = 'impactHighlight'; })).ok).toBe(true); });
  it('bad tintMode', () => { expect(codes(mut(a => { a.tintMode = 'rainbow'; }))).toContain('BAD_TINT_MODE'); });
  it('bad role', () => { expect(codes(mut(a => { a.role = 'boss'; }))).toContain('BAD_ROLE'); });
  it('bad atlas group', () => { expect(codes(mut(a => { a.atlas.group = 'water'; }))).toContain('BAD_ATLAS_GROUP'); });
  it('atlas missing group', () => { expect(codes(mut(a => { a.atlas = {}; }))).toContain('MISSING_FIELD'); });
  it('atlas not object', () => { expect(codes(mut(a => { a.atlas = 'fire'; }))).toContain('NOT_OBJECT'); });
  it('reuse unknown id', () => { expect(codes(mut(a => { a.reuse = ['vfx_x_y_z_v01']; }))).toContain('REUSE_UNKNOWN'); });
  it('reuse self', () => { expect(codes(mut(a => { a.reuse = [a.assetId]; }))).toContain('REUSE_SELF'); });
  it('reuse not array', () => { expect(codes(mut(a => { a.reuse = 'x'; }))).toContain('BAD_REUSE'); });
  it('collects several errors at once', () => { expect(validateManifest(mut(a => { a.fps = 0; a.allowedLayers = [5]; a.space = 'sky'; })).errors.length).toBeGreaterThanOrEqual(3); });
});

describe('cli', () => {
  const run = (f: string) => spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', `${dir}cli.ts`, `${dir}fixtures/${f}`], { encoding: 'utf8' });
  it('exit 0 on a good file', () => { const r = run('good-multi.json'); expect(r.status).toBe(0); expect(r.stdout).toContain('OK'); });
  it('exit 1 on a bad file and prints the reason', () => { const r = run('bad-layer6.json'); expect(r.status).toBe(1); expect(r.stdout).toContain('LAYER_FORBIDDEN'); });
  it('exit 1 on a missing file', () => { expect(run('nope.json').status).toBe(1); });
});

describe('review hardening (S5)', () => {
  const th = (m: unknown, code: string) => validateManifest(m).errors.find(e => e.code === code)?.th ?? '';
  it('trimOffset beyond the canvas', () => {
    const m = mut(a => { a.sizes.low.trimOffset = { x: 64, y: 0 }; });
    expect(codes(m)).toContain('TRIM_OFFSET_OUT_OF_RANGE');
    expect(th(m, 'TRIM_OFFSET_OUT_OF_RANGE')).not.toBe('');
  });
  it('trimOffset + trimSize must fit in the canvas', () => {
    expect(codes(mut(a => { a.sizes.low.trimOffset = { x: 40, y: 0 }; a.sizes.low.trimSize = { w: 30, h: 10 }; }))).toContain('TRIM_OUT_OF_CANVAS');
    expect(validateManifest(mut(a => { a.sizes.low.trimOffset = { x: 34, y: 0 }; a.sizes.low.trimSize = { w: 30, h: 10 }; })).ok).toBe(true);
  });
  it('unknown extra field in trimOffset / trimSize without offset', () => {
    expect(codes(mut(a => { a.sizes.low.trimOffset = { x: 1, y: 1, z: 9 }; }))).toContain('UNKNOWN_FIELD');
    expect(codes(mut(a => { a.sizes.low.trimSize = { w: 1, h: 1 }; }))).toContain('TRIM_SIZE_WITHOUT_OFFSET');
  });
  it('space screen is rejected for VFX', () => {
    const m = mut(a => { a.space = 'screen'; });
    expect(codes(m)).toContain('SCREEN_NOT_FOR_VFX');
    expect(th(m, 'SCREEN_NOT_FOR_VFX')).not.toBe('');
  });
  it.each(['magic_circle', 'fire_ring', 'shockwave', 'ground_decal'])('%s with upright is rejected', (c) => {
    expect(codes(mut(a => { a.category = c; }))).toContain('CATEGORY_NEEDS_GROUND');
  });
  it('ground categories with ground + flat are ok; glow_spark upright is ok', () => {
    expect(validateManifest(mut(a => { a.category = 'shockwave'; a.space = 'ground'; a.sourceProjection = 'flat'; })).ok).toBe(true);
    expect(validateManifest(mut(a => { a.category = 'glow_spark'; })).ok).toBe(true);
  });
  it('tier order low <= medium <= high', () => {
    expect(codes(mut(a => { a.sizes.high = { w: 64, h: 128, pivotPx: { x: 32, y: 120 } }; }))).toContain('TIER_ORDER'); // high < medium
    expect(codes(mut(a => { a.sizes.low.w = 256; a.sizes.low.pivotPx.x = 32; }))).toContain('TIER_ORDER');
  });
  it.each(['2026-13-01', '2026-02-30', '13/12/2026', '2026-1-5', 'today', '2026-12-13T10:00:00Z'])('provenance.date %s is rejected', (d) => {
    expect(codes(mut(a => { a.provenance.date = d; }))).toContain('BAD_DATE');
  });
  it('fractional pivot is rejected (integer px, same as the atlas tool)', () => {
    expect(codes(mut(a => { a.sizes.low.pivotPx = { x: 32.5, y: 120 }; }))).toContain('BAD_PIVOT');
  });
});
