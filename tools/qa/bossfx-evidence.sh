#!/usr/bin/env bash
# W2-G: turn tools/qa/bossfx-shots.mjs output (medium, flag off + on) into the docs/qa/w2-g-bossfx evidence set.
# Usage (repo root, NODE_PATH set for Playwright): bash tools/qa/bossfx-evidence.sh [srcDir] [docDir]
set -e
SRC=${1:-tools/qa/out/bossfx}; DOC=${2:-docs/qa/w2-g-bossfx}; T=medium
mkdir -p "$DOC/data"
pair() { node tools/qa/bossfx-strip.mjs "$DOC/$1.jpg" 2 1 "ปิด (flag off)=$SRC/$2-$T-off.png" "เปิด ?bossfx=v2=$SRC/$2-$T-on.png"; }
pair before-after-intro-peak intro-f1
pair before-after-intro-ripple intro-f3
pair before-after-phase phase-f1
pair before-after-phase-crystals phase-f3
pair before-after-stun stun-f2
pair before-after-victory victory-f2
pair before-after-afterglow victory-f5
pair before-after-telegraph-p1 tele
pair before-after-telegraph-p2 teleP2
node tools/qa/bossfx-strip.mjs "$DOC/worst-case-overlap-on.jpg" 1 1 "เปิด: กรณีเลวร้ายสังเคราะห์ (เปลี่ยนเฟส + มึนงง ทับวงเตือน)=$SRC/overlap-$T-on.png"
node tools/qa/bossfx-strip.mjs "$DOC/victory-card-on.jpg" 1 1 "เปิด: การ์ดผลชนะทับ afterglow=$SRC/victory-card-$T-on.png"
# frame times (s after the sim event; the strips step the sim exactly, alpha = 1, so t = (ticks + 1) / 30; victory = render time)
declare -A TS=( [intro]="0.13 0.33 0.60 0.90 1.33 1.93" [stun]="0.10 0.23 0.53 0.93 1.53 2.33" [phase]="0.07 0.20 0.40 0.63 0.93 1.43" [victory]="0.05 0.30 0.60 0.90 1.30 2.50" )
for m in on off; do
  for mo in intro stun phase victory; do
    a=(); i=0; for t in ${TS[$mo]}; do a+=("t ${t} s=$SRC/$mo-f$i-$T-$m.png"); i=$((i+1)); done
    node tools/qa/bossfx-strip.mjs "$DOC/strip-$mo-$m.jpg" 3 0.6 "${a[@]}"
  done
done
cp "$SRC"/stats-*-on.json "$SRC"/stats-*-off.json "$DOC/data/"
node tools/qa/bossfx-budget.mjs "$SRC" "$DOC/data/budget.json" > "$DOC/data/budget.md"
