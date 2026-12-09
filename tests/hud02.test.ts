// HUD-02 portrait pilot (owner 2026-12-08): the Auto ring text comes from the sim's real Auto (never a fixed "1·2"), the rail state is
// remembered, and the CSS / SVG guard rails (portrait only, under body.hud02, never the reserved warning orange / red).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { autoRingText, hud02On, loadRail, saveRail, loadQuestFolded, saveQuestFolded } from '../src/ui/hud02.ts';

const css = fs.readFileSync(new URL('../src/ui/hud02.css', import.meta.url), 'utf8');
const SVGS = ['ui_hud02_portrait_frame_v01', 'ui_hud02_rail_frame_v01', 'ui_hud02_ring_frame_v01', 'ui_hud02_chevron_v01']
  .map((n) => [n, fs.readFileSync(new URL(`../public/assets/ui/hud02/${n}.svg`, import.meta.url), 'utf8')] as const);
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('HUD-02 Auto ring text', () => {
  const on = { enabled: true, allowed: true, paused: false };
  it('lists the slots Auto really uses, in order', () => {
    expect(autoRingText({ ...on, skills: [true, true, false] }).text).toBe('AUTO 1·2');
    expect(autoRingText({ ...on, skills: [true, true, true] }).text).toBe('AUTO 1·2·3'); // the ninja stages today (owner 2026-12-03: slots 1-3)
    expect(autoRingText({ ...on, skills: [false, true, true] }).text).toBe('AUTO 2·3');
    expect(autoRingText({ ...on, skills: [false, false, false] })).toMatchObject({ text: 'AUTO', state: 'on' });
  });
  it('never claims Auto is on when it is off or cannot run here', () => {
    expect(autoRingText({ ...on, enabled: false, skills: [true, true, false] })).toMatchObject({ text: 'AUTO ปิด', state: 'off' });
    expect(autoRingText({ ...on, allowed: false, skills: [true, true, false] })).toMatchObject({ text: 'AUTO ปิด', state: 'off' });
  });
  it('says when Auto rests (a warning, waiting for the revive tap)', () => {
    expect(autoRingText({ ...on, paused: true, skills: [true, true, false] })).toMatchObject({ text: 'AUTO พัก', state: 'pause' });
  });
});

describe('HUD-02 switch and remembered states', () => {
  it('is on only with ?hud=02 (?hud=2 stays the old bronze skin)', () => {
    expect(hud02On(new URLSearchParams('hud=02'))).toBe(true);
    expect(hud02On(new URLSearchParams('hud=2'))).toBe(false);
    expect(hud02On(new URLSearchParams(''))).toBe(false);
  });
  it('the rail starts shown and remembers hidden; the quest starts open', () => {
    const s = mem();
    expect(loadRail(s)).toBe('shown');
    saveRail('hidden', s); expect(loadRail(s)).toBe('hidden');
    saveRail('shown', s); expect(loadRail(s)).toBe('shown');
    expect(loadQuestFolded(s)).toBe(false);
    saveQuestFolded(true, s); expect(loadQuestFolded(s)).toBe(true);
    expect(loadRail(null)).toBe('shown');
  });
});

describe('HUD-02 CSS and art guard rails', () => {
  it('outside the portrait query it only hides its own extras (landscape and the default HUD untouched)', () => {
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const outside = body.slice(0, body.indexOf('@media (orientation: portrait)')).trim();
    // (the second line beats the pause menu's own `.overlay label` rule, so the two pause-menu Auto rows stay hidden in landscape)
    expect(outside).toMatch(/^\.h2-dring, \.h2-face, \.h2-rail, \.h2-ring, \.h2-quest-hit, \.h2-row-auto, \.h2-btn-autoset \{ display: none; \}\s*#paused \.h2-row-auto, #paused \.h2-btn-autoset \{ display: none; \}$/);
    const inside = body.slice(body.indexOf('@media (orientation: portrait)'));
    const selectors = [...inside.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith('@'));
    expect(selectors.length).toBeGreaterThan(40);
    for (const sel of selectors) for (const one of sel.split(/,(?![^(]*\))/)) expect(one.trim()).toMatch(/^body\.hud3\.skinP\.hud02($|[.\s#:])/);
  });
  it('never uses the reserved warning orange / red, in the CSS or the SVG pieces', () => {
    for (const text of [css, ...SVGS.map(([, s]) => s)]) expect(text.toLowerCase()).not.toMatch(/#ff7a1a|#ff3355|--tele-o|--tele-r/);
  });
  it('the SVG pieces are self-contained vectors (no script, no outside file, no embedded bitmap)', () => {
    for (const [name, s] of SVGS) {
      expect(s.startsWith('<svg'), name).toBe(true);
      expect(s, name).not.toMatch(/<script|xlink:href="http|href="http|<image|data:image/);
    }
  });
});
