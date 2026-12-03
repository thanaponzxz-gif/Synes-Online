<!-- Brief template for Codex (Asset Production, ADR-017): paint one class's 5 skill-button pictures to the look-A design image.
     Copy, replace KNIGHT / the 5 subjects / the colours with the class's (skills: docs/design/REQ-035-hud-look-a-prismatic.md table),
     run: codex exec -s workspace-write -C <worktree> -o <result.md> - < brief.txt   then: node tools/art/skill-icons/import.mjs assets/_inbox/ui_skill_<class>_*_v02.png -->

You are Codex in the Synes Online team, role: Technical Art / Asset Production. The design is ALREADY decided by the design team:
the owner's mockup C:/SYNES_ASSETS/reference/owner-ui-2026-12-03b/ref-A-prismatic.webp (look at it closely). Do not write any design document.

TASK: with your image generation tool, paint the KNIGHT's 5 skill-button pictures so they look like the skill circles and the attack
circle in that mockup: hand-painted glowing energy, ONE bold readable subject per picture, rich dark background inside the circle,
soft dark vignette at the rim, crisp at 60 px on a phone. No frame/ring, no text, no numbers, no letters, no UI.

1. ui_skill_knight_atk_v02.png  basic attack: a steel sword with a lumen-cyan sweep (like the mockup's big attack button)
2. ui_skill_knight_s1_v02.png   "spinning slash": a sword spinning a full golden circle of slash light around itself
3. ui_skill_knight_s2_v02.png   "judgement strike": a sword driving straight down in a heavy golden beam of light, impact burst below
4. ui_skill_knight_s3_v02.png   "oath circle": a glowing golden holy circle of runes on the ground with light rising from it
5. ui_skill_knight_ult_v02.png  "bastion bell": a large golden bell ringing with a sky-blue shield dome / shockwave around it

Colours: gold, sky blue, lumen cyan #5CF2E6, white highlights, deep navy background. NEVER orange or red (the game reserves
#FF7A1A and #FF3355 for enemy warnings; avoid saturated orange/red anywhere, glows included). Original artwork, no copying of other games.

OUTPUT: each picture 512x512 PNG; the art fills a centred circle of diameter 512, fully transparent outside that circle. Save into
assets/_inbox/ with exactly the names above, plus assets/_inbox/ui_skill_knight_v02.provenance.json: [{file, tool, prompt, size}].
Write files with apply_patch or a small .js script (never pipe text through PowerShell). Do not edit any other file, do not commit,
do not install anything. Keep the run lean. Final message: the file list only.
