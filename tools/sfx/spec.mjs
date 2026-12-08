// Reads a real-sound spec (tools/sfx/*.json). A spec may build on another one (`base`, a file next to it): the base's sounds and
// music minus the packs in `dropPacks`, then this spec's own packs and sounds on top (a sound with the same id replaces the base's).
// `cc0Only: true` = every pack the result uses must say CC0 in its line (the public /seyrin/ set, owner 2026-12-07 "CC0 sounds only").
import fs from 'node:fs';
import path from 'node:path';

/** the spec a build uses, with its base merged in */
export function deriveSpec(spec, base) {
  if (!base) return spec;
  const drop = new Set(spec.dropPacks ?? []), keep = (x) => !drop.has(x.pack), own = new Map((spec.sounds ?? []).map((s) => [s.id, s]));
  const packs = Object.fromEntries(Object.entries(base.packs).filter(([k]) => !drop.has(k)));
  const sounds = base.sounds.filter(keep).filter((s) => !own.has(s.id)).concat(spec.sounds ?? []);
  const { base: _b, dropPacks: _d, ...rest } = spec;
  return { ...base, ...rest, packs: { ...packs, ...(spec.packs ?? {}) }, sounds, music: spec.music ?? (base.music ?? []).filter(keep) };
}
/** the packs a spec's sounds and music use */
export const usedPacks = (spec) => [...new Set([...spec.sounds, ...(spec.music ?? [])].map((s) => s.pack))];
/** packs a cc0Only spec uses whose line does not say CC0 (empty = fine) */
export const notCc0 = (spec) => (spec.cc0Only ? usedPacks(spec).filter((p) => !/\bCC0\b/.test(spec.packs[p] ?? '')) : []);
export function loadSpec(file) {
  const spec = JSON.parse(fs.readFileSync(file, 'utf8'));
  const out = deriveSpec(spec, spec.base ? loadSpec(path.join(path.dirname(file), spec.base)) : null);
  const bad = notCc0(out); if (bad.length) throw new Error(`${path.basename(file)} is cc0Only but uses ${bad.join(', ')}`);
  return out;
}
