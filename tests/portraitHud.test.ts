// Portrait play (owner 2026-12-04 "ทำรองรับจอแนวตั้ง" + his portrait mockup): no rotate prompt any more, the boss bar's HP numbers,
// the portrait camera numbers and the CSS guard rails (portrait rules stay inside the portrait query, never the warning colours).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { groupNum, bossHpText } from '../src/ui/hudPortrait.ts';
import { PORTRAIT_CAM, LOOK } from '../src/render/look.ts';

const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* ---------- Portrait play'));

describe('portrait HUD', () => {
  it('formats the boss HP like the mockup (grouped thousands, whole numbers, never below 0)', () => {
    expect(groupNum(1248000)).toBe('1,248,000');
    expect(groupNum(999)).toBe('999');
    expect(groupNum(1199.2)).toBe('1,200');
    expect(groupNum(-3)).toBe('0');
    expect(bossHpText(1450.5, 2000)).toBe('1,451 / 2,000');
  });
  it('the rotate-your-phone prompt is gone: portrait is played as it is', () => {
    expect(html).not.toContain('id="rotate"');
    expect(html).not.toContain('btn-portrait');
  });
  it('every portrait rule sits inside the portrait query (landscape untouched) and never uses the reserved warning orange / red', () => {
    expect(block.length).toBeGreaterThan(1000);
    const outside = block.slice(0, block.indexOf('@media (orientation: portrait)'));
    expect(outside.replace(/\/\*[\s\S]*?\*\//g, '').trim()).toBe('.bicon, #boss-hp { display: none; }');
    expect(block.toLowerCase()).not.toMatch(/#ff7a1a|#ff3355|--tele-o|--tele-r/);
  });
  it('the portrait camera keeps the landscape pitch (same look direction, same controls)', () => {
    expect(PORTRAIT_CAM.pitch).toBe(LOOK.cam.pitch);
    expect(PORTRAIT_CAM.fov).toBeGreaterThan(48);
    expect(PORTRAIT_CAM.bossMax).toBeLessThanOrEqual(0.5);
  });
});
