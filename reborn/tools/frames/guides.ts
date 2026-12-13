// Input format: guides.json written by the pose-guide renderer (3D -> flat guide per frame).
// { canvas, characterHeightPx, pivot:[x,y], viewPitchDeg?, tickRateHz?, frames:[{id, tick, hold, yaw?, w?}] }
// Frame ids are "<clip>_f<N>"; clip = id without the trailing _f<N>. Order in `frames` is play order inside a clip.

export interface GuideFrame { id: string; tick: number; hold: number; yaw?: number; w?: number }
export interface GuideSet {
  canvas: number; characterHeightPx: number; pivot: [number, number];
  viewPitchDeg?: number; tickRateHz?: number; frames: GuideFrame[];
}

export const clipOf = (id: string) => id.replace(/_f\d+$/, '');

export function parseGuideSet(json: unknown): GuideSet {
  const g = json as GuideSet;
  const bad = (m: string): never => { throw new Error(`guides.json: ${m}`); };
  if (!g || typeof g !== 'object') bad('not an object');
  if (!Number.isInteger(g.canvas) || g.canvas < 8) bad('canvas must be an integer >= 8');
  if (!(g.characterHeightPx > 0) || g.characterHeightPx > g.canvas) bad('characterHeightPx must be in (0, canvas]');
  if (!Array.isArray(g.pivot) || g.pivot.length !== 2 || !g.pivot.every(v => typeof v === 'number' && v >= 0 && v <= g.canvas)) bad('pivot must be [x,y] inside the canvas');
  if (!Array.isArray(g.frames) || !g.frames.length) bad('frames must be a non-empty array');
  const ids = new Set<string>();
  g.frames.forEach((f, i) => {
    if (!f || typeof f.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(f.id)) bad(`frames[${i}].id missing or has unsafe characters`);
    if (ids.has(f.id)) bad(`duplicate frame id ${f.id}`);
    ids.add(f.id);
    if (!Number.isInteger(f.tick) || f.tick < 0) bad(`${f.id}: tick must be an integer >= 0`);
    if (!Number.isInteger(f.hold) || f.hold < 1) bad(`${f.id}: hold must be an integer >= 1`);
  });
  return g;
}

/** Clips in first-appearance order, frames in listed order. */
export function clipsOf(g: GuideSet): { clip: string; ids: string[] }[] {
  const m = new Map<string, string[]>();
  for (const f of g.frames) { const c = clipOf(f.id); if (!m.has(c)) m.set(c, []); m.get(c)!.push(f.id); }
  return [...m].map(([clip, ids]) => ({ clip, ids }));
}
