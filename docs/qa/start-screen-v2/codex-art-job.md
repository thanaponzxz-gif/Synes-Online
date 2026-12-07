Synes Online start screen v2: painted backgrounds (image generation). One job, 4 images. Owner mockup 2026-12-07 "12 Twilight Violet" (attached image; team A picked it, it is the design). The badge "12 ทไวไลต์ไวโอเลต" in the corner of the mockup is a board label: ignore it.

Make BACKGROUNDS ONLY. The game draws the logo, all text, the hero, the class buttons, the magic circle, the progress bar and every UI piece itself.
So in every image: NO text, NO letters, NO numbers, NO logo, NO watermark, NO UI frames or buttons, NO people or characters, NO magic circle.

Style: the same painterly stylized fantasy mobile-game look as the attached mockup, twilight night, soft glow, rich but calm.
Palette: deep navy-violet base (#1D2340 to #2A2560), violet #A78BFA glow and haze, cherry-blossom pink #FF9EC7 trees and petals, small warm gold #FFC857 only for distant lit windows, a few cyan #5CF2E6 sparkles. Never make orange (#FF7A1A) or red (#FF3355) a visible colour.

1. bg_title_land_v01.png, landscape 1536x1024 (the game shows the middle 1536x710 band on a 844x390 phone; keep everything important between 15% and 85% of the height).
   The mockup's left panel without any UI: twilight violet sky with a few stars, cherry-blossom trees framing the LEFT and RIGHT edges with branches reaching in at the top corners, falling petals, small glowing pink flowers in the bottom corners, soft violet mist. The left-centre (x 10-45%) and the centre-right (x 50-90%) stay calmer and a little darker: the hero stands on the left, the class buttons and start button sit right of centre.
2. bg_title_port_v01.png, portrait 1024x1536: the same scene recomposed for a tall phone (390x844): blossom branches over the top corners, petals, flowers along the bottom, the middle column calm and darker.
3. bg_loading_land_v01.png, landscape 1536x1024 (same visible band rule): the mockup's right panel without any UI: a calm twilight lake across the lower middle with long violet and pink reflections, cherry-blossom trees framing both sides, a small distant castle silhouette with a few warm gold windows in the right third (x 62-82%, above the water line), a thin crescent moon in the upper right, stars, dark hills far away, glowing flowers in the bottom corners. The centre (x 25-75%, y 15-75%) calm: the stage name and the loading bar go there.
4. bg_loading_port_v01.png, portrait 1024x1536: the same lake scene recomposed tall: moon top-right, blossom branches over the top corners, castle small in the middle-right above the water, lake in the lower-middle band, flowers along the bottom, the centre column calm.

Rules:
- One generation per image; at most one retry per image, only if it shows text, a person, a UI element or orange/red.
- Save each as PNG in this folder (the current working directory) with exactly the names above, and nothing else except PROVENANCE.md.
- PROVENANCE.md: for each file the tool and model used, the exact prompt you sent, the date, and the pixel size. Write it with apply_patch or a plain file write (never pipe text through PowerShell: Thai and symbols get lost).
- Do not touch any git repository and do not run the game.
- End with one short line per file: name, size, OK or the problem.
