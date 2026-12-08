// Sounds of the player's skills in `ninja-roam-1` (DES-007 §3.4): made in the client from the brief's numbers, no files.
// One sim event = one sound, played once when the event is observed (never from an animation). A sound changes nothing in the sim.
// The brief gives a length per tone and "attack 5 ms / release 30 ms"; here the length is the whole tone, both ramps inside it
// (so the 20 ms gap of the eaten mark is real silence). Team A can correct this reading (DES-009 §10.15).
import type { SimEvent } from '../../shared/sim/world.ts';
import { HIT_TRIM } from '../exp/sfxV2Plan.ts';

export const TONE = { type: 'triangle', gain: 0.12, attackMs: 5, releaseMs: 30 } as const;
/** gain: x TONE.gain (default 1); the hit / counter tones carry HIT_TRIM */
export interface Tone { hz: number; ms: number; delayMs: number; gain?: number }
const LOOM_HZ = [587.33, 783.99, 1174.66];

/** DES-032 stage 1: a hit that took HP sounds 660 / 740 / 880 Hz by combo step (skills 880); a counter hit sounds 880 + 1320 Hz instead */
const boltIds = new Set<number>(); // a bolt's landing is heard as the hit tone, not the needle tone
const HIT_HZ = [660, 740, 880], stepOfAction = new Map<number, number>(), heard = new Set<string>();
/** the tones the real combat sounds replace when a build carries them (src/sound/realSfx.ts, owner 2026-12-05); the monster wind-up,
 *  the mark chime and the perfect-dodge chime stay */
export const REAL_REPLACES: ReadonlySet<string> = new Set(['hit', 'needle', 'spin', 'loom']);
/** the tone groups a build's real sounds replace (unset = all of them): a group whose real sounds are missing keeps its tones */
export function realReplaces(ids?: ReadonlySet<string>): ReadonlySet<string> {
  if (!ids) return REAL_REPLACES;
  const need: Record<string, string[]> = { hit: ['hit'], needle: ['bolt', 'bow'], spin: ['spin'], loom: ['ult_hit', 'ult_final'] };
  return new Set(Object.keys(need).filter((g) => need[g].every((id) => ids.has(id))));
}
export function ninjaTones(events: readonly SimEvent[], skip?: ReadonlySet<string>): Tone[] {
  const all: Tone[] = [], out = { push: (...t: Tone[]) => { if (!skip?.has(cat)) all.push(...t); } }; let cat = '';
  for (const e of events) {
    cat = e.t === 'hit' ? 'hit' : e.t === 'needle-spawn' || e.t === 'needle-hit' ? 'needle' : e.t === 'attack-pulse' ? (e.kind === 'spin_slash' ? 'spin' : 'loom') : e.t;
    if (e.t === 'mob-tell') out.push({ hz: 330, ms: 100, delayMs: 0 }, { hz: 660, ms: 66, delayMs: Math.max(0, e.hit - 6) * 1000 / 30 }); // DES-034 par.B: the ring-less tell is heard too
    if (e.t === 'action-start') { stepOfAction.set(e.id, e.kind === 'attack' ? e.step : 2); if (stepOfAction.size > 16) stepOfAction.delete(stepOfAction.keys().next().value!); }
    if (e.t === 'hit' && e.byPlayer && e.amount > 0 && e.sourceActionId !== undefined) {
      const key = `${e.sourceActionId}:${e.pulseIndex ?? 0}`, st = stepOfAction.get(e.sourceActionId) ?? 0; // one sound per pulse however many targets
      if (!heard.has(key)) { heard.add(key); if (heard.size > 32) heard.delete(heard.values().next().value!);
        if (e.counterApplied) out.push({ hz: 880, ms: 130, delayMs: 0, gain: HIT_TRIM }, { hz: 1320, ms: 130, delayMs: 0, gain: HIT_TRIM }); else out.push({ hz: HIT_HZ[st], ms: st < 2 ? 66 : 100, delayMs: 0, gain: HIT_TRIM }); }
    }
    if (e.t === 'needle-spawn' && e.bolt) { boltIds.add(e.id); if (boltIds.size > 32) boltIds.delete(boltIds.values().next().value!); }
    if (e.t === 'needle-spawn') out.push(e.bolt ? { hz: 660, ms: 30, delayMs: 0 } : { hz: 880, ms: 60, delayMs: 0 }, ...(e.bolt ? [{ hz: 440, ms: 30, delayMs: 30 }] : [])); // DES-031 bolt: 660 -> 440 Hz
    else if (e.t === 'needle-hit' && !boltIds.delete(e.id)) out.push({ hz: 880, ms: 40, delayMs: 0 }, { hz: 440, ms: 40, delayMs: 40 });
    else if (e.t === 'attack-pulse' && e.kind === 'spin_slash') out.push({ hz: e.pulseIndex ? 987.77 : 783.99, ms: 70, delayMs: 0 });
    else if (e.t === 'mark-consume') out.push({ hz: 660, ms: 40, delayMs: 0 }, { hz: 880, ms: 40, delayMs: 60 });
    else if (e.t === 'perfect') out.push({ hz: 1174.66, ms: 100, delayMs: 0 });
    else if (e.t === 'attack-pulse' && e.kind === 'lumen_loom' && LOOM_HZ[e.pulseIndex]) out.push({ hz: LOOM_HZ[e.pulseIndex], ms: 80, delayMs: 0 });
  }
  return all;
}

/** plays the tones through the game's SFX bus (the master gain of audio.ts), so mute and pause act on them too */
export function playTones(bus: { ctx: AudioContext | null; master: GainNode | null; muted: boolean }, tones: readonly Tone[]) {
  const c = bus.ctx, m = bus.master;
  if (!c || !m || bus.muted) return;
  for (const n of tones) {
    const t0 = c.currentTime + n.delayMs / 1000, len = n.ms / 1000, up = Math.min(TONE.attackMs / 1000, len / 2), down = Math.min(TONE.releaseMs / 1000, len - up);
    const o = c.createOscillator(), g = c.createGain(), v = TONE.gain * (n.gain ?? 1);
    o.type = TONE.type; o.frequency.setValueAtTime(n.hz, t0);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + up);
    g.gain.setValueAtTime(v, t0 + len - down); g.gain.linearRampToValueAtTime(0, t0 + len);
    o.connect(g); g.connect(m); o.start(t0); o.stop(t0 + len + 0.01);
  }
}
