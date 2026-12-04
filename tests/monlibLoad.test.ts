// start-flow 1b (2026-12-05): the monster pictures start loading while the title card waits, then the run asks again. The second call
// must wait for the same load (before: it returned at once with whatever had arrived), and a load that found nothing is asked again.
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AnimationClip, Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';

const calls: string[] = [];
let failAll = false;
let gate: Promise<void> = Promise.resolve();
vi.mock('three/examples/jsm/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    async loadAsync(url: string) {
      calls.push(url); await gate;
      if (failAll) throw new Error('offline');
      const scene = new Group(); scene.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial()));
      const cat = url.split('/').pop()!.split('_')[0];
      const idle = cat === 'Flying' ? 'Flying_Idle' : 'Idle';
      return { scene, animations: [new AnimationClip(idle, 1, [])] };
    }
  },
}));
vi.mock('../src/exp/kaykit.ts', () => ({ SKELETONS: [], SKELETON_CLIPS: { idle: 'i', walk: 'w', attack: 'a', hit: 'h', death: 'd' }, kayKitClips: async () => new Map(), kayKitModel: async () => null }));

beforeEach(() => { vi.resetModules(); calls.length = 0; failAll = false; gate = Promise.resolve(); });

describe('loadMonlib (start-flow 1b)', () => {
  it('a second call made during the first load waits for the whole load', async () => {
    let open!: () => void; gate = new Promise((r) => (open = r));
    const lib = await import('../src/render/monlib.ts');
    const first = lib.loadMonlib('m/', false), second = lib.loadMonlib('m/', false);
    open();
    const [a, b] = await Promise.all([first, second]);
    expect(a).toBe(13); expect(b).toBe(13);
    expect(calls.length).toBe(13); // each file asked once
  });
  it('a load that found nothing is asked again; a good one is not', async () => {
    const lib = await import('../src/render/monlib.ts');
    failAll = true;
    expect(await lib.loadMonlib('m/', false)).toBe(0);
    failAll = false;
    expect(await lib.loadMonlib('m/', false)).toBe(13);
    const n = calls.length;
    expect(await lib.loadMonlib('m/', false)).toBe(13);
    expect(calls.length).toBe(n); // loaded once, kept
  });
});
