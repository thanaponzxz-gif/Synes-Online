// Owner 2026-12-03: HUD looks A (Prismatic, from his reference) and B (Bold Toon), picked in the pause menu, room for more; look A
// shows painted art per class from tools/art/skill-icons. The registry, the class-art files and the colour rule.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { HUD_SKINS, DEFAULT_HUD_SKIN, hudSkinOf, loadHudSkin, applyHudSkin } from '../src/ui/hudSkins.ts';
import { skillIconUrl } from '../src/ui/hudPrismatic.ts';
import { RECIPES } from '../tools/art/skill-icons/recipes.mjs';

const CLASSES = ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded'];
describe('HUD looks', () => {
  it('A and B with unique ids; B (Bold Toon) stays the default until the look-A design is in; unknown ids fall back to it', () => {
    expect(HUD_SKINS.map((s) => s.id)).toEqual(['A', 'B']);
    expect(new Set(HUD_SKINS.map((s) => s.id)).size).toBe(HUD_SKINS.length);
    expect(DEFAULT_HUD_SKIN).toBe('B');
    expect(hudSkinOf('B').cls).toBe('');
    expect(hudSkinOf('Z').id).toBe('B');
    expect(loadHudSkin(new URLSearchParams('skin=a')).id).toBe('A');
  });
  it('applying a look puts only its class on the body', () => {
    const on = new Set<string>(['hud3', 'skinP']);
    const body = { classList: { toggle: (c: string, f?: boolean) => { if (f) on.add(c); else on.delete(c); return !!f; } } };
    applyHudSkin(hudSkinOf('B'), body); expect([...on]).toEqual(['hud3']);
    applyHudSkin(hudSkinOf('A'), body); expect(on.has('skinP')).toBe(true);
  });
});

describe('look A class art', () => {
  it('every class has attack, skills 1-3 and ult art (+ shared dodge / potion), each a small webp disc on disk', () => {
    const keys = ['atk', 's1', 's2', 's3', 'ult', 'dodge', 'potion'];
    for (const cls of CLASSES) for (const k of keys) {
      const f = 'public' + skillIconUrl(cls, k, '/');
      expect(fs.existsSync(f), f).toBe(true);
      const b = fs.readFileSync(f);
      expect(b.subarray(8, 12).toString('ascii'), f).toBe('WEBP');
      expect(b.length, f).toBeLessThan(64 * 1024);
    }
    expect(skillIconUrl('nobody', 's1', '/')).toBe(skillIconUrl('knight', 's1', '/'));
  });
  it('the recipes cover exactly those files and never use the reserved warning colours', () => {
    const ids = RECIPES.map((r: { id: string }) => r.id).sort();
    expect(ids).toEqual([...CLASSES.flatMap((c) => ['atk', 's1', 's2', 's3', 'ult'].map((k) => `${c}_${k}`)), 'dodge', 'potion'].sort());
    expect(JSON.stringify(RECIPES)).not.toMatch(/FF7A1A|FF3355/i);
  });
});
