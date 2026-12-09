# DES-049 bot table: stage 1 boss (Prismback), 100 seeds (1-100), policy "class-id-bot v1"

Rulesets: `ninja-roam-3-ci2` (tuning hash `0240616b0b9e1e57`) and, for comparison, ninja-roam-3-ci1 (the version before team A's review of 2026-12-08; same tool and policy, so where a ci2 row differs from its ci1 row the sim differs, not the measuring) and `ninja-roam-2` (`cee0c76bb3f14157`). Made by `node tools/qa/class-id-bots.ts --seeds 100`. Pure sim: PC only. Android / iPhone: ยังไม่ได้ทดสอบ.

DES-049 §5 targets (targets, not results): win >= 95 %, median fight 68-92 s, median damage taken <= 75, Auto alone 0 wins.

## Manual bot

| class · ruleset | kit | win | fight s median (wins) | P10 | P90 | dmg taken median (before healing) | P10 | P90 | potions avg | perfect avg | pillar hits avg | damage share % basic / 1 / 2 / 3 / U |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| knight · ninja-roam-3-ci2 | **DES-049** | 100/100 | 36.0 | 33.1 | 38.9 | 0 | 0 | 12 | 0.0 | 0.0 | 0.3 | 33 / 16 / 14 / 14 / 23 |
| ranger · ninja-roam-3-ci2 | **DES-049** | 100/100 | 29.7 | 27.5 | 32.8 | 0 | 0 | 42 | 0.0 | 0.0 | 1.5 | 37 / 10 / 15 / 11 / 28 |
| knight · ninja-roam-3-ci1 | **DES-049** | 100/100 | 36.0 | 33.1 | 38.9 | 0 | 0 | 12 | 0.0 | 0.0 | 0.3 | 33 / 16 / 14 / 14 / 23 |
| ranger · ninja-roam-3-ci1 | **DES-049** | 100/100 | 29.7 | 27.5 | 32.8 | 0 | 0 | 42 | 0.0 | 0.0 | 1.5 | 37 / 10 / 15 / 11 / 28 |
| knight · ninja-roam-2 | today | 100/100 | 34.0 | 31.9 | 36.4 | 0 | 0 | 12 | 0.0 | 0.0 | 0.1 | 30 / 15 / 13 / 18 / 24 |
| ranger · ninja-roam-2 | today | 100/100 | 35.1 | 30.7 | 43.2 | 12 | 0 | 56 | 0.0 | 0.0 | 2.1 | 51 / 3 / 4 / 6 / 35 |
| barbarian · ninja-roam-3-ci2 | today | 100/100 | 31.7 | 29.7 | 35.6 | 0 | 0 | 12 | 0.0 | 0.0 | 0.1 | 28 / 17 / 13 / 17 / 24 |
| mage · ninja-roam-3-ci2 | today | 100/100 | 37.9 | 33.3 | 42.6 | 12 | 0 | 44 | 0.0 | 0.0 | 2.4 | 54 / 2 / 4 / 8 / 32 |
| rogue · ninja-roam-3-ci2 | today | 100/100 | 34.0 | 31.8 | 35.4 | 0 | 0 | 12 | 0.0 | 0.0 | 0.1 | 29 / 15 / 13 / 18 / 25 |
| rogue_hooded · ninja-roam-3-ci2 | today | 100/100 | 33.6 | 31.6 | 36.0 | 0 | 0 | 12 | 0.0 | 0.0 | 0.2 | 29 / 15 / 14 / 17 / 24 |

Median of the six class medians on `ninja-roam-3-ci2`: 34.0 s; +-15 % = 28.9-39.1 s. knight 36.0 (in), ranger 29.7 (in), barbarian 31.7 (in), mage 37.9 (in), rogue 34.0 (in), rogue_hooded 33.6 (in).

## Auto alone (no input after the boss starts), every set of slots 1-3

| class | slots on | wins | fight s to the defeat, median | boss HP left at the defeat, median % |
|---|---|---|---|---|
| knight | – – – | 0/100 | 21.1 | 41 |
| knight | 1 – – | 0/100 | 21.2 | 37 |
| knight | – 2 – | 0/100 | 21.2 | 39 |
| knight | 1 2 – | 0/100 | 21.2 | 35 |
| knight | – – 3 | 0/100 | 21.2 | 38 |
| knight | 1 – 3 | 0/100 | 21.2 | 32 |
| knight | – 2 3 | 0/100 | 21.2 | 35 |
| knight | 1 2 3 | 0/100 | 21.1 | 31 |
| ranger | – – – | 0/100 | 22.0 | 55 |
| ranger | 1 – – | 0/100 | 23.2 | 48 |
| ranger | – 2 – | 0/100 | 22.0 | 49 |
| ranger | 1 2 – | 0/100 | 23.9 | 39 |
| ranger | – – 3 | 0/100 | 22.0 | 51 |
| ranger | 1 – 3 | 0/100 | 23.7 | 43 |
| ranger | – 2 3 | 0/100 | 22.5 | 45 |
| ranger | 1 2 3 | 0/100 | 23.8 | 35 |

## Auto + a player who only dodges

| class | wins | fight s median (wins) | dmg taken median |
|---|---|---|---|
| knight | 100/100 | 42.7 | 0 |
| ranger | 100/100 | 42.5 | 12 |
