# DES-043 bot sweep (tools/qa/pack-leader-bots.ts)

Test bot `Bot(1, { unstick: true })` (tests/bot.ts: presses a stalled fight, chases the clearing guards left, steps round scenery it is wedged on; the same bot for base and leaders), starting gear (no weapon), seeds 1-30 per class, camp start, cap 15 min per run. "base" = the stage's own ruleset, "leaders" = its DES-043 ruleset. kill-30 = from the first command to the 30th kill (stage 1 hunt only); p90 = nearest rank (27th of 30). Target (DES-043 §9, with leaders): median 90-150 s, p90 <= 180 s.

## stage 1 hunt: ninja-roam-2 vs ninja-roam-3

| class | rules | boss wins | not finished | kill-30 median s | kill-30 p90 s | run median s | defeats | HP lost (mean) | leader hits taken | most rings at once | longest queue wait (ticks) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| knight | base | 30/30 | 0 | 84.6 | 94.7 | 159.9 | 0 | 197 | 0 | 2 | – |
| knight | leaders | 30/30 | 0 | 134.9 | 143.6 | 217.6 | 0 | 106 | 0 | 2 | 14 |
| barbarian | base | 30/30 | 0 | 85.4 | 94.7 | 155.3 | 0 | 194 | 0 | 2 | – |
| barbarian | leaders | 30/30 | 0 | 127.6 | 139.2 | 206.4 | 0 | 96 | 0 | 2 | 19 |
| mage | base | 30/30 | 0 | 137.8 | 143.7 | 247.0 | 40 | 470 | 0 | 2 | – |
| mage | leaders | 30/30 | 0 | 192.9 | 203.5 | 307.5 | 4 | 206 | 0 | 2 | 30 |
| ranger | base | 30/30 | 0 | 131.9 | 143.6 | 232.1 | 32 | 426 | 0 | 2 | – |
| ranger | leaders | 30/30 | 0 | 182.2 | 191.5 | 287.5 | 3 | 197 | 1 | 2 | 33 |
| rogue | base | 30/30 | 0 | 85.8 | 98.0 | 162.1 | 0 | 197 | 0 | 2 | – |
| rogue | leaders | 30/30 | 0 | 137.4 | 143.3 | 221.1 | 0 | 95 | 0 | 2 | 18 |
| rogue_hooded | base | 30/30 | 0 | 85.0 | 92.4 | 156.6 | 1 | 191 | 0 | 2 | – |
| rogue_hooded | leaders | 30/30 | 0 | 139.8 | 150.6 | 218.8 | 0 | 103 | 0 | 2 | 20 |

## stage 2 frost lake: ninja-stage2-2 vs ninja-stage2-3

| class | rules | boss wins | not finished | kill-30 median s | kill-30 p90 s | run median s | defeats | HP lost (mean) | leader hits taken | most rings at once | longest queue wait (ticks) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| knight | base | 30/30 | 0 | – | – | 85.1 | 0 | 123 | 0 | 2 | – |
| knight | leaders | 30/30 | 0 | – | – | 126.3 | 0 | 93 | 0 | 2 | 18 |
| barbarian | base | 30/30 | 0 | – | – | 83.8 | 0 | 116 | 0 | 2 | – |
| barbarian | leaders | 30/30 | 0 | – | – | 118.0 | 0 | 88 | 0 | 2 | 25 |
| mage | base | 30/30 | 0 | – | – | 119.4 | 0 | 212 | 0 | 2 | – |
| mage | leaders | 30/30 | 0 | – | – | 173.5 | 0 | 133 | 2 | 2 | 18 |
| ranger | base | 30/30 | 0 | – | – | 113.9 | 0 | 192 | 0 | 2 | – |
| ranger | leaders | 30/30 | 0 | – | – | 157.8 | 0 | 131 | 0 | 2 | 17 |
| rogue | base | 30/30 | 0 | – | – | 87.4 | 0 | 127 | 0 | 2 | – |
| rogue | leaders | 30/30 | 0 | – | – | 128.6 | 0 | 90 | 0 | 2 | 20 |
| rogue_hooded | base | 30/30 | 0 | – | – | 87.1 | 0 | 125 | 0 | 2 | – |
| rogue_hooded | leaders | 30/30 | 0 | – | – | 128.3 | 0 | 91 | 0 | 2 | 14 |

## wind-leaf forest: ninja-windleaf-1 vs ninja-windleaf-2

| class | rules | boss wins | not finished | kill-30 median s | kill-30 p90 s | run median s | defeats | HP lost (mean) | leader hits taken | most rings at once | longest queue wait (ticks) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| knight | base | 30/30 | 0 | – | – | 98.1 | 0 | 75 | 0 | 2 | – |
| knight | leaders | 30/30 | 0 | – | – | 137.3 | 0 | 57 | 12 | 2 | 15 |
| barbarian | base | 30/30 | 0 | – | – | 92.6 | 0 | 74 | 0 | 2 | – |
| barbarian | leaders | 30/30 | 0 | – | – | 132.7 | 0 | 51 | 3 | 2 | 13 |
| mage | base | 30/30 | 0 | – | – | 136.5 | 0 | 167 | 0 | 2 | – |
| mage | leaders | 30/30 | 0 | – | – | 196.8 | 0 | 99 | 7 | 2 | 31 |
| ranger | base | 30/30 | 0 | – | – | 131.6 | 1 | 163 | 0 | 2 | – |
| ranger | leaders | 30/30 | 0 | – | – | 183.7 | 0 | 102 | 11 | 2 | 43 |
| rogue | base | 30/30 | 0 | – | – | 99.4 | 0 | 79 | 0 | 2 | – |
| rogue | leaders | 30/30 | 0 | – | – | 139.7 | 0 | 60 | 0 | 2 | 14 |
| rogue_hooded | base | 30/30 | 0 | – | – | 96.7 | 0 | 76 | 0 | 2 | – |
| rogue_hooded | leaders | 30/30 | 0 | – | – | 138.4 | 0 | 63 | 12 | 2 | 14 |

## DES-043 §2 layout check (tests/packLayout.ts)

- ninja-roam-3: passes
- ninja-stage2-3: FAILS · anchors of packs 2 and 3 7.21 m apart (< 8)
- ninja-windleaf-2: FAILS · pack 1 spawn 4 (-16.1, -17): off open ground for r 0.55 (nearest open spot -15.99, -17.08) · pack 2 spawn 18 (-4.2, -34.5): inside a rock at (-4.5, -33.6) r 1: 0.95 m from its centre < 1.50 · anchors of packs 3 and 5 3.62 m apart (< 8)

(31 s)
