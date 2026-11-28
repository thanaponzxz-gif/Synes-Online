// DES-011: Hero 002 (trial, T0) is a second private hero file next to Seyrin. It has its own inspection profile (27 body bones,
// no cloth bones or anchors, a MASK / double-sided avatar skin with an OPAQUE single-sided weapon); Seyrin's profile is not
// loosened, and the choice exists on the dev server only.
import { describe, it, expect, beforeAll } from 'vitest';
import { inspectHeroFiles, type InspectReport } from '../src/seyrin/inspect.ts';
import { loadHero, HeroRejected } from '../src/seyrin/loader.ts';
import { heroChoiceFor } from '../src/seyrin/gate.ts';
import { CLOTH_BONES, ANCHORS, HERO002 } from '../src/seyrin/spec.ts';
import { buildFixtureGlb, buildFixtureManifest, type FixtureOptions } from './seyrinFixture.ts';

const T0: FixtureOptions = { omitNodes: [...CLOTH_BONES, ...Object.keys(ANCHORS)], alphaMode: 'MASK', doubleSided: true, weaponMaterial: true };
async function files(o: FixtureOptions = T0, edit: (m: Record<string, any>) => void = () => {}) {
  const glb = buildFixtureGlb(o), m = await buildFixtureManifest(glb, 'preview');
  m.assetId = HERO002.assetId; m.presentation = { profileId: HERO002.profileId };
  edit(m);
  return [glb, JSON.stringify(m)] as const;
}
const failed = (r: InspectReport) => r.items.filter((i) => !i.ok).map((i) => i.id).sort();

describe('the Hero 002 profile', () => {
  it('a T0-shaped file is accepted with no failed item', async () => {
    const r = await inspectHeroFiles(...(await files()), 'hero002');
    expect(failed(r)).toEqual([]); expect(r.accepted).toBe(true);
    expect(r.stats.joints).toBe(27);
  });
  it('the same file under the Seyrin profile still fails bones, anchors and material: that profile is not loosened', async () => {
    const r = await inspectHeroFiles(...(await files()));
    expect(failed(r)).toEqual(['anchors', 'bones', 'material-opaque']);
  });
  it('a file that does not say it is Hero 002 T0 is refused (block)', async () => {
    for (const edit of [(m: any) => { m.assetId = 'hero001_seyrin'; }, (m: any) => { m.presentation.profileId = 'other'; }, (m: any) => { delete m.presentation; }]) {
      const r = await inspectHeroFiles(...(await files(T0, edit)), 'hero002');
      expect(r.accepted).toBe(false); expect(failed(r)).toContain('profile');
    }
  });
  it('a Seyrin-shaped file (45 bones, anchors) does not pass as Hero 002', async () => {
    const r = await inspectHeroFiles(...(await files({})), 'hero002');
    expect(failed(r)).toEqual(expect.arrayContaining(['anchors', 'bones']));
  });
  it('BLEND is never allowed, and the cutoff must be 0.5', async () => {
    expect(failed(await inspectHeroFiles(...(await files({ ...T0, alphaMode: 'BLEND' })), 'hero002'))).toEqual(['material-profile']);
    expect(failed(await inspectHeroFiles(...(await files({ ...T0, alphaCutoff: 0.2 })), 'hero002'))).toEqual(['material-profile']);
  });
  it('the weapon must stay OPAQUE and single sided', async () => {
    expect(failed(await inspectHeroFiles(...(await files({ ...T0, weaponMaterial: false })), 'hero002'))).toEqual(['material-profile']);
  });
  it('an OPAQUE single-sided avatar is fine too', async () => {
    expect(failed(await inspectHeroFiles(...(await files({ omitNodes: T0.omitNodes, weaponMaterial: true })), 'hero002'))).toEqual([]);
  });
  it('the other rules are as strict as before: hash, external files, clip list', async () => {
    const [glb, m] = await files();
    const other = glb.slice(); other[other.length - 1] ^= 1;
    expect((await inspectHeroFiles(other, m, 'hero002')).accepted).toBe(false);
    expect((await inspectHeroFiles(...(await files({ ...T0, externalImage: true })), 'hero002')).accepted).toBe(false);
    expect((await inspectHeroFiles(...(await files({ ...T0, stage: 'full' })), 'hero002')).accepted).toBe(false);
  });
});

describe('loading Hero 002', () => {
  beforeAll(() => { // Node has no image decoder (as in seyrinLoader.test.ts)
    const g = globalThis as unknown as Record<string, unknown>;
    g.self ??= globalThis;
    g.createImageBitmap = async (blob: Blob) => { const dv = new DataView(await blob.arrayBuffer()); return { width: dv.getUint32(16), height: dv.getUint32(20), close() {} }; };
  });
  it('the loader takes the profile: the T0 file loads, with its six clips and both blade sockets', async () => {
    const [glb, m] = await files();
    const asset = await loadHero(glb.buffer as ArrayBuffer, m, 'hero002');
    const h = asset.createInstance();
    expect(h.clips.length).toBe(6);
    expect(h.root.getObjectByName('socket_blade_base')).toBeTruthy(); expect(h.root.getObjectByName('socket_blade_tip')).toBeTruthy();
    h.dispose(); asset.dispose();
  });
  it('a Seyrin file asked for as Hero 002 is rejected', async () => {
    const glb = buildFixtureGlb({}), m = JSON.stringify(await buildFixtureManifest(glb, 'preview'));
    await expect(loadHero(glb.buffer as ArrayBuffer, m, 'hero002')).rejects.toBeInstanceOf(HeroRejected);
  });
});

describe('who may pick Hero 002', () => {
  const q = (s: string) => new URLSearchParams(s);
  it('the dev server with ?hero=hero002', () => { expect(heroChoiceFor(true, false, q('hero=hero002'))).toBe('hero002'); });
  it('Seyrin by default and for any other value', () => {
    expect(heroChoiceFor(true, false, q(''))).toBe('seyrin'); expect(heroChoiceFor(true, false, q('hero=seyrin'))).toBe('seyrin'); expect(heroChoiceFor(true, false, q('hero=x'))).toBe('seyrin');
  });
  it('never in a build: not the public Seyrin test build, not the normal one', () => {
    expect(heroChoiceFor(false, true, q('hero=hero002'))).toBe('seyrin'); expect(heroChoiceFor(false, false, q('hero=hero002'))).toBe('seyrin');
    expect(heroChoiceFor(true, true, q('hero=hero002'))).toBe('seyrin');
  });
});
