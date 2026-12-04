// Real combat sounds (owner 2026-12-05: "การฟันทำไมเป็นเสียงโน้ต"; ADR-027 in docs/DECISIONS.md). Recorded sounds from a licensed pack
// (Ovani Sound, Sound FX Starter Pack Vol. 1) replace the synthesized combat notes: the swing, a blow landing, the player being hit, the
// dodge, skills 1-3, the mage's bolt, and the ult (fire rushing down + three impacts, the last the heaviest).
// The files are not in this public repo: a build carries them only when it was made with SYNES_SFX_DIR (tools/dev/realSfx.ts); no
// files or ?sfx=synth = the old synthesized sounds, unchanged. Loading: fetched once the start button is ready (nothing before it),
// decoded at the first tap (when the AudioContext exists). Every sound goes through the lane bus's `real` input, so it is ducked
// under every warning with the rock sounds (the warn stays the clearest cue) and limited with them.
// Warnings, the monsters' wind-up tones, the perfect dodge chime, the mark chime and the UI stay as they are.
// Pure part (cue mapping) first, Web Audio part (RealSfx) after.
import type { SimEvent } from '../../shared/sim/world.ts';
import { admit } from '../exp/sfxV2Plan.ts';
import type { LaneBus } from './laneEngine.ts';

export const REAL_IDS = ['swing', 'spin', 'hit', 'hit_heavy', 'counter', 'hurt', 'slam', 'storm', 'bolt', 'fire_down', 'ult_hit', 'ult_final', 'fire_tail'] as const;
export type RealId = (typeof REAL_IDS)[number];
/** one sound to play: gain (x the sound's level), playback rate (pitch), an optional rate glide to rateTo over the sound, a delay (s), where */
export interface Cue { id: RealId; gain: number; rate?: number; rateTo?: number; delay?: number; x?: number; z?: number }

/** each sound's level (team B's mix, tuned on the offline renders: docs/qa/sfx-real) */
export const REAL_LEVEL: Readonly<Record<RealId, number>> = {
  swing: 0.55, spin: 0.75, hit: 0.7, hit_heavy: 0.85, counter: 0.5, hurt: 0.8, slam: 0.9, storm: 0.8, bolt: 0.6, fire_down: 0.85, ult_hit: 0.9, ult_final: 1, fire_tail: 0.45,
};
/** the kinds of action that are a skill (the ult is lumen_loom) */
const SKILL = new Set(['spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom']);

/** sim events -> cues. Keeps the little state a cue needs (which action a hit came from, one sound per pulse) */
export class CueMapper {
  private act = new Map<number, { kind: string; step: number }>();
  private heard = new Set<string>();
  private lastSkillHit = -99; private lastHurt = -99; private lastLegacyHit = -99;
  /** look = the body's KayKit id (mage: the bolt instead of a blade swing); tick = the sim tick these events belong to */
  map(events: readonly SimEvent[], look: string | null, tick: number): Cue[] {
    const out: Cue[] = [], mage = look === 'mage';
    for (const e of events) {
      switch (e.t) {
        case 'action-start': {
          this.act.set(e.id, { kind: e.kind, step: e.kind === 'attack' ? e.step : 0 }); if (this.act.size > 24) this.act.delete(this.act.keys().next().value!);
          if (e.kind === 'attack' && !mage) out.push({ id: 'swing', gain: [0.85, 0.9, 1][e.step] ?? 1, rate: [1, 1.08, 0.9][e.step] ?? 1, x: e.x, z: e.z });
          if (e.kind === 'lumen_loom') out.push({ id: 'fire_down', gain: 1, rate: 1.15, rateTo: 0.8, x: e.x, z: e.z }); // falling pitch: the fire rushes down
          break;
        }
        case 'dodge': out.push({ id: 'swing', gain: 0.55, rate: 1.32 }); break;
        case 'attack-pulse':
          if (e.kind === 'spin_slash') out.push({ id: 'spin', gain: 1, rate: e.pulseIndex ? 1.12 : 1, x: e.x, z: e.z });
          else if (e.kind === 'resonant_knot') out.push({ id: 'slam', gain: 1, x: e.x, z: e.z });
          else if (e.kind === 'lumen_loom') {
            if (e.pulseIndex >= 2) out.push({ id: 'ult_final', gain: 1, x: e.x, z: e.z }, { id: 'fire_tail', gain: 1, delay: 0.3, x: e.x, z: e.z });
            else out.push({ id: 'ult_hit', gain: e.pulseIndex ? 0.85 : 0.7, rate: e.pulseIndex ? 0.95 : 1.08, x: e.x, z: e.z });
          }
          break;
        case 'field-spawn': if (this.act.get(e.actionId)?.kind === 'chime_storm' || !this.act.has(e.actionId)) out.push({ id: 'storm', gain: 1, x: e.x, z: e.z }); break;
        case 'needle-spawn': out.push(e.bolt ? { id: 'bolt', gain: 1, rate: [1.05, 1, 0.9][e.step ?? 0] ?? 1, x: e.x, z: e.z } : { id: 'bolt', gain: 0.6, rate: 1.3, x: e.x, z: e.z }); break;
        case 'hit': {
          if (!e.byPlayer) { if (tick - this.lastHurt >= 3) { this.lastHurt = tick; out.push({ id: 'hurt', gain: 1 }); } break; }
          if (e.amount <= 0) break;
          if (e.sourceActionId === undefined) { // the older rulesets: no source, one sound per tick
            if (tick - this.lastLegacyHit >= 1) { this.lastLegacyHit = tick; out.push({ id: e.crit ? 'hit_heavy' : 'hit', gain: 1, x: e.x, z: e.z }); }
            break;
          }
          const key = `${e.sourceActionId}:${e.pulseIndex ?? 0}`; if (this.heard.has(key)) break; // one sound per blow however many it hits
          this.heard.add(key); if (this.heard.size > 48) this.heard.delete(this.heard.values().next().value!);
          const a = this.act.get(e.sourceActionId), kind = a?.kind ?? 'attack';
          if (SKILL.has(kind)) {
            if (kind === 'resonant_knot' || kind === 'lumen_loom') break; // their own impact sound covers the blow
            if (tick - this.lastSkillHit < 3) break; // skill pulses: at most one hit sound per 0.1 s
            this.lastSkillHit = tick; out.push({ id: 'hit', gain: kind === 'chime_storm' ? 0.45 : 0.6, rate: 1.12, x: e.x, z: e.z });
          } else {
            const heavy = e.crit || (a?.step ?? 0) >= 2;
            out.push({ id: heavy ? 'hit_heavy' : 'hit', gain: 1, rate: mage ? 1.15 : 1, x: e.x, z: e.z });
          }
          if (e.counterApplied) out.push({ id: 'counter', gain: 1, x: e.x, z: e.z });
          break;
        }
        // the older rulesets (`combat-2`, roam-1): their own swing / skill events
        case 'swing': out.push({ id: 'swing', gain: 0.9, rate: [1, 1.08, 0.9][e.step] ?? 1 }); break;
        case 'skill-hit': out.push(e.slot === 1 ? { id: 'spin', gain: 1, x: e.x, z: e.z } : e.slot === 2 ? { id: 'slam', gain: 1, x: e.x, z: e.z } : { id: 'storm', gain: 1, x: e.x, z: e.z }); break;
        case 'respawn': this.heard.clear(); break;
      }
    }
    return out;
  }
}

/** ?sfx=synth (or v1) = the synthesized sounds even where the files are there */
export const realWanted = (search: string) => { const v = new URLSearchParams(search).get('sfx'); return v !== 'synth' && v !== 'v1'; };
/** sources the real sounds may keep alive together (they share the lane's list, so rocks / sprinkles yield to them) */
export const REAL_CAP = 24;

interface Manifest { version: string; pack?: string; sounds: Record<string, { file: string }> }
/** the decoded sounds and the player. state: idle -> fetching -> fetched -> ready (or 'none': no files in this build / ?sfx=synth) */
export class RealSfx {
  state: 'idle' | 'fetching' | 'fetched' | 'decoding' | 'ready' | 'none' = 'idle';
  version = ''; pack = '';
  readonly stats = { played: 0, dropped: 0, live: 0, bytes: 0 };
  private raw = new Map<RealId, ArrayBuffer>(); private bufs = new Map<RealId, { b: AudioBuffer; lead: number }>();
  /** fetch the manifest and every file (no decode yet). base = where the build put them */
  async fetchAll(base = './sfx/', fetcher: typeof fetch = fetch): Promise<boolean> {
    if (this.state !== 'idle') return this.state !== 'none';
    this.state = 'fetching';
    try {
      const r = await fetcher(base + 'manifest.json', { cache: 'no-store' }); if (!r.ok) throw new Error('no manifest');
      const m = (await r.json()) as Manifest; this.version = m.version; this.pack = m.pack ?? '';
      await Promise.all(REAL_IDS.map(async (id) => {
        const f = m.sounds[id]?.file; if (!f) return;
        const a = await (await fetcher(base + f)).arrayBuffer(); this.raw.set(id, a); this.stats.bytes += a.byteLength;
      }));
      this.state = this.raw.size ? 'fetched' : 'none';
    } catch { this.state = 'none'; }
    return this.state === 'fetched';
  }
  /** decode on the context (after the first tap). lead = encoder delay before the sound starts, skipped when playing */
  async decode(ctx: BaseAudioContext): Promise<boolean> {
    if (this.state !== 'fetched') return this.state === 'ready';
    this.state = 'decoding';
    await Promise.all([...this.raw].map(async ([id, a]) => {
      try {
        const b = await ctx.decodeAudioData(a.slice(0)), d = b.getChannelData(0);
        let lead = 0; const cap = Math.min(d.length, Math.floor(b.sampleRate * 0.05)); while (lead < cap && Math.abs(d[lead]) < 1e-3) lead++;
        this.bufs.set(id, { b, lead: lead / b.sampleRate });
      } catch { /* a file this browser cannot decode: that cue stays silent */ }
    }));
    this.raw.clear();
    this.state = this.bufs.size ? 'ready' : 'none';
    return this.state === 'ready';
  }
  has(id: RealId) { return this.bufs.has(id); }
  /** play one cue at context time t (+ its delay) into the lane bus's real input; gain x the sound's level x distance; pan -1..1 */
  play(bus: LaneBus, cue: Cue, t: number, pan = 0, dist = 1): boolean {
    const s = this.bufs.get(cue.id); if (!s) return false;
    const ctx = bus.ctx, at = Math.max(t + (cue.delay ?? 0), ctx.currentTime), rate = cue.rate ?? 1, len = (s.b.duration - s.lead) / Math.min(rate, cue.rateTo ?? rate);
    if (!admit(bus.active, ctx.currentTime, at, at + len + 0.02, 1, REAL_CAP)) { this.stats.dropped++; return false; }
    const src = ctx.createBufferSource(), g = ctx.createGain(), nodes: AudioNode[] = [src, g];
    src.buffer = s.b; src.playbackRate.setValueAtTime(rate, at);
    if (cue.rateTo) src.playbackRate.linearRampToValueAtTime(cue.rateTo, at + len);
    g.gain.value = cue.gain * REAL_LEVEL[cue.id] * dist; src.connect(g);
    let head: AudioNode = g;
    if (pan && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); head = p; nodes.push(p); }
    head.connect(bus.real);
    bus.stats.made += nodes.length; bus.stats.liveNodes += nodes.length; this.stats.live++;
    src.onended = () => { for (const n of nodes) n.disconnect(); bus.stats.liveNodes -= nodes.length; this.stats.live--; };
    src.start(at, s.lead); this.stats.played++;
    return true;
  }
}
