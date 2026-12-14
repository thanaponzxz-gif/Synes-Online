# How to build good 2D skill effects (package 20)

Date: 2026-12-14. Written in simple words. Everything marked **PROPOSAL FOR TEAM A** is a suggestion, not a decision.
Nothing here changes Meteor timing or damage (DES-R016 stays as is). No pack file, preview or reference picture is stored in this repo.

How to read the labels:
- **Source** = a page I opened or a repo document. **Search snippet** = I only saw the sentence in a search result, not the page. **Unsourced** = my own practice or proposal; test it before trusting it.
- Words: `H` = hero height, about 100 px on screen (ADR-045: 62 px per metre, hero about 100 px). `tick` = 1/30 s (33 ms). `B` = the tick when the game accepts the button press.

## 0. Where the repo documents disagree (ADR-042 and the fire target win)

| Topic | Older text (VFX_STANDARD) | What wins | Note |
|---|---|---|---|
| Normal skills outline | A4.1: flat colour bands, outline only on solid things like rocks | ADR-042: normal skills = cartoon, dark outline, flat colour + soft glow | Outline colour and width in px are not set anywhere (ART_BIBLE says "PROPOSED, no outline px"). Team A must give one value. |
| Fire look | A4.1: flat sharp bands, no outline on pure flame | Owner's fire target (NOTES.md): red edge, orange body, yellow-white core, soft glow, no dark outline | Both agree: no outline on fire. Only the small Fire Bolt is still open, so it has two variants below. |
| Blend | A5: Normal blend mainly; additive only for Core Glow, Halo, Spark, Impact Highlight | Keep A5 | Fire target looks bright; get that from the 4 colour steps + a separate additive halo, not an additive flame body. If Team A wants an additive body, they must change A5. |
| White flash | A5: no full-screen white flash | Keep | "Impact frame" below is local (around the hit), never full screen. |
| Flame piece count | A3: Normal 1-2, Basic 2-3, Advanced 3-5, Ultimate 5-8 pieces | Keep, but the owner's fire target has many layers | Recipes below mark which layers are CORE (count toward A3) and which are OPTIONAL (Team A to decide). |
| Meteor old timing (P=B+6/12/18) | A7 text and the old line in VFX_STANDARD | DES-R016 (ADR-047) | Use the 9-hit table below. |
| Lingering fire | Target shows fire that "keeps burning" | DES-R016: residual fire only [P+1,P+6), scorch [P+3,P+6) | I keep DES-R016. See the open question under Meteor. |

## 1. How good effects of this kind are built

### 1.1 Anticipation (a short, slow build before the fast part)
- Rule: show a small preparation before the release, then make the release fast. The contrast is what makes it feel strong. Sources: [Twelve basic principles of animation](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation) (anticipation "prepares the audience for an action"); [anime FX guide](https://yelzkizi.org/anime-fx-blender-after-effects-tutorial/) ("high contrast ... between slow anticipation and fast releases"; energy blasts get a charging phase before the launch flash).
- In our game the hero's own cast pose is the main anticipation. The effect adds only a small glow at the staff (DES-R016 already says this for Meteor: no extra VFX piece in [0,12)).

### 1.2 Smear (one stretched drawing instead of motion blur)
- A smear is a stretched or doubled drawing that joins point A to point B, usually 1-2 frames. Source: [anime FX guide](https://yelzkizi.org/anime-fx-blender-after-effects-tutorial/). Use it on the first frame(s) of a fast move: a bolt leaving the staff, a dodge, a slash.
- For us: smear = a long teardrop along the travel direction, 1.5 to 3 times longer than the head. Length 1-2 flipbook frames at release, then the normal tail.

### 1.3 Impact frame (one very bright frame at the hit)
- One frame (up to 1-3) at the peak of force, very bright or inverted, "blink-quick". Holding it longer is the mistake. Source: [anime FX guide](https://yelzkizi.org/anime-fx-blender-after-effects-tutorial/); explosions open "with a white/yellow flash frame before the fireball grows" (same page).
- For us: 1 tick, a Core-coloured (#FFF6D8) flash **only around the hit point**, about 1 H wide, additive. No full-screen flash (VFX_STANDARD A5). Do not freeze the simulation: hit-stop changes timing, and sim timing is fixed (ADR-002). For reference only: fighting games freeze 10-15 frames (Guilty Gear Strive lists 11-15, [Dustloop](https://dustloop.com/w/GGST/Attack_Attributes), search snippet) and a game-feel blog suggests 2-4 light / 5-8 medium (not opened, unsourced). We use none of this.

### 1.4 Shape language (what the flame looks like)
- Stylised flame is built from S-swoops, C-shapes and hooks. Wide thick base, thinner tip. Explosions "mushroom and expand". Cut the outline with C-shapes so it is not "a glob of toothpaste"; sharpen points with hooks; mix sizes. Source: [VFX Apprentice, How to draw stylised fire](https://www.vfxapprentice.com/blog/how-to-draw-stylized-fire-flames). Another source: keep stylised edges hard ([Clip Studio tips](https://tips.clip-studio.com/en-us/articles/7721), search snippet).
- Owner's fire target (NOTES.md, my look at the 3 pictures): sharp flame tongues inside a soft glowing edge; broken, uneven double rings flat on the ground; the burst is many times the hero's height (about 40% of screen width). We learn "sharp tongues + soft edge + many sizes of tongue + a ground ring", not the art.
- Rule for all fire: the silhouette must read in black-and-white (ADR-031 check). The flame must never look like the warning ring: a warning ring is a clean closed shape in a fixed style; fire rings are broken, uneven, wobbly.
- Shape per element (unsourced, proposal): fire = tongues and hooks, pointing up; ice = hard angular shards; lightning = zigzag with thin branches; wind = long thin curves; earth = blocky chunks; heal/holy = round motes and soft rings going up.

### 1.5 Number of drawings and timing
- Anime effects are often drawn on 2s or 3s (each drawing held 2-3 frames) with uneven spacing: big jumps to show speed. Smoke can go slower (twos or fours); fast explosions on ones. Source: [anime FX guide](https://yelzkizi.org/anime-fx-blender-after-effects-tutorial/), [VFX Apprentice course page](https://www.vfxapprentice.com/courses/animating-small-2d-fx) (talks about retiming and in-betweens; no numbers).
- Our repo table (VFX_STANDARD A7, a Team A decision, so a source for us): 30 fps = 1 tick per drawing for Core Impact / Meteor Impact; 15 fps = 2 ticks for Fireball, Explosion, Flame loop, Slash; 10 fps = 3 ticks for Smoke, Healing Aura, Magic circle; ground decal = static + fade.
- Good flame loop (unsourced proposal): 4-6 drawings looped at 15 fps (about 0.27-0.4 s), with different tongue shapes each drawing. Burst: 6-8 drawings at 30 fps (6-8 ticks).
- Frame count examples from sources: free explosion with 12 frames at 256x128 px each ([OpenGameArt listing](https://opengameart.org/content/fire-spell-explosion), search snippet). A forum poster says 64 frames on a 4k texture is "pretty standard" for real-time PC effects ([realtimevfx thread](https://realtimevfx.com/t/looking-for-feedback-on-explosion-vfx/29528), search snippet). That is too big for a phone budget here (see section 2).

### 1.6 Hold times (how long a thing stays)
- Impact flash: 1 tick. Smear: 1-2 drawings (2-4 ticks at 15 fps, or 1-2 ticks at 30 fps). Source above.
- Peak of the burst: hold the biggest drawing 1 drawing long, then let it go. Unsourced.
- Hit spark: 4-6 ticks. Big burst: 7 ticks (DES-R016). Per-hit impact in a barrage: 6 ticks (DES-R016).
- Rule of thumb (unsourced): the player must read "what, where, how big" in the first 3 ticks. Everything after is decoration and may be cut first when the screen is crowded.

### 1.7 Secondary motion (things that keep moving after the main move)
- Follow-through and overlapping action: loose parts keep moving after the main body stops; parts move at different speeds. Secondary action supports the main one and must not distract. Source: [Twelve basic principles](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation).
- For us: sparks that drift up and slow down, a tail that lags behind the head, embers that fall after the burst, a flame crown that lifts and splits a few ticks after the impact. "Follow-through (lingering smoke/scorch marks)" is also recommended by the [anime FX guide](https://yelzkizi.org/anime-fx-blender-after-effects-tutorial/).

### 1.8 Dissolve (how the effect leaves)
- Best for a phone: fade alpha and shrink scale over the last frames, and let the last drawings be thin and broken (tongues detach and rise). The anime FX guide only says fire should be "quickly dissipating" ([source](https://yelzkizi.org/anime-fx-blender-after-effects-tutorial/)); it has no dissolve section.
- A noise-threshold dissolve shader is possible but our own standard says: wrapping/scrolling textures sit outside the atlas, each one breaks a batch, and Low allows at most 2 such layers at once (VFX_STANDARD, "UV scroll/dissolve"). So use alpha fade + drawn broken last frames by default (proposal).
- Nothing may stay on screen after the effect ends (DES-R016: cancel clears all visuals).

### 1.9 Light on the ground and on the character
- Warm light thrown on the ground under a fire effect is what makes it feel like it is in the world. The owner's fire target shows a warm tone over the scene and glowing cracks on the ground (NOTES.md items 3 and 5).
- Our rules (repo): one ground light patch per hit, not per piece; start gain Low/Medium/High 0.18/0.24/0.30, night x0.70 (DES-R016). Decorative alpha added on a character at most 0.25 in total, calculated as 1 - product of (1 - alpha) (VFX_STANDARD budget table). So a light on the hero is a faint warm tint for a few ticks, never a coloured block.
- Light must never hide a warning ring, an enemy, or the dodge landing spot. Ground light goes on Layer 1 (under the warning ring, which is Layer 5).

### 1.10 Make pieces from different packs look like one set
Check these 5 things on every piece, in this order (the steps are proposals; the facts quoted come from the sources):
1. **Same pixel scale.** Resize each piece so 1 world metre = 62 px, like the scene. A piece drawn at another scale has a different line weight and grain even if it is the same pack.
2. **Same colour steps (recolour by palette ramp).** Turn every piece to a grey shading mask, then map brightness to the 4 steps of the element (Shadow / Main / Highlight / Core) from VFX_STANDARD A6. A gradient map is the standard tool: it "recolors the art by brightness through a gradient ramp" and keeps lighting and mood the same across a whole sheet ([Prismap gradient-map tool page](https://catkintales.itch.io/prismap), search snippet). A6 also says: the neutral source stays a grey mask, not a flat white shape. Fire ramp: #A52B18 / #FF5A24 / #FFBD45 / #FFF6D8. Ice #225BA8 / #56C9F5 / #B7F1FF / #F0FCFF. Lightning #4B32BD / #876BFF / #BBB4FF / #F3EFFF. Nature #236B43 / #45C976 / #A3EF90 / #E6FFD3. Holy #9A7130 / #FFC857 / #FFE9A0 / #FFFBE9. Lumen #207F84 / #2BB3A3 / #5CF2E6 / #C6FAF6.
3. **Same outline width.** One width in screen px for every outlined piece (normal skills, ADR-042). Packs have different widths, so measure each at final size (count outline px on a few frames). If a pack is off by more than 1 px, scale it a little, or rebuild the outline by growing the silhouette edge only (never fill holes: A6/VFX_STANDARD forbids alpha dilation that closes holes). Unsourced: no web source about outline width was found; my search found none. Fire in the fire-target look has no outline at all.
4. **Same glow.** Use ONE shared soft halo sprite (radial gradient, additive), tinted to the element's Main/Highlight, sized about 1.6x the piece it lights, same alpha for every skill of the same rank. Do not use each pack's own baked glow.
5. **Same speed and same layer order.** All flipbooks run on the 15/30/10 fps table (A7). Ground first, back of the actor second, front of the actor fourth (VFX_STANDARD A3).
Final test (unsourced, my practice): put 6 pieces from different packs on the real ground in one frame, view in colour and in black-and-white at phone size. If one piece stands out by thickness, by sharpness, or by being much brighter, fix that piece, not the others.
Shared-rules advice from another source: common palette per biome, a consistent border style, a constant sprite size ([DEV Community palette guide](https://dev.to/vicero/how-to-enforce-a-consistent-pixel-art-palette-4alo), search snippet).

## 2. Cost on a phone

| Number or rule | Value | Source |
|---|---|---|
| Texture size every device supports | 4096 x 4096 ("effectively all systems") | [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) (opened) |
| Share of phones that support 4096 | about 99.96% overall; Android 8192 only about 4.6% (surveys disagree: another page says Android 4096 = 52%, 8192 = 43%) | [web3dsurvey](https://web3dsurvey.com/webgl/parameters/MAX_TEXTURE_SIZE), search snippet only; data may be old (one page cites about 2020) |
| Our atlas size per tier | Low <= 1024 x 1024; Medium/High <= 2048 x 2048; mipmaps off | repo VFX_STANDARD |
| Memory of one RGBA atlas, no mipmaps | width x height x 4 bytes: 1024^2 = 4 MiB, 2048^2 = 16 MiB | my arithmetic |
| Our VFX texture budget | 8 / 16 / 24 MiB (Low / Medium / High) | repo VFX_STANDARD |
| What that means | one 2048^2 atlas alone fills the whole Medium budget; plan atlases per tier, do not ship one big one | my arithmetic on the two rows above |
| One flipbook cost | frames x width x height x 4: e.g. 8 frames of 256x256 = 2 MiB (before trimming empty space) | my arithmetic |
| Draw calls for VFX | 17 / 25 / 35 | repo VFX_STANDARD |
| Draw call rule | batch; use a texture atlas so more things share one call; no number given ("1000 sprites in a single call" as an example) | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) |
| Overdraw (many see-through layers on the same pixel) | "massive overdraw" with big alpha particles, even if few; keep it as low as possible; use a mesh that follows the visible shape so empty corners cost nothing. No number given | [PowerVR particle guide](https://docs.imgtec.com/performance-guides/graphics-recommendations/html/topics/optimal-particle-rendering-on-powervr.html) (opened) |
| Our overdraw rule | at most 4 layers per pixel; VFX coverage 0.70 / 1.10 / 1.50 of screen; Ultimate 0.35 / 0.55 / 0.80; additive 0.08 / 0.12 / 0.18; Meteor all players together 0.30 / 0.50 / 0.75 | repo VFX_STANDARD, DES-R016 |
| VFX sprites on screen | 64 / 128 / 192 | repo VFX_STANDARD |
| Phone frame rate target | iPhone/Android >= 30 fps all tiers; not measured on a real phone yet | repo; no phone test exists |
| Uploads | upload textures before drawing, not in the middle of the frame; pooled objects, no new texture in the frame loop | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) + repo pooling rule |
| 4096 atlases on old phones | one developer reports micro-stutter on upload (single anecdote) | [html5gamedevs thread](https://www.html5gamedevs.com/topic/14319-sprite-sheet-maximum-size/), search snippet |

Easy rules that follow (proposal): trim empty space around every frame; keep big soft glows as one small gradient sprite scaled up (a 64x64 halo costs 16 KiB, my arithmetic); prefer 6-8 drawings per burst over 30; use transform animation (scale, rotate, fade) on one drawing wherever the shape does not need to change (VFX_STANDARD default).

## 3. Layer recipes. PROPOSAL FOR TEAM A

How to read the tables: ticks start at 0 at press time B and are inclusive-exclusive [start, start+length). Size is measured against `H` (hero height, about 100 px) for the wide side of the piece. "CORE" counts toward the A3 piece limit; "OPT" is an optional extra for Team A to approve. Colour steps = A6 ramp for the element (S = Shadow, M = Main, Hi = Highlight, C = Core). All numbers marked (u) are unsourced proposals to be tested. Sizes (u) except where a repo number is quoted.

Safety rules for every recipe (repo, ADR-039 item 4, VFX_STANDARD A10):
- The warning ring is Layer 5, always on top, never hidden for even one frame. No VFX goes in Layer 5-6.
- VFX on the ground go in Layer 1, behind-actor pieces in Layer 2, front pieces in Layer 4.
- Keep the enemy's face/feet and the player's dodge landing spot clear: nothing opaque or bright covers them. Big bursts are mostly transparent in the middle of the ground footprint or sit above the enemy's head.
- Cumulative decorative alpha on an actor <= 0.25; <= 4 layers per pixel.
- Cut order when the screen is crowded (DES-R016): sparks, then scorch/ground marks, then shorter tail and residual fire. Never cut the core impact or the warning.

### 3.1 Fire Bolt (basic skill; piece limit 2-3 for Basic, 3-5 for Advanced; Team A says which)
I do not know the real cast and flight length of Fire Bolt. Placeholder: release at tick 8, flight 15 ticks, impact at tick 23. If the real values differ, stretch the "travel" block and move impact; the shapes stay the same.

**Variant A: WITH outline (ADR-042 cartoon: dark outline, flat colour, soft glow).** Outline colour: not set by Team A (one deep red-brown, same width on every piece).

| Layer | Start | Len | What | Size | Blend | Colour steps | Count |
|---|---|---|---|---|---|---|---|
| A1 cast glow (staff tip) | 2 | 6 | small ball grows, 0.3 H to 0.5 H | 0.5 H | additive halo | Hi, C | OPT (hero art can carry it) |
| A2 release smear | 8 | 2 | stretched teardrop leaving the staff, 1 drawing | 1.5 H long | normal | S edge, M, Hi, outline | part of A3 |
| A3 bolt head + tail | 8 | 15 | head 0.5 H round with 3 tongues, tail 1.5 H long; 2 drawings looped at 15 fps | 0.5 H head | normal (flat colour) + shared halo | M body, Hi inside, C small core, dark outline | CORE |
| A4 spark trail | 9 | 14 | 3-5 small sparks drop off the tail, drift up, life 8 | 0.06 H each | additive spark | Hi, C | OPT |
| A5 impact burst | 23 | 6 | flipbook 6 drawings at 30 fps: round pop with 4 tongues | 1.4 H | normal | S, M, Hi, C, dark outline | CORE |
| A6 impact flash | 23 | 1 | local bright disc at the hit point | 0.8 H | additive highlight | C | part of A5 |
| A7 ground ring | 23 | 8 | broken flat ring expands 0.5 H to 1.4 H, fades | 1.4 H | normal, Layer 1 | S, M | OPT |
| A8 scorch mark | 26 | 18 | small dark mark with 2 glowing cracks, fade out | 0.8 H | normal, Layer 1 | S, tiny Hi | OPT |
| A9 ground light | 8 | 20 | warm soft patch moves with the bolt, then stays at the hit and fades | 0.9 H | additive, Layer 1, alpha 0.18 | M | OPT |

**Variant B: NO outline (follows the owner's fire target: layered, glowing, no dark outline).** Same timing, bigger and more layered.

| Layer | Start | Len | What | Size | Blend | Colour steps | Count |
|---|---|---|---|---|---|---|---|
| B1 cast glow | 2 | 6 | soft glow plus 3 small tongues at the staff | 0.6 H | additive halo | M, Hi | OPT |
| B2 release smear | 8 | 2 | stretched flame teardrop | 2 H long | normal | S edge fading to M, Hi | part of B3 |
| B3 bolt body | 8 | 15 | a flame ball with 4 colour layers stacked: red edge (largest), orange body (about 70% of the red), yellow (about 45%), near-white core (about 20%); tongues trail back; 4-5 drawings at 15 fps, tongue shapes differ each drawing | 0.7 H head, 2 H long with tail | normal for the 3 outer steps, small additive core | S, M, Hi, C | CORE |
| B4 halo | 8 | 15 | shared soft halo behind the bolt | 1.4 H | additive, alpha 0.35 | M | CORE (shared piece) |
| B5 sparks | 9 | 14 | 5-8 embers, mixed sizes, drift up and slow down | 0.04-0.08 H | additive | Hi, C | OPT |
| B6 impact burst | 23 | 7 | flipbook 7 drawings at 30 fps: round pop that splits into 5-6 tongues which rise; the same 4 colour steps | 2 H | normal + additive core | S, M, Hi, C | CORE |
| B7 impact flash | 23 | 1 | local white-yellow flash (impact frame) | 1 H | additive | C | part of B6 |
| B8 ground ring | 23 | 10 | broken uneven double ring flat on the ground, expands 0.6 H to 2 H, tongues on the ring | 2 H | normal, Layer 1 | S, M, Hi | OPT |
| B9 burn-on | 25 | 10 | small flame loop on the hit spot, 3 drawings at 15 fps, shrinks away | 0.6 H | normal | S, M, Hi | OPT |
| B10 scorch + cracks | 26 | 20 | dark mark, 3 cracks with a faint glow | 1.1 H | normal, Layer 1 | S, Hi | OPT |
| B11 ground light | 8 | 22 | warm patch under bolt, then at hit | 1.4 H | additive, Layer 1, 0.18 | M | OPT |
| B12 hero tint | 6 | 6 | faint warm tint on the hero at release | whole hero | additive | M, alpha 0.08 | OPT (inside the 0.25 limit) |

Notes: Variant B has more layers than the A3 limit, as the owner's target does. If Team A keeps the limit, use only the CORE rows (B3, B4, B6) and keep B7 inside B6. Both variants keep the bolt flat on the same ground line as the hero's feet and never cover the enemy it flies at (the head stops at the enemy's body edge; the burst is centred on the enemy's chest, mostly above its feet).

### 3.2 Meteor (Ultimate; timing from DES-R016, NOT changed)
Fixed by DES-R016 (ADR-047): charge [0,12); release 12; waiting [12,56); big burst 56 (life 7 ticks); 8 hits at 63 / 70 / 76 / 83 / 89 / 96 / 103 / 109 (life 6 ticks, 0.60 of the first burst); end and clear 117. Damage 48 + 8 x 9 = 120. Radius 4.5 m = about 280 px = 2.8 H, so the full footprint is about 5.6 H wide. Pieces: Low 6, Medium/High 8 groups. Head/tail 3 ticks before each hit. Residual fire [P+1,P+6), scorch [P+3,P+6), ground light P to P+3 (one patch per hit). Ground sign [0,117) is not a closed ring and does not shrink.
Fire look follows the owner's fire target (no outline, 4 colour steps, soft glow, bright core). It must still look different from the warning ring by shape, line, pattern and rhythm (ADR-031).

| Layer | Start | Len | What | Size | Blend / layer | Colour steps | Group |
|---|---|---|---|---|---|---|---|
| M1 ground sign | 0 | 117 | open broken double arc pattern on the lock spot; fades in [0,12) to thin, steady [12,56) at alpha 0.5, brighter at hits, fades out [110,117) | 5.6 H wide, flat | normal, Layer 1 | S, M (thin Hi dashes) | 1 |
| M2 charge glow | 0 | 12 | small glow at the staff, from the hero's cast art (DES-R016 says no extra VFX piece) | 0.3 to 0.6 H | additive halo | Hi, C | hero art, not counted |
| M3 head and tail (first) | 48 | 8 | rock head with 3 lobes falls in from above, long tail; smear 1 drawing at entry; 4 drawings at 15 fps | head 1.2 H, tail 3 H | normal + halo, Layer 4 | S, M, Hi, C | 2 |
| M4 big burst | 56 | 7 | flipbook 7 drawings at 30 fps: biggest 3-petal flame crest, 4 colour layers, tongues rise on drawings 4-7 | up to 5.6 H wide at the ground footprint, about 4 H tall; centre transparent enough to see the ground | normal for S/M/Hi, small additive core | S, M, Hi, C | 3 |
| M5 burst flash | 56 | 1 | local impact frame, 1 tick | 1.5 H | additive | C | with M4 |
| M6 hit head/tail (each) | P-3 | 3 | short head and tail, 1.0 H head, 2 H tail | | normal, Layer 4 | S, M, Hi | 2 (reuse M3 art, smaller) |
| M7 hit impact (each) | P | 6 | 0.60 of the burst: 6 drawings at 30 fps | up to 3.4 H | normal + additive core | S, M, Hi, C | 4 |
| M8 residual fire (each) | P+1 | 5 | small flame loop of the pack's 8 source drawings, opacity falling | 1.2 H | normal, Layer 1-2 | S, M, Hi | 5 |
| M9 scorch (each) | P+3 | 3 | dark mark with glowing cracks (static, fades) | 1.6 H | normal, Layer 1 | S, tiny Hi | 6 |
| M10 ground light (each) | P | 3 | one warm patch per hit | 4 H wide soft | additive, Layer 1; gain 0.18 / 0.24 / 0.30 (Low/Med/High), night x0.70 | M | 7 |
| M11 sparks | P | 8 | 6-10 embers rising, life 8, per hit | 0.04-0.08 H | additive | Hi, C | 8 (cut first) |
| M12 end tail | 109 | 8 | last burst thins, no new ball | | fades | S, M | within M7 |

- Low keeps groups 1-6 and drops sparks and scorch (the cut order above). I chose this reading; DES-R016 only gives the cut order.
- Hits are 6-7 ticks apart and each impact lives 6 ticks, so from tick 56 to 115 a burst is always on screen: this is how the "fire that keeps burning" of the target is reached without changing any timing.
- Open question for Team A: the target keeps scorch and fire on the ground longer than DES-R016 allows. I did not change it. If wanted, scorch could stay faintly until 117 (looks only, no timing change); that needs a ruling.
- Check list: first burst coverage <= the Meteor budget (0.30 / 0.50 / 0.75 of the screen for all players together); the warning ring of any enemy inside the area stays visible (the burst is drawn with a see-through centre and an uneven edge; a red/orange ring from an enemy is separate and on top).

### 3.3 Dodge warp (magic line; ADR-039 item 4)
Rules from ADR-039: the mage warps a short way in the chosen direction, fades out at the start, appears at the end, with a short spark or light trail so the direction can be read. The warp does not cross walls or blocked ground. Dodge takes 9 ticks, invulnerable ticks 0-8, cooldown 24 (DES-R016 text). The look is only a picture; the dodge result comes from the combat rules.
Element colour: Lumen or Neutral (u); not chosen by Team A yet.

| Layer | Start | Len | What | Size | Blend / layer | Colour steps | Count |
|---|---|---|---|---|---|---|---|
| D1 vanish | 0 | 4 | hero sprite fades and shrinks to a thin vertical line of light at the start spot | hero height | normal fade | Hi, C | CORE |
| D2 start spark | 0 | 4 | small burst of 6 light shards, 2 drawings | 0.7 H | additive | Hi, C | OPT |
| D3 path streak | 1 | 7 | thin line from start to end, 0.08 H wide, brightest at the end, fades from the start side; alpha <= 0.5; smear style | along the path | additive halo, Layer 1 | M, Hi | CORE |
| D4 arrival flash | 5 | 3 | short flash at the end, under and behind the hero (Layer 1-2), small | 0.8 H | additive | Hi | OPT |
| D5 reveal | 5 | 4 | hero fades in from a thin line to the full sprite | hero height | normal | none | CORE |
| D6 arrival sparks | 6 | 6 | 4 motes float up from the end spot, life 6 | 0.05 H | additive | Hi, C | OPT |

Must not hide: the landing spot stays readable. Nothing opaque covers the end spot or the hero as it appears, and D4 is below the hero's feet. The path streak stays thin and above the ground, and it must stop before the landing spot (about 0.3 H short). The old spot keeps D2 for only 4 ticks.
(For the physical line: replace D1-D5 with 3-4 hero afterimages along the path, each 0.5 alpha less than the last, fading over 8 ticks; they are pictures only. Not detailed here.)

### 3.4 Heal
Colour: Holy (#9A7130 / #FFC857 / #FFE9A0 / #FFFBE9) or Nature (u). Fps: 10 (3 ticks per drawing; VFX_STANDARD A7 healing aura). Heal is on the hero, calm, readable, no big flash.

| Layer | Start | Len | What | Size | Blend / layer | Colour steps | Count |
|---|---|---|---|---|---|---|---|
| H1 cast swirl | 0 | 6 | small ring of light at the hands, rises | 0.4 H | additive | Hi, C | OPT |
| H2 aura back | 3 | 30 | soft column behind the hero, slow soft wavy bands rising | 1.2 H wide, 1.8 H tall | normal, Layer 2, alpha 0.3 | M, Hi | CORE |
| H3 aura front | 3 | 24 | thin rising ribbon in front of the hero, only the outer edges; alpha 0.15 so the hero stays visible | 1.0 H | normal, Layer 4 | Hi | OPT |
| H4 motes | 4 | 28 | 8-12 round motes rise and sway, different speeds, life 20 | 0.04-0.08 H | additive | Hi, C | CORE |
| H5 ground circle | 0 | 30 | soft round soft-edged pad under the hero, fades in 6, out 12; not a warning ring: no hard edge, no tick marks, not red/orange | 1.6 H | normal, Layer 1, alpha 0.3 | M | OPT |
| H6 pulse | 6 | 3 | one slightly brighter moment at the strongest point | whole hero | additive, alpha 0.08 | Hi | OPT |

Alpha on the hero: H2 is behind the hero, so the hero covers it and it adds nothing on the hero. H3 (0.15) and H6 (0.08) together give 1 - (0.85 x 0.92) = 0.22, under the 0.25 limit. Check with the real alpha tool.

### 3.5 Normal hit (the strike lands; A3 limit 1-2 pieces)
Tick 0 = the sim's hit tick (VFX must be within 1 tick of it, VFX_STANDARD A7). Element colour from the weapon or skill.

| Layer | Start | Len | What | Size | Blend / layer | Colour steps | Count |
|---|---|---|---|---|---|---|---|
| N1 spark burst | 0 | 5 | flipbook 5 drawings at 30 fps: a star-shaped pop with 5-6 shards that fly out; outline for ADR-042 | 0.7 H | normal | S, M, Hi, C | CORE |
| N2 flash | 0 | 1 | tiny local impact frame | 0.4 H | additive | C | inside N1 |
| N3 slash smear | 0 | 2 | curved stroke along the hit direction | 1.0 H | normal | Hi, outline | OPT |
| N4 enemy flash | 0 | 2 | enemy sprite turns bright for 2 ticks (tint only, the sprite is not hidden) | enemy size | additive tint | C | OPT |
| N5 sparks | 1 | 6 | 3-4 small bits fly off and fall | 0.05 H | normal | Hi | OPT |
The pop sits on the enemy's body, off the feet row, so the enemy and any ring under it stay readable. No ground light for normal hits.

### 3.6 Monster death
Tick 0 = the tick the sim marks the monster dead. All visuals end by tick 20; then nothing is left (sim has removed the monster).

| Layer | Start | Len | What | Size | Blend / layer | Colour steps | Count |
|---|---|---|---|---|---|---|---|
| X1 hit flash | 0 | 2 | monster tints bright, then back | monster size | additive tint | C | CORE |
| X2 body fade | 2 | 10 | monster shrinks 100% to 60% and fades; last 3 drawings are broken pieces; no shader needed | monster size | normal, alpha fade | its own | CORE |
| X3 puff | 2 | 10 | burst of 6-8 small puffs or embers out, in the monster's colour | 1.2 x monster size | normal | its colour steps | CORE |
| X4 ground ring | 3 | 8 | small flat ring expands under the monster, fades | 1.2 x monster width | normal, Layer 1, alpha 0.3 | M | OPT |
| X5 motes up | 4 | 14 | 3-5 motes rise from the body | 0.05 H | additive | Hi | OPT |
| X6 shadow | 0 | 12 | the ground shadow shrinks away with the body | monster footprint | normal | dark | CORE |
Must not hide: no piece grows past 1.5 x monster size (so neighbouring enemies and their warning rings stay visible), and the loot or drop spot is not covered after tick 12.

## 4. What is not tested
- No effect from this file has been drawn, run or measured. No phone (Android or iPhone) and no PC run. All sizes marked (u) and all fire-tongue counts are proposals.
- Phone numbers: the texture limits come from web pages and search snippets, one of which cites data from about 2020, and the two survey pages disagree. A real device check is still needed.
- Fire target is understood only from 3 still pictures and the owner's note (NOTES.md), not from the moving clip.
- Pages I opened: VFX Apprentice stylised fire, PowerVR particle guide, MDN WebGL best practices, VFX Apprentice course page, the anime FX guide (yelzkizi), Wikipedia 12 principles. Pages used only through search snippets are labelled "search snippet" above.
