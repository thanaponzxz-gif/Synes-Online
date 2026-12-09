# forest-ref-A: draw calls, triangles, lights, passes and effective values per level (tools/qa/forestref-shots.mjs, seed 3, same ticks)

B0 = no flag. Idle = the stage start +20 ticks; stack90 = Auto on, +90 ticks (all own skills stacked); boss = the arena centre with the first warning. Effective = what the renderer holds after every override (read from the live view).

| tier-orient | level | calls idle / stack90 / boss | triangles idle / stack90 | lights | passes | exposure | hemi (sky, I) | sun I | fog (near/far, colour) | overlay |
|---|---|---|---|---|---|---|---|---|---|---|
| low-port | B0 | 132 / 137 / 45 | 212894 / 202102 | 2 | 1 | 0.9975 | #a9c4e8, 1.24 | 3 | 34/60, #c9e8f6 | none |
| low-port | A1 | 132 / 137 / 45 | 212894 / 202102 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 34/60, #c9e8f6 | none |
| low-port | A2 | 132 / 137 / 45 | 212894 / 202102 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 34/60, #c9e8f6 | none |
| low-port | A3 | 132 / 137 / 45 | 212894 / 202102 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 22/60, #9dbdb4 | none |
| low-port | A4 | 132 / 137 / 45 | 212894 / 202102 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 22/60, #9dbdb4 | css |
| low-land | B0 | 105 / 114 / 47 | 258270 / 248084 | 2 | 1 | 0.9975 | #a9c4e8, 1.24 | 3 | 34/60, #c9e8f6 | none |
| low-land | A1 | 105 / 114 / 47 | 258270 / 248084 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 34/60, #c9e8f6 | none |
| low-land | A2 | 105 / 114 / 47 | 258270 / 248084 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 34/60, #c9e8f6 | none |
| low-land | A3 | 105 / 114 / 47 | 258270 / 248084 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 22/60, #9dbdb4 | none |
| low-land | A4 | 105 / 114 / 47 | 258270 / 248084 | 2 | 1 | 0.9975 | #d4e8e2, 1.55 | 2.1 | 22/60, #9dbdb4 | css |
| medium-port | B0 | 230 / 232 / 84 | 766554 / 785076 | 3 | 4 | 0.9975 | #a9c4e8, 1.24 | 3 | 34/60, #c9e8f6 | grade |
| medium-port | A1 | 230 / 234 / 84 | 730298 / 749440 | 3 | 4 | 0.9975 | #d4e8e2, 1.5 | 2.1 | 34/60, #c9e8f6 | grade |
| medium-port | A2 | 230 / 234 / 84 | 730298 / 749440 | 3 | 4 | 0.9975 | #d4e8e2, 1.5 | 2.1 | 34/60, #c9e8f6 | grade |
| medium-port | A3 | 230 / 234 / 84 | 730298 / 749440 | 3 | 4 | 0.9975 | #d4e8e2, 1.5 | 2.1 | 22/60, #9dbdb4 | grade |
| medium-port | A4 | 230 / 234 / 84 | 730298 / 749440 | 3 | 4 | 0.9975 | #d4e8e2, 1.5 | 2.1 | 22/60, #9dbdb4 | grade |
| medium-land | B0 | 193 / 206 / 86 | 801962 / 863404 | 3 | 4 | 0.9975 | #a9c4e8, 1.24 | 3 | 34/60, #c9e8f6 | grade |
| medium-land | A1 | 193 / 206 / 86 | 778346 / 839328 | 3 | 4 | 0.9975 | #d4e8e2, 1.5 | 2.1 | 34/60, #c9e8f6 | grade |
| medium-land | A2 | 193 / 206 / 86 | 778346 / 839328 | 3 | 4 | 0.9975 | #d4e8e2, 1.5 | 2.1 | 34/60, #c9e8f6 | grade |
