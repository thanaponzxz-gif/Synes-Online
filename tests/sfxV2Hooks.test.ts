import { describe, it, expect, vi } from 'vitest';
import { SfxV2 } from '../src/exp/sfxV2.ts';
import { ultimatePlan, scaleVoices, gainFor, bossPlan, type BossHook } from '../src/exp/sfxV2Plan.ts';

// Pinned producer 6aec838; ticks relative to cast start=0, example position (0,0).
// fxV2Core.ts:193 queues crossed boundaries; fxV2.ts:238 dispatches each detail.
const fxFixtures = [
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:49
  { detail: { effect: 'attack1', phase: 'anticipation', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:49
  { detail: { effect: 'attack1', phase: 'release', tick: 3, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:49
  { detail: { effect: 'attack1', phase: 'peak', tick: 5, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:49
  { detail: { effect: 'attack1', phase: 'impact', tick: 5, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:49
  { detail: { effect: 'attack1', phase: 'dissipation', tick: 6, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:50
  { detail: { effect: 'attack2', phase: 'anticipation', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:50
  { detail: { effect: 'attack2', phase: 'release', tick: 3, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:50
  { detail: { effect: 'attack2', phase: 'peak', tick: 5, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:50
  { detail: { effect: 'attack2', phase: 'impact', tick: 5, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:50
  { detail: { effect: 'attack2', phase: 'dissipation', tick: 6, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:51
  { detail: { effect: 'attack3', phase: 'anticipation', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:51
  { detail: { effect: 'attack3', phase: 'buildup', tick: 3, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:51
  { detail: { effect: 'attack3', phase: 'release', tick: 6, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:51
  { detail: { effect: 'attack3', phase: 'peak', tick: 9, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:51
  { detail: { effect: 'attack3', phase: 'impact', tick: 9, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:51
  { detail: { effect: 'attack3', phase: 'sustain', tick: 10, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:288; src/exp/fxV2Concepts.ts:51
  { detail: { effect: 'attack3', phase: 'dissipation', tick: 13, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:229; src/exp/fxV2Concepts.ts:52
  { detail: { effect: 'dodge', phase: 'release', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:229; src/exp/fxV2Concepts.ts:52
  { detail: { effect: 'dodge', phase: 'sustain', tick: 2, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:229; src/exp/fxV2Concepts.ts:52
  { detail: { effect: 'dodge', phase: 'dissipation', tick: 6, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:237; src/exp/fxV2Concepts.ts:53
  { detail: { effect: 'perfect', phase: 'peak', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:237; src/exp/fxV2Concepts.ts:53
  { detail: { effect: 'perfect', phase: 'dissipation', tick: 4, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:301; src/exp/fxV2Concepts.ts:54
  { detail: { effect: 'skill1', phase: 'anticipation', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:301; src/exp/fxV2Concepts.ts:54
  { detail: { effect: 'skill1', phase: 'buildup', tick: 2, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:301; src/exp/fxV2Concepts.ts:54
  { detail: { effect: 'skill1', phase: 'release', tick: 5, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:301; src/exp/fxV2Concepts.ts:54
  { detail: { effect: 'skill1', phase: 'sustain', tick: 6, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:203; src/exp/fxV2Concepts.ts:55
  { detail: { effect: 'skill2', phase: 'anticipation', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:203; src/exp/fxV2Concepts.ts:55
  { detail: { effect: 'skill2', phase: 'buildup', tick: 4, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:203; src/exp/fxV2Concepts.ts:55
  { detail: { effect: 'skill2', phase: 'release', tick: 10, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:203; src/exp/fxV2Concepts.ts:55
  { detail: { effect: 'skill2', phase: 'peak', tick: 28, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:203; src/exp/fxV2Concepts.ts:55
  { detail: { effect: 'skill2', phase: 'sustain', tick: 29, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:203; src/exp/fxV2Concepts.ts:55
  { detail: { effect: 'skill2', phase: 'dissipation', tick: 96, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:259; src/exp/fxV2Concepts.ts:56
  { detail: { effect: 'skill3', phase: 'anticipation', tick: 0, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:259; src/exp/fxV2Concepts.ts:56
  { detail: { effect: 'skill3', phase: 'buildup', tick: 6, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:259; src/exp/fxV2Concepts.ts:56
  { detail: { effect: 'skill3', phase: 'release', tick: 14, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:259; src/exp/fxV2Concepts.ts:56
  { detail: { effect: 'skill3', phase: 'peak', tick: 14, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:259; src/exp/fxV2Concepts.ts:56
  { detail: { effect: 'skill3', phase: 'impact', tick: 14, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:259; src/exp/fxV2Concepts.ts:56
  { detail: { effect: 'skill3', phase: 'sustain', tick: 16, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:259; src/exp/fxV2Concepts.ts:56
  { detail: { effect: 'skill3', phase: 'dissipation', tick: 21, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:219; src/exp/fxV2Concepts.ts:57
  { detail: { effect: 'ult', phase: 'anticipation', tick: 0, x: 0, z: 0 }, tag: "ult-charge" },
  // 6aec838 src/exp/fxV2Core.ts:219; src/exp/fxV2Concepts.ts:57
  { detail: { effect: 'ult', phase: 'buildup', tick: 3, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:219; src/exp/fxV2Concepts.ts:57
  { detail: { effect: 'ult', phase: 'release', tick: 9, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:219; src/exp/fxV2Concepts.ts:57
  { detail: { effect: 'ult', phase: 'peak', tick: 21, x: 0, z: 0 }, tag: "ult-climax" },
  // 6aec838 src/exp/fxV2Core.ts:219; src/exp/fxV2Concepts.ts:57
  { detail: { effect: 'ult', phase: 'impact', tick: 21, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:219; src/exp/fxV2Concepts.ts:57
  { detail: { effect: 'ult', phase: 'sustain', tick: 23, x: 0, z: 0 }, tag: null },
  // 6aec838 src/exp/fxV2Core.ts:219; src/exp/fxV2Concepts.ts:57
  { detail: { effect: 'ult', phase: 'dissipation', tick: 30, x: 0, z: 0 }, tag: null },
] as const;
// Pinned producer 9747573; bossFxV2.ts:227 dispatches {hook,t}, without the callback's long flag.
const bossFixtures = [
  // 9747573 src/exp/bossFxV2.ts:156
  { detail: { hook: 'onIntroStart', t: 0 }, voiced: true },
  // 9747573 src/exp/bossFxV2.ts:190
  { detail: { hook: 'onIntroPeak', t: 0.3 }, voiced: true },
  // 9747573 src/exp/bossFxV2.ts:159
  { detail: { hook: 'onPhaseShift', t: 0 }, voiced: true },
  // 9747573 src/exp/bossFxV2.ts:160
  { detail: { hook: 'onStunStart', t: 0 }, voiced: false },
  // 9747573 src/exp/bossFxV2.ts:165
  { detail: { hook: 'onVictoryStart', t: 0 }, voiced: true },
  // 9747573 src/exp/bossFxV2.ts:191
  { detail: { hook: 'onVictoryPeak', t: 0.45 }, voiced: true },
] as const;
function setup() {
  const target = new EventTarget();
  const audio = new SfxV2({ ctx: null, master: null, muted: false }, target);
  // Spy only the WebAudio scheduling boundary; exercise real listeners and existing plans.
  const run = vi.spyOn(audio as unknown as { run(tag: string, voices: unknown[]): void }, 'run').mockImplementation(() => {});
  const emit = (name: string, detail: unknown) => target.dispatchEvent(new CustomEvent(name, { detail }));
  return { audio, run, emit };
}
describe('pinned VFX and boss hook contract', () => {
  it.each(fxFixtures)('VFX $detail.effect / $detail.phase => $tag', ({ detail, tag }) => {
    const { audio, run, emit } = setup();
    emit('synes-fx-phase', detail);
    expect(run).toHaveBeenCalledTimes(tag ? 1 : 0);
    expect(audio.stats.hookIgnored).toBe(tag ? 0 : 1);
    if (tag) expect(run).toHaveBeenCalledWith(tag, scaleVoices(ultimatePlan(tag === 'ult-charge' ? 'charge' : 'climax'), gainFor('ultimate', true)));
    audio.dispose();
  });
  it.each(bossFixtures)('boss $detail.hook => $voiced', ({ detail, voiced }) => {
    const { audio, run, emit } = setup();
    emit('synes-bossfx-hook', detail);
    expect(run).toHaveBeenCalledTimes(voiced ? 1 : 0);
    expect(audio.stats.hookIgnored).toBe(voiced ? 0 : 1);
    if (voiced) expect(run).toHaveBeenCalledWith('boss-' + detail.hook, bossPlan(detail.hook as BossHook));
    audio.dispose();
  });
  it('voices only charge and peak once across the complete ultimate timeline', () => {
    const { audio, run, emit } = setup();
    for (const { detail } of fxFixtures.filter(f => f.detail.effect === 'ult')) emit('synes-fx-phase', detail);
    expect(run.mock.calls.map(c => c[0])).toEqual(['ult-charge', 'ult-climax']);
    audio.dispose();
  });
  it('adds zero hook voices after sim voices attacks, skills and dodges', () => {
    const { audio, run, emit } = setup();
    for (let step = 0; step < 3; step++) { audio.swing(step); audio.hit(false); }
    for (let slot = 1; slot <= 3; slot++) { audio.skillStart(slot); audio.skillHit(slot); }
    audio.dodge(); audio.perfect();
    const simCalls = run.mock.calls.length;
    expect(simCalls).toBe(14);
    for (const { detail } of fxFixtures.filter(f => f.detail.effect !== 'ult')) emit('synes-fx-phase', detail);
    expect(run).toHaveBeenCalledTimes(simCalls);
    expect(audio.stats.hooks).toBe(0);
    audio.dispose();
  });
  it('safely ignores unknown names, unknown phases and malformed details', () => {
    const { audio, run, emit } = setup();
    for (const detail of [null, {}, { effect: 1, phase: 'peak' }, { effect: 'unknown', phase: 'peak' }, { effect: 'meteor', phase: 'anticipation' }, { effect: 'storm', phase: 'buildup' }, { effect: 'ult', phase: 'unknown' }]) expect(() => emit('synes-fx-phase', detail)).not.toThrow();
    for (const detail of [null, {}, { hook: 'unknown', t: 0 }, { hook: 1, t: 0 }]) expect(() => emit('synes-bossfx-hook', detail)).not.toThrow();
    expect(run).not.toHaveBeenCalled(); expect(audio.stats.hookIgnored).toBe(11);
    audio.dispose();
  });
});
