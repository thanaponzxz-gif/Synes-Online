import { describe, expect, it } from 'vitest';
import {
  DIRS, TICK_MS, clipTicks, createHero, dirFromVector, fixedSteps, frameAt, keysVector,
  nearestDir, stepHero, stepToward, stickVector, toScreen, validateSet,
} from './logic.js';

const fr = (holds: number[], pre = 'f') => holds.map((hold, i) => ({ id: `${pre}${i}`, x: i * 10, y: 0, w: 10, h: 10, px: 5, py: 9, hold }));
const set = (over: Record<string, unknown> = {}) => ({
  schema: 'reborn-sandbox-set/1', id: 'T', label: 't', heightPx: 100, walkSpeed: 1 / 48, groundDepth: 0.65,
  clips: {
    idle: { loop: true, dirs: { S: { sheet: 'idle_S.png', frames: fr([8, 6], 'i') } } },
    walk: { loop: true, dirs: { S: { sheet: 'walk_S.png', frames: fr([2, 2, 3], 'ws') }, E: { sheet: 'walk_E.png', frames: fr([2, 2, 3], 'we') } } },
    cast: { loop: false, dirs: { E: { sheet: 'cast_E.png', frames: fr([1, 2, 3], 'c') } } },
    turn: { loop: false, dirs: { SE: { sheet: 'turn_SE.png', frames: fr([2, 2], 't') } } },
  },
  ...over,
});

describe('direction pick', () => {
  it('maps screen vectors to 8 directions', () => {
    expect(DIRS[dirFromVector(0, 1)]).toBe('S');
    expect(DIRS[dirFromVector(1, 0)]).toBe('E');
    expect(DIRS[dirFromVector(0, -1)]).toBe('N');
    expect(DIRS[dirFromVector(-1, 0)]).toBe('W');
    expect(DIRS[dirFromVector(1, 1)]).toBe('SE');
    expect(DIRS[dirFromVector(1, -1)]).toBe('NE');
    expect(DIRS[dirFromVector(-1, -1)]).toBe('NW');
    expect(DIRS[dirFromVector(-1, 1)]).toBe('SW');
  });
  it('sector edges at 22.5 degrees', () => {
    const a = (deg: number) => dirFromVector(Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180));
    expect(DIRS[a(22)]).toBe('S');
    expect(DIRS[a(23)]).toBe('SE');
    expect(DIRS[a(179)]).toBe('N');
    expect(DIRS[a(-179)]).toBe('N');
  });
  it('deadzone returns -1', () => {
    expect(dirFromVector(0.1, 0.1)).toBe(-1);
    expect(dirFromVector(0, 0)).toBe(-1);
    expect(dirFromVector(NaN, 0)).toBe(-1);
  });
  it('nearest available direction, ties clockwise', () => {
    expect(nearestDir(['S', 'E'], 4)).toBe('E'); // N -> E (2 away) beats S (4 away)
    expect(nearestDir(['S', 'E'], 1)).toBe('E'); // SE tie: clockwise first
    expect(nearestDir(['S'], 4)).toBe('S');
    expect(nearestDir(['S', 'N'], 2)).toBe('N'); // E: both 2 away, N is the clockwise one
    expect(nearestDir([], 0)).toBeNull();
    expect(nearestDir(['bad', 'W'], 0)).toBe('W');
  });
  it('turn steps take the short way', () => {
    expect(stepToward(0, 2)).toBe(1);
    expect(stepToward(0, 6)).toBe(7);
    expect(stepToward(0, 4)).toBe(1); // 180: clockwise
    expect(stepToward(7, 1)).toBe(0);
    expect(stepToward(3, 3)).toBe(3);
  });
});

describe('fixed tick', () => {
  it('runs whole ticks and keeps the remainder', () => {
    let r = fixedSteps(0, TICK_MS * 2.5);
    expect(r.steps).toBe(2);
    expect(r.acc).toBeCloseTo(TICK_MS / 2, 6);
    r = fixedSteps(r.acc, TICK_MS / 2);
    expect(r.steps).toBe(1);
    expect(r.acc).toBeCloseTo(0, 6);
  });
  it('60 Hz frames give 30 ticks per second', () => {
    let acc = 0, n = 0;
    for (let i = 0; i < 60; i++) { const r = fixedSteps(acc, 1000 / 60); acc = r.acc; n += r.steps; }
    expect(n).toBe(30);
  });
  it('drops time after a long pause', () => {
    expect(fixedSteps(0, 5000)).toEqual({ steps: 5, acc: 0 });
    expect(fixedSteps(0, -10).steps).toBe(0);
  });
});

describe('clip timing with holds', () => {
  const f = fr([2, 2, 3]);
  it('counts ticks', () => expect(clipTicks(f)).toBe(7));
  it('holds each frame', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((t) => frameAt(f, t, true))).toEqual([0, 0, 1, 1, 2, 2, 2]);
  });
  it('loops or clamps', () => {
    expect(frameAt(f, 7, true)).toBe(0);
    expect(frameAt(f, 9, true)).toBe(1);
    expect(frameAt(f, 100, false)).toBe(2);
    expect(frameAt([], 0, true)).toBe(-1);
  });
});

describe('hero state', () => {
  it('idle without input', () => {
    const h = createHero();
    const fi = stepHero(h, { x: 0, y: 0, cast: false }, set());
    expect(h.state).toBe('idle');
    expect(fi?.clip).toBe('idle');
    expect(fi?.frame.id).toBe('i0');
  });
  it('walks south, moving down in depth', () => {
    const h = createHero();
    for (let i = 0; i < 48; i++) stepHero(h, { x: 0, y: 1, cast: false }, set());
    expect(h.state).toBe('walk');
    expect(h.pos[0]).toBeCloseTo(0, 9);
    expect(h.pos[1]).toBeCloseTo(1, 9); // already facing S: every tick moves 1/48 T
  });
  it('turns in place before walking, one 45 step per 2 ticks', () => {
    const h = createHero();
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) { stepHero(h, { x: 1, y: 0, cast: false }, set()); seen.push(`${h.state}:${DIRS[h.facing]}`); }
    expect(seen).toEqual(['turn:S', 'turn:SE', 'turn:SE', 'turn:E', 'walk:E', 'walk:E']);
    expect(h.pos[0]).toBeGreaterThan(0);
  });
  it('turn clip only in its own direction', () => {
    const h = createHero();
    const a = stepHero(h, { x: 1, y: 0, cast: false }, set()); // still facing S
    expect(a?.clip).toBe('idle');
    const b = stepHero(h, { x: 1, y: 0, cast: false }, set()); // now SE
    expect(b?.clip).toBe('turn');
    expect(b?.dir).toBe('SE');
  });
  it('cast plays once without moving, uses nearest direction, then idles', () => {
    const h = createHero();
    const s = set();
    const first = stepHero(h, { x: 0, y: 0, cast: true }, s);
    expect(first?.clip).toBe('cast');
    expect(first?.dir).toBe('E'); // facing S, only E exists
    const ids = [first?.frame.id];
    for (let i = 0; i < 6; i++) ids.push(stepHero(h, { x: 0, y: 1, cast: false }, s)?.frame.id);
    expect(ids).toEqual(['c0', 'c1', 'c1', 'c2', 'c2', 'c2', 'i0']);
    expect(h.pos).toEqual([0, 0]);
  });
  it('cast ignored when the set has no cast clip', () => {
    const s = set();
    delete (s.clips as Record<string, unknown>).cast;
    const h = createHero();
    stepHero(h, { x: 0, y: 0, cast: true }, s);
    expect(h.state).toBe('idle');
  });
  it('frame-step: drawn position moves only when the frame changes', () => {
    const s = set();
    const on = createHero(), off = createHero();
    const drawnOn: number[] = [], drawnOff: number[] = [], changed: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      const a = stepHero(on, { x: 0, y: 1, cast: false }, s, { frameStep: true });
      stepHero(off, { x: 0, y: 1, cast: false }, s, { frameStep: false });
      drawnOn.push(on.drawPos[1]); drawnOff.push(off.drawPos[1]); changed.push(!!a?.changed);
    }
    expect(on.pos[1]).toBeCloseTo(off.pos[1], 12); // same logical motion
    for (let i = 1; i < 8; i++) {
      if (changed[i]) expect(drawnOn[i]).toBeCloseTo(on.pos[1] - (7 - i) / 48, 9);
      else expect(drawnOn[i]).toBe(drawnOn[i - 1]);
      expect(drawnOff[i]).toBeGreaterThan(drawnOff[i - 1]);
    }
    expect(changed.filter(Boolean).length).toBeLessThan(8);
  });
  it('is deterministic', () => {
    const run = () => {
      const h = createHero();
      const out: string[] = [];
      const inputs = [[1, 0], [1, 0], [1, 0], [1, 0], [0, -1], [0, -1], [0, -1], [0, 0], [0, 0]];
      for (let i = 0; i < 60; i++) {
        const [x, y] = inputs[i % inputs.length];
        out.push(stepHero(h, { x, y, cast: i === 30 }, set(), { frameStep: true })?.frame.id ?? '-');
      }
      return out.join(',') + h.pos.join(',');
    };
    expect(run()).toBe(run());
  });
});

describe('input helpers', () => {
  it('stick clamps to the unit circle', () => {
    const v = stickVector(0, 0, 300, 400, 50);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 9);
    expect(stickVector(0, 0, 25, 0, 50)).toEqual({ x: 0.5, y: 0 });
  });
  it('keys', () => {
    expect(keysVector(new Set(['KeyW', 'ArrowRight']))).toEqual({ x: 1, y: -1 });
    expect(keysVector(new Set(['KeyA', 'KeyD']))).toEqual({ x: 0, y: 0 });
  });
  it('screen squeeze of depth', () => {
    expect(toScreen([1, 1], 100, 0.65)).toEqual([100, 65]);
  });
});

describe('set manifest check', () => {
  it('accepts a good set', () => expect(validateSet(set())).toEqual([]));
  it('rejects bad sets with reasons', () => {
    expect(validateSet(null)).toEqual(['not an object']);
    const s = set({ schema: 'x', heightPx: 0 }) as ReturnType<typeof set>;
    (s.clips.walk.dirs as Record<string, unknown>).Q = { sheet: '../evil.png', frames: [{ id: '', x: 0, y: 0, w: 0, h: 1, px: 0, py: 0, hold: 0.5 }] };
    const bad = validateSet(s);
    expect(bad).toContain('schema must be reborn-sandbox-set/1');
    expect(bad).toContain('heightPx must be > 0');
    expect(bad).toContain('walk/Q: unknown direction');
    expect(bad).toContain('walk/Q: bad sheet name');
    expect(bad).toContain('walk/Q[0]: empty rect');
    expect(bad).toContain('walk/Q[0]: hold must be an integer >= 1');
    expect(bad).toContain('walk/Q[0]: id missing');
  });
  it('needs idle', () => {
    const s = set();
    delete (s.clips as Record<string, unknown>).idle;
    expect(validateSet(s)).toContain('clip idle missing');
  });
});
