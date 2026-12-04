// DES-039 QA: the game server with a vault in memory that already holds a stocked bag for one fixed test token, so the bag, the
// sell-all button, the level chip and the shop can be looked at without playing runs first. This PC only (127.0.0.1); gone when stopped.
//   node tools/qa/economy-demo-server.ts [port=8120] [static dir=dist] [preset=stocked|empty|full|off]
// In the browser: localStorage['synes.token'] = 'qa_economy_demo_token_01' before the page loads (tools/qa/economy-shots.mjs does it).
import { LootService, MemoryJournal, type Rec } from '../../server/loot/service.ts';
import { NINJA_HUNT_RULESET, tuningHash } from '../../shared/sim/ruleset.ts';
import crypto from 'node:crypto';
import path from 'node:path';

export const DEMO_TOKEN = 'qa_economy_demo_token_01';
const [port = '8120', dir = 'dist', preset = 'stocked'] = process.argv.slice(2);
process.env.SYNES_STATIC ||= path.resolve(dir);
const { makeServer } = await import('../../server/index.ts'); // after SYNES_STATIC is set: the server reads it when it loads

const j = new MemoryJournal();
const pid = 'p' + crypto.createHmac('sha256', j.secret()).update('pid|' + DEMO_TOKEN).digest('hex').slice(0, 32);
const variant = { dodgeCdTicks: 17, start: 'normal', combatClass: 'knight' } as never;
const run = (id: string, gold: number, exp: number, items: unknown[]): Rec[] => [
  { t: 'open', pid, runId: id, seed: 1, variant, ruleset: NINJA_HUNT_RULESET, tuning: tuningHash(NINJA_HUNT_RULESET), classId: 'knight', loadout: { weapon: null }, starter: id === 'demo-1', at: 0 },
  { t: 'close', pid, runId: id, at: 0, verified: true, reward: { rank: 'B', gold, exp }, items: items as never },
];
if (preset === 'stocked') j.recs = [
  ...run('demo-1', 164, 360, [{ k: 'mat', id: 'dewlight_shard', n: 34 }, { k: 'mat', id: 'prism_horn_fragment', n: 3 }, { k: 'junk', id: 'faint_spore', n: 13 }, { k: 'junk', id: 'dull_thorn', n: 4 }, { k: 'junk', id: 'chipped_bell', n: 1 },
    { k: 'wpn', classId: 'knight', rarity: 'common' }, { k: 'wpn', classId: 'knight', rarity: 'uncommon' }, { k: 'wpn', classId: 'knight', rarity: 'rare' }]),
  ...run('demo-2', 200, 450, [{ k: 'mat', id: 'dewlight_shard', n: 31 }, { k: 'junk', id: 'faint_spore', n: 11 }, { k: 'junk', id: 'dull_thorn', n: 3 }]),
];
if (preset === 'full') j.recs = run('demo-1', 50, 0, [{ k: 'junk', id: 'faint_spore', n: 40 }, ...Array.from({ length: 24 }, () => ({ k: 'wpn', classId: 'knight', rarity: 'common' }))]);

const loot = preset === 'off' ? null : new LootService(j); // off = no vault at all (the normal server, e.g. for tools/qa/lifecycle.mjs)
makeServer({ loot }).listen(+port, '127.0.0.1', () => console.log(`economy demo server on 127.0.0.1:${port} (static ${process.env.SYNES_STATIC}, preset ${preset}) pid ${process.pid}`));
