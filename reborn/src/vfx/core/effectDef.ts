// Effect Definition validation. Imported presets (JSON) go through here: Layer 5/6 (telegraph, HUD echo) is refused, and so is every
// layer that is not 1 / 2 / 4. A definition that fails never reaches the Director.
import { ALLOWED_LAYERS, EffectDefError, TIERS, type EffectDef, type ComponentDef } from './types';

const SPACES = ['ground', 'upright', 'screen'];
const BLENDS = ['normal', 'additive'];
const CUTS = ['core', 'detail', 'field', 'meteor'];
const TRIGGERS = ['start', 'pulse', 'flight'];

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => isNum(v) && Number.isInteger(v);
/** the emitter hashes meteor `idx` as wave * 16 + idx and offsets it by 100 between streams: at most 16 meteors per wave and 6 waves keep every hash input unique */
export const MAX_METEORS_PER_WAVE = 16;
export const MAX_WAVES = 6;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function checkCurve(c: unknown, where: string, out: string[]): void {
  if (c === undefined) return;
  if (!Array.isArray(c) || c.length === 0) { out.push(`${where}: curve must be a non-empty array`); return; }
  let prev = -Infinity;
  for (const k of c) {
    if (!Array.isArray(k) || k.length !== 2 || !isNum(k[0]) || !isNum(k[1])) { out.push(`${where}: curve key must be [t, value]`); return; }
    if (k[0] < prev) { out.push(`${where}: curve keys must be sorted by t`); return; }
    prev = k[0];
  }
}

/** Returns the list of problems (empty = valid). Does not throw. */
export function validateEffectDef(raw: unknown): string[] {
  const out: string[] = [];
  if (!isObj(raw)) return ['definition must be an object'];
  if (raw.schemaVersion !== 1) out.push('schemaVersion must be 1');
  for (const k of ['actionId', 'id']) if (typeof raw[k] !== 'string' || raw[k] === '') out.push(`${k} must be a non-empty string`);
  if (raw.class !== 'basic' && raw.class !== 'ultimate') out.push('class must be basic or ultimate');
  if (!isNum(raw.endOffset) || raw.endOffset <= 0) out.push('endOffset must be a positive number');
  const comps = raw.components;
  if (!Array.isArray(comps) || comps.length === 0) { out.push('components must be a non-empty array'); return out; }
  let needsMeteor = false;
  const ids = new Set<string>();
  comps.forEach((c: unknown, i: number) => {
    const w = `components[${i}]`;
    if (!isObj(c)) { out.push(`${w}: must be an object`); return; }
    if (typeof c.id !== 'string' || c.id === '') out.push(`${w}: id must be a non-empty string`);
    else if (ids.has(c.id)) out.push(`${w}: duplicate id ${c.id}`);
    else ids.add(c.id);
    if (typeof c.assetId !== 'string' || c.assetId === '') out.push(`${w}: assetId must be a non-empty string`);
    if (!isNum(c.layer) || !ALLOWED_LAYERS.includes(c.layer)) {
      out.push(`${w}: layer ${String(c.layer)} refused (VFX may only use layers 1, 2, 4; layers 5/6 are the telegraph and HUD echo)`);
    }
    if (!SPACES.includes(c.space as string)) out.push(`${w}: space must be ground, upright or screen`);
    if (!BLENDS.includes(c.blend as string)) out.push(`${w}: blend must be normal or additive`);
    if (!CUTS.includes(c.cut as string)) out.push(`${w}: cut must be core, detail, field or meteor`);
    if (!TRIGGERS.includes(c.trigger as string)) out.push(`${w}: trigger must be start, pulse or flight`);
    if (c.trigger === 'flight') needsMeteor = true;
    if (!isNum(c.tint)) out.push(`${w}: tint must be a number`);
    if (!isNum(c.size) || c.size <= 0) out.push(`${w}: size must be positive`);
    const t = c.track;
    if (!isObj(t) || !isNum(t.start) || !(t.duration === 'untilEnd' || (isNum(t.duration) && t.duration > 0))) out.push(`${w}: track needs start (number) and duration (positive number or "untilEnd")`);
    if (c.frames !== undefined) {
      const f = c.frames;
      if (!isObj(f) || !isInt(f.count) || f.count < 1 || !isNum(f.fps) || f.fps <= 0 || typeof f.loop !== 'boolean') out.push(`${w}: frames needs integer count>=1, fps>0, loop`);
    }
    if (c.curves !== undefined) {
      if (!isObj(c.curves)) out.push(`${w}: curves must be an object`);
      else for (const k of ['scale', 'opacity', 'rotation']) checkCurve(c.curves[k], `${w}.curves.${k}`, out);
    }
    if (c.tiers !== undefined) {
      if (!isObj(c.tiers)) out.push(`${w}: tiers must be an object`);
      else for (const k of Object.keys(c.tiers)) if (!(TIERS as readonly string[]).includes(k)) out.push(`${w}: unknown tier ${k}`);
    }
    if (c.waveScale !== undefined && !(Array.isArray(c.waveScale) && c.waveScale.length > 0 && c.waveScale.every((x) => isNum(x) && x > 0))) {
      out.push(`${w}: waveScale must be a non-empty array of positive numbers`);
    }
    const e = c.emitter;
    if (e !== undefined) {
      if (!isObj(e) || (e.type !== 'burst' && e.type !== 'meteor')) out.push(`${w}: emitter.type must be burst or meteor`);
      else if (e.type === 'meteor') { needsMeteor = true; if (e.part !== 'head' && e.part !== 'trail') out.push(`${w}: meteor emitter part must be head or trail`); }
      else if (!isObj(e.count) || !TIERS.every((k) => isInt((e.count as Record<string, unknown>)[k]) && (e.count as Record<string, number>)[k] >= 0) || !isNum(e.radius) || !isNum(e.rise)) out.push(`${w}: burst needs an integer count >= 0 per tier, radius, rise`);
    }
  });
  const m = raw.meteor;
  if (m !== undefined) {
    if (!isObj(m)) out.push('meteor must be an object');
    else {
      const list = (k: string) => Array.isArray(m[k]) && (m[k] as unknown[]).length > 0 && (m[k] as unknown[]).every(isNum);
      for (const k of ['pulseOffsets', 'fall', 'fallDelta', 'footprint', 'trailLen']) if (!list(k)) out.push(`meteor.${k} must be a non-empty number array`);
      const n = Array.isArray(m.pulseOffsets) ? m.pulseOffsets.length : 0;
      if (n > MAX_WAVES) out.push(`meteor.pulseOffsets has ${n} waves; at most ${MAX_WAVES} (the emitter hash index would collide)`);
      if (n > 0 && list('pulseOffsets')) {
        const po = m.pulseOffsets as number[];
        const end = isNum(raw.endOffset) ? raw.endOffset : Infinity;
        for (let i = 0; i < po.length; i++) {
          if (po[i] < 2) out.push(`meteor.pulseOffsets[${i}] = ${po[i]} must be >= 2 (a meteor needs at least 2 ticks in the air)`);
          if (po[i] > end) out.push(`meteor.pulseOffsets[${i}] = ${po[i]} is later than endOffset ${String(end)}`);
          if (i > 0 && !(po[i] > po[i - 1])) out.push(`meteor.pulseOffsets must be strictly ascending (index ${i})`);
        }
      }
      if (!isObj(m.counts) || !TIERS.every((k) => { const a = (m.counts as Record<string, unknown>)[k]; return Array.isArray(a) && a.length === n && a.every((x) => isNum(x) && x >= 1 && Number.isInteger(x)); })) {
        out.push('meteor.counts needs one integer >= 1 per pulse for every tier');
      } else if (!TIERS.every((k) => ((m.counts as Record<string, number[]>)[k]).every((x) => x <= MAX_METEORS_PER_WAVE))) {
        out.push(`meteor.counts: at most ${MAX_METEORS_PER_WAVE} meteors per wave (the emitter hash index is wave * 16 + index)`);
      }
      for (const k of ['jitter', 'ease', 'secondaryK', 'cancelFade', 'runeRadius']) if (!isNum(m[k])) out.push(`meteor.${k} must be a number`);
      if (isNum(m.ease) && m.ease <= 0) out.push('meteor.ease must be > 0');
      if (isNum(m.secondaryK) && m.secondaryK <= 0) out.push('meteor.secondaryK must be > 0');
      if (isNum(m.jitter) && m.jitter < 0) out.push('meteor.jitter must be >= 0');
      if (isNum(m.cancelFade) && m.cancelFade < 0) out.push('meteor.cancelFade must be >= 0');
      if (isNum(m.runeRadius) && m.runeRadius <= 0) out.push('meteor.runeRadius must be > 0');
      if (list('footprint') && isNum(m.runeRadius)) {
        const k = isNum(m.secondaryK) && m.secondaryK > 1 ? m.secondaryK : 1;
        for (const [i, f] of (m.footprint as number[]).entries()) {
          if (f <= 0) out.push(`meteor.footprint[${i}] must be > 0`);
          else if (f * k > m.runeRadius) out.push(`meteor.footprint[${i}] = ${f} does not fit inside runeRadius ${m.runeRadius}`);
        }
      }
      if (!isObj(m.from) || !isNum(m.from.dx) || !isNum(m.from.dz) || !isNum(m.from.y)) out.push('meteor.from needs dx, dz, y');
      if (!isObj(m.scatter) || !isNum(m.scatter.tries) || !isNum(m.scatter.coneK) || !isNum(m.scatter.ahead)) out.push('meteor.scatter needs tries, coneK, ahead');
      else if (!Number.isInteger(m.scatter.tries) || m.scatter.tries < 1) out.push('meteor.scatter.tries must be an integer >= 1');
    }
  } else if (needsMeteor) out.push('meteor plan is required by a flight/meteor component');
  return out;
}

/** Parses an imported preset (JSON) into an EffectDef or throws EffectDefError listing every problem. */
export function parseEffectDef(raw: unknown): EffectDef {
  const problems = validateEffectDef(raw);
  if (problems.length > 0) throw new EffectDefError(problems);
  return raw as EffectDef;
}

export function isFlight(c: ComponentDef): boolean { return c.trigger === 'flight'; }
