// HUD-02 portrait pilot (owner 2026-12-08): the Auto ring text comes from the sim's real Auto (never a fixed "1·2"), the rail state is
// remembered, and the CSS / SVG guard rails (portrait only, under body.hud02, never the reserved warning orange / red).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { autoRingText, hud02On, loadRail, saveRail, loadQuestFolded, saveQuestFolded, questProgress, hintDue, hintDone } from '../src/ui/hud02.ts';
import { warnOutline } from '../src/ui/hud02Warn.ts';
import type { Telegraph } from '../shared/sim/world.ts';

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

describe('HUD-02 team A fixes (2026-12-09)', () => {
  it('the folded quest keeps its progress, and nothing when the quest has none', () => {
    expect(questProgress('ล้มมอน 2/30 (อีก 28)')).toBe('2/30');
    expect(questProgress('ล้มมอน 12 / 30')).toBe('12/30');
    expect(questProgress('หลบพุ่งให้ชนเสา แล้วสวน')).toBe('');
  });
  it('each first-use hint is due once per device', () => {
    const s = mem();
    expect(hintDue('ring', s)).toBe(true); expect(hintDue('auto', s)).toBe(true);
    hintDone('ring', s);
    expect(hintDue('ring', s)).toBe(false); expect(hintDue('auto', s)).toBe(true);
    expect(hintDue('auto', null)).toBe(true);
  });
  const tele = (o: Partial<Telegraph>): Telegraph => ({ id: 1, owner: 2, atk: {} as Telegraph['atk'], enemyTh: '', shape: 'circle', x: 10, z: -4, dx: 0, dz: 1,
    r: 3, w: 2, cos: 0.5, t: 1, total: 1, area: false, ...o });
  const pts = (ls: number[][]) => ls.flatMap((l) => l.map((v, i) => (i % 2 ? null : [v, l[i + 1]])).filter(Boolean) as number[][]);
  it('a warning outline follows its shape on the ground (the same shapes the 3D warning draws)', () => {
    for (const [x, z] of pts(warnOutline(tele({ shape: 'circle' })))) expect(Math.hypot(x - 10, z + 4)).toBeCloseTo(3, 6);
    const line = warnOutline(tele({ shape: 'line', dx: 1, dz: 0, r: 6, w: 2 }));
    expect(line).toHaveLength(1);
    const xs = pts(line).map((p) => p[0]), zs = pts(line).map((p) => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(10); expect(Math.max(...xs)).toBeCloseTo(16); // ahead of its origin, length r
    expect(Math.min(...zs)).toBeCloseTo(-5); expect(Math.max(...zs)).toBeCloseTo(-3); // width w
    const cone = warnOutline(tele({ shape: 'cone', cos: 0.5, ci: 0 })); // a 60 degree half angle sector, no inner disc
    expect(cone).toHaveLength(1);
    for (const [x, z] of pts(cone)) { const d = Math.hypot(x - 10, z + 4); if (d > 1e-6) expect((z + 4) / d).toBeGreaterThanOrEqual(0.5 - 1e-6); }
    expect(warnOutline(tele({ shape: 'cone' }))).toHaveLength(2); // + its all-round disc (CONE_INNER_R)
    const ring = warnOutline(tele({ shape: 'ring', r: 5, ri: 2, gap: { dx: 1, dz: 0, cos: 0.9 } }));
    for (const [x, z] of pts(ring)) { const d = Math.hypot(x - 10, z + 4); expect((x - 10) / d).toBeLessThanOrEqual(0.9 + 1e-6); } // the safe gap stays open
    expect(warnOutline(tele({ shape: 'arena', r: 9, safe: [{ x: 1, z: 1, r: 2 }, { x: -1, z: 0, r: 2 }] }))).toHaveLength(3);
  });
});

describe('HUD-02 CSS and art guard rails', () => {
  it('outside the portrait query it only hides its own extras (landscape and the default HUD untouched)', () => {
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const outside = body.slice(0, body.indexOf('@media (orientation: portrait)')).trim();
    // (the second line beats the pause menu's own `.overlay label` rule, so the two pause-menu Auto rows stay hidden in landscape)
    expect(outside).toMatch(/^\.h2-dring, \.h2-face, \.h2-rail, \.h2-ring, \.h2-quest-hit, \.h2-row-auto, \.h2-btn-autoset, \.h2-warn, \.h2-hint \{ display: none; \}\s*#paused \.h2-row-auto, #paused \.h2-btn-autoset \{ display: none; \}$/);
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
