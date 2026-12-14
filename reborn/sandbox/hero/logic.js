// Pure logic for the hero walk sandbox (no DOM, no clock, no randomness): direction pick,
// fixed 30 Hz tick stepping, clip timing with holds, frame-step position, set manifest check.
// Used by the page (index.html loads it as an ES module) and by export.mjs; tested by logic.test.ts.

export const TICK_HZ = 30;
export const TICK_MS = 1000 / TICK_HZ;
/** Max ticks run per animation frame; a long pause (tab hidden) does not fast-forward. */
export const MAX_STEPS = 5;
/** Ticks per 45 degree step while turning in place. */
export const TURN_STEP_TICKS = 2;
export const STICK_DEADZONE = 0.25;

/** Direction index -> name. 0 = towards the viewer (screen down), 2 = screen right. Clockwise on screen. */
export const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
/** Same yaw convention as the prototype renders (0 = towards viewer, 90 = screen right). */
export const DIR_YAW = [0, 45, 90, 135, 180, -135, -90, -45];
/** Unit move vector per direction in ground units (x right, y = depth, + is towards the viewer). */
const R2 = Math.SQRT1_2;
export const DIR_VEC = [[0, 1], [R2, R2], [1, 0], [R2, -R2], [0, -1], [-R2, -R2], [-1, 0], [-R2, R2]];

export const dirIndex = (name) => DIRS.indexOf(name);

/**
 * Screen vector (x right, y down) -> direction index, or -1 inside the deadzone.
 * Sector boundaries are at 22.5 degrees off each axis.
 */
export function dirFromVector(x, y, deadzone = STICK_DEADZONE) {
  const m = Math.hypot(x, y);
  if (!(m > deadzone)) return -1;
  // angle measured from screen-down, clockwise towards screen-right
  const a = Math.atan2(x, y); // -PI..PI, 0 = down, +PI/2 = right
  let s = Math.round(a / (Math.PI / 4));
  return ((s % 8) + 8) % 8;
}

/** Circular distance between two direction indices (0..4). */
export const dirDist = (a, b) => {
  const d = (((a - b) % 8) + 8) % 8;
  return Math.min(d, 8 - d);
};

/**
 * Nearest available direction for `want`. Ties pick the clockwise neighbour first, then list order.
 * @param {string[]} available direction names present in the clip
 * @param {number} want direction index
 * @returns {string|null}
 */
export function nearestDir(available, want) {
  let best = null, bd = 9, bcw = 9;
  for (const name of available) {
    const i = dirIndex(name);
    if (i < 0) continue;
    const d = dirDist(i, want), cw = (((i - want) % 8) + 8) % 8;
    if (d < bd || (d === bd && cw < bcw)) { best = name; bd = d; bcw = cw; }
  }
  return best;
}

/** One 45 degree step from `from` towards `to` along the short way (180 degrees: clockwise). */
export function stepToward(from, to) {
  if (from === to) return from;
  const cw = (((to - from) % 8) + 8) % 8;
  return cw <= 4 ? (from + 1) % 8 : (from + 7) % 8;
}

/**
 * Fixed-step accumulator. Returns how many ticks to run for this animation frame and the leftover time.
 * Time beyond MAX_STEPS ticks is dropped (no catch-up burst after a pause).
 */
export function fixedSteps(accMs, dtMs, maxSteps = MAX_STEPS) {
  let acc = accMs + Math.max(0, Math.min(dtMs, 1000));
  let steps = Math.floor(acc / TICK_MS + 1e-9);
  acc -= steps * TICK_MS;
  if (acc < 0) acc = 0;
  if (steps > maxSteps) { steps = maxSteps; acc = 0; }
  return { steps, acc };
}

/** Total ticks of a frame list (sum of holds). */
export const clipTicks = (frames) => frames.reduce((s, f) => s + Math.max(1, f.hold | 0), 0);

/**
 * Frame index shown at `tick` given per-frame holds. Looping clips wrap; others stay on the last frame.
 * @param {{hold:number}[]} frames
 */
export function frameAt(frames, tick, loop) {
  const n = frames.length;
  if (!n) return -1;
  const total = clipTicks(frames);
  let t = Math.max(0, Math.floor(tick));
  if (loop) t %= total;
  else if (t >= total) return n - 1;
  for (let i = 0; i < n; i++) {
    t -= Math.max(1, frames[i].hold | 0);
    if (t < 0) return i;
  }
  return n - 1;
}

/** Pick the clip view for a direction: { dir, view } or null when the clip is missing. */
export function pickView(set, clipName, dirIdx) {
  const clip = set && set.clips && set.clips[clipName];
  if (!clip) return null;
  const dir = nearestDir(Object.keys(clip.dirs), dirIdx);
  return dir ? { dir, view: clip.dirs[dir], loop: !!clip.loop } : null;
}

export function createHero() {
  return {
    state: 'idle', // idle | walk | turn | cast
    facing: 0,
    target: 0,
    t: 0, // ticks in the current state
    turnT: 0,
    pos: [0, 0], // ground units (T = hat-to-sole height)
    drawPos: [0, 0], // where the picture is drawn (equals pos when frame-step is off)
    frameKey: '',
    tick: 0,
  };
}

/**
 * Advance one 30 Hz tick.
 * @param {ReturnType<typeof createHero>} h  mutated in place and returned
 * @param {{x:number,y:number,cast:boolean}} input  x/y screen stick (-1..1), cast = pressed this tick
 * @param {object} set  set manifest (clips, walkSpeed)
 * @param {{frameStep?:boolean}} opt
 * @returns frame info for drawing
 */
export function stepHero(h, input, set, opt = {}) {
  h.tick++;
  const want = dirFromVector(input.x || 0, input.y || 0);
  const speed = (set && set.walkSpeed) || 1 / 48;
  if (h.state === 'cast') {
    const v = pickView(set, 'cast', h.facing);
    const total = v ? clipTicks(v.view.frames) : 0;
    if (h.t + 1 >= total) { h.state = 'idle'; h.t = 0; } else h.t++;
  } else if (input.cast && set && set.clips && set.clips.cast) {
    h.state = 'cast'; h.t = 0;
  } else if (opt.smoothTurn && want >= 0) {
    // keep running while the body turns 45 degrees per tick: no standing picture and no stop in the middle of a run
    if (h.state !== 'walk') { h.state = 'walk'; h.t = 0; } else h.t++;
    if (want !== h.facing) h.facing = stepToward(h.facing, want);
    const [vx, vy] = DIR_VEC[h.facing];
    h.pos[0] += vx * speed;
    h.pos[1] += vy * speed;
  } else if (want >= 0 && want !== h.facing) {
    if (h.state !== 'turn') { h.state = 'turn'; h.t = 0; h.turnT = 0; }
    h.target = want;
    h.turnT++;
    h.t++;
    if (h.turnT >= TURN_STEP_TICKS) { h.facing = stepToward(h.facing, want); h.turnT = 0; }
  } else if (want >= 0) {
    if (h.state !== 'walk') { h.state = 'walk'; h.t = 0; } else h.t++;
    const [vx, vy] = DIR_VEC[h.facing];
    h.pos[0] += vx * speed;
    h.pos[1] += vy * speed;
  } else {
    if (h.state !== 'idle') { h.state = 'idle'; h.t = 0; } else h.t++;
  }
  return frameInfo(h, set, opt);
}

/** Which picture to show now, and update the drawn position (frame-step option). */
export function frameInfo(h, set, opt = {}) {
  let clipName = h.state;
  let v = pickView(set, clipName, h.facing);
  let t = h.t;
  // a turn clip is only used in its own direction (a SE turn must not play while turning N -> W)
  if (clipName === 'turn' && (!v || v.dir !== DIRS[h.facing])) { clipName = 'idle'; v = pickView(set, 'idle', h.facing); t = 0; }
  if (!v && clipName !== 'idle') { clipName = 'idle'; v = pickView(set, 'idle', h.facing); }
  if (!v) { h.drawPos = [h.pos[0], h.pos[1]]; return null; }
  const fi = frameAt(v.view.frames, t, v.loop);
  const frame = v.view.frames[fi];
  const key = `${clipName}/${v.dir}/${fi}`;
  const changed = key !== h.frameKey;
  h.frameKey = key;
  if (!opt.frameStep || changed || h.state !== 'walk') h.drawPos = [h.pos[0], h.pos[1]];
  return { clip: clipName, dir: v.dir, index: fi, frame, view: v.view, changed };
}

/** Ground units -> screen pixel offset for hero height `px` (depth squeezed by groundDepth). */
export function toScreen(pos, px, depth = 0.65) {
  return [pos[0] * px, pos[1] * px * depth];
}

/** Stick vector from touch start/current (CSS px), clamped to the unit circle. */
export function stickVector(sx, sy, cx, cy, radius) {
  let x = (cx - sx) / radius, y = (cy - sy) / radius;
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  return { x, y };
}

/** Keyboard set -> stick vector. Keys: KeyW/A/S/D and Arrow*. */
export function keysVector(down) {
  const k = (c) => (down.has(c) ? 1 : 0);
  const x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft');
  const y = k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp');
  return { x: Math.sign(x), y: Math.sign(y) };
}

/**
 * Check a set manifest. Returns a list of problems (empty = ok).
 * Layout: { schema, id, label, heightPx, walkSpeed, groundDepth, clips: { name: { loop, dirs: { S: { sheet, frames: [{id,x,y,w,h,px,py,hold}] } } } } }
 */
export function validateSet(s) {
  const bad = [];
  if (!s || typeof s !== 'object') return ['not an object'];
  if (s.schema !== 'reborn-sandbox-set/1') bad.push('schema must be reborn-sandbox-set/1');
  if (typeof s.id !== 'string' || !s.id) bad.push('id missing');
  if (!(s.heightPx > 0)) bad.push('heightPx must be > 0');
  if (!(s.walkSpeed > 0)) bad.push('walkSpeed must be > 0');
  if (!(s.groundDepth > 0 && s.groundDepth <= 1)) bad.push('groundDepth must be in (0,1]');
  if (!s.clips || typeof s.clips !== 'object') { bad.push('clips missing'); return bad; }
  if (!s.clips.idle) bad.push('clip idle missing');
  for (const [cn, c] of Object.entries(s.clips)) {
    if (!['idle', 'walk', 'cast', 'turn'].includes(cn)) bad.push(`${cn}: unknown clip`);
    if (!c.dirs || !Object.keys(c.dirs).length) { bad.push(`${cn}: no directions`); continue; }
    for (const [dn, v] of Object.entries(c.dirs)) {
      const p = `${cn}/${dn}`;
      if (dirIndex(dn) < 0) bad.push(`${p}: unknown direction`);
      if (typeof v.sheet !== 'string' || !/^[\w.-]+\.png$/.test(v.sheet)) bad.push(`${p}: bad sheet name`);
      if (!Array.isArray(v.frames) || !v.frames.length) { bad.push(`${p}: no frames`); continue; }
      v.frames.forEach((f, i) => {
        const q = `${p}[${i}]`;
        for (const k of ['x', 'y', 'w', 'h', 'px', 'py', 'hold']) if (!Number.isFinite(f[k])) bad.push(`${q}: ${k} not a number`);
        if (!(f.w > 0 && f.h > 0)) bad.push(`${q}: empty rect`);
        if (!(f.hold >= 1 && Number.isInteger(f.hold))) bad.push(`${q}: hold must be an integer >= 1`);
        if (typeof f.id !== 'string' || !f.id) bad.push(`${q}: id missing`);
      });
    }
  }
  return bad;
}
