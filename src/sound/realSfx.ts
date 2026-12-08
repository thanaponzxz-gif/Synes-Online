// Real combat sounds (owner 2026-12-05: "การฟันทำไมเป็นเสียงโน้ต"; ADR-028 in docs/DECISIONS.md). Recorded sounds from license-checked
// packs (Ovani Sound Starter Pack Vol. 1; Kenney Impact / Interface Sounds, CC0) replace the synthesized combat notes: each class's
// swing / bow / bolt, a blow landing (several variants played in turn), the player being hit, the dodge, skills 1-3, the ult (fire
// rushing down + three impacts, the last the heaviest), and the UI tap.
// The files are not in this public repo: a build carries them only when it was made with SYNES_SFX_DIR (tools/dev/realSfx.ts); no
// files or ?sfx=synth = the old synthesized sounds, unchanged. Loading: fetched once the start button is ready (nothing before it),
// decoded at the first tap (when the AudioContext exists). Every sound goes through the lane bus's `real` input, so it is ducked
// (and its warn band cut) under every warning with the rock sounds: the warn stays the clearest cue.
// Warnings and the monsters' wind-up tones stay as they are; the perfect dodge and the eaten mark are pitchless noise (src/sound/noiseCue.ts,
// team A REVIEW-teamA-2026-12-08-owner-fixes §6, owner "Replace them too" 2026-12-08), as are the drink / gate / stun until their files decode.
// Pure part (cue mapping) first, Web Audio part (RealSfx) after.
import type { SimEvent } from '../../shared/sim/world.ts';
import { admit } from '../exp/sfxV2Plan.ts';
import type { LaneBus } from './laneEngine.ts';

export const REAL_IDS = ['swing', 'spin', 'hit', 'hit_heavy', 'hit_light', 'counter', 'glass', 'hurt', 'slam', 'storm', 'bolt', 'bow', 'arrow', 'fire_down', 'ult_hit', 'ult_final', 'fire_tail', 'ui_tap'] as const;
/** recorded sounds for synthesized notes (team A REVIEW-teamA-2026-12-08-owner-fixes §5 rows 1, 3-5): only sets from real-v05-cc0 carry
 *  them; a set without them keeps the noise in their place (src/sound/noiseCue.ts, noteSwap.ts; the rock glass is simply left out) */
export const NOTE_IDS = ['rock_glass', 'heal', 'gate', 'stun'] as const;
export type RealId = (typeof REAL_IDS)[number] | (typeof NOTE_IDS)[number];
/** one sound to play: gain (x the sound's level), playback rate (pitch), an optional rate glide to rateTo over the sound, a delay (s), where */
export interface Cue { id: RealId; gain: number; rate?: number; rateTo?: number; delay?: number; x?: number; z?: number }

/** each sound's level (team B's mix, tuned on the offline renders: docs/qa/sfx-real). storm 0.8 -> 0.566 (-3 dB, team A 2026-12-08
 *  REVIEW-teamA-2026-12-08-boss-warn-audio §2: the skill-3 storm masked the boss warnings in 2-5 kHz); hit / hit_heavy / hit_light
 *  0.9 / 1 / 0.8 -> 0.536 / 0.596 / 0.477 (x HIT_TRIM, -4.5 dB, §3: hits sat 1.1 dB over the warning cue) */
export const REAL_LEVEL: Readonly<Record<RealId, number>> = {
  swing: 0.55, spin: 0.75, hit: 0.536, hit_heavy: 0.596, hit_light: 0.477, counter: 0.45, glass: 0.6, hurt: 0.8, slam: 0.9, storm: 0.566, bolt: 0.6, bow: 0.6, arrow: 0.7,
  fire_down: 0.85, ult_hit: 0.9, ult_final: 1, fire_tail: 0.45, ui_tap: 0.5,
  rock_glass: 1, heal: 1, gate: 1, stun: 1, // team A's start levels are in the set (playDb -6 / -6 / -9 / -9 against the candidate files)
};
/** the kinds of action that are a skill (the ult is lumen_loom) */
const SKILL = new Set(['spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom']);
/** per class (the body's KayKit id; null = the placeholder, read as the knight): how its blade swings and what its blows sound like.
 *  hitRate <= 1 (owner 2026-12-07 "เสียงตอนตี ... ยังไม่ดี": a blow pitched up sounds thinner, so the rogue's 1.05 and the mage's 1.15 went to 1) */
export interface ClassVoice { swing: number | null; swingGain: number; hit: RealId; hitHeavy: RealId; hitRate: number; shot: RealId | null }
export const CLASS_VOICE: Readonly<Record<string, ClassVoice>> = {
  knight: { swing: 1, swingGain: 1, hit: 'hit', hitHeavy: 'hit_heavy', hitRate: 1, shot: null },
  barbarian: { swing: 0.85, swingGain: 1.1, hit: 'hit_heavy', hitHeavy: 'hit_heavy', hitRate: 0.92, shot: null }, // the axe: every blow heavy
  rogue: { swing: 1.22, swingGain: 0.8, hit: 'hit_light', hitHeavy: 'hit', hitRate: 1, shot: null }, // daggers: quick and light
  rogue_hooded: { swing: 1.22, swingGain: 0.8, hit: 'hit_light', hitHeavy: 'hit', hitRate: 1, shot: null },
  ranger: { swing: null, swingGain: 0, hit: 'arrow', hitHeavy: 'arrow', hitRate: 1, shot: 'bow' }, // shoots on every step (DES-035)
  mage: { swing: null, swingGain: 0, hit: 'hit', hitHeavy: 'hit_heavy', hitRate: 1, shot: 'bolt' },
};
export const voiceOf = (look: string | null) => CLASS_VOICE[look ?? 'knight'] ?? CLASS_VOICE.knight;

/** sim events -> cues. Keeps the little state a cue needs (which action a hit came from, one sound per pulse) */
export class CueMapper {
  private act = new Map<number, { kind: string; step: number }>();
  private heard = new Set<string>();
  private lastSkillHit = -99; private lastHurt = -99; private lastLegacyHit = -99; private lastStormPulse = -99;
  /** look = the body's KayKit id; tick = the sim tick these events belong to */
  map(events: readonly SimEvent[], look: string | null, tick: number): Cue[] {
    const out: Cue[] = [], v = voiceOf(look), who = look ?? 'knight';
    for (const e of events) {
      switch (e.t) {
        case 'action-start': {
          this.act.set(e.id, { kind: e.kind, step: e.kind === 'attack' ? e.step : 0 }); if (this.act.size > 24) this.act.delete(this.act.keys().next().value!);
          if (e.kind === 'attack' && v.swing !== null) out.push({ id: 'swing', gain: ([0.85, 0.9, 1][e.step] ?? 1) * v.swingGain, rate: ([1, 1.08, 0.9][e.step] ?? 1) * v.swing, x: e.x, z: e.z });
          if (e.kind === 'lumen_loom') out.push({ id: 'fire_down', gain: 1, rate: 1.15, rateTo: 0.8, x: e.x, z: e.z }); // falling pitch: the fire rushes down
          break;
        }
        case 'dodge': out.push({ id: 'swing', gain: 0.55, rate: 1.32 }); break;
        case 'attack-pulse':
          if (e.kind === 'spin_slash') out.push({ id: 'spin', gain: 1, rate: (e.pulseIndex ? 1.12 : 1) * (who === 'barbarian' ? 0.88 : who.startsWith('rogue') || who === 'ranger' ? 1.15 : 1), x: e.x, z: e.z });
          else if (e.kind === 'resonant_knot') out.push(...knotCues(who, e.x, e.z));
          else if (e.kind === 'chime_storm' && who === 'ranger' && tick - this.lastStormPulse >= 6) { this.lastStormPulse = tick; out.push({ id: 'arrow', gain: 0.5, rate: 1.1, x: e.x, z: e.z }); } // arrow rain lands
          else if (e.kind === 'lumen_loom') {
            if (e.pulseIndex >= 2) out.push({ id: 'ult_final', gain: 1, x: e.x, z: e.z }, { id: 'fire_tail', gain: 1, delay: 0.3, x: e.x, z: e.z });
            else out.push({ id: 'ult_hit', gain: e.pulseIndex ? 0.85 : 0.7, rate: e.pulseIndex ? 0.95 : 1.08, x: e.x, z: e.z });
          }
          break;
        case 'field-spawn':
          if (this.act.get(e.actionId)?.kind === 'chime_storm' || !this.act.has(e.actionId)) out.push(who === 'ranger' ? { id: 'bow', gain: 1, rate: 0.8, x: e.x, z: e.z } : { id: 'storm', gain: 1, x: e.x, z: e.z });
          break;
        case 'needle-spawn': {
          const shot = v.shot ?? 'bow', st = e.step ?? 0;
          out.push(e.bolt ? { id: shot, gain: 1, rate: [1.05, 1, 0.9][st] ?? 1, x: e.x, z: e.z } : { id: shot, gain: 0.6, rate: 1.3, x: e.x, z: e.z });
          break;
        }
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
            if (kind === 'lumen_loom' || (kind === 'resonant_knot' && KNOT_COVERS.has(who))) break; // their own impact sound covers the blow
            if (tick - this.lastSkillHit < 3) break; // skill pulses: at most one hit sound per 0.1 s
            this.lastSkillHit = tick; out.push({ id: v.hit, gain: kind === 'chime_storm' ? 0.45 : 0.6, rate: 1.12 * v.hitRate, x: e.x, z: e.z });
          } else {
            const heavy = e.crit || (a?.step ?? 0) >= 2;
            out.push({ id: heavy ? v.hitHeavy : v.hit, gain: 1, rate: v.hitRate, x: e.x, z: e.z });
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
/** classes whose skill 2 has a ground impact of its own (its hits add nothing) */
const KNOT_COVERS = new Set(['knight', 'barbarian', 'mage']);
/** skill 2 per class: knight / mage ground slam, barbarian crystal split, ranger scatter shot, rogue double cut, hooded rogue point-blank shot */
export function knotCues(who: string, x: number, z: number): Cue[] {
  switch (who) {
    case 'barbarian': return [{ id: 'slam', gain: 1, rate: 0.92, x, z }, { id: 'glass', gain: 1, delay: 0.03, x, z }];
    case 'ranger': return [{ id: 'bow', gain: 1, rate: 0.9, x, z }, { id: 'bow', gain: 0.7, rate: 1.05, delay: 0.07, x, z }];
    case 'rogue': return [{ id: 'swing', gain: 0.9, rate: 1.3, x, z }, { id: 'swing', gain: 0.9, rate: 1.4, delay: 0.09, x, z }];
    case 'rogue_hooded': return [{ id: 'bow', gain: 1, rate: 0.85, x, z }];
    default: return [{ id: 'slam', gain: 1, x, z }];
  }
}

/** a sound the build lacks may borrow a close one (owner 2026-12-07: /seyrin/ carries the CC0 sounds only, so the ranger's arrow hit
 *  (Ovani) lands with the light hit (Kenney)); every other missing sound stays silent here and keeps its synthesized one (Sfx.covers) */
export const REAL_FALLBACK: Readonly<Partial<Record<RealId, RealId>>> = { arrow: 'hit_light' };
/** the credits line for the packs a build carries (manifest `packs`). ci400 = 400 Sounds Pack (ci.itch.io, CC0): the public CC0 set's
 *  swing / skills / bow / ult sounds (real-v03-cc0, owner 2026-12-07) */
export function soundCredit(packs: readonly string[]): string {
  const has = (p: string) => packs.includes(p), out: string[] = [];
  const fx = [has('ovani') && 'Sound FX by Ovani Sound', has('ci400') && '400 Sounds Pack', has('kenney') && 'Kenney'].filter((x): x is string => !!x);
  if (fx.length === 1 && has('kenney')) out.push('เสียงโดนและเสียงคลิก: Kenney (CC0) ตัดต่อแล้ว');
  else if (fx.length) out.push(`เสียงต่อสู้: ${fx.join(' และ ')}${has('kenney') || has('ci400') ? ' (CC0)' : ''} ตัดต่อแล้ว`);
  if (has('hydrogene')) out.push('เพลงประกอบ (ทดลอง): HydroGene (CC0)');
  out.push('เสียงอื่นสังเคราะห์สดด้วย Web Audio');
  return out.join(' · ');
}

/** ?sfx=synth (or v1) = the synthesized sounds even where the files are there */
export const realWanted = (search: string) => { const v = new URLSearchParams(search).get('sfx'); return v !== 'synth' && v !== 'v1'; };
/** sources the real sounds may keep alive together (they share the lane's list, so rocks / sprinkles yield to them) */
export const REAL_CAP = 24;

export interface MusicEntry { file: string; loopS: number; xfadeS: number; pack?: string }
/** a sound's `gain` (optional, default 1): the set's own level for that file (tools/sfx real-sfx-spec-cc0.json `playDb`), so a set
 *  matches another set's loudness while REAL_LEVEL stays one mix */
interface Manifest { version: string; packs?: Record<string, string>; sounds: Record<string, { file?: string; files?: string[]; gain?: number }>; music?: Record<string, MusicEntry> }
/** the decoded sounds and the player. state: idle -> fetching -> fetched -> ready (or 'none': no files in this build / ?sfx=synth) */
export class RealSfx {
  state: 'idle' | 'fetching' | 'fetched' | 'decoding' | 'ready' | 'none' = 'idle';
  version = ''; base = './sfx/'; music: Record<string, MusicEntry> = {}; packs: string[] = [];
  readonly stats = { played: 0, dropped: 0, live: 0, bytes: 0, files: 0 };
  private gain = new Map<RealId, number>();
  private raw = new Map<RealId, ArrayBuffer[]>(); private bufs = new Map<RealId, { b: AudioBuffer; lead: number }[]>(); private turn = new Map<RealId, number>();
  /** fetch the manifest and every sound file (no decode yet; music is fetched later, only when it is switched on). base = where the build put them */
  async fetchAll(base = './sfx/', fetcher: typeof fetch = fetch): Promise<boolean> {
    if (this.state !== 'idle') return this.state !== 'none';
    this.state = 'fetching'; this.base = base;
    try {
      const r = await fetcher(base + 'manifest.json', { cache: 'no-store' }); if (!r.ok) throw new Error('no manifest');
      const m = (await r.json()) as Manifest; this.version = m.version; this.music = m.music ?? {}; this.packs = Object.keys(m.packs ?? {});
      await Promise.all([...REAL_IDS, ...NOTE_IDS].map(async (id) => {
        const s = m.sounds[id]; const files = s?.files ?? (s?.file ? [s.file] : []); if (!files.length) return;
        if (typeof s.gain === 'number' && s.gain > 0 && s.gain <= 4) this.gain.set(id, s.gain);
        const got = await Promise.all(files.map(async (f) => { const a = await (await fetcher(base + f)).arrayBuffer(); this.stats.bytes += a.byteLength; this.stats.files++; return a; }));
        this.raw.set(id, got);
      }));
      this.state = this.raw.size ? 'fetched' : 'none';
    } catch { this.state = 'none'; }
    return this.state === 'fetched';
  }
  /** decode on the context (after the first tap). lead = encoder delay before the sound starts, skipped when playing */
  async decode(ctx: BaseAudioContext): Promise<boolean> {
    if (this.state !== 'fetched') return this.state === 'ready';
    this.state = 'decoding';
    await Promise.all([...this.raw].map(async ([id, list]) => {
      const done: { b: AudioBuffer; lead: number }[] = [];
      for (const a of list) {
        try {
          const b = await ctx.decodeAudioData(a.slice(0)), d = b.getChannelData(0);
          let lead = 0; const cap = Math.min(d.length, Math.floor(b.sampleRate * 0.12)); while (lead < cap && Math.abs(d[lead]) < 1e-3) lead++; // the 50 ms pad + encoder delay
          done.push({ b, lead: lead / b.sampleRate });
        } catch { /* a file this browser cannot decode: that variant stays silent */ }
      }
      if (done.length) this.bufs.set(id, done);
    }));
    this.raw.clear();
    this.state = this.bufs.size ? 'ready' : 'none';
    return this.state === 'ready';
  }
  has(id: RealId) { return this.bufs.has(id); }
  /** the sounds this build carries (decoded) */
  ids(): ReadonlySet<string> { return new Set(this.bufs.keys()); }
  variants(id: RealId) { return this.bufs.get(id)?.length ?? 0; }
  /** play one cue at context time t (+ its delay) into the lane bus's real input; gain x the sound's level x distance; pan -1..1.
   *  A sound with several variants plays them in turn. */
  play(bus: LaneBus, cue: Cue, t: number, pan = 0, dist = 1): boolean {
    const fb = REAL_FALLBACK[cue.id], own = this.bufs.get(cue.id), list = own ?? (fb ? this.bufs.get(fb) : undefined); if (!list) return false;
    const setGain = this.gain.get(own ? cue.id : fb!) ?? 1;
    const n = this.turn.get(cue.id) ?? 0, s = list[n % list.length]; this.turn.set(cue.id, n + 1);
    const ctx = bus.ctx, at = Math.max(t + (cue.delay ?? 0), ctx.currentTime), rate = cue.rate ?? 1, len = (s.b.duration - s.lead) / Math.min(rate, cue.rateTo ?? rate);
    if (!admit(bus.active, ctx.currentTime, at, at + len + 0.02, 1, REAL_CAP)) { this.stats.dropped++; return false; }
    const src = ctx.createBufferSource(), g = ctx.createGain(), nodes: AudioNode[] = [src, g];
    src.buffer = s.b; src.playbackRate.setValueAtTime(rate, at);
    if (cue.rateTo) src.playbackRate.linearRampToValueAtTime(cue.rateTo, at + len);
    g.gain.value = cue.gain * REAL_LEVEL[cue.id] * dist * setGain; src.connect(g);
    let head: AudioNode = g;
    if (pan && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); head = p; nodes.push(p); }
    head.connect(bus.real);
    bus.stats.made += nodes.length; bus.stats.liveNodes += nodes.length; this.stats.live++;
    src.onended = () => { for (const nd of nodes) nd.disconnect(); bus.stats.liveNodes -= nodes.length; this.stats.live--; };
    src.start(at, s.lead); this.stats.played++;
    return true;
  }
}
