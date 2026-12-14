// Pure logic for the field sandbox: training dummies, Fire Bolt cast / release / cancel / hit / hit stop, obstacles.
// No DOM, no clock, no randomness: a function of (state, input) per fixed 30 Hz tick, so a run replays exactly.
// Hero walking, turning and clip timing are reused from ../hero/logic.js. All numbers come from config.js (TEST VALUES).
import { DIR_VEC, STICK_DEADZONE, clipTicks, createHero, dirFromVector, pickView, stepHero } from '../hero/logic.js';
import { DUMMIES, FIELD, HERO_START, OBSTACLES } from './config.js';

const CONE_COS = Math.cos((FIELD.AIM_CONE_DEG * Math.PI) / 180);

/** a flat placeholder hero for when no art set is found: only an idle clip, drawn by the page as a flat figure */
export function fallbackSet() {
  const one = (id) => ({ sheet: 'none.png', frames: [{ id, x: 0, y: 0, w: 1, h: 1, px: 0, py: 0, hold: 1 }] });
  return {
    schema: 'reborn-sandbox-set/1', id: 'placeholder', label: 'placeholder', heightPx: 100, walkSpeed: 1 / 48, groundDepth: FIELD.PX_DEPTH, placeholder: true,
    clips: { idle: { loop: true, dirs: { S: one('placeholder') } } },
  };
}

export function createField() {
  const hero = createHero();
  hero.pos = [HERO_START[0] / FIELD.HERO_M, HERO_START[1] / FIELD.HERO_M];
  hero.drawPos = [hero.pos[0], hero.pos[1]];
  return {
    tick: 0,
    hero,
    castSeq: 0,
    cast: null, // { run, t, released }
    cooldown: 0,
    hitStop: 0,
    dummies: DUMMIES.map(([x, z], i) => ({ id: i, x, z, hp: FIELD.DUMMY_HP, alive: true, flash: 0, respawnAt: 0 })),
    obstacles: OBSTACLES.map(([x, z, r, kind]) => ({ x, z, r, kind })),
    bolts: [],
    numbers: [],
    stats: { casts: 0, releases: 0, hits: 0, fizzles: 0, kills: 0, respawns: 0, cancels: 0 },
    fx: [],
    heroInfo: null,
  };
}

export const heroXZ = (f) => [f.hero.pos[0] * FIELD.HERO_M, f.hero.pos[1] * FIELD.HERO_M];
export const facingVec = (f) => DIR_VEC[f.hero.facing];

/**
 * Nearest living dummy within `range` and within the aim cone round the facing direction, or null.
 * Ties on distance pick the lower id.
 * @param {number[]} from [x, z]
 * @param {number[]} face unit [x, z]
 */
export function pickTarget(from, face, dummies, range = FIELD.AIM_RANGE, coneCos = CONE_COS) {
  let best = null, bd = Infinity;
  for (const d of dummies) {
    if (!d.alive) continue;
    const dx = d.x - from[0], dz = d.z - from[1], dist = Math.hypot(dx, dz);
    if (dist > range || dist < 1e-6) continue;
    if ((dx * face[0] + dz * face[1]) / dist < coneCos - 1e-9) continue;
    if (dist < bd - 1e-9) { best = d; bd = dist; }
  }
  return best;
}

/** unit aim direction from `from`: towards the picked target, else the facing direction */
export function aimDir(from, face, dummies) {
  const t = pickTarget(from, face, dummies);
  if (!t) return { dir: [face[0], face[1]], target: null };
  const dx = t.x - from[0], dz = t.z - from[1], m = Math.hypot(dx, dz) || 1;
  return { dir: [dx / m, dz / m], target: t };
}

/** length in ticks of the cast the hero shows: the set's own cast clip, else the placeholder length */
export function castLength(set, facing) {
  const v = pickView(set, 'cast', facing);
  return v ? clipTicks(v.view.frames) : FIELD.CAST_TICKS;
}

const req = (run, actionId, kind, tick, ordinal, c, face, damage) => {
  const r = { runId: run, actionId, kind, tick, ordinal, cx: c[0], cz: c[1], fx: face[0], fz: face[1] };
  if (damage !== undefined) r.damage = damage;
  return r;
};

/** push a circle (hero) out of circles; returns the corrected [x, z] */
function pushOut(p, solids, radius) {
  let [x, z] = p;
  for (let pass = 0; pass < 2; pass++) {
    for (const s of solids) {
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), min = s.r + radius;
      if (d < min) {
        if (d < 1e-6) { x = s.x + min; continue; }
        x = s.x + (dx / d) * min; z = s.z + (dz / d) * min;
      }
    }
  }
  const [hx, hz] = FIELD.HALF;
  return [Math.max(-hx, Math.min(hx, x)), Math.max(-hz, Math.min(hz, z))];
}

function endCast(f) {
  f.cast = null;
  f.hero.state = 'idle'; f.hero.t = 0;
}

function timers(f) {
  for (const d of f.dummies) {
    if (d.flash > 0) d.flash--;
    if (!d.alive && f.tick >= d.respawnAt) { d.alive = true; d.hp = FIELD.DUMMY_HP; d.flash = 0; f.stats.respawns++; }
  }
  for (const n of f.numbers) n.age++;
  f.numbers = f.numbers.filter((n) => n.age < FIELD.NUMBER_TICKS);
  if (f.cooldown > 0) f.cooldown--;
}

function stepBolts(f, fx) {
  const keep = [];
  for (const b of f.bolts) {
    if (b.born === f.tick) { keep.push(b); continue; } // released this tick: first move next tick
    b.x += b.dx * FIELD.BOLT_SPEED; b.z += b.dz * FIELD.BOLT_SPEED; b.travel += FIELD.BOLT_SPEED;
    const face = [b.dx, b.dz];
    let hit = null;
    for (const d of f.dummies) {
      if (d.alive && Math.hypot(b.x - d.x, b.z - d.z) <= FIELD.DUMMY_RADIUS + FIELD.BOLT_RADIUS) { hit = d; break; }
    }
    if (hit) {
      hit.hp -= FIELD.DAMAGE; hit.flash = FIELD.FLASH_TICKS;
      f.numbers.push({ x: hit.x, z: hit.z, value: FIELD.DAMAGE, age: 0 });
      f.hitStop = FIELD.HIT_STOP_TICKS;
      f.stats.hits++;
      if (hit.hp <= 0) { hit.hp = 0; hit.alive = false; hit.respawnAt = f.tick + FIELD.RESPAWN_TICKS; f.stats.kills++; }
      fx.push(req(b.run, 'fire_bolt_hit', 'start', f.tick, 0, [b.x, b.z], face, FIELD.DAMAGE));
      continue;
    }
    const blocked = f.obstacles.some((o) => Math.hypot(b.x - o.x, b.z - o.z) <= o.r + FIELD.BOLT_RADIUS);
    if (blocked || b.travel >= FIELD.BOLT_RANGE) {
      f.stats.fizzles++;
      fx.push(req(b.run, 'fire_bolt_hit', 'start', f.tick, 0, [b.x, b.z], face));
      continue;
    }
    b.n++;
    fx.push(req(b.run, 'fire_bolt_trail', 'start', f.tick, 0, [b.x, b.z], face));
    keep.push(b);
  }
  f.bolts = keep;
}

/**
 * Advance one 30 Hz tick. Mutates f. Returns the VFX requests of this tick (also f.fx).
 * @param {{x:number,y:number,cast:boolean}} input stick (-1..1) and cast pressed this tick
 * @param {object} set hero set manifest (or fallbackSet())
 */
export function stepField(f, input, set, opt = {}) {
  f.tick++;
  const fx = [];
  f.fx = fx;
  timers(f);
  if (f.hitStop > 0) { f.hitStop--; return fx; } // the world is frozen; effects, flashes and numbers keep playing

  const moving = dirFromVector(input.x || 0, input.y || 0, STICK_DEADZONE) >= 0;

  // run and shoot (owner 2026-12-13, page flag ?runcast=1): moving keeps the cast alive, the hero goes on running and the bolt still leaves on its tick
  if (opt.runCast && f.cast && moving && !f.cast.onMove) {
    if (f.cast.released) endCast(f);
    else { const keep = f.cast; endCast(f); f.cast = keep; f.cast.onMove = true; }
  } else if (!opt.runCast && f.cast && moving) {
    if (!f.cast.released && FIELD.CANCEL_BEFORE_RELEASE) {
      fx.push(req(f.cast.run, 'fire_bolt', 'cancel', f.tick, 0, heroXZ(f), facingVec(f)));
      f.stats.cancels++;
      endCast(f);
    } else if (f.cast.released && FIELD.CANCEL_AFTER_RELEASE) endCast(f);
  }

  // start a cast
  let started = false;
  // a cast pressed while the stick is held does NOT start (no flash then cancel): let go of the stick, then cast (open design question, README)
  if (!f.cast && input.cast && f.cooldown === 0 && (!moving || opt.runCast)) {
    // the clip may be shorter than the release tick: never leave the cast before the bolt is out
    f.cast = { run: `c${++f.castSeq}`, t: 0, released: false, len: Math.max(castLength(set, f.hero.facing), FIELD.RELEASE_TICK + 1) };
    f.stats.casts++;
    if (moving) f.cast.onMove = true; else started = true;
    fx.push(req(f.cast.run, 'fire_bolt', 'start', f.tick, 0, heroXZ(f), facingVec(f)));
  } else if (f.cast) {
    f.cast.t++;
  }

  // hero: frozen on the spot while casting; movement is only by cancel
  const hin = f.cast && !f.cast.onMove ? { x: 0, y: 0, cast: started } : { x: input.x || 0, y: input.y || 0, cast: false };
  f.heroInfo = stepHero(f.hero, hin, set, { frameStep: opt.frameStep, smoothTurn: opt.smoothTurn }) || f.heroInfo;
  const solids = [...f.obstacles, ...f.dummies.filter((d) => d.alive).map((d) => ({ x: d.x, z: d.z, r: FIELD.DUMMY_RADIUS }))];
  const m = pushOut([f.hero.pos[0] * FIELD.HERO_M, f.hero.pos[1] * FIELD.HERO_M], solids, FIELD.HERO_RADIUS);
  const fixed = [m[0] / FIELD.HERO_M, m[1] / FIELD.HERO_M];
  f.hero.drawPos[0] += fixed[0] - f.hero.pos[0]; f.hero.drawPos[1] += fixed[1] - f.hero.pos[1];
  f.hero.pos[0] = fixed[0]; f.hero.pos[1] = fixed[1];

  // release on tick RELEASE_TICK of the cast
  if (f.cast && !f.cast.released && f.cast.t === FIELD.RELEASE_TICK) {
    f.cast.released = true;
    f.cooldown = FIELD.COOLDOWN_TICKS;
    f.stats.releases++;
    const from = heroXZ(f), face = facingVec(f);
    const { dir } = aimDir(from, face, f.dummies);
    const bx = from[0] + dir[0] * FIELD.MUZZLE, bz = from[1] + dir[1] * FIELD.MUZZLE;
    f.bolts.push({ run: f.cast.run, x: bx, z: bz, dx: dir[0], dz: dir[1], travel: 0, born: f.tick, n: 1 });
    fx.push(req(f.cast.run, 'fire_bolt', 'pulse', f.tick, 1, from, dir));
    fx.push(req(f.cast.run, 'fire_bolt_trail', 'start', f.tick, 0, [bx, bz], dir));
  }
  if (f.cast && f.cast.t + 1 >= f.cast.len && f.cast.released) f.cast = null;

  stepBolts(f, fx);
  return fx;
}

/** Screen-free helper for tests and the page: the dummies as plain data */
export const dummyState = (f) => f.dummies.map((d) => ({ id: d.id, hp: d.hp, alive: d.alive }));
