# DES-049 trace: bot conditions, meter, ✦ damage and the class marks (100 seeds, policy "class-id-bot v1")

Rulesets: `ninja-roam-3-ci2` (tuning hash `0240616b0b9e1e57`) and `ninja-roam-2` (`cee0c76bb3f14157`). Made by `node tools/qa/class-id-trace.ts --seeds 100`. Pure sim on a PC. Android / iPhone: ยังไม่ได้ทดสอบ. No number here was tuned: damage and cooldowns are DES-049's (team A: "do not change damage / CD yet").

## 1. The conditions on the tick the boss starts

Every run: variant `start: 'boss'` (the checkpoint before the arena), no loadout (weapon +0 %: the same gear for every class), seeds 1-100, one policy ("class-id-bot v1": tests/bot.ts Bot(1) for dodging / walking out / drinking, the kit policy only picks which button). The clock runs from the `boss-start` event to the victory; cap 180 s from the boss start. The values below are read from the sim on that tick; one value in a cell = the same in all 100 runs.

| class · ruleset | boss-start tick | player HP / max | meter | potions (heal 45 each) | weapon % | pillars alive | boss HP | player spot (x, z) | boss spot (x, z) | cap reached |
|---|---|---|---|---|---|---|---|---|---|---|
| knight · ninja-roam-3-ci2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |
| ranger · ninja-roam-3-ci2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |
| knight · ninja-roam-2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |
| ranger · ninja-roam-2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |
| barbarian · ninja-roam-3-ci2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |
| mage · ninja-roam-3-ci2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |
| rogue · ninja-roam-3-ci2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |
| rogue_hooded · ninja-roam-3-ci2 | 88 | 150 / 150 | 0 | 2 | 0 | 4 | 1000 | -1.91, -65.93 | -2.00, -80.00 | 0/100 |

Potion heal: 45 x 2. Meter: max 100, the ult costs 100. Meter gains in tuning.ts: basic 4 / 5 / 8 per combo step, slot 1 6, slot 2 12, slot 3 2 per pulse, perfect dodge 0, hit on a stunned target 0, pillar 0; one gain per (action, pulse) that took HP off an enemy; the ult gives none.

## 2. Per class over the same seeds (manual bot, wins and losses together; averages per run unless said)

| class · ruleset | kit | win | fight s median | ults per run | meter asked per run: basic / 1 / 2 / 3 (sum) | meter really gained per run (after the 100 cap) | boss damage in the ✦ window (stunned) % | boss damage while it rests (recover) % | hits with the perfect counter per run |
|---|---|---|---|---|---|---|---|---|---|
| knight · ninja-roam-3-ci2 | DES-049 | 100/100 | 36.0 | 2.05 | 134.1 / 69.3 / 49.7 / 34.7 (287.8) | 275.5 | 6.7 | 21.5 | 0.00 |
| ranger · ninja-roam-3-ci2 | DES-049 | 100/100 | 29.7 | 2.74 | 214.3 / 33.9 / 42.4 / 27.1 (317.7) | 298.1 | 22.8 | 19.2 | 0.03 |
| knight · ninja-roam-2 | today | 100/100 | 34.0 | 2.04 | 120.9 / 63.8 / 45.8 / 59.0 (289.6) | 277.6 | 6.0 | 23.0 | 0.02 |
| ranger · ninja-roam-2 | today | 100/100 | 35.1 | 3.04 | 322.9 / 11.0 / 11.3 / 20.4 (365.6) | 338.4 | 25.0 | 20.9 | 0.03 |
| barbarian · ninja-roam-3-ci2 | today | 100/100 | 31.7 | 2.00 | 94.7 / 57.5 / 46.7 / 56.8 (255.6) | 240.5 | 7.8 | 16.2 | 0.00 |
| mage · ninja-roam-3-ci2 | today | 100/100 | 37.9 | 2.92 | 286.2 / 9.8 / 11.2 / 19.8 (327.0) | 304.6 | 26.9 | 20.1 | 0.01 |
| rogue · ninja-roam-3-ci2 | today | 100/100 | 34.0 | 2.58 | 144.0 / 63.2 / 50.3 / 59.3 (316.8) | 299.2 | 6.7 | 26.4 | 0.00 |
| rogue_hooded · ninja-roam-3-ci2 | today | 100/100 | 33.6 | 2.07 | 118.1 / 64.5 / 44.2 / 68.4 (295.1) | 281.5 | 7.1 | 23.9 | 0.01 |

"Meter asked" is what the hits asked for by the sim's rule; "really gained" is what the meter rose by, so the difference is lost at the 100 cap while the bot waits to press the ult. Boss damage % is of the damage numbers dealt to the boss (the last hit may exceed the HP left).

| class · ruleset | ตราปราการ gained / spent presses / bonus damage asked / lost (time, fall) per run | ตราเปลี่ยนมุม set / +4 bonuses / cleared by another target / ran out per run |
|---|---|---|
| knight · ninja-roam-3-ci2 | 0.01 / 0.01 / 0.08 / 0.00 | 0.00 / 0.00 / 0.00 / 0.00 |
| ranger · ninja-roam-3-ci2 | 0.00 / 0.00 / 0.00 / 0.00 | 5.57 / 6.51 / 0.00 / 4.79 |

The test bot never dodges perfectly (it dodges when 0.45 s are left), so the knight's marks are not used in the bot table: section 3 shows them tick by tick instead. The ranger's +4 does happen in the bot runs (the policy strafes).

## 3. Knight: ตราปราการ, tick by tick (ruleset `ninja-roam-3-ci2`, an empty arena, one resting puffcap 2 m ahead with 1000 HP)

Numbers: max 2, all gone 90 ticks after the last one gained, slot 2 = 32 + 8 per mark, hit on tick 12, cooldown 210. In each trace a basic hit first uses up the perfect dodge's x1.5 counter, so slot 2 shows the mark bonus alone.

**0 mark(s): slot 2 does 32 (= 32 + 0)**

```
tick 0: press accepted: resonant_knot
tick 12: hit on enemy 2 for 32 (resonant_knot)
```

**1 mark(s): slot 2 does 40 (= 32 + 8)**

```
tick 1: perfect dodge
tick 1: class-ward gain -> 1 mark(s)
tick 29: press accepted: attack (combo step 1)
tick 34: hit on enemy 2 for 15 (attack, perfect counter x1.5)
tick 54: press accepted: resonant_knot
tick 54: class-ward spend -> 0 mark(s), bonus +8
tick 66: hit on enemy 2 for 40 (resonant_knot)
```

**2 mark(s): slot 2 does 48 (= 32 + 16)**

```
tick 1: perfect dodge
tick 1: class-ward gain -> 1 mark(s)
tick 30: perfect dodge
tick 30: class-ward gain -> 2 mark(s)
tick 58: press accepted: attack (combo step 1)
tick 63: hit on enemy 2 for 15 (attack, perfect counter x1.5)
tick 83: press accepted: resonant_knot
tick 83: class-ward spend -> 0 mark(s), bonus +16
tick 95: hit on enemy 2 for 48 (resonant_knot)
```

Result: 0 / 1 / 2 marks -> 32 / 40 / 48 = +0 / +8 / +16.

**Time: one mark gained on tick 1 is gone on tick 91; slot 2 pressed after that does 32**

```
tick 1: perfect dodge
tick 1: class-ward gain -> 1 mark(s)
tick 9: press accepted: attack (combo step 1)
tick 14: hit on enemy 2 for 15 (attack, perfect counter x1.5)
tick 91: class-ward time -> 0 mark(s)
tick 94: press accepted: resonant_knot
tick 106: hit on enemy 2 for 32 (resonant_knot)
```

**Miss: two marks, slot 2 pressed with nothing in its cone: both marks are spent on the press, no hit** (marks after: 0; slot 2 ready again on tick 252 = press 42 + 210)

```
tick 1: perfect dodge
tick 1: class-ward gain -> 1 mark(s)
tick 30: perfect dodge
tick 30: class-ward gain -> 2 mark(s)
tick 42: press accepted: resonant_knot
tick 42: class-ward spend -> 0 mark(s), bonus +16
```

**Cancel: one mark, slot 2 pressed, a dodge on tick +5 (before the hit on +12): no hit, the mark and the cooldown are gone** (marks after: 0; slot 2 ready again on tick 250 = press 40 + 210)

```
tick 1: perfect dodge
tick 1: class-ward gain -> 1 mark(s)
tick 40: press accepted: resonant_knot
tick 40: class-ward spend -> 0 mark(s), bonus +8
tick 45: action-cancel resonant_knot
```

## 4. Ranger: ตราเปลี่ยนมุม, tick by tick (ruleset `ninja-roam-3-ci2`, an empty arena, one resting puffcap 3 m ahead with 1000 HP)

Numbers: slot 1 marks one enemy for 120 ticks; a basic arrow on it gets +4 when it was released >= 1.5 m from the reference spot and >= 30 ticks after the last bonus; the release spot then becomes the reference. Basic arrows do 6 / 7 / 12 by combo step.

**Standing still: slot 1, then three basic arrows from the marking spot: no bonus** (basic arrows: 6, 6, 6)

```
tick 0: press accepted: echo_needle
tick 10: hit on enemy 2 for 16 (echo_needle)
tick 10: class-trail set (enemy 2) from (-2.00, -76.00)
tick 12: press accepted: attack (combo step 1)
tick 21: hit on enemy 2 for 6 (attack)
tick 42: press accepted: attack (combo step 1)
tick 51: hit on enemy 2 for 6 (attack)
tick 72: press accepted: attack (combo step 1)
tick 81: hit on enemy 2 for 6 (attack)
```

**Changing the angle:** the ranger is moved between arrows (the lab sets her position; in the game she walks)

```
-- slot 1 from the start spot
tick 0: press accepted: echo_needle
tick 10: hit on enemy 2 for 16 (echo_needle)
tick 10: class-trail set (enemy 2) from (-2.00, -76.00)
-- a basic arrow from the same spot
tick 12: press accepted: attack (combo step 1)
tick 21: hit on enemy 2 for 6 (attack)
-- moved 1.49 m (not enough)
tick 42: press accepted: attack (combo step 1)
tick 52: hit on enemy 2 for 6 (attack)
-- moved to 1.51 m from the reference spot
tick 72: press accepted: attack (combo step 1)
tick 82: class-trail bonus (enemy 2) from (-0.49, -76.00)
tick 82: hit on enemy 2 for 10 (attack)
-- moved 1.6 m again, arrow lands less than 30 ticks after the bonus on tick 82
tick 84: press accepted: attack (combo step 2)
tick 93: hit on enemy 2 for 7 (attack)
-- the same spot, now 30 ticks after that bonus
tick 113: press accepted: attack (combo step 1)
tick 122: class-trail bonus (enemy 2) from (-2.09, -76.00)
tick 122: hit on enemy 2 for 10 (attack)
tick 130: class-trail time (enemy 2)
```

Basic arrows in order: 6, 6, 10, 7, 10 (6 / 7 are combo steps 1 / 2; +4 on the two arrows that met both rules).

**Another target, `ninja-roam-3-ci2`: enemy 2 is marked, then a basic arrow hits enemy 7** (mark after: none)

```
tick 0: press accepted: echo_needle
tick 15: hit on enemy 2 for 16 (echo_needle)
tick 15: class-trail set (enemy 2) from (-2.00, -76.00)
tick 21: press accepted: attack (combo step 1)
tick 27: class-trail moved (enemy 2)
tick 27: hit on enemy 7 for 6 (attack)
```

**Another target, `ninja-roam-3-ci1`: enemy 2 is marked, then a basic arrow hits enemy 7** (mark after: still on enemy 2)

```
tick 0: press accepted: echo_needle
tick 15: hit on enemy 2 for 16 (echo_needle)
tick 15: class-trail set (enemy 2) from (-2.00, -76.00)
tick 21: press accepted: attack (combo step 1)
tick 27: hit on enemy 7 for 6 (attack)
```

**A pillar, then a miss: neither moves the mark** (mark after: still on enemy 2)

```
tick 0: press accepted: echo_needle
tick 15: hit on enemy 2 for 16 (echo_needle)
tick 15: class-trail set (enemy 2) from (-2.00, -76.00)
tick 21: press accepted: attack (combo step 1)
tick 28: arrow gone (scene)
tick 41: press accepted: attack (combo step 2)
tick 57: arrow gone (range)
```

