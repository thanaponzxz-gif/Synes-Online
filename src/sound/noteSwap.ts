// The drink, the boss arena's gate and a stun as recorded sounds (team A REVIEW-teamA-2026-12-08-owner-fixes §5 rows 3-5; owner
// 2026-12-07 "เสียงในเกมยังมีเป็นโน้ตอยู่"). Sfx.heal / gate / stun (src/audio.ts) play pitchless noise (src/sound/noiseCue.ts) until the
// set's files are decoded; then, for each id the set carries, the lane plays the file through its `real` input, so it is ducked (and its
// warn band cut) under the boss warnings like every recorded sound (team A REVIEW-teamA-2026-12-08-boss-warn-audio governs that duck).
// A set without the id (an older set) keeps the noise. Same pattern as the UI tap in lane.ts realReady.
import type { LaneBus } from './laneEngine.ts';
import type { RealSfx } from './realSfx.ts';

export const NOTE_SWAP_IDS = ['heal', 'gate', 'stun'] as const;
export type NoteSwapId = (typeof NOTE_SWAP_IDS)[number];
export type NoteHost = { ctx: AudioContext | null; muted: boolean } & Partial<Record<NoteSwapId, () => void>>;

/** once the set is decoded: each of heal / gate / stun the set carries plays its file (falling back to the noise if the play is refused) */
export function swapNoteSounds(host: NoteHost, real: Pick<RealSfx, 'has' | 'play'>, bus: () => LaneBus | null): NoteSwapId[] {
  const done: NoteSwapId[] = [];
  for (const id of NOTE_SWAP_IDS) {
    const prev = host[id]?.bind(host); if (!prev || !real.has(id)) continue;
    host[id] = () => { const c = host.ctx, b = bus(); if (!c || !b || host.muted || !real.play(b, { id, gain: 1 }, c.currentTime)) prev(); };
    done.push(id);
  }
  return done;
}
