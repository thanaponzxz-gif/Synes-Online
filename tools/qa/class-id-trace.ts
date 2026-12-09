// DES-049 trace for team A (review 2026-12-08 §2: "before tuning, send the real values in a trace"). Pure sim, no browser.
//   1. the conditions of the bot table on the tick the boss starts, for every class and seed (DES-049 §5)
//   2. per class over the same 100 seeds: ult count, the meter by source, the damage in the ✦ window, the class marks used
//   3. the knight's ตราปราการ, tick by tick: 0 / 1 / 2 marks give +0 / +8 / +16; time, a miss and a cancel lose them
//   4. the ranger's ตราเปลี่ยนมุม, tick by tick: +4 only from a new spot >= 1.5 m away and >= 30 ticks after the last bonus;
//      a basic arrow that hits another enemy clears the mark (ci2)
// Run: node tools/qa/class-id-trace.ts [--seeds 100] [--md docs/qa/class-id/trace.md]
import fs from 'node:fs';
import { createWorld } from '../../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../../shared/sim/world.ts';
import { BTN } from '../../shared/sim/input.ts';
import { NINJA, NINJA_CLASS_ID, TICK } from '../../shared/data/tuning.ts';
import { tuningHash, type Ruleset } from '../../shared/sim/ruleset.ts';
import { DEFAULT_VARIANT, type CombatClass } from '../../shared/sim/variant.ts';
import { dummy, enemyHit, step, until, of, type Rec } from '../../tests/ninjaLab.ts';
import { fight, POLICY, type Run } from './class-id-bots.ts';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const N = Number(arg('--seeds') ?? 100), SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const CI = 'ninja-roam-3-ci2' as Ruleset, BASE = 'ninja-roam-2' as Ruleset;
const out: string[] = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (x: number, d = 1) => (Number.isNaN(x) ? '–' : x.toFixed(d));
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const pct = (a: number[], q: number) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))]; };
const uniq = (a: (number | string)[]) => [...new Set(a)].sort((x, y) => (x < y ? -1 : 1)).join(', ');

say(`# DES-049 trace: bot conditions, meter, ✦ damage and the class marks (${N} seeds, policy "${POLICY}")`);
say();
say(`Rulesets: \`${CI}\` (tuning hash \`${tuningHash(CI)}\`) and \`${BASE}\` (\`${tuningHash(BASE)}\`). Made by \`node tools/qa/class-id-trace.ts --seeds ${N}\`. Pure sim on a PC. Android / iPhone: ยังไม่ได้ทดสอบ. No number here was tuned: damage and cooldowns are DES-049's (team A: "do not change damage / CD yet").`);
say();

// ---------------------------------------------------------------- 1 + 2
interface Tally { ults: number; meterBy: Record<string, number>; meterReal: number; bossDmg: number; starDmg: number; restDmg: number; wardGain: number; wardSpend: number; wardBonus: number; wardLost: number; trailSet: number; trailBonus: number; trailMoved: number; trailTime: number; counterHits: number }
function traced(rs: Ruleset, cls: CombatClass, seed: number): { run: Run; t: Tally } {
  const t: Tally = { ults: 0, meterBy: {}, meterReal: 0, bossDmg: 0, starDmg: 0, restDmg: 0, wardGain: 0, wardSpend: 0, wardBonus: 0, wardLost: 0, trailSet: 0, trailBonus: 0, trailMoved: 0, trailTime: 0, counterHits: 0 };
  const acts = new Map<number, { kind: string; step: number }>(), seen = new Set<string>();
  let lastMeter = -1;
  const M = NINJA.meter;
  const see = (e: SimEvent, w: NinjaWorld) => {
    if (lastMeter < 0) lastMeter = 0; // the fight starts with an empty meter (checked in table 1)
    if (w.ns.meter > lastMeter) t.meterReal += w.ns.meter - lastMeter;
    lastMeter = w.ns.meter;
    if (e.t === 'action-start') { acts.set(e.id, { kind: e.kind, step: e.step }); if (e.kind === 'lumen_loom') t.ults++; }
    else if (e.t === 'hit' && e.byPlayer) {
      const kind = e.sourceActionKind ?? '?', a = acts.get(e.sourceActionId ?? -1);
      const key = `${w.tick}|${e.sourceActionId}|${e.pulseIndex}`;
      if (e.amount > 0 && !seen.has(key)) { // the sim's rule: one gain per (action, pulse) that took HP off an enemy
        seen.add(key);
        const src = kind === 'attack' ? 'basic' : kind === 'spin_slash' || kind === 'echo_needle' ? 'slot 1' : kind === 'resonant_knot' ? 'slot 2' : kind === 'chime_storm' ? 'slot 3' : 'ult';
        const g = kind === 'attack' ? M.attack[a?.step ?? 0] ?? 0 : kind === 'spin_slash' ? M.spin : kind === 'resonant_knot' ? M.knot : kind === 'chime_storm' ? M.storm : kind === 'echo_needle' && w.ciKit ? M.spin : 0;
        t.meterBy[src] = (t.meterBy[src] ?? 0) + g;
      }
      if (e.target === w.boss.id) { t.bossDmg += e.amount; if (e.targetStunnedAtHit) t.starDmg += e.amount; else if (w.boss.state === 'recover') t.restDmg += e.amount; }
      if (e.counterApplied) t.counterHits++;
    } else if (e.t === 'class-ward') {
      if (e.reason === 'gain') t.wardGain++; else if (e.reason === 'spend') { t.wardSpend++; t.wardBonus += e.bonus ?? 0; } else t.wardLost++;
    } else if (e.t === 'class-trail') {
      if (e.reason === 'set') t.trailSet++; else if (e.reason === 'bonus') t.trailBonus++; else if (e.reason === 'moved') t.trailMoved++; else if (e.reason === 'time') t.trailTime++;
    }
  };
  return { run: fight(rs, cls, seed, 'manual', [true, true, true], see), t };
}

const ROWS: [CombatClass, Ruleset, string][] = [['knight', CI, 'DES-049'], ['ranger', CI, 'DES-049'], ['knight', BASE, 'today'], ['ranger', BASE, 'today'], ['barbarian', CI, 'today'], ['mage', CI, 'today'], ['rogue', CI, 'today'], ['rogue_hooded', CI, 'today']];
const data = ROWS.map(([cls, rs, kit]) => ({ cls, rs, kit, runs: SEEDS.map((s) => traced(rs, cls, s)) }));

say('## 1. The conditions on the tick the boss starts');
say();
say(`Every run: variant \`start: 'boss'\` (the checkpoint before the arena), no loadout (weapon +0 %: the same gear for every class), seeds 1-${N}, one policy ("${POLICY}": tests/bot.ts Bot(1) for dodging / walking out / drinking, the kit policy only picks which button). The clock runs from the \`boss-start\` event to the victory; cap ${180} s from the boss start. The values below are read from the sim on that tick; one value in a cell = the same in all ${N} runs.`);
say();
say('| class · ruleset | boss-start tick | player HP / max | meter | potions (heal 45 each) | weapon % | pillars alive | boss HP | player spot (x, z) | boss spot (x, z) | cap reached |');
say('|---|---|---|---|---|---|---|---|---|---|---|');
for (const d of data) {
  const at = d.runs.map((r) => r.run.at!);
  say(`| ${d.cls} · ${d.rs} | ${uniq(at.map((a) => a.tick))} | ${uniq(at.map((a) => `${a.hp} / ${a.maxHp}`))} | ${uniq(at.map((a) => a.meter))} | ${uniq(at.map((a) => a.potions))} | ${uniq(at.map((a) => a.weaponPct))} | ${uniq(at.map((a) => a.pillars))} | ${uniq(at.map((a) => a.bossHp))} | ${uniq(at.map((a) => `${a.px.toFixed(2)}, ${a.pz.toFixed(2)}`))} | ${uniq(at.map((a) => `${a.bx.toFixed(2)}, ${a.bz.toFixed(2)}`))} | ${d.runs.filter((r) => !r.run.win && r.run.fightS >= 179.9).length}/${N} |`);
}
say();
say(`Potion heal: ${NINJA.potion.heal} x ${NINJA.potion.charges}. Meter: max ${NINJA.meter.max}, the ult costs ${NINJA.loom.meterCost}. Meter gains in tuning.ts: basic ${NINJA.meter.attack.join(' / ')} per combo step, slot 1 ${NINJA.meter.spin}, slot 2 ${NINJA.meter.knot}, slot 3 ${NINJA.meter.storm} per pulse, perfect dodge ${NINJA.meter.perfect}, hit on a stunned target ${NINJA.meter.stunnedHit}, pillar ${NINJA.meter.pillar}; one gain per (action, pulse) that took HP off an enemy; the ult gives none.`);
say();

say('## 2. Per class over the same seeds (manual bot, wins and losses together; averages per run unless said)');
say();
say('| class · ruleset | kit | win | fight s median | ults per run | meter asked per run: basic / 1 / 2 / 3 (sum) | meter really gained per run (after the 100 cap) | boss damage in the ✦ window (stunned) % | boss damage while it rests (recover) % | hits with the perfect counter per run |');
say('|---|---|---|---|---|---|---|---|---|---|');
for (const d of data) {
  const T = d.runs.map((r) => r.t), W = d.runs.filter((r) => r.run.win);
  const by = (k: string) => mean(T.map((t) => t.meterBy[k] ?? 0));
  const boss = T.reduce((s, t) => s + t.bossDmg, 0) || 1;
  say(`| ${d.cls} · ${d.rs} | ${d.kit} | ${W.length}/${N} | ${f(pct(W.map((r) => r.run.fightS), 0.5))} | ${f(mean(T.map((t) => t.ults)), 2)} | ${f(by('basic'))} / ${f(by('slot 1'))} / ${f(by('slot 2'))} / ${f(by('slot 3'))} (${f(by('basic') + by('slot 1') + by('slot 2') + by('slot 3'))}) | ${f(mean(T.map((t) => t.meterReal)))} | ${f((100 * T.reduce((s, t) => s + t.starDmg, 0)) / boss)} | ${f((100 * T.reduce((s, t) => s + t.restDmg, 0)) / boss)} | ${f(mean(T.map((t) => t.counterHits)), 2)} |`);
}
say();
say('"Meter asked" is what the hits asked for by the sim\'s rule; "really gained" is what the meter rose by, so the difference is lost at the 100 cap while the bot waits to press the ult. Boss damage % is of the damage numbers dealt to the boss (the last hit may exceed the HP left).');
say();
say('| class · ruleset | ตราปราการ gained / spent presses / bonus damage asked / lost (time, fall) per run | ตราเปลี่ยนมุม set / +4 bonuses / cleared by another target / ran out per run |');
say('|---|---|---|');
for (const d of data.filter((x) => x.kit === 'DES-049')) {
  const T = d.runs.map((r) => r.t), m = (k: keyof Tally) => f(mean(T.map((t) => t[k] as number)), 2);
  say(`| ${d.cls} · ${d.rs} | ${m('wardGain')} / ${m('wardSpend')} / ${m('wardBonus')} / ${m('wardLost')} | ${m('trailSet')} / ${m('trailBonus')} / ${m('trailMoved')} / ${m('trailTime')} |`);
}
say();
say('The test bot never dodges perfectly (it dodges when 0.45 s are left), so the knight\'s marks are not used in the bot table: section 3 shows them tick by tick instead. The ranger\'s +4 does happen in the bot runs (the policy strafes).');
say();

// ---------------------------------------------------------------- 3 + 4: tick-by-tick in an empty arena
const K = NINJA_CLASS_ID.knight, R = NINJA_CLASS_ID.ranger, A = BTN.ATTACK, D = BTN.DODGE, S1 = BTN.SKILL, S2 = BTN.SKILL2;
function lab(cls: CombatClass, r: Ruleset = CI): NinjaWorld {
  const w = createWorld(1, { ...DEFAULT_VARIANT, combatClass: cls }, r) as NinjaWorld;
  for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
  w.tele = []; Object.assign(w.player, { x: -2, z: -76, fx: 0, fz: -1 }); w.events = [];
  return w;
}
const perfect = (w: NinjaWorld): Rec[] => { const t = w.tick; enemyHit(w, t + 1, 7); return [...step(w, D), ...until(w, t + NINJA.dodge.end)]; };
const line = (r: Rec): string | null => {
  const e = r.e;
  if (e.t === 'class-ward') return `tick ${r.tick}: class-ward ${e.reason} -> ${e.n} mark(s)${e.bonus !== undefined ? `, bonus +${e.bonus}` : ''}`;
  if (e.t === 'class-trail') return `tick ${r.tick}: class-trail ${e.reason} (enemy ${e.target})${e.x !== undefined ? ` from (${e.x.toFixed(2)}, ${e.z!.toFixed(2)})` : ''}`;
  if (e.t === 'perfect') return `tick ${r.tick}: perfect dodge`;
  if (e.t === 'action-start' && e.kind !== 'dodge') return `tick ${r.tick}: press accepted: ${e.kind}${e.kind === 'attack' ? ` (combo step ${e.step + 1})` : ''}`;
  if (e.t === 'action-cancel') return `tick ${r.tick}: action-cancel ${e.kind}`;
  if (e.t === 'hit' && e.byPlayer) return `tick ${r.tick}: hit on enemy ${e.target} for ${e.amount} (${e.sourceActionKind}${e.counterApplied ? ', perfect counter x1.5' : ''})`;
  if (e.t === 'needle-despawn' && e.reason !== 'hit') return `tick ${r.tick}: arrow gone (${e.reason})`;
  return null;
};
const show = (title: string, recs: Rec[], note = '') => { say(`**${title}**${note ? ' ' + note : ''}`); say(); say('```'); for (const r of recs) { const l = line(r); if (l) say(l); } say('```'); say(); };

say('## 3. Knight: ตราปราการ, tick by tick (ruleset `' + CI + '`, an empty arena, one resting puffcap 2 m ahead with 1000 HP)');
say();
say(`Numbers: max ${K.ward.max}, all gone ${K.ward.lifeTicks} ticks after the last one gained, slot 2 = ${K.seal.dmg} + ${K.ward.bonus} per mark, hit on tick ${K.seal.hit}, cooldown ${K.seal.cdTicks}. In each trace a basic hit first uses up the perfect dodge's x1.5 counter, so slot 2 shows the mark bonus alone.`);
say();
const s2: number[] = [];
for (const n of [0, 1, 2]) {
  const w = lab('knight'); dummy(w, 'puffcap', 0, -2);
  const recs: Rec[] = [];
  for (let i = 0; i < n; i++) { recs.push(...perfect(w)); recs.push(...until(w, w.tick + 20)); } // past the dodge cooldown
  if (n) recs.push(...step(w, A), ...until(w, w.tick + 24));
  const press = w.tick; recs.push(...step(w, S2), ...until(w, press + 24));
  const hit = of(recs, 'hit').filter((x) => x.e.byPlayer && x.e.sourceActionKind === 'resonant_knot')[0];
  s2.push(hit.e.amount);
  show(`${n} mark(s): slot 2 does ${hit.e.amount} (= ${K.seal.dmg} + ${n * K.ward.bonus})`, recs);
}
say(`Result: 0 / 1 / 2 marks -> ${s2.join(' / ')} = +${s2.map((v) => v - K.seal.dmg).join(' / +')}.`);
say();
{
  const w = lab('knight'); dummy(w, 'puffcap', 0, -2);
  const recs = [...perfect(w), ...step(w, A), ...until(w, 1 + K.ward.lifeTicks + 3)];
  const press = w.tick; recs.push(...step(w, S2), ...until(w, press + 24));
  show(`Time: one mark gained on tick 1 is gone on tick ${1 + K.ward.lifeTicks}; slot 2 pressed after that does ${K.seal.dmg}`, recs);
}
{
  const w = lab('knight');
  const recs = [...perfect(w), ...until(w, w.tick + 20), ...perfect(w), ...until(w, w.tick + 4)];
  for (const a of w.actors) if (a.kind !== 'player') a.x += 100; // nothing within reach of the cone (the lab's far-away hit owner too)
  const press = w.tick; recs.push(...step(w, S2), ...until(w, press + 24));
  show('Miss: two marks, slot 2 pressed with nothing in its cone: both marks are spent on the press, no hit', recs, `(marks after: ${w.ci.wards}; slot 2 ready again on tick ${w.ns.readyAt[1]} = press ${press} + ${K.seal.cdTicks})`);
}
{
  const w = lab('knight'); dummy(w, 'puffcap', 0, -2);
  const recs = [...perfect(w), ...until(w, 40)];
  const press = w.tick; recs.push(...step(w, S2), ...until(w, press + 5), ...step(w, D), ...until(w, press + 40));
  show(`Cancel: one mark, slot 2 pressed, a dodge on tick +5 (before the hit on +${K.seal.hit}): no hit, the mark and the cooldown are gone`, recs, `(marks after: ${w.ci.wards}; slot 2 ready again on tick ${w.ns.readyAt[1]} = press ${press} + ${K.seal.cdTicks})`);
}

say('## 4. Ranger: ตราเปลี่ยนมุม, tick by tick (ruleset `' + CI + '`, an empty arena, one resting puffcap 3 m ahead with 1000 HP)');
say();
say(`Numbers: slot 1 marks one enemy for ${R.trail.lifeTicks} ticks; a basic arrow on it gets +${R.trail.bonus} when it was released >= ${R.trail.minM} m from the reference spot and >= ${R.trail.gapTicks} ticks after the last bonus; the release spot then becomes the reference. Basic arrows do 6 / 7 / 12 by combo step.`);
say();
const shot = (w: NinjaWorld, wait = 30) => { const t = w.tick; return [...step(w, A), ...until(w, t + wait)]; };
const mv = (w: NinjaWorld, dx: number): Rec[] => { w.player.x += dx; return []; };
{
  const w = lab('ranger'); dummy(w, 'puffcap', 0, -3);
  const recs = [...step(w, S1), ...until(w, 12), ...shot(w), ...shot(w), ...shot(w)];
  show('Standing still: slot 1, then three basic arrows from the marking spot: no bonus', recs, `(basic arrows: ${of(recs, 'hit').filter((x) => x.e.byPlayer && x.e.sourceActionKind === 'attack').map((x) => x.e.amount).join(', ')})`);
}
{
  const w = lab('ranger'); dummy(w, 'puffcap', 0, -3);
  const recs: Rec[] = [...step(w, S1), ...until(w, 12)];
  say('**Changing the angle:** the ranger is moved between arrows (the lab sets her position; in the game she walks)'); say(); say('```');
  const put = (label: string, rs: Rec[]) => { say(`-- ${label}`); for (const r of rs) { const l = line(r); if (l) say(l); } recs.push(...rs); };
  put('slot 1 from the start spot', recs.splice(0));
  put('a basic arrow from the same spot', shot(w));
  mv(w, 1.49); put('moved 1.49 m (not enough)', shot(w));
  mv(w, 0.02); put('moved to 1.51 m from the reference spot', shot(w, 12));
  const bonusAt = of(recs, 'class-trail').filter((x) => x.e.reason === 'bonus')[0].tick;
  mv(w, -1.6); put(`moved 1.6 m again, arrow lands less than ${R.trail.gapTicks} ticks after the bonus on tick ${bonusAt}`, shot(w, 12));
  until(w, bonusAt + R.trail.gapTicks + 1);
  put(`the same spot, now ${R.trail.gapTicks} ticks after that bonus`, shot(w));
  say('```'); say();
  const b = of(recs, 'hit').filter((x) => x.e.byPlayer && x.e.sourceActionKind === 'attack').map((x) => x.e.amount);
  say(`Basic arrows in order: ${b.join(', ')} (6 / 7 are combo steps 1 / 2; +${R.trail.bonus} on the two arrows that met both rules).`); say();
}
for (const rs of [CI, 'ninja-roam-3-ci1' as Ruleset]) {
  const w = lab('ranger', rs), far = dummy(w, 'puffcap', 0, -5.5);
  const recs: Rec[] = [...step(w, S1), ...until(w, w.tick + 20)];
  const near = dummy(w, 'thornling', 1.5, 0);
  recs.push(...shot(w, 14));
  show(`Another target, \`${rs}\`: enemy ${far.id} is marked, then a basic arrow hits enemy ${near.id}`, recs, `(mark after: ${w.ci.trail ? 'still on enemy ' + w.ci.trail.target : 'none'})`);
}
{
  const w = lab('ranger'), far = dummy(w, 'puffcap', 0, -5.5);
  const recs: Rec[] = [...step(w, S1), ...until(w, w.tick + 20)];
  w.pillars.push({ ...w.pillars[0], x: w.player.x, z: w.player.z - 2, alive: true });
  recs.push(...shot(w, 20)); w.pillars.pop(); far.x += 40; recs.push(...shot(w, 40));
  show('A pillar, then a miss: neither moves the mark', recs, `(mark after: ${w.ci.trail ? 'still on enemy ' + w.ci.trail.target : 'none'})`);
}

const md = arg('--md');
if (md) { fs.mkdirSync(md.replace(/[\\/][^\\/]*$/, ''), { recursive: true }); fs.writeFileSync(md, out.join('\n') + '\n'); }
void TICK;
