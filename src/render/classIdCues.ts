// DES-049 round 1, temporary pictures (team A review 2026-12-08 §3): until lane/vfx-mobile makes the real effects, the knight's and
// the ranger's slot 3 show the REAL area of the sim and nothing wider, and the ranger's slot 2 shows its one hit.
//   slot 3: the edge of the circle at the locked point with the sim's radius (knight 2.5 m: a double line; ranger 2.8 m: one line),
//           a soft flash inside it on each pulse (ticks 10 / 25 / 40 / 55 from the press). Every flash is gone 6 ticks after its
//           pulse, so nothing that reads as damage is left after tick 61. The knight's circle still slows walkers until its 60 ticks
//           are over: its edge stays, dimmer and still, until then.
//   The older pictures of the field (the chime storm's 4.5 m rune ring and rain, the knight sprites' 9 m wave) are NOT drawn for a
//   class-identity kit: this wrapper keeps the field events from the wrappers inside it. Sounds and ground bursts hear the events
//   elsewhere and are not changed.
//   ranger slot 2: a small ring where its one arrow really hit (the event), nothing for a miss or a pillar.
// Colours: DES-045 §6 only (H #C6FAF6, L #5CF2E6); never the warning orange / red. Drawn under the warnings (renderOrder 8 < 10);
// inside an enemy's warning the flash is at most 15 %. Picture only: reads the sim's events, feeds nothing back. 5 small meshes.
import { CircleGeometry, DoubleSide, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { SimEvent, World } from '../../shared/sim/world.ts';
import type { View } from './view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';

export const CLASS_CUE = { flashTicks: 6, flash: 0.2, flashInWarning: 0.15, edge: 0.9, edgeIdle: 0.4, line: 0.07, gap: 0.2, fadeOut: 5, y: 0.07, ping: { ticks: 7, r0: 0.25, r1: 0.9 } } as const;
const H = 0xc6faf6, L = 0x5cf2e6;

interface FieldCue { id: number; x: number; z: number; r: number; at: number; end: number; pulses: number[]; knight: boolean }

export function withClassIdCues(view: View, inner: SeyrinHero): SeyrinHero {
  const mat = (color: number) => new MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false });
  const flat = (m: Mesh) => { m.rotation.x = -Math.PI / 2; m.visible = false; m.frustumCulled = false; m.renderOrder = 8; m.name = 'class-cue'; view.scene.add(m); return m; };
  // unit shapes, scaled to the sim's radius: the line keeps its width in metres through its own inner radius
  const edge = flat(new Mesh(new RingGeometry(0.97, 1, 72), mat(L))), edge2 = flat(new Mesh(new RingGeometry(0.97, 1, 72), mat(H)));
  const fill = flat(new Mesh(new CircleGeometry(1, 48), mat(H)));
  const ping = flat(new Mesh(new RingGeometry(0.8, 1, 32), mat(H)));
  let field: FieldCue | null = null, kit: 'knight' | 'ranger' | null = null, t = 0;
  let pingAt = { x: 0, z: 0, t0: -1e9 };
  const acts = new Map<number, string>(), needles = new Map<number, number>();
  const kitOf = (w: World) => (w as unknown as { classState?: () => { kit: 'knight' | 'ranger' } | null }).classState?.()?.kit ?? null;
  const hide = () => { edge.visible = edge2.visible = fill.visible = ping.visible = false; };
  const clear = () => { field = null; pingAt.t0 = -1e9; acts.clear(); needles.clear(); hide(); };

  function observe(events: readonly SimEvent[]) {
    for (const e of events) {
      switch (e.t) {
        case 'action-start': acts.set(e.id, e.kind); if (acts.size > 24) acts.delete(acts.keys().next().value as number); break;
        case 'field-spawn': field = { id: e.id, x: e.x, z: e.z, r: e.r, at: e.tick, end: Infinity, pulses: [], knight: kit === 'knight' }; break;
        case 'field-end': if (field && field.id === e.id) { if (e.reason === 'respawn') field = null; else field.end = e.tick; } break;
        case 'attack-pulse': if (e.kind === 'chime_storm' && field && field.id !== undefined) field.pulses.push(e.tick); break;
        case 'needle-spawn': needles.set(e.id, e.actionId); if (needles.size > 24) needles.delete(needles.keys().next().value as number); break;
        case 'needle-hit': if (kit === 'ranger' && acts.get(needles.get(e.id) ?? -1) === 'resonant_knot') pingAt = { x: e.x, z: e.z, t0: t }; break;
        case 'respawn': case 'player-down': clear(); break;
      }
    }
  }
  const place = (m: Mesh, x: number, z: number, s: number, a: number) => { m.position.set(x, CLASS_CUE.y, z); m.scale.setScalar(s); (m.material as MeshBasicMaterial).opacity = a; m.visible = a > 0.01; };

  function draw(w: World) {
    hide();
    const C = CLASS_CUE, f = field;
    if (f) {
      const out = f.end === Infinity ? 1 : 1 - (t - f.end) / C.fadeOut;
      if (out <= 0) field = null;
      else {
        const last = f.pulses.length ? f.pulses[f.pulses.length - 1] : f.at, sincePulse = t - last;
        const k = Math.max(0, 1 - sincePulse / C.flashTicks); // 1 on a pulse, 0 from 6 ticks after it
        const inWarning = w.tele.some((x) => w.insideTele(x, f.x, f.z, f.r));
        // the edge: bright while pulses are still coming, then dimmer and still (the knight's slow goes on; nothing says "damage")
        const a = (C.edgeIdle + (C.edge - C.edgeIdle) * Math.min(1, Math.max(k, f.pulses.length < 4 ? 1 : 0))) * Math.min(1, (t - f.at + 1) / 2) * out;
        place(edge, f.x, f.z, f.r, a);
        if (f.knight) place(edge2, f.x, f.z, f.r - C.gap, a * 0.8);
        place(fill, f.x, f.z, f.r, Math.min(inWarning ? C.flashInWarning : 1, C.flash * k) * out);
      }
    }
    const p = (t - pingAt.t0) / C.ping.ticks;
    if (p >= 0 && p < 1) place(ping, pingAt.x, pingAt.z, C.ping.r0 + (C.ping.r1 - C.ping.r0) * p, 0.9 * (1 - p));
  }

  (window as unknown as Record<string, unknown>).__classCues = { field: () => (field ? { ...field, t } : null), shown: () => ({ edge: edge.visible, edge2: edge2.visible, fill: fill.visible ? (fill.material as MeshBasicMaterial).opacity : 0, ping: ping.visible }) };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { clear(); kit = kitOf(w); inner.onRun(w); },
    afterStep(w: World, events: readonly SimEvent[]) {
      kit = kitOf(w);
      if (!kit) { inner.afterStep(w, events); return; }
      // the wrappers inside draw the older field pictures from these events, at the older size: they do not get them for a class kit
      inner.afterStep(w, events.filter((e) => !(e.t === 'field-spawn' || e.t === 'field-end' || (e.t === 'attack-pulse' && e.kind === 'chime_storm'))));
      observe(events);
    },
    beforeRender(w: World, alpha: number, dt: number) {
      t = w.tick - 1 + alpha;
      inner.beforeRender(w, alpha, dt);
      if (kit) draw(w); else if (field) clear();
    },
  };
}
