// DES-041 bot table for the owner: how far Auto alone gets against the boss, next to the scripted test bot ("manual") and to Auto + a
// player who only dodges ("auto+dodge"). Pure sim, no browser; the runner and the three modes are in tests/autoBossRun.ts.
// Run: node tools/qa/auto-boss-bots.ts [--seeds 5] [--md docs/qa/auto-boss/bots.md]
import fs from 'node:fs';
import { NINJA, NINJA_DES041 } from '../../shared/data/tuning.ts';
import type { Ruleset } from '../../shared/sim/ruleset.ts';
import type { CombatClass } from '../../shared/sim/variant.ts';
import { runBoss, type BossMode, type BossRun } from '../../tests/autoBossRun.ts';

interface Row { label: string; runs: BossRun[] }
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isNaN(x) ? '–' : x.toFixed(d));
function rowLine(r: Row): string {
  const R = r.runs, n = R.length, wins = R.filter((x) => x.win1);
  return `| ${r.label} | ${wins.length}/${n} (${Math.round((100 * wins.length) / n)}%) | ${f(mean(wins.map((x) => x.fightS)))} | ${f(mean(R.map((x) => x.fightS)))} | ${f(mean(R.map((x) => x.taken)), 0)} | ${R.map((x) => (x.win1 ? 'W' : `L${x.bossLeftPct}%`)).join(' ')} | ${f(mean(R.map((x) => x.deaths)), 1)} |`;
}
const HEAD = '| who | won 1st try | fight s (1st-try wins) | 1st try length s (all) | HP lost in the fight | per seed (L = boss HP left at the defeat) | defeats in 5 min |\n|---|---|---|---|---|---|---|';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const SEEDS = Array.from({ length: Number(arg('--seeds') ?? 5) }, (_, i) => i + 1);
const out: string[] = [];
const table = (title: string, rows: Row[]) => { const t = [`### ${title}`, '', HEAD, ...rows.map(rowLine), '']; out.push(...t); console.log(t.join('\n')); };
const modes: BossMode[] = ['manual', 'auto', 'auto+dodge'];
for (const [rs, name] of [['ninja-roam-2', 'stage 1 (ninja-roam-2, Prismback)'], ['ninja-stage2-2', 'stage 2 (ninja-stage2-2, Hymar)'], ['ninja-windleaf-1', 'wind-leaf forest (ninja-windleaf-1, Prismback)']] as [Ruleset, string][]) {
  const rows: Row[] = [];
  for (const m of modes) {
    rows.push({ label: `${m} · HP ${NINJA.maxHp} (before)`, runs: SEEDS.map((s) => runBoss(rs, s, m, 'melee', NINJA.maxHp)) });
    rows.push({ label: `**${m} · HP ${NINJA_DES041.maxHp} (new)**`, runs: SEEDS.map((s) => runBoss(rs, s, m)) });
  }
  table(`${name}, Seyrin (melee), seeds ${SEEDS.join(',')}`, rows);
}
const CLS: CombatClass[] = ['melee', 'knight', 'mage', 'barbarian', 'ranger', 'rogue', 'rogue_hooded'];
for (const m of ['auto', 'auto+dodge'] as BossMode[]) table(`stage 1, ${m}, every class, HP ${NINJA_DES041.maxHp}, seeds ${SEEDS.join(',')}`, CLS.map((c) => ({ label: `${m} · ${c}`, runs: SEEDS.map((s) => runBoss('ninja-roam-2', s, m, c)) })));
const md = arg('--md');
if (md) fs.writeFileSync(md, out.join('\n'));
