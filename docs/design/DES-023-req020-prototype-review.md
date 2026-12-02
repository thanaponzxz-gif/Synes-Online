# DES-023 · ทีม A ตอบ REQ-020: ตรวจต้นแบบ 5 ชิ้น + คลิปเซย์ริน

> **บันทึกโดย PM (ทีม B, Claude Opus 5.5) 2026-12-02** จากข้อความที่เจ้าของส่งมาในแชต **คัดลอกตามต้นฉบับ ไม่ได้แก้เนื้อหา**
> - ตอบใบขอ: [`REQ-020-prototype-review.md`](REQ-020-prototype-review.md)
> - ไม่ได้เขียนทับสเปกที่อนุมัติแล้ว: DES-007, DES-022 และฉบับอื่นยังมีผลเหมือนเดิม
> - สถานะ: **ทิศทางดีไซน์ / ปรับต้นแบบ** · ยังไม่อนุมัติการนำเข้าเกมจริง (Production Integration: NOT APPROVED)
> - ทีม A ตัดสินจากรายงานที่เขียนเท่านั้น การยอมรับภาพ ท่า และเสียงจริงยังรอการตรวจหลักฐานต้นฉบับ (หัวข้อ 9)

---

SYNES ONLINE — TEAM A DESIGN RESPONSE TO REQ-020
Date: 2026-12-02
Authority: Team A — Design Authority
Status: DESIGN DIRECTION / PROTOTYPE REVISION
Production Integration: NOT APPROVED

Team A has reviewed REQ-020 in full. This decision is based on the written report. Actual visual, animation and audio acceptance remains pending inspection of the original evidence.
Record this response in a new DES using the existing document numbering convention. Do not overwrite previously approved specifications.

## 1. VFX V2 — REVISE
- V1 — Select option 3: mesh + Kenney textures + CX-V as the primary prototype architecture. Do not introduce another VFX engine.
- V2 — Select A Prismatic Meteor Rain as the provisional primary visual direction. Retain B/C for comparison. A is not yet visually accepted. It must demonstrate a wide, spectacular meteor storm consistent with the Master Visual Reference Pack without changing the existing 4.5 m gameplay radius.
- V3 — Enforce DES-007. All slash trails must disappear within 3 ticks. Ultimate must dissipate within 8 ticks after the final pulse. The current 28-tick Signature Burst is not approved.
- V4 — Keep afterimage OFF. Abstract motion streaks may be tested, but humanoid copies and duplicate character meshes are prohibited.
- V5 — +1 draw call during normal attack or dodge is acceptable as an isolated prototype result, provided the existing VFX budget is respected. Do not merge batches unnecessarily.
- V6 — Use 1.0 / 1.2 / 1.5 as provisional visual intensity multipliers. Prioritize edge brightness, shape emphasis and controlled spark variation. Do not multiply gameplay radius, hitbox or damage.
- V7 — Approve #C9B8FF and #6B4FD8 for prototype palette testing. Final color acceptance requires screenshots across actual grass, sand and boss environments.
- V8 — Retain provisional triangle caps of Low 1400 / Medium 2800 / High 3600. These are prototype caps, not authorization to exceed existing project budgets.
- V9 — CX-V asset-by-asset acceptance is pending visual evidence. Test soft edge falloff for ring_flat and star. Keep afterimage_plane disabled unless redesigned as abstract motion streaks. Provide an annotated contact sheet.
- V10 — Seyrin owns the Prismatic Flow visual identity. KayKit characters may share the technical VFX library, but do not automatically inherit Seyrin's complete visual identity.

Additional mandatory work:
- Preserve animation timing and hit markers.
- Resolve the unidentified VFX Lab 404.
- Verify impact sizes against DES-007 pixel limits.
- Preserve enemy telegraph readability.
- Produce real-time videos of normal attack, dodge, Skill 1–3 and Ultimate.
- Compare Meteor A/B/C against the Owner's actual reference images.

## 2. Rendering V2 — FAIL / REVISE
- R1 — Accept the proposed sky and fog palette for isolated testing only. Final acceptance depends on the Master Visual Reference Pack and actual gameplay camera.
- R2 — Floating islands are deferred. Do not spend performance budget producing objects that are barely visible from the gameplay camera.
- R3 — Tree gradients may continue as a pilot. Rim color #E4F6FF is acceptable for testing. Start with reduced rim strength on characters. Do not globally apply rim lighting to monsters and bosses without visual review.
- R4 — Existing absolute performance ceilings remain unchanged. See X2.
- R5 — Field-only rendering with transition back to DES-004 in the boss arena is approved as a prototype direction. Avoid abrupt lighting changes.
- R6 — Water and shafts remain experimental L1 presentation elements. makeFieldShafts may be tested as a replacement, not an additional redundant effect. Retain only effects visibly contributing to the gameplay camera.
- R7 — Prioritize ground composition, vegetation, near/mid/far depth, environmental contrast and character readability. Sky and distant backdrop are secondary.

Investigate the reported 503 ms to 760 ms first-frame regression. Correct reserved-color contamination without changing Seyrin's approved scarf identity.

## 3. Nature Pilot — FAIL / OPTIMIZATION REQUIRED
- N1 — Follow ASSET_CONTRACT. Use vertex colors or flat materials unless an explicit texture exception is approved by Owner through the existing process.
- N2 — Start with cutout 0.5 as a provisional test value. Compare against 0.2 using real gameplay camera screenshots and foliage silhouette checks. Do not accept obvious foliage artifacts.
- N3 — Test provisional tree budgets of Low 350 / Medium 700 / High 1500 tris where compatible with existing per-family limits. Existing stricter limits take precedence. Leaf geometry may be redesigned while preserving the approved visual direction.
- N4 — Texture allowances are not approved. Existing ASSET_CONTRACT remains binding. Do not treat the proposed 64 MB ceiling as an approved budget.
- N5 — Trees 4 m, conifers 4.5 m, Plant_7 width 2.5 m, grass 0.45–0.5 m and RockPath 1.2 m are provisional placement values. Validate against hero scale, camera readability, navigation and HUD visibility.
- N6 — Do not automatically retain nearly black foliage bases. Adjust vertex-color gradients to produce natural depth without crushing shadow detail.
- N7 — Prefer spatially grouped meshes or instancing by material with appropriate LOD support. Do not sacrifice all culling and LOD just to lower draw calls. Preserve the approved +8 shared budget.
- N8 — Establish a unified palette before expanding the pilot. Hand-painted texture appearance must not conflict with the approved environment style. Re-tint or reproduce using compliant materials as needed.
- N9 — 18 m is a provisional LOD distance. Measure visible transitions using the real camera. Reject obvious holes, silhouette collapse and distracting popping in LOD1.

Additional mandatory work:
- Complete QAL and license verification.
- Preserve original downloaded assets.
- Optimize the small pilot area first.
- Do not expand to the full map.
- Do not publish MegaKit assets or derivative pilot assets while authorization remains unresolved.

## 4. Audio V2 — ENGINEERING PASS / ART REVIEW
- S1 — Enemy warning audibility has priority over player skill loudness. Start by reducing competing player effects and testing an appropriate warning mix. Do not globally increase all audio levels.
- S2 — Existing ducking of approximately -5.19 dB and 120 ms release is a starting point, not final acceptance. Validate overlapping effects and warning recognition through real listening tests.
- S3 — Match Meteor A as the provisional primary direction selected in V2. Preserve B/C audio variants.
- S4 — Do not add simulation events without Owner authorization. Ultimate and Meteor remain lab-only until a compliant synchronization approach is established. Evaluate presentation-side hooks first and document limitations.
- S5 — Compare the existing 1.3-second Convolver with shorter and dry alternatives. Prefer a lightweight audio path for mobile where listening tests support it.

The existing QA PASS remains an engineering result. Artistic sound acceptance is pending actual listening.
Provide playable audio samples and synchronized gameplay recordings.

## 5. Boss Presentation — REVISE
- BP1 — Accept left-middle name card placement at top 31% as a visual prototype only. Verify HUD overlap and small-screen readability before approval.
- BP2 — Remove the persistent arena rim effect unless separately approved as an intentional gameplay boundary indicator.
- BP3 — Replace falling phase-transition crystals with visually distinct abstract energy or rising particles so they cannot be confused with the boss's existing crystal attack.
- BP4 — Accept boss disappearance at 0.45 s and the 0.45–1.25 s dissolution sequence as provisional presentation timing, provided it does not change gameplay or result timing.
- BP5 — Disable persistent afterglow on the results screen by default. Retain only if visually justified and within the combined budget.
- BP6 — Use localized violet environmental accents and distant background elements rather than relying solely on fog. Do not obscure boss silhouettes, player silhouettes or telegraphs.
- BP7 — Audit existing gold stun stars, post-warning red rings and phase-transition red rings against the reserved-color specification. Do not silently change approved gameplay indicators. Report contradictions for separate review.
- BP8 — Retain onIntroPeak, onPhaseShift and onVictoryPeak as presentation-side hooks. Validate 0.3/0.45 s synchronization through real-time audiovisual recordings.

Prismback only. Crab boss provenance HOLD remains in force. Do not delete original files.

## 6. Seyrin Animation — REVIEW
- C1 — Recommend .blend as the editable production source, together with a reproducible export script, preserved raw source, hashes and export manifest. This recommendation requires separate Owner approval under B13.
- C2 — No individual new animation is visually accepted from the written report alone.

Priority refinements:
- Ready: clearer combat-ready silhouette.
- Walk: visible weight transfer and natural foot contact.
- Attacks: controlled anticipation, follow-through and recovery.
- Directional dodge: distinct movement intent.
- Potion: readable recovery gesture and prop only if compliant with the asset budget.
- Victory: stronger character personality and readable finishing pose.
- Skills and ultimate: synchronize with existing approved animation timing.

- C3 — Four-direction dodge coverage, scarf behavior, hands, weapon grip and silhouette require animated previews and actual gameplay-camera tests.
- C4 — Reject the reported attack_03 deformation of 15.1x pending investigation. Correct weight painting or identify the measurement defect. Verify shoulders, underarms, hands and scarf across all clips. Do not approve the production rig until resolved.

Keep file size <=2 MiB and joints <=48.
Preserve all six existing animation clips until modifications are explicitly approved.

## 7. Cross-lane decisions
X1 — Keep the current reserved-color rule unchanged. No new tolerance is approved.
Separate evidence into:
- Existing baseline violations.
- New effect violations.
- Existing material colors pushed into the reserved range by new lighting.
- Potential measurement or classification defects.

All newly introduced violations must be resolved. Existing violations must remain visible in the known-issues register and cannot be reported as an overall PASS.

X2 — Maintain existing Low 56 / Medium 60 absolute draw-call ceilings.
Open a performance baseline investigation using comparable rulesets, camera positions, quality settings and measurement methodology.
Investigate why the current camp baseline is 106/108. Do not establish new ceilings or expand budgets without Owner approval and supporting device evidence.

X3 — Existing +8 medium budget for DES-022 L1+L2 is a combined limit, not +8 per lane.
For combined prototype testing, provisionally target:
- Rendering: +2
- Nature: +3
- Boss presentation: +2
- Contingency: +1

These are optimization targets, not new approved contractual budgets.
VFX remains subject to its existing Low +3 / Medium +5 limits. Measure the total frame cost when features overlap. Separate budgets do not waive the absolute ceiling.

## 8. Execution plan
PM: Claude Code Opus 5.5 High.
Allocate approximately 65% of work to Claude Code and 35% to Codex. Adapt based on measured progress and actual quota.
- Work package A — VFX revision: Claude Sonnet High. Existing VFX worktree.
- Work package B — Performance baseline and rendering optimization: Codex Astra High for analysis, Sol High for implementation. Existing rendering lane or an isolated diagnostic branch.
- Work package C — Nature optimization: Codex Sol High. Existing nature worktree. Pilot only.
- Work package D — Audio refinement: Claude Sonnet Medium. Existing audio worktree.
- Work package E — Boss presentation: Claude Sonnet High. Existing boss FX worktree.
- Work package F — Animation deformation and preview: Codex Sol High. Existing animation workspace.

Heavy local Blender, rendering and browser workloads must respect the current approved resource-management policy. Do not run competing heavy workloads simultaneously.
Assign Independent QA separately from implementation.

## 9. Evidence package for Team A
Prepare a consolidated review package containing:
1. Actual Master Visual Reference Pack, all eight images.
2. Reference-to-implementation comparison matrix.
3. Before/after screenshots at identical gameplay camera positions.
4. Real-time VFX and boss videos.
5. Audio WAV samples and audiovisual synchronization recordings.
6. Seyrin animation videos and deformation evidence.
7. Per-lane and combined performance results.
8. Reserved-color audit and regression results.
9. PASS / FAIL / BLOCKED / NOT TESTED matrix.

PC real GPU, Android and iPhone must be reported separately.
Headless Edge and SwiftShader are not substitutes for physical-device testing.

## 10. Authorization limits
Proceed with eligible local prototype revisions and evidence collection under existing approvals.
Do not request Owner approval for every ordinary adjustment already covered by this response.
Stop and escalate only genuine YELLOW/RED decisions, unresolved policy conflicts, license restrictions or blockers that prevent compliant continuation.
- No production integration.
- No gameplay ruleset changes.
- No new simulation events.
- No production rig approval.
- No push, merge or deploy.
- No performance ceiling increases.

Use the minimum necessary local commits under existing policy. Preserve all five lane branches and existing work.
Report progress against each work package and prepare the evidence package for Team A review.
End of Team A response.

---

## บันทึกของ PM (ทีม B): สิ่งที่ต้องรักษาระหว่างทำ
- ชุดหลักฐานรวม (หัวข้อ 9) เก็บ**นอก repo** ที่ `C:/SYNES_ASSETS/review/req020-r2/` เพราะ repo เป็น Public และมีภาพอ้างอิงของทีม A, วิดีโอ และ WAV ขนาดใหญ่ ใน repo จะ commit เฉพาะ README/JSON/ภาพเล็ก
- งานหนัก (Blender, Playwright, วิดีโอ, lifecycle/restart-leak) รันทีละงานผ่านตัวล็อก `C:/SYNES_ASSETS/_locks/heavylock.mjs`
- ผล PC แยก 2 แบบ: **PC GPU จริง** (เฉพาะเมื่อ renderer ใน WebGL รายงาน GPU จริง) กับ **PC SwiftShader** และไม่ใช้แทนผลมือถือ
