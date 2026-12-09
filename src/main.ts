// Synes Online client bootstrap: start screen → run loop → results. Lifecycle: app switch, offline, context loss.
import './style.css';
import { loadShakeStrength, saveShakeStrength, type ShakeStrength } from './seyrin/screenShake.ts';
import { withUltFeel, holding } from './seyrin/ultFeel.ts';
import { World, type SimEvent } from '../shared/sim/world.ts';
import { InputLog } from '../shared/sim/input.ts';
import { TICK } from '../shared/data/tuning.ts';
import { rankFor } from '../shared/rules/reward.ts';
import { View } from './render/view.ts';
import { loadKit, kitLoaded, loadKitExtra, loadEnvLib } from './render/models.ts';
import { loadForest } from './render/forest.ts';
import { addWindleafPieces } from './render/windleaf.ts';
import { addFrostPieces } from './render/frostDress.ts';
import { spireLook } from './render/arena.ts';
import { TIERS, guessTier, loadPref, savePref, AdaptiveResolution, type QualityPref } from './render/quality.ts';
import { StillFrame } from './render/stillFrame.ts';
import { FrameCap, PHONE_FPS, capOn, loadCapSaved, saveCap } from './render/frameCap.ts';
import { PerfSession, formatPerf } from './qa/perfSummary.ts';
import { fullscreenState, toggleFullscreen, isStandalone, heldOrientation, type FsDoc, type FsOrientation } from './ui/fullscreen.ts';
import { toneById, CANYON_TONE, GOLDBELL_TONE, SUNBLOOM_TONE, FROST_TONE, WINDLEAF_TONE } from './render/tones.ts';
import { Input } from './input.ts';
import { attachCamGestures } from './ui/camGesture.ts';
import { WIDE_CAM, WIDE } from './render/look.ts'; // wide camera plan set A (`?cam=wide`): its pinch range
import { Hud } from './ui/hud.ts';
import { DpsMeter, loadDps, saveDps } from './ui/dpsMeter.ts';
import type { FKind } from './ui/floatCore.ts';
import { ButtonFade } from './ui/buttonFade.ts';
import { ObjectiveBox, SceneGuard } from './ui/objective.ts';
import { BrushUi } from './ui/brush.ts';
import { TitleV2, titleV2On, stageLabel, TIPS, type PickInfo } from './ui/titleV2.ts';
import { Sfx } from './audio.ts';
import { Net, type RunTicket } from './net.ts';
import { LootUi } from './ui/vault.ts';
import { rewardHtml } from './rewardText.ts';
import { offlineFarm } from './offlineVault.ts';
import { variantFromQuery } from '../shared/sim/variant.ts';
import { rulesetFromQuery, isNinja, skillAimFor, packRulesetOf, NINJA_RULESET, NINJA_HUNT_RULESET, NINJA_STAGE2_FROST_RULESET, NINJA_STAGE3_RULESET, NINJA_STAGE4_RULESET, NINJA_STAGE5_RULESET, NINJA_WINDLEAF_RULESET, type Ruleset } from '../shared/sim/ruleset.ts';
import { destLabel, stage, stageKeyOf, parseDest, townOf, type Dest, type StageKey } from './hub/route.ts';
import { HubProgress } from './hub/progress.ts';
import { ninjaQaAllowed } from './seyrin/gate.ts';
import { bossPictureFor } from './boss/profile.ts';
import type { SeyrinHero } from './seyrin/ninjaHero.ts';
import { Bot } from '../tests/bot.ts';
import { AutoBar, AutoPanel } from './ui/autoPanel.ts';
import { AUTO_KINDS, autoShown, defaultAuto, packAuto, type AutoSettings } from '../shared/sim/auto.ts';
import { dist } from '../shared/sim/math.ts';
import { numberClockInput } from './ui/numberClock.ts';
import { hasWarp, warpTo, warpText, warpSpot, warpUrl, arrivedByWarp, withoutWarp, WarpTrigger, type WarpCardText } from './stageWarp.ts';
import { installInkVars } from './ui/brushCard.ts';
import { playWarpWhoosh } from './sound/warpWhoosh.ts';
import type { TickInput } from '../shared/sim/input.ts';

// flags: ?debug / ?bot etc. locally; artifact hosting only passes a plain #name, so mirror a few as hashes
declare const __BUILD__: string;
declare const __SEYRIN_LAN__: boolean; // dev server started with SYNES_SEYRIN_LAN=1 (home Wi-Fi playtest)
declare const __SEYRIN_PUBLIC__: boolean; // built with SYNES_SEYRIN_PUBLIC=1: the owner's public Seyrin test page (2026-11-28)
const NINJA_OK = import.meta.env.DEV || __SEYRIN_PUBLIC__; // false in the normal published build: its bundle carries no ninja code
{ // start-flow 1d: the code arrived: the page's own watchdog (index.html) stands down; if it already fired, its reload tap is taken back
  const w = window as unknown as { __synesBooted?: boolean; __synesWatch?: number }; w.__synesBooted = true; clearTimeout(w.__synesWatch);
  const b = document.querySelector<HTMLButtonElement>('#btn-start'); if (b?.onclick) { b.onclick = null; b.disabled = true; b.textContent = 'กำลังโหลด…'; }
}
const Q = new URLSearchParams(location.search);
// ?combo=A|B|C, ?combo=1 = old combat-1 (default combat-2 = owner pick A); ?ruleset=ninja-roam-1 = dev server on this machine only
let seyrin: SeyrinHero | null = null; // dev playtest only (never set in a published build)
let heroReady: (() => Promise<void>) | null = null; // the title-card character pick (ninja rulesets only); startGame waits for its body
let ninjaFx = false;
let bossFx: { onEvents(evts: SimEvent[], w: World): void } | null = null; // W2-G `?bossfx=v2` boss presentation (visual only, Prismback only)
let hudSkin2: { update(w: World, stage?: { renderer: unknown; scene: unknown }): void; names(s: readonly [string, string, string, string]): void } | null = null; // DES-013 step A (Seyrin review page only)
let hudP: { update(w: World): void; setClass(cls: string): void } | null = null; // HUD look A "Prismatic" layer (owner 2026-12-03); look B = Bold Toon
let hudPortrait: { update(w: World, stage?: View): void } | null = null; // portrait play (owner 2026-12-04): boss bar picture + HP numbers, both HUD looks
// DES-050: `let`: in the hub flow a warp sets the stage of the next run (the page keeps its sound, full screen and loaded files)
let ruleset: Ruleset = __SEYRIN_PUBLIC__ || (import.meta.env.DEV && ninjaQaAllowed(true, location.hostname, Q, __SEYRIN_LAN__)) ? (Q.get('stage') === '2' ? NINJA_STAGE2_FROST_RULESET : Q.get('stage') === 'windleaf' ? NINJA_WINDLEAF_RULESET : Q.get('stage') === '3' ? NINJA_STAGE3_RULESET : Q.get('stage') === '4' ? NINJA_STAGE4_RULESET : Q.get('stage') === '5' ? NINJA_STAGE5_RULESET : Q.get('hunt') === '0' ? NINJA_RULESET : NINJA_HUNT_RULESET) : rulesetFromQuery(Q); // DES-038: stage 1 = ninja-roam-2 (forest groups, 30 kills open the way); ?hunt=0 = the old ninja-roam-1 // owner 2026-12-04: ?stage=2 = stage 2 frost lake (DES-023), ?stage=windleaf = the windleaf forest (DES-017 graybox, the owner's stage 3; its number waits for the owner)
/** DES-043 pack leaders (team A, owner "Approve DES-043" 2026-12-07): ?leader=1 plays stage 1 / 2 / the wind-leaf forest on their leader
 *  rulesets (ninja-roam-3 / ninja-stage2-3 / ninja-windleaf-2). `ruleset` stays the stage's own: pictures, sounds and tone are the stage's;
 *  the sim, the server run and the trial vault use `simRuleset`. Not the default yet (lane/pack-leader handoff in docs/HANDOFF.md). */
const LEADER = NINJA_OK && Q.get('leader') === '1';
/** the sim's ruleset for a stage (DES-050: follows `ruleset` when a warp changes the stage) */
const simFor = (rs: Ruleset): Ruleset => (LEADER && isNinja(rs) ? packRulesetOf(rs) : rs);
let simRuleset = simFor(ruleset);
const FREE_ULT = NINJA_OK && isNinja(ruleset) && Q.get('ult') === '1'; // DES-028 par.4 (owner 2026-12-03): the ult is earned by fighting; ?ult=1 = always full (QA shots only)
const WARP_ARRIVAL = NINJA_OK && arrivedByWarp(Q); // owner 2026-12-07: this stage was opened by the stage 1 warp gate (stageWarp.ts)
const NINJA_METER_MAX = 100; // NINJA.meter.max in shared/data/tuning.ts (not imported: the public bundle keeps the ninja numbers in their lazy chunk)
const variant = variantFromQuery(Q);
/** DES-031: the mage look fights with the bolt (set by the character pick below) */
let dpsMeter: DpsMeter | null = null;
let pickedKnight: () => boolean = () => false;
let pickedClass: () => 'barbarian' | 'ranger' | 'rogue' | 'rogue_hooded' | undefined = () => undefined;
let pickedMage: () => boolean = () => false; // ?dodgecd=0.87 &start=boss ; invalid -> default
for (const h of ['debug', 'offline']) if (location.hash === '#' + h) Q.set(h, '1');
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const canvas = $<HTMLCanvasElement>('#game');
/** perf set A1 (docs/qa/perf-stage1): a paused scene is drawn once, not 60 times a second (the picture is the same) */
const stillFrame = new StillFrame();
const perf = { bootMs: performance.now(), readyMs: 0, firstPlayFrameMs: 0, kit: false };
const sfx = new Sfx();
// Sound v2 (src/exp/sfxV2.ts) is the default since 2026-12-03 (ADR-020: no work hidden behind a flag); ?sfx=v1 = the old sounds. ?sfxlab=1: audition lab.
let v2: import('./exp/sfxV2.ts').SfxV2 | null = null;
if (Q.get('sfx') !== 'v1') import('./exp/sfxV2.ts').then((m) => { v2 = new m.SfxV2(sfx); sfx.tap = () => v2!.tap(); (window as any).__sfxV2 = v2; });
if (Q.has('sfxlab')) import('./exp/sfxLab.ts').then((m) => m.openSfxLab(sfx));
// owner 2026-12-04: rock / ice shatter sounds + the stage's ambience bed (src/sound/lane.ts; ?rocksfx=0 / ?amb=0 = off). Reads the world only.
let lane: import('./sound/lane.ts').SoundLane | null = null;
let bootReady = false; // owner 2026-12-05: the real combat sounds (src/sound/realSfx.ts) are fetched only once the start button is ready
import('./sound/lane.ts').then((m) => { lane = new m.SoundLane(sfx, { look: () => seyrin?.look?.() ?? null, camYaw: () => view.camYaw }); (window as any).__soundLane = lane; if (world) lane.onRun(world); if (bootReady) lane.prefetch(); });
const net = new Net();
const view = new View(canvas);
const hud = new Hud();
const btnFade = new ButtonFade((x, y, z, out) => view.project(x, y, z, out));
const lootUi = new LootUi(net, (x, y, z, out) => view.project(x, y, z, out)); // DES-037 par.H: bag button, kill note, vault page
const objBox = new ObjectiveBox($('#objective'), (x, y, z, out) => view.project(x, y, z, out), () => $('#banner').classList.contains('show'), $('#hint')); // DES-036 par.C
/** DES-036 par.C: the result card's class name and the five slot names (attack, 1, 2, 3, ult) of the picked character */
let runClassTh = 'Wayfarer'; let runNames: readonly string[] = ['ตีธรรมดา', 'สกิล 1', 'สกิล 2', 'สกิล 3', 'อัลติ'];
let runClassId: string | undefined; // BRUSH HERO: the picked KayKit class, for the result card's hero picture
const brushUi = new BrushUi(hud.floaters, Q); // BRUSH HERO (owner 2026-12-05): brush damage numbers by default, "แบบเดิม" in the pause menu
// start screen v2 "Twilight Violet" + loading screen (owner mockup 2026-12-07; ?title=v1 = the old title card, no loading screen)
const title2 = titleV2On(Q) ? new TitleV2(import.meta.env.BASE_URL) : null;
// DES-050 (team A, owner approved 2026-12-07): start screen -> "เข้าเมือง" -> the hub "แคมป์ลูเมน" (src/hub) -> a warp -> the stage;
// "กลับเมือง" comes back. Ninja builds with the v2 loading screen only; ?hub=0 = straight into the stage as before; QA starts skip it.
const HUB_ON = NINJA_OK && isNinja(ruleset) && !!title2 && Q.get('hub') !== '0' && !Q.has('bot') && !Q.has('autostart') && !Q.has('study') && Q.get('seyrin') !== 'preview' && Q.get('vfxlab') !== '1';
const START_TEXT = HUB_ON ? 'เข้าเมือง' : title2 ? 'เริ่มผจญภัย' : 'แตะเพื่อเริ่มผจญภัย';
/** the picked class as the loading screen shows it (builds without the picker: the HUD's own name for the player) */
let curPick: PickInfo = { id: 'knight', th: 'นักเดินทาง', weapon: '' };
/** the boss / stage wrappers that finish after the start button is ready (1c): how far they are, for the loading % */
let restFrac = 0;
/** one painted frame before a long synchronous step (the level build), so the loading % on screen is current; never waits long */
const nextPaint = () => new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });
const titleGuard = new SceneGuard((x, y, z, out) => view.project(x, y, z, out)); // the look-A stage plaque fades over the hero / enemies / warnings
const input = new Input($('#stick-zone'), $('#stick-base'), $('#stick-knob'));
attachCamGestures(canvas, view, () => input.press('attack'), WIDE_CAM ? WIDE.zoom : undefined); input.camYaw = () => view.camYaw; // owner 2026-11-30: drag / pinch empty screen to turn / zoom
input.bindButton($('#btn-attack'), 'attack', true);
input.bindButton($('#btn-dodge'), 'dodge');
input.bindButton($('#btn-skill'), 'skill');
input.bindButton($('#btn-skill2'), 'skill2');
input.bindButton($('#btn-skill3'), 'skill3');
// ult is locked in this step: UI-only message, no sim input (DES-001 §3, Q6)
$('#btn-ult').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); hud.showBanner('อัลติจะปลดล็อกในอัปเดตถัดไป', 1.8); });
input.bindButton($('#btn-potion'), 'potion');

// ---- Auto attack (DES-001 §4). autoSet = the UI's copy of the settings; every change goes through Input.queueAuto so it rides on the next
// TickInput and ends up in the input log (the server replays the same Auto). Only `enabled` is mirrored back from the sim (boss area / death turn it off).
let autoSet: AutoSettings = defaultAuto();
const sendAuto = (next: AutoSettings) => { autoSet = next; input.queueAuto(packAuto(autoSet)); };
/** DES-025: with the ninja rules Auto uses slots 1-2 only (both on by default); slot 3 is pressed by hand */
let autoManual3 = false;
const HOLD_TH: Record<string, string> = { inside: 'ออโต้หยุดเดิน: อยู่ในวงเตือน · หลบเอง', path: 'ออโต้หยุดเดิน: ทางมีวงเตือน' };
// DES-031 par.A: why Auto stands although it is on
const WAIT_TH: Record<string, string> = { cleared: 'ออโต้รอ: มอนในพื้นที่หมด · เดินต่อเอง', filtered: 'ออโต้รอ: ไม่พบเป้าตามเงื่อนไข', blocked: 'ออโต้รอ: ทางไปเป้าถูกกั้น' };
const autoNote = (w: World): string => {
  const a = w.auto as { hold?: string; wait?: string; paused?: boolean; s: { enabled: boolean } };
  if (!a.s.enabled) return '';
  if ((w as unknown as { ns?: { down?: unknown } }).ns?.down) return 'ออโต้พัก: รอคุณกดคืนชีพ';
  return HOLD_TH[a.hold ?? ''] ?? WAIT_TH[a.wait ?? ''] ?? '';
}; // DES-025 §8
const autoBar = new AutoBar($('#auto-bar'), $('#btn-auto'));
const nearKinds = () => { let m = 0; if (world) for (const e of world.actors) { const i = (AUTO_KINDS as readonly string[]).indexOf(e.kind); if (i >= 0 && e.alive && dist(e.x, e.z, world.player.x, world.player.z) < 30) m |= 1 << i; } return m; };
const autoPanel = new AutoPanel($('#auto-panel'), () => autoSet, sendAuto, nearKinds);
$('#btn-auto').addEventListener('click', () => { if (state !== 'playing' || !world) return; sfx.tap(); sendAuto({ ...autoSet, enabled: !autoSet.enabled }); });
$('#btn-auto-set').addEventListener('click', () => { if (state !== 'playing' || !world) return; sfx.tap(); autoPanel.render(); pause('auto'); });
$('#btn-auto-close').addEventListener('click', () => { sfx.tap(); resume(); });

let pref: QualityPref = loadPref();
let tierName = pref === 'auto' ? guessTier() : pref;
// owner 2026-12-04 "Low + 30fps on phones": phones draw at most 30 frames a second (pause-menu switch; ?fps=60 / ?fps=30 for QA)
const phoneLike = matchMedia('(pointer: coarse)').matches;
const frameCap = new FrameCap(capOn({ mobile: phoneLike, q: Q.get('fps'), saved: loadCapSaved() }) ? PHONE_FPS : 0);
const perfSession = Q.has('debug') ? new PerfSession() : null;
let perfBlock: HTMLPreElement | null = null;
if (perfSession) {
  Object.defineProperty(window, '__perfSummary', { configurable: true, get: () => perfSession.summary(performance.now(), tierName, frameCap.fps) });
  perfBlock = document.createElement('pre'); perfBlock.id = 'perf-summary';
  perfBlock.style.cssText = 'white-space:pre-wrap;font:11px/1.4 monospace;text-align:left;margin:8px 0';
  document.querySelector('#paused .card')!.append(perfBlock);
}
if (Q.has('qa') || Q.has('debug')) (window as any).__ringVisibility = () => {
  if (!world) throw new Error('Run not started');
  return view.qaVisibility(world);
};
const makeAdaptive = () => new AdaptiveResolution(TIERS[tierName].maxPixelRatio, undefined, frameCap.fps || 60);
let adaptive = makeAdaptive();
view.setQuality(TIERS[tierName]);
const toneFor = (rs: string) => Q.get('tone') ? toneById(Q.get('tone')) : rs === NINJA_STAGE3_RULESET ? CANYON_TONE : rs === NINJA_STAGE4_RULESET ? GOLDBELL_TONE : rs === NINJA_STAGE5_RULESET ? SUNBLOOM_TONE : rs === NINJA_STAGE2_FROST_RULESET ? FROST_TONE : rs === NINJA_WINDLEAF_RULESET && view.forestOn ? WINDLEAF_TONE : toneById(null);
view.applyTone(toneFor(ruleset)); // DES-018: stage 3 has its own warm tone; DES-023: stage 2 frost · windleaf forest asset pass (windleaf.ts): its cool forest tone
hud.setFloatHost({ actorRect: (id, out) => view.actorRect(id, out), project: (x, y, z, out) => view.project(x, y, z, out) }, tierName); // DES-008

let world: World | null = null;
let log = new InputLog();
let ticket: RunTicket | null = null;
/** DES-037: the server's answer for the current ticket (asked once: victory, end of exploration, restart, back to camp) */
let finishing: Promise<any> | null = null;
/** DES-037: false from the start of a farming run until the server closed it (the vault opens only then) */
let runClosed = true;
/** ADR-027: the offline trial run of this page (no server): closed by the trial vault in this browser with the world that played it */
let offRun: { runId: string; pct: number } | null = null;
function finishCurrent(): Promise<any> {
  if (!ticket && offRun && net.offline) {
    if (!finishing) { const r = offRun, w = world!; finishing = Promise.resolve(net.offline.finishRun(r.runId, w)).then((res) => { runClosed = true; void lootUi.refresh(); return res; }); }
    return finishing;
  }
  if (!ticket) return Promise.resolve(null);
  if (!finishing) {
    const t = ticket, data = log.data.slice();
    finishing = net.finish(t.runId, data).then((res) => { if (t.loot) { runClosed = true; void lootUi.refresh(); } return res; });
  }
  return finishing;
}
lootUi.inRun = () => state === 'playing' || state === 'paused' || !runClosed;
lootUi.onBlocked = (t) => hud.showBanner(t, 1.6);
(window as any).__synesLoot = lootUi;
let state: 'menu' | 'playing' | 'paused' | 'done' | 'hub' | 'warp' = 'menu'; // 'hub': DES-050, walk only (no sim step) · 'warp': the run is over, the hero walks to the post-boss gate (stageWarp.ts)
/** the state a pause returns to ('hub' when the menu was opened in the hub) */
let pausedFrom: 'playing' | 'hub' = 'playing';
let acc = 0, last = performance.now();
let bot: Bot | null = null;
let qaFloatLive = false; // QA: with the sim frozen, the damage-number clock runs on the real frame time (paint evidence)
let qaPend = 0; // QA: ticks stepped since the last drawn frame (effect/camera smoothing gets exactly that much time, so stepping is deterministic)
let qaFrozen = Q.has('qafreeze'); // ?qafreeze: start with the sim frozen (QA only; deterministic stepping via __synesQA.stepTicks)
const qaLog: { t: number; e: string }[] = [];
(window as any).__synesQA = {
  freeze() { qaFrozen = true; },
  unfreeze() { qaFrozen = false; last = performance.now(); acc = 0; },
  log: qaLog,
  /** QA only: run exactly n sim ticks (same step as the live loop, bot/input included), then draw one frame at the end state. */
  stepTicks(n = 1, draw = true) { if (!world || state !== 'playing') return 0; let i = 0; for (; i < n; i++) { simStep(); if (world.finished) { i++; break; } } qaPend += i; if (draw) { renderFrame(1, Math.max(TICK, qaPend * TICK)); hud.floatStep(world, 1); qaPend = 0; } return i; },
  /** QA: show style samples (DES-008 §10.2) without touching the sim: labels on actor `actor` (default the player). Placed by the next frame. */
  floatSample(list: { kind: FKind; amount?: number; actor?: number }[]) { if (!world) return; const w = world; hud.floaters.ingest(w, list.map((e, order) => ({ kind: e.kind, amount: e.amount ?? 0, actor: e.actor ?? w.player.id, dist: 0, order }))); },
  /** QA, with the sim frozen: advance only the damage-number clock and paint one frame (the scene and its protected areas stay put) */
  floatAdvance(ms: number) { if (!world) return; hud.floaters.qaAdvance(ms); hud.floatStep(world, null); },
  /** QA: damage-number stats (DES-008 §10): counters (created / painted / readable ≥ 180 ms, drops and why), CPU, painted overlap */
  floaters() { return hud.floaters.report(); },
  floatRecord(on: boolean) { hud.floaters.record(on); },
  floatAttempts() { return hud.floaters.drain(); },
  floatPerfReset(deep = false) { hud.floaters.perfReset(deep); },
  floatClear() { hud.floaters.clear(); },
  /** QA, with the sim frozen: let the game's own frame loop run the damage-number clock in real time (the scene and HUD timers hold) */
  floatLive(on: boolean) { qaFloatLive = !!on; },
  floatPaintState() { return hud.floaters.paintState(); },
  floatBlockers(list: Parameters<typeof hud.floaters.qaBlockers>[0]) { hud.floaters.qaBlockers(list); },
  /** QA (R3-4): record the frame trace that tools/qa/dmg-replay.mjs replays */
  floatTrace(on: boolean) { hud.floaters.qaTrace(on); },
  floatTraceLength() { return hud.floaters.qaTraceLength(); },
  floatTraceTake() { return hud.floaters.qaTakeTrace(); },
  floatTraceBoxes() { return hud.floaters.qaTraceBoxes(); },
  floatBox(kind: Parameters<typeof hud.floaters.qaBox>[0], text: string, count: number) { return hud.floaters.qaBox(kind, text, count); },
};

// ------------------------------------------------------------------ boot
// start-flow fixes 2026-12-05 (owner "Start fixes", none of them changes what the game looks like):
/** 1c: the wrappers the title card does not need (crab boss, Hymar's ice, rock shatter) finish after the start button is ready;
 *  startGame waits for them. Same wrappers, same order, so the game is the same. */
let bootRest: Promise<void> | null = null;
/** 1b: the monster pictures load while the title card waits (before: only after the tap, behind an empty screen) */
let monlibReady: Promise<{ lib: typeof import('./render/monlib.ts'); ok: number }> | null = null;
function monlibLoad() {
  return (monlibReady ??= import('./render/monlib.ts').then(async (lib) => {
    const ok = await lib.loadMonlib(undefined, Q.get('kkmon') !== '0', ruleset === NINJA_STAGE2_FROST_RULESET ? lib.FROST_FILES : []); // (the frost lake's own species: its Yetis)
    if (!ok) monlibReady = null; // nothing came (offline?): the next run asks again
    return { lib, ok };
  }, (err) => { monlibReady = null; throw err; }));
}
/** T1 trial (owner 2026-12-07 "อนุมัติ", docs/ASSETS.md): ?s2mons=1 on the frost lake draws its common enemies with the owner's
 *  stage-2 models (golem = puffcap, yeti = thornling; render only, src/render/s2mons.ts). Off by default; other stages never load it. */
const s2monsOn = () => ruleset === NINJA_STAGE2_FROST_RULESET && Q.get('s2mons') === '1'; // (DES-050: the stage of the current trip)
let s2Ready: Promise<typeof import('./render/s2mons.ts') | null> | null = null;
function s2Load() {
  return (s2Ready ??= import('./render/s2mons.ts').then(async (m) => ((await m.loadS2Mons()) ? m : ((s2Ready = null), null)), () => ((s2Ready = null), null)));
}
/** DES-050: the hero's wrapper chain before any boss / stage wrapper (the hub draws the hero with it), and with the crab picture
 *  (shared by the three hub stages). Each stage's own chain (Hymar's ice on the frost lake, the rock shatter in the stage's theme) is
 *  made once, on the first run of that stage, and kept: a trip never builds a second copy. */
let heroChain: SeyrinHero | null = null, crabChain: SeyrinHero | null = null;
const stageChains = new Map<string, Promise<SeyrinHero | null>>();
type StagePre = { hymar: Promise<typeof import('./boss/hymarFx.ts')> | null; rock: Promise<typeof import('./render/rockBurstFx.ts')> | null } | null;
function chainFor(rs: Ruleset, step: () => void = () => {}, pre: StagePre = null): Promise<SeyrinHero | null> {
  let p = stageChains.get(rs);
  if (!p) {
    p = (async () => {
      let s = crabChain;
      if (rs === NINJA_STAGE2_FROST_RULESET && Q.get('hyfx') !== '0') { s = (await (pre?.hymar ?? import('./boss/hymarFx.ts'))).withHymarFx(view, s); step(); } // DES-023 Hymar's ice effects (?hyfx=0 = off)
      if (Q.get('rock') !== '0') { s = await (await (pre?.rock ?? import('./render/rockBurstFx.ts'))).withRockBurst(view, s, { ruleset: rs }); step(); } // owner 2026-12-04: rock / ice shatter where skills and boss blows land (?rock=0 = off)
      return s;
    })();
    p.catch(() => stageChains.delete(rs)); // a failed load is asked again on the next trip
    stageChains.set(rs, p);
  }
  return p;
}
/** the forest_v1 set as loaded (a stage adds its own pieces to it once, never removed); null = no forest picture */
let forestSet: Awaited<ReturnType<typeof loadForest>> = null;
let windleafPieces: Promise<boolean> | null = null, frostPieces: Promise<void> | null = null;
/** the forest set a stage draws with: + its extra pieces (windleaf / frost lake, loaded once); windleaf without its pieces = the graybox
 *  picture (view.forest null), as at boot before DES-050 */
async function forestFor(rs: string) {
  const f = forestSet; if (!f) return null;
  if (rs === NINJA_WINDLEAF_RULESET && !(await (windleafPieces ??= addWindleafPieces(f)))) return null;
  if (rs === NINJA_STAGE2_FROST_RULESET) await (frostPieces ??= addFrostPieces(f));
  return f;
}
/** 1d: a load that failed or stalls ends on the start button of the same card (short text, no new screen): a tap reloads the page */
let bootFailed = false, starting = false;
function showRetry(err: unknown, text = 'โหลดไม่สำเร็จ · แตะเพื่อลองใหม่') {
  console.error(err);
  bootFailed = true;
  title2?.hideLoading(true);
  $('#hud').classList.add('hidden'); $('#start').classList.remove('hidden');
  const btn = $<HTMLButtonElement>('#btn-start'); btn.disabled = false; btn.textContent = text;
}
/** 1f: a chunk asked for early and awaited later; its failure is reported where it is awaited */
const early = <T,>(p: Promise<T>): Promise<T> => { p.catch(() => { /* awaited (and reported) by the chain below */ }); return p; };
(async () => {
  const bar = $('#load-bar');
  $('#chip-q').textContent = `กราฟิก: ${tierLabel(tierName)}${pref === 'auto' ? ' (อัตโนมัติ)' : ''}`;
  // 1d: still loading after 30 s: the button offers a reload (the load goes on; when it ends, the button is the normal start again)
  const stall = setTimeout(() => { const b = $<HTMLButtonElement>('#btn-start'); if (b.disabled && !starting) showRetry('load still running after 30 s', 'ยังโหลดอยู่ · แตะเพื่อลองใหม่'); }, 30000);
  // 1f: every chunk of the ninja chain below asked for at once (it was ~15 round trips one after another, after the kit); the chain
  // still applies the wrappers one by one in the same order, so what it builds is the same
  const hud3 = !hudSkin2 && Q.get('hud') !== '2' && Q.get('hud') !== '1', mageFx = Q.get('magefx') !== '0';
  const crabBoss = bossPictureFor(ruleset, import.meta.env.DEV || __SEYRIN_PUBLIC__, Q) === 'crab';
  const pre = NINJA_OK && isNinja(ruleset) ? {
    qa: early(import('./seyrin/ninjaQa.ts')),
    hud3: hud3 ? early(import('./ui/hudSkin3.ts')) : null,
    prism: hud3 ? early(Promise.all([import('./ui/hudPrismatic.ts'), import('./ui/hudSkins.ts'), import('./ui/hudPortrait.ts')])) : null,
    kk: early(import('./exp/kaykit.ts')),
    label: early(import('./seyrin/reviewLabel.ts')),
    nfx: Q.get('nfx') !== '0' ? early(import('./seyrin/ninjaFx.ts')) : null,
    mage: mageFx ? early(Promise.all([import('./exp/mageGrandFx.ts'), import('./exp/mageGrandTextures.ts'), import('./exp/kaykitFx.ts')])) : null,
    mageSprites: mageFx && Q.get('magesprites') !== '0' ? early(import('./exp/mageSprites.ts')) : null,
    bolt: mageFx ? early(import('./exp/mageBolt.ts')) : null,
    hitFeel: mageFx && Q.get('hitfeel') !== '0' ? early(import('./exp/hitFeel.ts')) : null,
    knight: mageFx && Q.get('knightsprites') !== '0' ? early(import('./exp/knightSprites.ts')) : null,
    crab: crabBoss ? early(import('./boss/crabBoss.ts')) : null,
    hymar: ruleset === NINJA_STAGE2_FROST_RULESET && Q.get('hyfx') !== '0' ? early(import('./boss/hymarFx.ts')) : null,
    rock: Q.get('rock') !== '0' ? early(import('./render/rockBurstFx.ts')) : null,
  } : null;
  const [mode] = await Promise.all([
    net.detect(),
    Q.has('nokit') ? Promise.resolve(false) : loadKit((window as any).__SYNES_KIT_URL || './assets/models/synes_kit.glb', (f) => (bar.style.width = `${10 + f * 85}%`))
      // ?spire=B: DES-004 step-2 option B landmarks from a small side-car GLB (same node names, overrides the kit's A models)
      .then(async (ok) => { if (ok && spireLook() === 'B') await loadKitExtra('./assets/models/spire_shrine_B.glb'); return (perf.kit = ok); })
      // ?envlib=1: optional environment library (exp/env-sample-a hook; no-op when the GLB is missing)
      .then(async (ok) => { if (ok && Q.get('envlib') === '1' && Q.get('env') !== '0') await loadEnvLib('./assets/models/env_library_v01.glb'); return ok; }),
    // proof week (forest.ts): the forest_v1 set for stage 1's camp and first meadows; ?forest=0 = the old picture
    view.forestOn && !Q.has('nokit') ? loadForest().then(async (f) => { forestSet = f; view.forest = await forestFor(ruleset); }) : null, // windleaf / frost lake: + their extra pieces (forestFor)
  ]);
  bar.style.width = '100%';
  if (Q.get('bossfx') !== 'v1') { const m = await import('./exp/bossFxV2.ts'); if (m.bossFxOn(Q, bossPictureFor(ruleset, import.meta.env.DEV || __SEYRIN_PUBLIC__, Q))) bossFx = new m.BossFxV2(view); }
  $('#chip-net').textContent = mode === 'online' ? 'ออนไลน์: บันทึกผลได้' : net.offline ? 'ออฟไลน์ · กระเป๋าทดลองเก็บในเครื่องนี้' : 'ออฟไลน์: ผลไม่ถูกบันทึก'; // ADR-027
  if (net.loot) void lootUi.enable(); // DES-037: the server keeps a vault (memory = the private trial)
  if (HUB_ON && net.offline) net.offline.onClear = () => { hubProgress().clear(); hub?.refreshMarks(); }; // DES-050 §6: clearing the trial vault clears the trial hub record
  const btn = $<HTMLButtonElement>('#btn-start');
  btn.disabled = false; btn.textContent = START_TEXT;
  perf.readyMs = performance.now();
  void brushUi.load(import.meta.env.BASE_URL); // BRUSH HERO: the two brush fonts (~25 KB) after the start button is ready
  if (Q.has('study')) {
    $('#start').classList.add('hidden'); $('#hud').classList.remove('hidden');
    const { runStudy } = await import('./study.ts');
    await runStudy(view, hud, Q.get('study')!, toneById(Q.get('tone')));
    return;
  }
  if (isNinja(ruleset)) { autoSet = { ...autoSet, hall: true, skills: [true, true, true] }; } // owner 2026-12-03: Auto uses slots 1-3, the ult by hand
  if (import.meta.env.DEV && Q.get('seyrin') === 'preview') { // DES-009 P1: pose viewer, dev server on this machine only
    const { startSeyrinPreview } = await import('./seyrin/previewMode.ts');
    if (await startSeyrinPreview(view, location.hostname, Q)) return;
  }
  if (NINJA_OK && Q.get('vfxlab') === '1') { // P-AB: VFX v2 preview scene, no combat, no run (dev server / the Seyrin test build only)
    await (await import('./exp/vfxLab.ts')).startVfxLab(view, Q);
    return;
  }
  if (NINJA_OK && isNinja(ruleset)) { // dev playtest / the public Seyrin test page: Seyrin's P1 file from the private inbox, else the placeholder
    btn.disabled = true; btn.textContent = 'กำลังโหลด…'; // until the hero slot and its wrappers exist (a tap before that started a round without them)
    const say = (await (pre?.qa ?? import('./seyrin/ninjaQa.ts'))).attachNinjaQa(input, $('#btn-ult'), () => world); // the world: the ult tap is held until the sim takes it (owner 2026-12-07)
    if (!hudSkin2 && Q.get('hud') === '2') { document.body.classList.add('hud2'); hudSkin2 = new (await import('./ui/hudSkin2.ts')).HudSkin2(); } // ?hud=2 = the bronze DES-013 skin, ?hud=1 = the DES-002 buttons (before/after)
    else if (!hudSkin2 && Q.get('hud') !== '1') { document.body.classList.add('hud3'); hudSkin2 = new (await (pre?.hud3 ?? import('./ui/hudSkin3.ts'))).HudSkin3(); } // DES-027 bold ink + cream HUD (owner 2026-12-03), the default
    if (document.body.classList.contains('hud3')) { // owner 2026-12-03: HUD looks A (Prismatic, default) / B (Bold Toon), picked in the pause menu
      const [{ HudPrismatic }, sk, { HudPortrait }] = await (pre?.prism ?? Promise.all([import('./ui/hudPrismatic.ts'), import('./ui/hudSkins.ts'), import('./ui/hudPortrait.ts')]));
      const hp = new HudPrismatic(); hp.guard = (el, w) => titleGuard.covers(el, w); hudP = hp; hudPortrait = new HudPortrait();
      const cur = sk.loadHudSkin(Q); sk.applyHudSkin(cur);
      const sel = $<HTMLSelectElement>('#sel-hudskin');
      sel.replaceChildren(...sk.HUD_SKINS.map((d) => { const o = document.createElement('option'); o.value = d.id; o.textContent = d.th; return o; }));
      sel.value = cur.id; $('#row-hudskin').hidden = false;
      sel.addEventListener('change', () => { const d = sk.hudSkinOf(sel.value); sk.applyHudSkin(d); sk.saveHudSkin(d.id); });
    }
    { // owner 2026-12-01: pick the character on the title card (Seyrin or a KayKit CC0 adventurer; ?player= presets it) + 2 KayKit
      // companions (off since 2026-12-03; ?party=2 = on). The wrappers below hold one slot; the picker swaps the body inside it before the first round.
      const kk = await (pre?.kk ?? import('./exp/kaykit.ts'));
      const bodies = new Map<string, Promise<SeyrinHero | null>>();
      const bodyFor = (id: string): Promise<SeyrinHero | null> => {
        if (Q.has('placeholder')) return Promise.resolve(null);
        const who = kk.playerChoice(id);
        if (!who) return Promise.resolve(null); // Seyrin cut from the game (owner 2026-12-03): no pick -> the placeholder body
        if (!bodies.has(id)) bodies.set(id, kk.loadKayKitPlayer(view, who, say));
        return bodies.get(id)!;
      };
      let pickId = kk.playerChoice(Q)?.toLowerCase() ?? (() => { try { return localStorage.getItem('synes.player'); } catch { return null; } })() ?? kk.PLAYER_PICKS[0].id;
      if (!kk.PLAYER_PICKS.some((p) => p.id === pickId)) pickId = kk.PLAYER_PICKS[0].id;
      let body: SeyrinHero | null = null;
      const slot: SeyrinHero = {
        blade: () => body?.blade?.() ?? null, look: () => body?.look?.() ?? null,
        onRun: (w) => body?.onRun(w), afterStep: (w, e) => body?.afterStep(w, e), beforeRender: (w, a, dt) => body?.beforeRender(w, a, dt),
      };
      const nameRow = (await (pre?.label ?? import('./seyrin/reviewLabel.ts'))).reviewHud();
      pickedMage = () => pickId === 'mage' && Q.get('magebolt') !== '0';
      pickedKnight = () => pickId === 'knight' && Q.get('pull') !== '0';
      pickedClass = () => Q.get('cls') === '0' ? undefined : (['barbarian', 'ranger', 'rogue', 'rogue_hooded'] as const).find((c) => c === pickId); // DES-035 par.B; ?cls=0 = the shared base numbers
      heroReady = () => bodyFor(pickId).then((b) => { body = b; nameRow.name(kk.PLAYER_PICKS.find((p) => p.id === pickId)?.th ?? ''); }); // startGame waits for it (the first round only: the card is gone after)
      void bodyFor(pickId); // load the remembered pick while the card is up
      const row = $('#pick');
      const draw = () => row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === pickId)));
      // DES-021 option A: the pick's weapon and skill names on the card, the how-to page, the Auto toggles and the buttons' labels
      const showPick = () => {
        const p = kk.PLAYER_PICKS.find((x) => x.id === pickId) ?? kk.PLAYER_PICKS[0], info = $('#pick-info');
        const b = document.createElement('b'); b.textContent = p.th;
        info.replaceChildren(b, ` · ${p.weapon} · สกิล ${p.skills[0]} / ${p.skills[1]} / ${p.skills[2]} · อัลติ ${p.skills[3]}`);
        const how = $('#howto-skills'), slot = ['สกิล 1', 'สกิล 2', 'สกิล 3', 'อัลติ'], keys = ['1 / L', '2', '3', '4'];
        how.replaceChildren(...p.skills.flatMap((n, i) => { const t = document.createElement('b'); t.textContent = `${slot[i]} · ${n}`; return [...(i ? [document.createElement('br')] : []), '✧ ', t, `: ${kk.SLOT_TEXT[i]} (${keys[i]})`]; }));
        autoPanel.skillNames(p.skills.slice(0, 3)); hudSkin2?.names(p.skills); dpsMeter?.setNames(p.skills); hudP?.setClass(p.id); // look A: this class's painted skill art
        runClassTh = p.th; runNames = ['ตีธรรมดา', ...p.skills]; runClassId = p.id;
        curPick = { id: p.id, th: p.th, weapon: p.weapon }; title2?.setPick(curPick); // start screen v2: the big hero, its name plate
      };
      row.innerHTML = kk.PLAYER_PICKS.map((p) => `<button type="button" role="radio" data-id="${p.id}">${p.th}</button>`).join('');
      title2?.decoratePicks(row); // start screen v2: each class chip with its hero's face
      row.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest('button'); if (!b?.dataset.id) return;
        pickId = b.dataset.id; draw(); showPick(); void bodyFor(pickId);
        try { localStorage.setItem('synes.player', pickId); } catch { /* private mode */ }
      });
      draw(); showPick(); $('#pick-wrap').classList.remove('hidden');
      seyrin = slot;
      const partyN = Math.max(0, Math.min(3, +(Q.get('party') ?? 0) || 0)); // owner 2026-12-03: no companions by default; ?party=1..3 brings them back
      if (partyN > 0) seyrin = kk.withKayKitParty(view, seyrin, () => kk.playerChoice(pickId), partyN);
    }
    if (Q.get('nfx') !== '0') ninjaFx = !!(seyrin = (await (pre?.nfx ?? import('./seyrin/ninjaFx.ts'))).withNinjaFx(view, sfx, seyrin)); // DES-007 §3.4 player VFX + sounds
    if (seyrin && Q.get('fx') === 'v2') { const v2 = await import('./exp/fxV2.ts'); seyrin = await v2.withFxV2(view, seyrin, v2.optionsFrom(Q)); } // P-AB prototype (flag only, NOT APPROVED): replaces the REQ-016 batch below
    else if (seyrin && Q.get('vfx3d') !== '0') seyrin = (await import('./exp/vfxLayered.ts')).withLayeredFx(view, seyrin); // REQ-016 layered skill VFX (owner 2026-11-30: in the game; render only; ?vfx3d=0 = off)
    if (seyrin && mageFx) { // DES-026: the mage's grand skill effects (only drawn for the mage; ?magefx=0 = the older ones)
      const [g, tx, kf] = await (pre?.mage ?? Promise.all([import('./exp/mageGrandFx.ts'), import('./exp/mageGrandTextures.ts'), import('./exp/kaykitFx.ts')]));
      kf.GRAND_LOOKS.add('mage'); seyrin = g.withMageGrandFx(view, seyrin, tx.createMageGrandTextures());
      if (Q.get('magesprites') !== '0') seyrin = (await (pre?.mageSprites ?? import('./exp/mageSprites.ts'))).withMageSprites(view, seyrin);
      seyrin = (await (pre?.bolt ?? import('./exp/mageBolt.ts'))).withMageBolt(view, seyrin); // DES-031
      if (Q.get('hitfeel') !== '0') seyrin = (await (pre?.hitFeel ?? import('./exp/hitFeel.ts'))).withHitFeel(view, seyrin); // DES-032 stage 1
      if (Q.get('knightsprites') !== '0') seyrin = (await (pre?.knight ?? import('./exp/knightSprites.ts'))).withKnightSprites(view, seyrin); // DES-030 // asset-first layer (Kenney CC0 sprites), owner 2026-12-03
    }
    if (seyrin && Q.get('ultfeel') !== '0') seyrin = withUltFeel(view, seyrin); // DES-040 §5: push-in, 70 ms hold, longer shake (not on Low / reduced motion; ?ultfeel=0 = off)
    if (seyrin && Q.get('fireult') !== '0') seyrin = await (await import('./render/fireUltFx.ts')).withFireUlt(view, seyrin); // DES-040 §1 (owner 2026-12-04): the ult is a red fire for every class (?fireult=0 = the older ult pictures)
    // 1c: the card is usable from here; the boss and stage wrappers below go on in the background and the tap waits for them
    clearTimeout(stall); bootFailed = false;
    btn.disabled = false; btn.textContent = START_TEXT;
    heroChain = seyrin; // DES-050: the hub draws the hero with this part of the chain only (no boss / stage wrapper sees the hub)
    bootRest = (async () => {
      const steps = [crabBoss, ruleset === NINJA_STAGE2_FROST_RULESET && Q.get('hyfx') !== '0', Q.get('rock') !== '0'].filter(Boolean).length || 1;
      const step = () => { restFrac = Math.min(1, restFrac + 1 / steps); title2?.report('rest', restFrac); }; // the loading % (v2)
      crabChain = seyrin;
      if (crabBoss) crabChain = seyrin = await (await (pre?.crab ?? import('./boss/crabBoss.ts'))).withCrabBoss(view, seyrin); // DES-010 crab (dev server, or the public Seyrin test build); ?boss=old = Prismback
      if (crabBoss) step();
      seyrin = await chainFor(ruleset, step, pre); // DES-050: the stage's own wrappers (Hymar's ice, the rock shatter's theme), same order as before
      restFrac = 1;
    })();
    bootRest.catch((err) => { if (!starting) showRetry(err); }); // (a tap already waiting reports it itself)
    if (Q.get('monlib') !== '0') void monlibLoad().catch(() => { /* newRun asks again */ }); // 1b
    if (s2monsOn() && Q.get('monlib') !== '0') void s2Load(); // T1 trial models load with the library ones
  }
  clearTimeout(stall);
  bootReady = true; (lane as import('./sound/lane.ts').SoundLane | null)?.prefetch(); // the start button is ready: now the real combat sounds may load (131 KB)
  if (Q.has('bot') || Q.has('autostart') || WARP_ARRIVAL) void startGame(); // WARP_ARRIVAL: this stage was opened by the warp gate
})().catch((err) => showRetry(err)); // 1d: a chunk or file that could not load no longer leaves "กำลังโหลด…" forever

$('#btn-start').addEventListener('click', () => { if (bootFailed) { location.reload(); return; } void startGame(); });
// owner 2026-12-07: opened by the stage 1 warp gate (WARP_ARRIVAL, set at the top). The new page starts at once; it cannot keep the
// sound or the full screen by itself (both need a touch on this page), so the first touch brings them back. A reload after this
// shows the title card again.
if (WARP_ARRIVAL) {
  try { history.replaceState(history.state, '', withoutWarp(location.href)); } catch { /* file:// */ }
  addEventListener('pointerdown', () => {
    sfx.unlock();
    if (matchMedia('(pointer: coarse)').matches) void (document.documentElement as any).requestFullscreen?.({ navigationUI: 'hide' })?.then(() => (screen.orientation as any)?.lock?.(heldOrientation()))?.catch(() => { /* iOS Safari / in-app browsers */ });
  }, { once: true, capture: true });
}

async function startGame() {
  if (starting) return; // 1d: one start: a second tap during the fullscreen switch started a second run
  starting = true;
  const btn = $<HTMLButtonElement>('#btn-start'); btn.disabled = true;
  const trip = tripStart('hub'); // DES-050 §8.3: tap -> control (measured for the hub flow only; read by tools/qa/hub-flow.mjs)
  if (title2) { // v2: the loading screen in this same frame; its % follows what still loads (the parts already done count at once)
    title2.showLoading(curPick, HUB_ON ? destLabel('hub') : stageLabel(ruleset), TIPS[Math.floor(Math.random() * TIPS.length)]);
    trip.shownMs = performance.now() - trip.t0;
    const ninja = NINJA_OK && isNinja(ruleset);
    title2.report('rest', bootRest ? restFrac : 1);
    if (!ninja) title2.skip('rest', 'hero');
    if (HUB_ON) title2.skip('rest', 'mon'); // DES-050: the hub needs no boss, stage wrapper or monster (they load on behind it for the first warp)
    else if (!ninja || Q.get('monlib') === '0') title2.skip('mon');
    else void import('./render/monlib.ts').then((m) => m.onMonlibProgress((done, total) => title2.report('mon', total ? done / total : 0)));
  }
  try {
    sfx.unlock(); sfx.tap();
    const el = document.documentElement as any;
    if (matchMedia('(pointer: coarse)').matches && !Q.has('bot')) {
      try { await (el.requestFullscreen?.({ navigationUI: 'hide' }) ?? Promise.resolve()); } catch { /* iOS Safari / in-app browsers */ }
      try { await (screen.orientation as any)?.lock?.(heldOrientation()); } catch { /* unsupported */ } // portrait play (2026-12-04): keep the way the phone is held
    }
    if (!HUB_ON) { // DES-050: the hub waits for none of these (a warp does, for its own stage)
      if (bootRest) { btn.textContent = 'กำลังโหลด…'; await bootRest; bootRest = null; } // 1c
      title2?.report('rest', 1);
      // 1b: the monster pictures started on the card; a tap before they are in waits on the card too (not on an empty screen behind the HUD)
      if (monlibReady) { btn.textContent = 'กำลังโหลด…'; await Promise.race([monlibReady.catch(() => null), new Promise((r) => setTimeout(r, 45000))]); }
      title2?.report('mon', 1);
    }
    if (heroReady) { btn.textContent = 'กำลังโหลดตัวละคร…'; await heroReady(); heroReady = null; }
    title2?.report('hero', 1);
    $('#start').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    if (Q.has('debug')) $('#debug').style.display = 'block';
    if (HUB_ON) { traveling = true; try { await enterHub(); } finally { traveling = false; } } else await newRun();
  } catch (err) { showRetry(err); } // 1d: back on the card with a reload instead of an empty screen
}

// ------------------------------------------------------------------ DES-050 hub "แคมป์ลูเมน" (src/hub)
// The hub is a picture-only state of this page ('hub'): the stage 1 camp drawn from the stage 1 level with no monster or boss, the hero
// walked by src/hub/walk.ts (no sim step, no input log). A trip shows the v2 loading screen, loads only the destination's own files
// (boss / stage wrappers, forest pieces, monster pictures; kept once loaded, so a trip never makes a second copy), then starts a new run
// with the class and gear picked, or builds the hub again. The page is never reloaded: sound, full screen and music carry on.
let hub: import('./hub/hub.ts').Hub | null = null;
let hubProg: HubProgress | null = null;
/** DES-050 §6: offline = the trial record in this browser (`synes.offlineHub`); online = the server's (shown only, later) */
const hubProgress = () => {
  if (!hubProg) { let st: Storage | null = null; try { st = localStorage; } catch { /* blocked */ } hubProg = new HubProgress(net.mode === 'online' ? 'online' : 'offline', st); }
  return hubProg;
};
/** a trip's timings (DES-050 §8.3): tap, loading screen shown, first frame of the destination drawn (ms from the tap) */
const trips: { to: string; t0: number; shownMs: number; readyMs: number }[] = [];
let tripOpen: (typeof trips)[number] | null = null;
function tripStart(to: string) { const t = { to, t0: performance.now(), shownMs: -1, readyMs: -1 }; if (HUB_ON) { trips.push(t); if (trips.length > 50) trips.shift(); tripOpen = t; } return t; }
/** the next drawn frame of the hub / a run ends the loading screen (and the trip's timing) */
let firstFramePending = false;
let traveling = false;
async function hubModule() {
  const m = await import('./hub/hub.ts');
  const h = hub ??= new m.Hub({
    scene: view.scene, camera: () => view.camera, project: (x, y, z, out) => view.project(x, y, z, out),
    heroRect: (out) => !!world && view.actorRect(world.player.id, out) === 0,
    banner: (t, s) => hud.showBanner(t, s), classTh: () => curPick.th,
    closing: () => (!!ticket?.loot || !!offRun) && !runClosed,
    busy: () => state !== 'hub' || !$('#vault').classList.contains('hidden'),
    travel: (key) => void travel(key), tap: () => sfx.tap(),
    openShop: () => { if (lootUi.inRun()) hud.showBanner('ดูคลังได้เมื่อปิดรันเดิมเสร็จ', 1.8); else if (!net.loot) hud.showBanner('คลังยังไม่เปิดในโหมดนี้', 1.8); else void lootUi.open(); },
  }, hubProgress(), $('#hud'), townOf());
  return { mod: m, hub: h };
}
/** into the town (TOWN_ID: today the stage 1 camp): a fresh world of its level for the picture only (its monsters / boss taken out
 *  before the level build) */
async function enterHub() {
  const [{ mod, hub: h }, { createWorld }] = await Promise.all([hubModule(), import('../shared/sim/createWorld.ts')]);
  const town = townOf();
  title2?.report('world', 1);
  state = 'menu'; h.leave(); h.setTown(town); lootUi.close(); dpsMeter?.reset(); objBox.hide(); input.releaseAll();
  for (const s of ['#defeat', '#victory']) $(s).classList.remove('show');
  view.applyTone(toneFor(town.ruleset));
  view.forest = await forestFor(town.ruleset);
  view.monlibPick = null;
  const w = mod.Hub.prepare(createWorld(1, { ...variant, start: 'normal' }, town.ruleset, null), town);
  if (title2?.loadingVisible) { title2.report('level', 0.15); await nextPaint(); }
  world = w; log = new InputLog(); bot = null; input.bot = null; input.autoPending = null; autoSet.enabled = false;
  view.town = { ...town.area, keep: town.keep }; // team A review 2026-12-09 A1: the camp and its edge only, never the stage's field
  view.buildLevel(w, 7);
  title2?.report('level', 1);
  heroChain?.onRun(w); lane?.onRun(w);
  hud.netChip.textContent = `${net.mode === 'online' ? 'ออนไลน์' : 'ออฟไลน์'} · เมือง`; // (before enter(): the warp tags measure the HUD corner it sits in)
  h.enter(w);
  view.snapCamera(); // the first frame (the one that lifts the loading screen) is already the town's framing: no zoom after it
  state = 'hub'; acc = 0; last = performance.now(); firstFramePending = true;
  (window as any).__synes = { world, view, perf, log, get state() { return state; }, adaptive };
  if (document.hidden) pause('hidden');
}
/** a warp's stage: its own files (never the three stages at once), then a new run at the stage's own start with the current class / gear */
async function startStage(key: StageKey) {
  const s = stage(key)!;
  title2?.report('hero', 1);
  if (bootRest) { const b = bootRest; bootRest = null; await b; } // the crab picture (shared by the three stages; a failure is reported once, a retry goes on without it)
  title2?.report('rest', 0.3);
  if (s.ruleset !== ruleset) { ruleset = s.ruleset; simRuleset = simFor(ruleset); monlibReady = null; } // the next monster load asks for this stage's own species (?leader=1: the sim plays its DES-043 version)
  view.applyTone(toneFor(ruleset));
  view.forest = await forestFor(ruleset);
  title2?.report('rest', 0.6);
  seyrin = await chainFor(ruleset);
  title2?.report('rest', 1);
  if (Q.get('monlib') !== '0') {
    void import('./render/monlib.ts').then((m) => m.onMonlibProgress((done, total) => title2?.report('mon', total ? done / total : 0)));
    const got = await Promise.race([monlibLoad(), new Promise<null>((r) => setTimeout(() => r(null), 45000))]);
    if (!got?.ok) throw new Error('monster pictures did not load');
  }
  title2?.report('mon', 1);
  hubProgress().setLast(key);
  view.town = null; // the stage's whole scene again
  await newRun();
  view.snapCamera(); // (from the town: no fly / zoom into the stage's start)
  firstFramePending = true;
}
/** DES-050 §3: every trip: from the start screen's hub, a warp, "กลับเมือง" (result card, defeat card, pause menu) or the post-boss warp
 *  (lane/owner-fixes-1207 dispatches `synes-travel`). One trip at a time; a run left early is closed first (the same request as before,
 *  never a second one); a failed load offers a retry or the way back, and never starts a run twice. */
async function travel(to: Dest) {
  if (!HUB_ON || traveling || !hub) return; // (the hub exists from the first "เข้าเมือง" on)
  traveling = true;
  const trip = tripStart(to);
  try {
    input.releaseAll();
    warpClear(); // the post-boss gate (stageWarp.ts), if one stands: it never stays into the next place
    if (state === 'paused') sfx.resume(); // (left from the pause menu: the menu had stopped the sound)
    for (const s of ['#defeat', '#victory', '#paused', '#resume-tap', '#auto-panel', '#howto', '#credits']) $(s).classList.remove('show');
    lootUi.close(); hub?.ui.closeCard();
    if (state !== 'hub' && (ticket?.loot || offRun) && !runClosed) void finishCurrent(); // the run so far is closed (DES-037 par.B, ADR-027)
    title2?.showLoading(curPick, destLabel(to), TIPS[Math.floor(Math.random() * TIPS.length)]);
    trip.shownMs = performance.now() - trip.t0;
    if (title2?.loadingVisible) await nextPaint();
    state = 'menu'; // nothing steps while the destination loads
    if (to === 'hub') { title2?.skip('rest', 'mon', 'hero'); await enterHub(); }
    else { hub?.leave(); title2?.report('world', 0); await startStage(to); }
  } catch (err) {
    console.error(err); tripOpen = null;
    const h = hub ?? (await hubModule()).hub;
    h.ui.showFail(to === 'hub' ? 'โหลดเมืองไม่สำเร็จ' : `โหลด${destLabel(to).name}ไม่สำเร็จ`, () => void travel(to), to === 'hub' ? { label: 'โหลดหน้าใหม่', go: () => location.reload() } : { label: 'กลับเมือง', go: () => void travel('hub') });
  } finally { traveling = false; }
}
/** one 30 Hz hub step: the stick moves the hero picture (src/hub/walk.ts); the hero's animation and the ambience follow it */
function hubStep() {
  const w = world!;
  view.beforeTick();
  hub!.step(input.sample(), TICK);
  heroChain?.afterStep(w, []);
  lane?.afterStep(w, []);
}
if (HUB_ON) {
  $('#victory .camp').textContent = 'กลับเมือง';
  { // team A review 2026-12-09 A5: the defeat card's first button respawns at the last rest point (not a new run): say so; the second goes to the town
    const rev = $<HTMLButtonElement>('#defeat .replay'); rev.classList.add('has-sub');
    rev.replaceChildren('ฟื้นที่จุดพัก', Object.assign(document.createElement('small'), { textContent: 'เล่นต่อจากจุดพักเดิม' }));
    $('#defeat .camp').textContent = 'กลับเมือง';
  }
  $('#btn-tohub').addEventListener('click', () => { void travel('hub'); });
  // the post-boss warp's "ไปต่อ" / "กลับเมือง" (lane/owner-fixes-1207) and QA: a request names one of the four places, nothing else
  addEventListener('synes-travel', (e) => { const to = parseDest((e as CustomEvent<{ to?: unknown }>).detail?.to); if (to) void travel(to); });
  (window as any).__synesHub = {
    qa: () => hub?.qa() ?? null, trips: () => trips.slice(),
    place: (x: number, z: number, fx?: number, fz?: number) => hub?.qaPlace(x, z, fx, fz),
    open: (key: StageKey) => hub?.open(key), travel: (to: Dest) => travel(to), adds: (on: boolean) => hub?.qaAdds(on),
    /** QA only (tools/qa/hub-flow.mjs): the test bot plays the current run (a run started by a warp has no ?bot) */
    qaBot: (on: boolean) => { bot = on && state === 'playing' ? new Bot(1, { useSkills: true }) : null; input.bot = bot ? () => bot!.think(world!) : null; },
    /** QA (team A review 2026-12-09): the warp tags' boxes and the HUD corners (CSS px); the camera's position (m) */
    rects: () => hub?.ui.qaRects() ?? null, cam: () => view.camera.position.toArray(),
    /** QA only: the defeat card as a defeat in this run opens it (a sample cause; picture of the card's words, nothing else happens) */
    defeatCard: () => { if (state === 'playing') hud.showDefeat({ enemyTh: 'พัฟแคป', attackTh: 'พ่นสปอร์', tipTh: 'หลบออกจากวงก่อนวงเต็ม', attackId: 'qa' }, false, () => {}, () => void travel('hub')); },
  };
}

async function newRun() {
  warpClear();
  let prev: any = null;
  if ((ticket?.loot || offRun) && !runClosed) prev = await finishCurrent(); // DES-037 par.B: leaving a farming run closes it: the monsters that died still count (ADR-027: the offline trial too)
  lootUi.close();
  dpsMeter?.reset();
  variant.combatClass = pickedMage() ? 'mage' : pickedKnight() ? 'knight' : pickedClass(); // DES-035: the knight's slot 1 pulls // DES-031: fixed for the run; the server whitelists it
  // DES-041 §8 (owner 2026-12-08 "ปรับอันติลูกไฟ ให้ตกเพิ่ม นานกว่านี้ ซัก 3-4 วิ"): the ult is the long rain wherever it goes to the locked enemy;
  // recorded in the run's variant so the server replays it (`?ultrain=0` = the three blows, for comparing)
  if (skillAimFor(ruleset) && Q.get('ultrain') !== '0') variant.ult = 'rain'; else delete variant.ult;
  finishing = null;
  ticket = await net.start(variant, simRuleset);
  const seed = ticket?.seed ?? (Q.has('seed') ? +Q.get('seed')! : (Math.random() * 2 ** 32) >>> 0);
  const dense = Q.has('dense') ? +Q.get('dense')! : 0; // DES-036 par.A: the 6 base enemies are the stage; ?dense=N stays a test mode
  // ADR-027: no server -> a stage 1 run with a class is a trial farming run kept in this browser (the same rules; never sent anywhere)
  const off = !ticket && net.offline && offlineFarm(simRuleset, variant, dense) ? net.offline.startRun(variant, simRuleset, seed) : null;
  offRun = off ? { runId: off.runId, pct: off.pct } : null;
  runClosed = !ticket?.loot && !offRun;
  ($('#btn-endrun') as HTMLButtonElement).hidden = !ticket?.loot && !offRun;
  // ninja-roam-1 (dev playtest only) loads its own sim lazily, so a published bundle never carries it
  // the new world stays local until its level is built: the frame loop must never draw or step a world whose level is not there yet
  // (the awaits below load the monster pictures: first run = 'reading update' every frame while they load; restart = the new world
  // stepped on the old level, its inputs pushed into the old log)
  const w = NINJA_OK && isNinja(ruleset) ? (await import('../shared/sim/createWorld.ts')).createWorld(seed, variant, simRuleset, ticket?.loadout ?? off?.loadout ?? null) : new World(seed, variant, ruleset); // DES-037: the weapon the server fixed for this run (ADR-027: the trial vault's)
  // REQ-015 (owner 2026-11-30 "ใส่มอนกับสกิลเข้าเกมเลย"): Seyrin's offline runs get the monster pairs by default (level 2); ?dense=0 = the 6 original
  // enemies, ?dense=1|3 = fewer / more. Never on an online run (no ticket check passes), so no recorded result comes from it.
  // stage 2 (?stage=2, DES-017) has its own spawns: no extra pairs by default there, but the same library pictures
  if (!ticket && dense > 0) (await import('./exp/denseMonsters.ts')).addDense(w, dense);
  if ((!ticket && dense > 0) || (NINJA_OK && isNinja(ruleset))) { // the same monster pictures online (DES-037 farming runs) and offline
    if (Q.get('monlib') !== '0') { // ?monlib=0 = the current models
      // 1b: usually loaded already while the card waited · 1d: a load stalled for 45 s plays with the current models (as a missing
      // file always did) instead of an endless empty screen
      const got = await Promise.race([monlibLoad(), new Promise<null>((r) => setTimeout(() => r(null), 45000))]);
      const lib = got?.lib, ok = got?.ok ?? 0;
      // DES-023 §2: on the frost lake only the library monsters that suit it (white / blue / violet; no red)
      const only = lib && ruleset === NINJA_STAGE2_FROST_RULESET ? lib.FROST_SPECIES : undefined;
      const libPick = lib && ok ? (id: number, r: number, group?: string, kind?: string) => lib.makeMonlib(id, r, group, kind, only) : null;
      // T1 trial: the owner's stage-2 models for the kinds they draw (a missing file keeps the library picture of that kind)
      const s2 = s2monsOn() ? await Promise.race([s2Load(), new Promise<null>((r) => setTimeout(() => r(null), 45000))]) : null;
      view.monlibPick = s2 ? (id, r, group, kind, a) => (a && s2.makeS2Puppet(kind ?? '', r, a)) || (libPick?.(id, r, group, kind) ?? null) : libPick;
    }
  } // EXPERIMENT REQ-015: offline only, off by default
  if (title2?.loadingVisible) { title2.report('world', 1); title2.report('level', 0.15); await nextPaint(); } // v2: the % on screen before the level build
  world = w; // no await from here to the end of the run's setup
  log = new InputLog();
  input.autoPending = null; autoSet.enabled = false;
  view.buildLevel(world, 7);
  title2?.report('level', 1);
  seyrin?.onRun(world); lane?.onRun(world);
  hud.netChip.textContent = ticket ? (ticket.loot && ticket.pct ? `ออนไลน์ · อาวุธ +${ticket.pct}%` : 'ออนไลน์') : 'ออฟไลน์';
  hud.netChip.title = ticket ? (ticket.loot ? 'รันฟาร์ม: ของจากมอนที่กำจัดจะเข้าคลังหลังจบรัน' : 'ผลและรางวัลจะถูกบันทึก') : offRun ? `โหมดออฟไลน์: ของทดลองเก็บในเครื่องนี้ ไม่บันทึกที่ server${offRun.pct ? ` · อาวุธ +${offRun.pct}%` : ''}` : 'โหมดออฟไลน์: ผลไม่ถูกบันทึก';
  if (net.closedStale || (offRun && net.offline?.closedStale)) setTimeout(() => hud.showBanner('ปิดรันค้างเดิมแล้ว · ไม่ได้ของจากรันนั้น', 2.6), 400);
  else if (prev?.loot && prev.verified) { const n = prev.items?.length ?? 0; setTimeout(() => hud.showBanner(n ? `รันก่อนได้ของ ${n} รายการ · ดูในคลังหลังจบรัน` : 'รันก่อนไม่ได้ของ', 2.4), 400); }
  for (const s of ['#defeat', '#victory']) $(s).classList.remove('show');
  bot = Q.has('bot') ? new Bot(+(Q.get('bot') || 1) || 1, { useSkills: Q.has('botskills') }) : null; // ?botskills=1: bot also fires slots 2-3 (demo clips)
  input.bot = bot ? () => bot!.think(world!) : null;
  handleEvents(world.events.splice(0));
  state = 'playing'; acc = 0; last = performance.now();
  (window as any).__synes = { world, view, perf, log, get state() { return state; }, adaptive };
  if (document.hidden) pause('hidden'); // 1e: the app was switched away while the run loaded: back = "แตะเพื่อเล่นต่อ" (it started on its own)
}
function showResultOf(res: any) { hud.setReward(rewardHtml(res, net.loot)); }


// ------------------------------------------------------------------ loop
function simStep() {
  view.beforeTick();
  const inp = input.sample();
  log.push(inp);
  if (FREE_ULT && !ticket) { const ns = (world as unknown as { ns?: { meter: number } }).ns; if (ns) ns.meter = NINJA_METER_MAX; } // owner 2026-11-30: ult always ready offline (?ult=0 = normal meter)
  const evts = world!.step(inp);
  seyrin?.afterStep(world!, evts);
  dpsMeter?.afterStep(world!, evts);
  lane?.afterStep(world!, evts);
  handleEvents(evts);
}
function renderFrame(alpha: number, dt: number) {
  const w = world!, hero = hub?.inside ? heroChain : seyrin; // DES-050: in the hub only the hero's own wrappers draw
  try { hero?.beforeRender(w, alpha, dt); view.render(w, alpha, dt); }
  catch (err) { if (qaLog.length < 400) qaLog.push({ t: +(w.tick / 30).toFixed(1), e: 'render-error ' + String((err as Error)?.message || err) }); console.error(err); }
}
/** canvas size of the last drawn frame: a resize clears the canvas, so a frame the 30 fps cap would skip is drawn when it changed */
let drawnSize = '';
function frame(now: number) {
  requestAnimationFrame(frame);
  // phone 30 fps cap: a skipped frame does nothing, the next one's dt covers it (a resized = cleared canvas is drawn at once)
  if (!frameCap.allow(now) && !(world && `${canvas.width}x${canvas.height}` !== drawnSize)) return;
  const dt =Math.max(0, Math.min(0.25, (now - last) / 1000)); last = now;
  if (!world) return;
  if (state === 'menu' && (traveling || title2?.loadingVisible)) return; // DES-050: a trip is loading or failed (the loading screen covers the canvas): the old scene is not drawn
  const walking = state === 'playing' || state === 'hub' || state === 'warp'; // (the sim's / the walk's clock: the picture follows the ticks)
  // 1a: the auto resolution step resizes the canvas (= clears it), so it comes BEFORE this frame's draw; after the draw, the cleared
  // canvas was what the screen showed until the next frame: one blank 3D frame per step (start-flow audit 2026-12-05)
  if (pref === 'auto' && walking && !qaFrozen) { const r = adaptive.sample(dt); if (r) view.setPixelRatio(r); }
  if (state === 'playing' && !qaFrozen) {
    acc += dt;
    let steps = 0;
    while (acc >= TICK && steps < 8) {
      simStep();
      acc -= TICK; steps++;
      if (world.finished) break;
    }
    if (steps === 8) acc = 0; // spiral-of-death guard on very slow frames
  } else if (state === 'hub' && !qaFrozen && hub?.inside) { // DES-050: the hub's walk at the sim's clock (picture only, nothing logged)
    acc += dt;
    let steps = 0;
    for (; acc >= TICK && steps < 8; steps++) { hubStep(); acc -= TICK; }
    if (steps === 8) acc = 0;
  }
  if (state === 'warp' && warp) { // the walk to the stage 2 gate: the sim's clock, no log (stageWarp.ts)
    acc += dt;
    for (let k = 0; acc >= TICK && k < 8; k++) { warpTick(); acc -= TICK; }
    if (acc >= TICK) acc = 0;
    warp.gate.update(dt, view.camera, world.player.x, world.player.z);
  }
  // frozen (QA): draw the exact end state of the last tick and let no wall-clock time pass in the effects
  // DES-040 §4: the ult's heavy blow stops the picture's clock 70 ms (bodies, mixers and particles get dt 0; the sim above keeps stepping).
  // Every frame of play is still drawn: skipping the draw let the browser show an empty WebGL buffer (a blank flash) on the post-processed tiers.
  // 1e: the result card (state 'done': the sim has stopped) is drawn once like the pause menu, not 30-60 times a second
  if (stillFrame.shouldDraw((state === 'paused' || state === 'done') && !qaFrozen && Q.get('cull') !== '0', `${canvas.width}x${canvas.height}`)) {
    renderFrame(walking && !qaFrozen ? Math.min(1, acc / TICK) : 1, state === 'paused' || qaFrozen || holding(now) ? 0 : dt);
    drawnSize = `${canvas.width}x${canvas.height}`;
  }
  if (state === 'warp') warpLabelPlace(dt); // the gate's name follows it on screen (team A 2026-12-08 §2, 2026-12-09 A7)
  if (firstFramePending && walking) { // DES-050: a trip's first drawn frame ends its loading screen
    firstFramePending = false; title2?.firstFrame();
    if (tripOpen) { tripOpen.readyMs = performance.now() - tripOpen.t0; tripOpen = null; }
  }
  if (!input.autoPending) autoSet.enabled = world.auto.s.enabled; // the sim may have switched it off (boss area, defeat)
  autoBar.update(autoSet.enabled, autoShown(world), autoNote(world)); // DES-042: shown in the boss fight too where Auto fights the boss
  const numbersLive = qaFloatLive && qaFrozen && state === 'playing';
  if (numbersLive) hud.floaters.qaAdvance(dt * 1000);
  hud.update(world, numbersLive ? 0 : dt, (id, h, out) => view.actorScreenPos(id, h, out),
    numberClockInput({ state: state === 'hub' || state === 'warp' ? 'done' : state, qaFrozen, hidden: document.hidden, acc, tick: TICK }, dt));
  if (state === 'playing') { btnFade.update(world); objBox.update(world); } else objBox.hide();
  lootUi.update(state === 'playing' ? world : null, state === 'paused' ? 0 : dt);
  hudSkin2?.update(world, view); hudP?.update(world); hudPortrait?.update(world, view);
  if (state === 'hub') hub?.frame(dt); // frame fades, warp tags, the supply-point button (after the HUD's own updates: the tags read its corners)
  if (!perf.firstPlayFrameMs && state === 'playing') { perf.firstPlayFrameMs = performance.now(); title2?.firstFrame(); } // v2: the loading screen goes once this frame is on screen
  if (Q.has('debug')) {
    const info = view.renderer.info, mem = (performance as any).memory;
    if (state === 'playing' && !qaFrozen && !document.hidden) perfSession!.sample(now, info.render.calls, info.render.triangles, mem?.usedJSHeapSize ?? null);
    else perfSession!.idle();
    $('#debug').textContent = `fps ${adaptive.fps.toFixed(0)}${frameCap.fps ? ' (cap ' + frameCap.fps + ')' : ''}  tier ${tierName}  px ${view.pixelRatio.toFixed(2)}\ncalls ${info.render.calls}  tris ${info.render.triangles}\nkit ${perf.kit ? 'glb' : 'procedural'}  heap ${mem ? (mem.usedJSHeapSize / 1048576).toFixed(0) + 'MB' : 'n/a'}`;
  }
}
requestAnimationFrame(frame);

function handleEvents(evts: SimEvent[]) {
  if (!world || !evts.length) return;
  view.onEvents(evts, world);
  hud.onEvents(evts, world, (id, h, out) => view.actorScreenPos(id, h, out));
  bossFx?.onEvents(evts, world);
  for (const e of evts) {
    const tt = +(world.tick / 30).toFixed(1);
    if (e.t === 'hit' && !e.byPlayer) { const c = world.ps.cause; qaLog.push({ t: tt, e: `hurt ${e.amount} by ${c?.enemyTh}/${c?.attackTh}` }); }
    else if (['player-down', 'perfect', 'boss-start', 'boss-phase', 'victory', 'checkpoint', 'respawn', 'gate', 'stun', 'hint', 'interrupt', 'potion', 'skill', 'skill-hit', 'skill-cancel', 'dodge-early'].includes(e.t)) qaLog.push({ t: tt, e: e.t + ('id' in e ? ' ' + e.id : '') + ('cause' in e ? ' ' + e.cause.attackTh : '') + ('long' in e ? (e.long ? ' long' : ' short') : '') });
    switch (e.t) {
      // sfx.covers (owner 2026-12-05 / 12-07): where the build carries the real sound (src/sound/realSfx.ts plays it) the synthesized one stands down; a sound the build lacks keeps its synthesized one
      case 'swing': if (!sfx.covers('swing')) (v2 ?? sfx).swing(e.step); hud.dismissHintIf('attack'); break;
      case 'hit': if (e.byPlayer) { if (!sfx.covers('hit')) (v2 ?? sfx).hit(e.crit); } else if (!sfx.covers('hurt')) sfx.hurt(); break;
      case 'dodge': if (!sfx.covers('swing')) (v2 ?? sfx).dodge(); hud.dismissHintIf('dodge'); break;
      case 'perfect': if (!ninjaFx) (v2 ?? sfx).perfect(); break; // ninja-roam-1 has its own tone (DES-007 §3.4, ninjaSfx.ts)
      case 'skill': if (!v2 && !sfx.covers('spin', 'slam', 'storm')) sfx.skill(); break;
      case 'skill-start': if (!sfx.covers('spin', 'slam', 'storm')) v2?.skillStart(e.slot); break;
      // slots 2-3 reuse existing sounds (no new audio assets): Crescent = the heavy swing, Crystal = the skill chime (DES gives no sound spec)
      case 'skill-hit': if (sfx.covers('spin', 'slam', 'storm')) break; if (v2) v2.skillHit(e.slot); else if (e.slot === 2) sfx.swing(2); else if (e.slot === 3) sfx.skill(); break;
      case 'heal': sfx.heal(); break;
      case 'telegraph': { const t = world.tele.find((x) => x.id === e.id); if (t) { v2?.duck(Math.max(380, t.t * 1000)); sfx.warn(t.atk.id === 'slam' || t.atk.id === 'charge' || !!t.atk.heavy); } break; }
      case 'boss-start': case 'boss-phase': sfx.roar(); break;
      case 'stun': sfx.stun(); break;
      case 'gate': sfx.gate(); break;
      case 'player-down':
        sfx.defeat();
        setTimeout(() => hud.showDefeat(e.cause, world!.checkpoint.id === 'spring', () => { input.press('retry'); sfx.tap(); }, NINJA_OK && isNinja(ruleset) ? (HUB_ON ? () => void travel('hub') : toCamp) : undefined), 700); // team A 2026-12-08: + "กลับแคมป์"
        if (bot) setTimeout(() => $('#defeat').classList.remove('show'), 1200);
        break;
      case 'victory': onVictory(); break;
      case 'death': if ((ticket?.loot || offRun) && world.actors.find((x) => x.id === e.id)?.kind !== 'prismback') lootUi.killNote(); break; // DES-037 par.B/H: no rarity shown during the fight
    }
  }
}

async function onVictory() {
  state = 'done';
  sfx.victory();
  const w = world!;
  objBox.hide();
  // DES-050 §6: an offline win marks the stage "ผ่านแล้ว" in the trial hub record (display only; an online win waits for the server)
  const key = HUB_ON && !ticket ? stageKeyOf(ruleset) : null; if (key) hubProgress().markCleared(key);
  if (HUB_ON) $('#victory .replay').textContent = 'เริ่มใหม่'; // (the quit card below renames it; a win's own label is set by the card code after this)
  // DES-036 par.C: the result card at once (no wait for a fall clip); "กลับแคมป์" = back to the title card, where the character is picked
  // DES-050 §3: in the hub flow "กลับเมือง" goes straight back to the town (the card shows over the finished boss arena until then)
  const gate = NINJA_OK && hasWarp(ruleset); // owner 2026-12-07 + DES-050 §3: the gate stands behind the card; "ไปที่วาป" replaces "เริ่มใหม่"
  hud.showVictory(w, () => newRun(), { onCamp: HUB_ON ? () => void travel('hub') : toCamp, classTh: runClassTh, classId: runClassId, names: runNames, offline: !ticket, ...(gate ? { warp: { label: warpText(ruleset, hubOn()).button, go: () => void startWarp() } } : {}) });
  if (gate) void raiseWarp(w);
  if (!ticket && !offRun) return;
  const loot = !!ticket?.loot || !!offRun, res = await finishCurrent();
  setTimeout(() => showResultOf(res), loot ? 200 : 1500);
}
/** "กลับแคมป์": back to the title card, after the server closed a farming run (its items are given before the page reloads) */
function toCamp() { void finishCurrent().finally(() => location.reload()); }

// ------------------------------------------------------------------ the post-boss warp (owner 2026-12-07, DES-050 §3-§4, src/stageWarp.ts)
// The run is over and closed (finishCurrent took the log when the boss fell): from here the finished world is only the picture's. The
// hero walks with the stick through the sim's own movePlayer (pillars, walls), never logged or sent; nothing else in it moves.
// Walking into the gate opens the route card (#warpcard): "ไปต่อ · <next stage>" / back; with the hub (lane/camp-hub sets
// window.__synesHub) both travel in-page through the 'synes-travel' event, without it by a new page / the camp.
let warp: { gate: import('./render/warpGate.ts').WarpGate; spot: { x: number; z: number }; going: boolean; trig: WarpTrigger; txt: WarpCardText } | null = null;
const hubOn = () => !!(window as unknown as { __synesHub?: boolean }).__synesHub;
/** DES-050 §3: the gate stands behind the result card from the moment the boss fell (risen at once: the card is a still frame) */
async function raiseWarp(w: World) {
  if (warp || !hasWarp(ruleset)) return;
  const { WarpGate } = await import('./render/warpGate.ts');
  if (world !== w || warp) return; // a new run started while it loaded
  const spot = warpSpot(w.level), txt = warpText(ruleset, hubOn());
  warp = { gate: new WarpGate(view.scene, spot.x, spot.z, txt.colour, txt.mark), spot, going: false, trig: new WarpTrigger(w.player.x, w.player.z, spot), txt };
  warp.gate.update(10, view.camera); stillFrame.invalidate();
}
async function startWarp() {
  const w = world!;
  if (!NINJA_OK || !hasWarp(ruleset)) return;
  sfx.tap();
  await raiseWarp(w);
  if (!warp) return;
  const ns = (w as unknown as { ns?: { action: unknown; fields?: { id: number }[]; needles?: unknown[] } }).ns;
  if (ns) { // the run is over and closed: the finished world is the picture's now
    ns.action = null; // the blow that felled the boss may still be "running": the legs are free now
    // a skill circle still alive at the win never gets its end from a stopped sim: end it for the pictures at once (reason 'respawn' =
    // the effect layers drop it now, as on a reset; 'time' would leave the knight's circle, cast on the boss = under the gate, 3 s more)
    const ends: SimEvent[] = (ns.fields ?? []).map((f) => ({ t: 'field-end', id: f.id, tick: w.tick, reason: 'respawn' }));
    ns.fields = []; ns.needles = [];
    (w as unknown as { mirror?(now: number): void }).mirror?.(w.tick);
    if (ends.length) { view.onEvents(ends, w); seyrin?.afterStep(w, ends); }
  }
  (w as unknown as { postRunWalk?: boolean }).postRunWalk = true; // src/seyrin/animPlan.ts: the stance after the victory clip walks again
  document.body.classList.add('warping'); runResultBtn.hidden = false;
  state = 'warp'; acc = 0; last = performance.now();
  warpLabelShow(warp.txt); // team A 2026-12-08 §2: the gate's name is there from the moment the result card closes
  // ... and the walk prompt, bottom centre, for 2.5 s; it wraps only between its phrases (at most 2 lines, never inside a word)
  warpHint.replaceChildren(...warp.txt.walkHint.split(' ').flatMap((p, i) => [...(i ? [' '] : []), Object.assign(document.createElement('span'), { textContent: p })]));
  warpHint.classList.add('on');
  clearTimeout(warpHintTimer); warpHintTimer = setTimeout(() => warpHint.classList.remove('on'), 2500);
}
// the gate's name plate (DOM: >= 14 px, 0 draw calls): 8 px above the frame, kept under the HUD (+8 px) and inside the safe area
const warpLabel = $('#warp-label'), warpHint = $('#warp-hint');
let warpHintTimer: ReturnType<typeof setTimeout> | undefined;
function warpLabelShow(t: WarpCardText) { // the town tag's look (A7): the sign in the destination's colour + the name, that colour's border
  const sign = document.createElement('i'); sign.className = `warp-sign g-${t.mark}`;
  warpLabel.replaceChildren(sign, t.plate);
  warpLabel.style.setProperty('--warp-c', ['#5CF2E6', '#A78BFA', '#FFC857'][['lumen', 'violet', 'gold'].indexOf(t.colour)]);
  warpLabel.classList.add('on'); warpLabelFade = 1;
}
const labelAt = { x: 0, y: 0, vis: false }, heroFoot = { x: 0, y: 0, vis: false }, heroHead = { x: 0, y: 0, vis: false };
let warpLabelFade = 1;
/** each drawn frame while walking: the tag follows the gate (its bottom at the anchor over the sign), kept under the HUD (+8 px) and
 *  inside the safe area; hidden while the route card is open; faded to 0.28 while it covers the hero (as the town's tags) */
function warpLabelPlace(dt: number) {
  const g = warp; if (!g || state !== 'warp' || !warpLabel.classList.contains('on')) return;
  view.project(g.gate.x, g.gate.tagY, g.gate.z, labelAt);
  const r = warpLabel.getBoundingClientRect(), safe = safeBox();
  let hudBottom = safe.top; for (const s of ['#top-left', '#top-right']) { const b = document.querySelector(s)?.getBoundingClientRect(); if (b && b.height) hudBottom = Math.max(hudBottom, b.bottom); }
  const half = r.width / 2, x = Math.min(safe.right - 4 - half, Math.max(safe.left + 4 + half, labelAt.x));
  const y = Math.min(safe.bottom - 4, Math.max(hudBottom + 8 + r.height, labelAt.y)); // the tag's bottom edge
  warpLabel.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  warpLabel.style.visibility = labelAt.vis && !warpCard.classList.contains('show') ? 'visible' : 'hidden';
  const p = world!.player; view.project(p.x, 0, p.z, heroFoot); view.project(p.x, 1.8, p.z, heroHead);
  const hw = Math.max(12, (heroFoot.y - heroHead.y) * 0.3), l = x - half, t = y - r.height;
  const over = l < heroFoot.x + hw && l + r.width > heroFoot.x - hw && t < heroFoot.y && y > heroHead.y;
  warpLabelFade += Math.sign((over ? 0.28 : 1) - warpLabelFade) * Math.min(Math.abs((over ? 0.28 : 1) - warpLabelFade), dt * 5);
  warpLabel.style.opacity = warpLabelFade.toFixed(2);
}
/** the safe area in CSS px (env() insets are only known by laying something out with them) */
let safeProbe: HTMLElement | null = null;
function safeBox(): DOMRect {
  if (!safeProbe) { safeProbe = document.createElement('div'); safeProbe.style.cssText = 'position:fixed;left:var(--sl);right:var(--sr);top:var(--st);bottom:var(--sb);visibility:hidden;pointer-events:none'; document.body.append(safeProbe); }
  return safeProbe.getBoundingClientRect();
}
function warpLabelHide() { warpLabel.classList.remove('on'); warpHint.classList.remove('on'); clearTimeout(warpHintTimer); }
const warpCard = $('#warpcard'), runResultBtn = $<HTMLButtonElement>('#btn-runresult');
function warpTick() {
  const w = world!, g = warp!, open = warpCard.classList.contains('show');
  view.beforeTick();
  const i = input.sample(), stick: TickInput = g.going || open ? { mx: 0, mz: 0, b: 0 } : { mx: i.mx, mz: i.mz, b: 0 };
  (w as unknown as { movePlayer(i: TickInput, now: number): void }).movePlayer(stick, w.tick);
  w.tick++;
  seyrin?.afterStep(w, []);
  if (!g.going && g.trig.step(w.player.x, w.player.z, g.gate.ready, open)) openWarpCard(g.txt);
}
function openWarpCard(t: WarpCardText) {
  installInkVars(); input.releaseAll(); // (no sound: walking in is not a tap, team A 2026-12-08 §2)
  warpHint.classList.remove('on'); clearTimeout(warpHintTimer); // the walk prompt goes when the route card opens
  warpCard.querySelector('h2')!.textContent = t.title;
  const next = warpCard.querySelector('.next') as HTMLButtonElement, back = warpCard.querySelector('.back') as HTMLButtonElement;
  next.replaceChildren(t.nextShort, Object.assign(document.createElement('small'), { textContent: t.nextSub })); next.setAttribute('aria-label', t.nextOff ? `${t.next} (${t.nextOff})` : t.next);
  next.disabled = !!t.nextOff; next.onclick = () => { warpCard.classList.remove('show'); void warpGo('next'); };
  back.textContent = t.back; back.onclick = () => { warpCard.classList.remove('show'); void warpGo('back'); };
  warpCard.classList.add('show');
}
async function warpGo(way: 'next' | 'back') {
  const g = warp!, to = way === 'next' ? warpTo(ruleset) : null;
  if (way === 'next' && !to) return;
  sfx.tap(); g.going = true;
  if (way === 'back' && !hubOn()) { toCamp(); return; } // no town yet: the camp (the result card's own "กลับแคมป์")
  g.gate.enter(); $('#warp-flash').classList.add('on'); warpLabelHide();
  playWarpWhoosh(sfx); // team A 2026-12-08 §5 row 8: the travel sound, once, only now (a confirmed trip)
  await Promise.all([finishCurrent().catch(() => null), new Promise((r) => setTimeout(r, 650))]); // the run is closed before anything goes
  if (hubOn()) { dispatchEvent(new CustomEvent('synes-travel', { detail: { to: to ?? 'hub' } })); warpClear(); return; } // DES-050: in-page
  location.assign(warpUrl(location.href, runClassId, to!));
}
/** the pause button or "ผลรัน" while walking: back to the result card (the gate stays) */
function warpBack() {
  if (state !== 'warp' || warp?.going) return;
  state = 'done'; document.body.classList.remove('warping'); runResultBtn.hidden = true; input.releaseAll(); warpCard.classList.remove('show'); warpLabelHide();
  $('#victory').classList.add('show'); stillFrame.invalidate();
}
runResultBtn.addEventListener('click', () => { sfx.tap(); warpBack(); });
function warpClear() { warp?.gate.dispose(); warp = null; document.body.classList.remove('warping'); runResultBtn.hidden = true; $('#warp-flash').classList.remove('on'); warpCard.classList.remove('show'); warpLabelHide(); }
/** DES-037 par.B: "จบการสำรวจ" in the pause menu: the server replays the run so far; items for the monsters that really died */
async function endExploration() {
  if ((!ticket?.loot && !offRun) || !world || state !== 'paused') return;
  resume(); state = 'done'; input.releaseAll(); objBox.hide();
  hud.showVictory(world, () => newRun(), { onCamp: HUB_ON ? () => void travel('hub') : toCamp, classTh: runClassTh, classId: runClassId, names: runNames, quit: true });
  if (HUB_ON) $('#victory .replay').textContent = 'ลองด่านนี้อีกครั้ง'; // DES-050 §3: leaving a run: try this stage again / back to town
  showResultOf(await finishCurrent());
}

// ------------------------------------------------------------------ menus & lifecycle
function pause(reason: 'menu' | 'hidden' | 'auto') {
  if (perfSession && perfBlock) { perfSession.idle(); perfBlock.textContent = formatPerf(perfSession.summary(performance.now(), tierName, frameCap.fps)); }
  if (state !== 'playing' && state !== 'hub') return;
  pausedFrom = state; // DES-050: the menu also opens in the hub (no restart / end-run there; "กลับเมือง" only in a run)
  ($('#btn-restart') as HTMLButtonElement).hidden = state === 'hub';
  ($('#btn-tohub') as HTMLButtonElement).hidden = !HUB_ON || state === 'hub';
  if (state === 'hub') ($('#btn-endrun') as HTMLButtonElement).hidden = true;
  else ($('#btn-endrun') as HTMLButtonElement).hidden = !ticket?.loot && !offRun;
  state = 'paused'; input.releaseAll(); sfx.suspend(); dispatchEvent(new Event('synes-pause'));
  if (world) $('#pause-objective').textContent = pausedFrom !== 'hub' && objBox.current(world) ? `เป้าหมาย: ${objBox.current(world)}` : ''; // DES-036 par.C: readable in the menu too (DES-050: none in the hub)
  $(reason === 'menu' ? '#paused' : reason === 'auto' ? '#auto-panel' : '#resume-tap').classList.add('show');
}
function resume() {
  for (const s of ['#paused', '#resume-tap', '#howto', '#credits', '#auto-panel']) $(s).classList.remove('show');
  if (state === 'paused') { state = pausedFrom; last = performance.now(); acc = 0; sfx.resume(); }
}
$('#btn-pause').addEventListener('click', () => { sfx.tap(); if (state === 'warp') warpBack(); else pause('menu'); });
$('#btn-resume').addEventListener('click', resume);
{ // DES-030: shake strength off / light / full, remembered
  { // DES-035 par.C: the live damage panel (off by default; ?dps=1 turns it on for a shot)
    dpsMeter = new DpsMeter($('#hud'), $('#dps-detail')); dpsMeter.setNames(['หมุนฟัน', 'ปมคม', 'วงเวท', '']);
    const chk = $('#chk-dps') as HTMLInputElement; chk.checked = Q.get('dps') === '1' || (Q.get('dps') !== '0' && loadDps()); dpsMeter.setOn(chk.checked);
    chk.addEventListener('change', () => { saveDps(chk.checked); dpsMeter!.setOn(chk.checked); dpsMeter!.draw(world?.tick ?? 0); });
    $('#btn-dps-reset').addEventListener('click', () => { dpsMeter!.reset(world ?? undefined); dpsMeter!.fill(world?.tick ?? 0); });
    $('#btn-pause').addEventListener('click', () => setTimeout(() => dpsMeter!.fill(world?.tick ?? 0), 0));
  }
  const sel = $('#sel-shake') as HTMLSelectElement; sel.value = loadShakeStrength();
  sel.addEventListener('change', () => { const v = sel.value as ShakeStrength; saveShakeStrength(v); dispatchEvent(new CustomEvent('synes-shake', { detail: v })); });
}
$('#btn-resume2').addEventListener('click', () => { sfx.unlock(); resume(); });
$('#btn-restart').addEventListener('click', () => { resume(); newRun(); });
$('#btn-endrun').addEventListener('click', () => { sfx.tap(); void endExploration(); });
$('#btn-howto').addEventListener('click', () => $('#howto').classList.add('show'));
$('#btn-credits').addEventListener('click', () => $('#credits').classList.add('show'));
document.querySelectorAll('.overlay .close').forEach((b) => b.addEventListener('click', () => (b.closest('.overlay') as HTMLElement).classList.remove('show')));
const sel = $<HTMLSelectElement>('#sel-quality'); sel.value = pref;
sel.addEventListener('change', () => {
  pref = sel.value as QualityPref; savePref(pref);
  tierName = pref === 'auto' ? guessTier() : pref;
  adaptive = makeAdaptive();
  view.setQuality(TIERS[tierName]);
  hud.setFloatTier(tierName);
  if (world) view.buildLevel(world, 7);
  stillFrame.invalidate();
});
$<HTMLInputElement>('#chk-sound').addEventListener('change', (e) => sfx.setMuted(!(e.target as HTMLInputElement).checked));
// owner 2026-12-04 "Low + 30fps on phones": the way back to 60 frames a second (shown on phones / tablets, or with ?fps=)
{
  const row = $('#row-fps30'), chk = $<HTMLInputElement>('#chk-fps30');
  row.hidden = !(phoneLike || Q.has('fps')); chk.checked = frameCap.fps > 0;
  chk.addEventListener('change', () => { sfx.tap(); frameCap.fps = chk.checked ? PHONE_FPS : 0; saveCap(chk.checked); adaptive = makeAdaptive(); });
}
// owner 2026-12-04: fullscreen on / off in the pause menu, only where the page can go fullscreen (not on iPhone: use the home screen)
{
  const row = $('#row-fullscreen'), chk = $<HTMLInputElement>('#chk-fullscreen'), btn = $<HTMLButtonElement>('#btn-fullscreen'), fsDoc = document as unknown as FsDoc;
  const sync = () => { const s = fullscreenState(fsDoc, isStandalone()); row.hidden = btn.hidden = !s.show; chk.checked = s.on; btn.setAttribute('aria-pressed', String(s.on)); btn.setAttribute('aria-label', s.on ? 'กลับจอปกติ' : 'เต็มจอ'); };
  const flip = () => { sfx.tap(); void toggleFullscreen(fsDoc, screen.orientation as unknown as FsOrientation, heldOrientation()).then(sync); };
  chk.addEventListener('change', flip); btn.addEventListener('click', flip); // the pause menu switch and the top-right HUD button (owner mockup 2026-12-04)
  document.addEventListener('fullscreenchange', sync); sync();
}

// back from the background: the next frame's dt starts now (time spent hidden adds no age to anything on screen)
// 1e: away from the result card or a loading start, the sound stops too (pause() only acts while playing; the paused game resumes its
// sound on the "แตะเพื่อเล่นต่อ" tap)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause('hidden'); if (state !== 'paused') sfx.suspend(); }
  else { last = performance.now(); stillFrame.invalidate(); if (state !== 'paused') sfx.resume(); } // (a phone may drop the canvas while away)
});
addEventListener('pagehide', () => pause('hidden'));
addEventListener('blur', () => { if (matchMedia('(pointer: coarse)').matches) return; });
addEventListener('offline', () => { hud.netChip.textContent = ticket ? 'ออนไลน์ (สัญญาณหลุด รอส่งผล)' : 'ออฟไลน์'; });
addEventListener('online', () => { hud.netChip.textContent = ticket ? 'ออนไลน์' : 'ออฟไลน์'; });
// iOS Safari ignores user-scalable=no: fast taps on the play screen (attack button) zoomed the page. A second touch-end within
// 350 ms on the game canvas or the HUD has no default action (the buttons act on pointerdown), and pinch gestures never zoom.
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = performance.now(), quick = now - lastTouchEnd < 350; lastTouchEnd = now;
  if (quick && e.cancelable && (e.target as Element | null)?.closest?.('#hud, #game')) e.preventDefault();
}, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => { if ((e.target as Element | null)?.closest?.('#hud, #game')) e.preventDefault(); });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause('hidden'); $('#resume-tap').classList.remove('show'); $('#ctx-lost').classList.add('show'); });
canvas.addEventListener('webglcontextrestored', () => { $('#ctx-lost').classList.remove('show'); if (world) view.buildLevel(world, 7); stillFrame.invalidate(); $('#resume-tap').classList.add('show'); });

// owner 2026-12-04 "ทำรองรับจอแนวตั้ง": portrait is played as it is (portrait HUD in style.css, PORTRAIT_CAM in render/look.ts); the old
// "rotate your phone" prompt is gone. Turning the phone mid-run just re-lays the HUD and the camera.
addEventListener('resize', () => { view.resize(); stillFrame.invalidate(); });

document.querySelectorAll('.build-id').forEach((el) => (el.textContent = __BUILD__));
function tierLabel(t: string) { return t === 'low' ? 'ต่ำ' : t === 'medium' ? 'กลาง' : 'สูง'; }
(window as any).__synesPerf = perf;
(window as any).__synesKit = kitLoaded;
